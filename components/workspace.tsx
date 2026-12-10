"use client";

import { Github } from "@/components/ui/github-icon";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  Activity, Archive, ArrowDown, ArrowUpRight, Box, Braces, CircleDot, Eye, EyeOff, Grid2X2,
  Hammer, Layers3, Radio, Search, X,
} from "lucide-react";
import { categories, projectDate, type Project, type Status } from "@/lib/projects";
import { ProjectCover } from "./project-cover";
import { EditProject, SyncButton } from "./project-forms";

type Connection = "demo" | "connected" | "ready" | "offline";
type SyncLog = { source: string; started_at: string; finished_at: string; outcome: string; added: number; updated: number; removed: number; message: string | null };

export function Workspace({ projects, manage = false, connection, owner, installUrl, log, problem, autoSync = true, syncWindows }: {
  projects: Project[]; manage?: boolean; connection: Connection; owner: string;
  installUrl?: string; log?: SyncLog | null; problem?: string;
  autoSync?: boolean; syncWindows?: { updatedDays: number | null; createdDays: number | null };
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [status, setStatus] = useState<Status | null>(null);
  const [visibility, setVisibility] = useState("All");
  const [previewEdits, setPreviewEdits] = useState<Record<number, Project>>({});
  const search = useRef<HTMLInputElement>(null);
  const demo = connection === "demo";
  const syncScope = [
    syncWindows?.createdDays && `created in the last ${syncWindows.createdDays} days`,
    syncWindows?.updatedDays && `updated in the last ${syncWindows.updatedDays} days`,
  ].filter(Boolean).join(" or ");

  useEffect(() => {
    function focusSearch(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        search.current?.focus();
      }
    }
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, []);

  const items = projects.map((project) => previewEdits[project.id] ?? project);
  const visibleCategories = categories.filter((item) => item !== "Other" || items.some((project) => project.category === "Other"));
  const term = query.trim().toLocaleLowerCase();
  const filtered = items.filter((item) =>
    (category === "All" || item.category === category)
    && (!status || item.status === status)
    && (visibility === "All" || item.published === (visibility === "Public"))
    && (!term || [item.name, item.description, item.category, ...item.languages, ...item.topics].join(" ").toLocaleLowerCase().includes(term)));

  const statistics = [
    { label: "Total projects", count: items.length, Icon: Layers3, tone: "gray", status: null },
    { label: "Live", count: items.filter((item) => item.status === "Live").length, Icon: Radio, tone: "mint", status: "Live" as const },
    { label: "Building", count: items.filter((item) => item.status === "Building").length, Icon: Hammer, tone: "peach", status: "Building" as const },
  ];

  function reset() {
    setQuery("");
    setCategory("All");
    setVisibility("All");
    setStatus(null);
  }

  return (
    <main className="container workspace">
      <section className="hero" aria-labelledby="page-title">
        <div className="hero-copy">
          <p className="eyebrow"><span /> Personal Project Hub</p>
          <h1 id="page-title">{manage ? "Dashboard" : "My Projects"}<em>.</em></h1>
          <p className="hero-description">{manage ? "Organize your GitHub projects and choose what appears in your portfolio." : "A collection of things I’ve built, shipped, and am still figuring out."}</p>
        </div>
        <div className={`sync-panel ${connection === "connected" ? "is-connected" : ""}`}>
          <div className="sync-pattern" aria-hidden="true"><i /><i /><i /><b /></div>
          <div className="sync-panel-header"><Github size={17} /> GITHUB SYNC</div>
          <div className="sync-state"><span />{connection === "connected" ? (autoSync ? "Auto sync enabled" : "GitHub connected") : demo ? "Preview mode" : connection === "ready" ? "Ready to connect" : "GitHub sync offline"}</div>
          <div className="sync-caption">{connection === "connected" ? `Connected to @${owner}${autoSync ? "" : " · Manual sync"}` : demo ? "Sample projects for this preview" : manage ? "Install the GitHub App to import projects" : `github.com/${owner}`}</div>
        </div>
      </section>

      <section className="statistics" aria-label="Project totals">
        {statistics.map(({ label, count, Icon, tone, status: filter }) => (
          <button key={label} type="button" className="stat" onClick={() => setStatus(status === filter ? null : filter)}
            aria-pressed={status === filter} aria-label={`${count} ${label}. Filter projects`}>
            <span className={`stat-icon ${tone}`}><Icon size={20} strokeWidth={1.65} /></span>
            <span className="stat-text"><span className="stat-label">{label}</span><strong>{count}</strong></span>
          </button>
        ))}
      </section>

      {manage && (
        <section className="manage-sync" aria-label="GitHub synchronization">
          <div className="manage-sync-copy">
            <span className="stat-icon mint"><Activity size={18} /></span>
            <div><strong>{demo ? "Dashboard preview" : "GitHub synchronization"}</strong>
              <p>{demo ? "Try editing the examples in this session." : log ? `Last attempt ${projectDate(log.finished_at)} · ${log.outcome === "error" ? "Failed" : `${log.added} added, ${log.updated} refreshed, ${log.removed} removed`}` : "Run a sync to import repositories from GitHub."}</p>
              {syncScope && <p>Repositories {syncScope}.</p>}
              {log?.message && <p className={log.outcome === "error" ? "error" : ""}>{log.message}</p>}
            </div>
          </div>
          {!demo && <div className="sync-controls">
            {connection !== "connected" && installUrl && <a className="button button-outline" href={installUrl} target="_blank" rel="noreferrer"><Github size={15} /> Install GitHub App</a>}
            {connection !== "offline" && <SyncButton />}
          </div>}
        </section>
      )}

      <section className="library" aria-labelledby="library-title">
        <div className="library-heading">
          <div className="title-with-count"><h2 id="library-title">Project library</h2><span className="count-badge">{items.length}</span></div>
          <label className="search-box">
            <Search size={17} aria-hidden="true" />
            <input ref={search} type="search" placeholder="Search projects…" aria-label="Search projects" value={query}
              onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Escape") setQuery(""); }} />
            {query ? <button className="clear-search" type="button" aria-label="Clear search" onClick={() => { setQuery(""); search.current?.focus(); }}><X size={15} /></button> : <kbd aria-hidden="true">⌘ K</kbd>}
          </label>
        </div>
        <div className="filters">
          <div className="segments" aria-label="Project category">
            {["All", ...visibleCategories].map((item) => (
              <button key={item} type="button" aria-pressed={category === item} onClick={() => setCategory(item)}>
                {item === "All" && <Grid2X2 size={13} />}{item}
              </button>
            ))}
          </div>
          {manage ? (
            <select className="visibility-filter" aria-label="Filter by visibility" value={visibility} onChange={(event) => setVisibility(event.target.value)}>
              <option value="All">All visibility</option><option>Public</option><option>Hidden</option>
            </select>
          ) : <span className="sort-label"><ArrowDown size={13} /> Recently updated</span>}
        </div>
        {status && <button className="active-filter" onClick={() => setStatus(null)}>{status}<X size={13} aria-label="Clear status filter" /></button>}
        {problem ? <div className="empty-state"><CircleDot size={25} /><h3>Project library unavailable</h3><p>{problem}</p></div> : filtered.length ? (
          <div className="project-grid">
            {filtered.map((project) => <ProjectCard key={project.id} project={project} manage={manage} demo={demo}
              onPreviewChange={demo ? (next) => setPreviewEdits((current) => ({ ...current, [next.id]: next })) : undefined} />)}
          </div>
        ) : (
          <div className="empty-state">
            <Box size={29} strokeWidth={1.5} />
            <h3>{items.length ? "No matching projects" : manage ? "No projects imported yet" : "No projects published yet"}</h3>
            <p>{items.length ? "Try a different search or clear your filters." : manage ? "Connect GitHub and run your first sync." : "Published projects will appear here."}</p>
            {items.length > 0 && <button type="button" className="button button-outline" onClick={reset}>Clear filters</button>}
          </div>
        )}
        {filtered.length > 0 && <p className="showing-count" aria-live="polite">Showing {filtered.length} of {items.length} projects</p>}
      </section>
    </main>
  );
}

function ProjectCard({ project, manage, demo, onPreviewChange }: {
  project: Project; manage: boolean; demo: boolean; onPreviewChange?: (project: Project) => void;
}) {
  const detail = `/projects/${project.id}${manage ? "?view=dashboard" : ""}`;
  const categoryClass = project.category === "AI / SaaS" ? "ai" : project.category.toLowerCase();
  return (
    <article className="project-card">
      <div className="card-media">
        <Link href={detail} aria-label={`View ${project.name} details`}><ProjectCover project={project} /></Link>
        {manage && <EditProject project={project} onPreviewChange={onPreviewChange} />}
      </div>
      <div className="card-content">
        <div className="card-meta">
          <span className={`category-chip ${categoryClass}`}>{project.category}</span>
          <span className={`status-tag ${project.status.toLowerCase()}`}>{project.status === "Archived" ? <Archive size={12} /> : <i />}{project.status}</span>
        </div>
        <h3><Link href={detail}>{project.name}</Link></h3>
        <p className="card-description">{project.description || "No project description yet."}</p>
        <div className="card-tech">
          {project.languages.length > 0 && <span><Braces size={13} /> {project.languages.slice(0, 2).join(" · ")}</span>}
          {manage ? <span>{project.published ? <Eye size={13} /> : <EyeOff size={13} />}{project.published ? "Public" : "Hidden"}</span> :
            project.updatedAt && <time dateTime={project.updatedAt}>{projectDate(project.updatedAt)}</time>}
        </div>
      </div>
      <div className="card-actions">
        {project.repository ? <a href={project.repository} target="_blank" rel="noreferrer"><Github size={15} /> GitHub</a> :
          <Link href={detail}><Layers3 size={15} /> Details</Link>}
        {project.demo ? <a className="live-link" href={project.demo} target="_blank" rel="noreferrer">Live demo <ArrowUpRight size={15} /></a> :
          <span className="no-demo">{demo && project.status === "Live" ? "Demo unavailable" : "No live demo"}</span>}
      </div>
    </article>
  );
}
