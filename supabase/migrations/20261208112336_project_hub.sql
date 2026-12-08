create table public.projects (
  github_id bigint primary key check (github_id > 0),
  repo_name text not null default '',
  description text,
  github_url text not null default '',
  homepage text,
  deployment_url text,
  topics text[] not null default '{}',
  languages jsonb not null default '{}',
  readme text,
  created_on_github timestamptz,
  updated_on_github timestamptz,
  default_branch text not null default 'main',
  auto_category text not null default 'Other' check (auto_category in ('AI / SaaS', 'Tools', 'Games', 'Other')),
  auto_status text not null default 'Building' check (auto_status in ('Live', 'Building', 'Archived')),
  is_private boolean not null default true,
  is_disabled boolean not null default false,
  available boolean not null default false,
  auto_publish boolean not null default false,
  observed_at timestamptz not null,
  title text check (char_length(title) <= 120),
  summary text check (char_length(summary) <= 500),
  demo_url text check (char_length(demo_url) <= 2048),
  cover_url text check (char_length(cover_url) <= 2048),
  category_override text check (category_override in ('AI / SaaS', 'Tools', 'Games', 'Other')),
  status_override text check (status_override in ('Live', 'Building', 'Archived')),
  visibility_override boolean,
  can_publish boolean generated always as (available and not is_private and not is_disabled) stored,
  published boolean generated always as (
    available and not is_private and not is_disabled and coalesce(visibility_override, auto_publish)
  ) stored
);

create index projects_dashboard_idx on public.projects (updated_on_github desc, github_id) where available;
create index projects_portfolio_idx on public.projects (updated_on_github desc, github_id) where available and published;

create table public.sync_logs (
  id bigint generated always as identity primary key,
  source text not null check (source in ('manual', 'cron', 'webhook')),
  started_at timestamptz not null,
  finished_at timestamptz not null,
  outcome text not null check (outcome in ('success', 'error')),
  reconciled boolean not null default false,
  added integer not null default 0,
  updated integer not null default 0,
  removed integer not null default 0,
  message text,
  delivery text
);

create index sync_logs_latest_idx on public.sync_logs (started_at desc);
create index sync_logs_full_idx on public.sync_logs (started_at desc) where reconciled;
create unique index sync_logs_delivery_idx on public.sync_logs (delivery) where outcome = 'success' and delivery is not null;

alter table public.projects enable row level security;
alter table public.sync_logs enable row level security;
revoke all on public.projects, public.sync_logs from public, anon, authenticated;
grant select, insert, update on public.projects, public.sync_logs to service_role;
grant usage on sequence public.sync_logs_id_seq to service_role;

-- GitHub snapshots write only source columns. Owner overrides survive renames, updates and reinstallations.
create function public.apply_github_sync(
  snapshots jsonb, seen_at timestamptz, sync_source text, target_id bigint,
  delivery_id text, sync_message text
) returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  item jsonb;
  repo_id bigint;
  previously_available boolean;
  affected integer;
  added_count integer := 0;
  updated_count integer := 0;
  removed_count integer := 0;
begin
  perform pg_catalog.pg_advisory_xact_lock(74628811);

  if delivery_id is not null and exists (
    select 1 from public.sync_logs where delivery = delivery_id and outcome = 'success'
  ) then
    return jsonb_build_object('added', 0, 'updated', 0, 'removed', 0, 'message', 'Delivery already applied.');
  end if;

  -- A reconciliation that finished earlier may have started after this run.
  if exists (select 1 from public.sync_logs where reconciled and started_at > seen_at) then
    return jsonb_build_object('added', 0, 'updated', 0, 'removed', 0, 'message', 'A newer full sync already finished.');
  end if;

  for item in select value from jsonb_array_elements(snapshots)
  loop
    repo_id := (item->>'github_id')::bigint;
    select available into previously_available from public.projects where github_id = repo_id;

    insert into public.projects as existing (
      github_id, repo_name, description, github_url, homepage, deployment_url, topics, languages, readme,
      created_on_github, updated_on_github, default_branch, auto_category, auto_status,
      is_private, is_disabled, auto_publish, available, observed_at
    ) values (
      repo_id, item->>'repo_name', item->>'description', item->>'github_url', item->>'homepage', item->>'deployment_url',
      array(select jsonb_array_elements_text(item->'topics')), coalesce(item->'languages', '{}'::jsonb), item->>'readme',
      (item->>'created_on_github')::timestamptz, (item->>'updated_on_github')::timestamptz, item->>'default_branch',
      item->>'auto_category', item->>'auto_status', (item->>'is_private')::boolean, (item->>'is_disabled')::boolean,
      (item->>'auto_publish')::boolean, true, seen_at
    )
    on conflict (github_id) do update set
      repo_name = excluded.repo_name, description = excluded.description, github_url = excluded.github_url,
      homepage = excluded.homepage,
      deployment_url = case when item ? 'deployment_url' or existing.is_private <> excluded.is_private then excluded.deployment_url else existing.deployment_url end,
      topics = excluded.topics, languages = case when item ? 'languages' or existing.is_private <> excluded.is_private then excluded.languages else existing.languages end,
      readme = case when item ? 'readme' or existing.is_private <> excluded.is_private then excluded.readme else existing.readme end,
      created_on_github = excluded.created_on_github, updated_on_github = excluded.updated_on_github,
      default_branch = excluded.default_branch, auto_category = excluded.auto_category, auto_status = excluded.auto_status,
      is_private = excluded.is_private, is_disabled = excluded.is_disabled, auto_publish = excluded.auto_publish,
      available = true, observed_at = excluded.observed_at
    where existing.observed_at <= seen_at;

    get diagnostics affected = row_count;
    if previously_available then updated_count := updated_count + affected;
    else added_count := added_count + affected;
    end if;
  end loop;

  if target_id is null then
    update public.projects p set available = false, observed_at = seen_at
    where p.available and p.observed_at <= seen_at and not exists (
      select 1 from jsonb_array_elements(snapshots) s where (s->>'github_id')::bigint = p.github_id
    );
    get diagnostics removed_count = row_count;
  elsif jsonb_array_length(snapshots) = 0 then
    select available into previously_available from public.projects where github_id = target_id;
    insert into public.projects as existing (github_id, observed_at)
    values (target_id, seen_at)
    on conflict (github_id) do update set available = false, observed_at = excluded.observed_at
    where existing.observed_at <= seen_at;
    if previously_available then get diagnostics removed_count = row_count; end if;
  end if;

  insert into public.sync_logs (source, started_at, finished_at, outcome, reconciled, added, updated, removed, message, delivery)
  values (sync_source, seen_at, clock_timestamp(), 'success', target_id is null, added_count, updated_count, removed_count, sync_message, delivery_id);
  return jsonb_build_object('added', added_count, 'updated', updated_count, 'removed', removed_count, 'message', sync_message);
end;
$$;

revoke all on function public.apply_github_sync(jsonb, timestamptz, text, bigint, text, text) from public, anon, authenticated;
grant execute on function public.apply_github_sync(jsonb, timestamptz, text, bigint, text, text) to service_role;
