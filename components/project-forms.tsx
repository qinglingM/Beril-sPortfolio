"use client";

import { useActionState, useEffect, useState } from "react";
import { PencilLine, RefreshCw } from "lucide-react";
import { signIn, syncNow, updateProject, type ActionState } from "@/app/actions";
import { categories, statuses, webUrl, type Project, type ProjectSettings } from "@/lib/projects";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "./ui/dialog";

export function SignInForm() {
  const [result, action, pending] = useActionState(signIn, {});
  return (
    <form className="stack-form" action={action}>
      <label>Email<input name="email" type="email" autoComplete="username" required placeholder="you@example.com" /></label>
      <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
      {result.message && <p className="form-message error" role="alert">{result.message}</p>}
      <button className="button button-dark" type="submit" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>
    </form>
  );
}

export function SyncButton() {
  const [result, action, pending] = useActionState(syncNow, {});
  return (
    <form className="sync-action" action={action}>
      <button className="button button-dark" type="submit" disabled={pending}>
        <RefreshCw size={15} className={pending ? "spin" : ""} />{pending ? "Syncing…" : "Sync now"}
      </button>
      {result.message && <p role="status" className={`form-message ${result.ok ? "" : "error"}`}>{result.message}</p>}
    </form>
  );
}

export function EditProject({ project, onPreviewChange }: { project: Project; onPreviewChange?: (project: Project) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button className="icon-button edit-project" aria-label={`Edit ${project.name}`} title="Edit project"><PencilLine size={16} /></button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle className="dialog-title">Edit project</DialogTitle>
        <DialogDescription className="dialog-desc">Blank fields use the latest information from GitHub.</DialogDescription>
        <ProjectEditor project={project} onComplete={() => setOpen(false)} onPreviewChange={onPreviewChange} />
      </DialogContent>
    </Dialog>
  );
}

function ProjectEditor({ project, onComplete, onPreviewChange }: {
  project: Project; onComplete: () => void; onPreviewChange?: (project: Project) => void;
}) {
  async function submit(previous: ActionState, form: FormData): Promise<ActionState> {
    if (!onPreviewChange) return updateProject(previous, form);
    const get = (key: keyof ProjectSettings) => String(form.get(key) ?? "").trim() || null;
    const title = get("title");
    const summary = get("summary");
    const demo = get("demo_url");
    const cover = get("cover_url");
    if ((demo && !webUrl(demo)) || (cover && !webUrl(cover))) return { message: "Enter full HTTP or HTTPS links." };

    const category = get("category_override") as ProjectSettings["category_override"];
    const status = get("status_override") as ProjectSettings["status_override"];
    const visibility = get("visibility_override");
    const source = { name: project.name, description: project.description, demo: project.demo, cover: project.cover };
    const defaults = project.previewDefaults ?? source;
    onPreviewChange({
      ...project, previewDefaults: defaults, name: title ?? defaults.name, description: summary ?? defaults.description,
      demo: webUrl(demo) ?? defaults.demo, cover: webUrl(cover) ?? defaults.cover,
      category: category ?? project.sourceCategory ?? project.category,
      status: status ?? project.sourceStatus ?? project.status, published: visibility !== "hidden",
      settings: { title, summary, demo_url: demo, cover_url: cover, category_override: category, status_override: status,
        visibility_override: visibility ? visibility === "public" : null },
    });
    return { ok: true };
  }

  const [result, action, pending] = useActionState(submit, {});
  useEffect(() => { if (result.ok) onComplete(); }, [result.ok, onComplete]);
  const settings = project.settings;
  const visibility = settings?.visibility_override === true ? "public" : settings?.visibility_override === false ? "hidden" : "";
  return (
    <form className="stack-form editor-form" action={action}>
      <input type="hidden" name="id" value={project.id} />
      <label>Display name<input name="title" maxLength={120} defaultValue={settings?.title ?? ""} placeholder={project.previewDefaults?.name ?? project.name} /></label>
      <label>Description<textarea name="summary" maxLength={500} rows={3} defaultValue={settings?.summary ?? ""} placeholder={project.previewDefaults?.description ?? project.description} /></label>
      <div className="form-columns">
        <label>Category<select name={onPreviewChange ? "category_override" : "category"} defaultValue={settings?.category_override ?? ""}>
          <option value="">Automatic · {project.sourceCategory ?? project.category}</option>
          {categories.map((category) => <option key={category}>{category}</option>)}
        </select></label>
        <label>Status<select name={onPreviewChange ? "status_override" : "status"} defaultValue={settings?.status_override ?? ""}>
          <option value="">Automatic</option>
          {statuses.map((status) => <option key={status}>{status}</option>)}
        </select></label>
      </div>
      <label>Live demo URL<input type="url" name="demo_url" defaultValue={settings?.demo_url ?? ""} placeholder="https://…" maxLength={2048} /></label>
      <label>Cover image URL<input type="url" name="cover_url" defaultValue={settings?.cover_url ?? ""} placeholder="https://…" maxLength={2048} /></label>
      <label>Visibility<select name={onPreviewChange ? "visibility_override" : "visibility"} defaultValue={project.canPublish ? visibility : "hidden"}>
        <option value="">Automatic</option>
        <option value="public" disabled={!project.canPublish}>Public</option>
        <option value="hidden">Hidden</option>
      </select></label>
      {!project.canPublish && <p className="form-message">This repository cannot appear in the public portfolio.</p>}
      {result.message && <p className="form-message error" role="alert">{result.message}</p>}
      <button className="button button-dark" type="submit" disabled={pending}>{pending ? "Saving…" : "Save project"}</button>
    </form>
  );
}
