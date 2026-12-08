import { Github } from "@/components/ui/github-icon";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ArrowLeft, ArrowUpRight, CalendarDays, Layers3 } from "lucide-react";
import { Shell } from "@/components/shell";
import { ProjectCover } from "@/components/project-cover";
import { getOwner } from "@/lib/auth";
import { demoMode } from "@/lib/config";
import { getProject } from "@/lib/db";
import { exampleProjects } from "@/lib/examples";
import { projectDate, webUrl } from "@/lib/projects";

export const dynamic = "force-dynamic";

export default async function ProjectPage({
  params, searchParams,
}: { params: Promise<{ id: string }>; searchParams: Promise<{ view?: string }> }) {
  const rawId = (await params).id;
  const id = Number(rawId);
  if (!/^\d+$/.test(rawId) || !Number.isSafeInteger(id) || id < 1) notFound();
  const manage = (await searchParams).view === "dashboard";
  if (manage && !demoMode && !await getOwner()) redirect("/login");
  const result = demoMode
    ? { project: exampleProjects.find((project) => project.id === id), readme: null, defaultBranch: null }
    : await getProject(id, manage);
  if (!result?.project) notFound();
  const { project, readme, defaultBranch } = result;

  function readmeUrl(value: string) {
    if (value.startsWith("#")) return value;
    const handle = project.repository;
    if (!handle) return webUrl(value) ?? "";
    try {
      return webUrl(new URL(value, `${handle}/blob/${encodeURIComponent(defaultBranch ?? "main")}/`).href) ?? "";
    } catch { return ""; }
  }

  return (
    <Shell manage={manage} signedIn={manage && !demoMode}>
      <main className="container detail-page">
        <Link className="back-link" href={manage ? "/dashboard" : "/"}><ArrowLeft size={16} /> {manage ? "Back to dashboard" : "All projects"}</Link>
        <div className="detail-header">
          <div>
            <div className="detail-tags"><span className="category-chip">{project.category}</span><span className={`status-tag ${project.status.toLowerCase()}`}><i />{project.status}</span>
              {manage && !project.published && <span className="category-chip">Hidden</span>}</div>
            <h1>{project.name}</h1>
            <p>{project.description || "No project description yet."}</p>
          </div>
          <div className="detail-actions">
            {project.repository && <a className="button button-outline" href={project.repository} target="_blank" rel="noreferrer"><Github size={17} /> GitHub</a>}
            {project.demo && <a className="button button-dark" href={project.demo} target="_blank" rel="noreferrer">Live demo <ArrowUpRight size={16} /></a>}
          </div>
        </div>
        <div className="detail-cover"><ProjectCover project={project} /></div>
        <div className="detail-layout">
          <article className="readme">
            <h2>About the project</h2>
            {readme ? <Markdown remarkPlugins={[remarkGfm]} skipHtml disallowedElements={["img", "input"]} urlTransform={readmeUrl}>{readme}</Markdown> :
              <p className="muted">{demoMode ? project.description : "This repository doesn’t have a README yet."}</p>}
          </article>
          <aside className="project-facts" aria-label="Project information">
            {(project.createdAt || project.updatedAt) && <div><h3><CalendarDays size={15} /> Timeline</h3><p>Created {projectDate(project.createdAt)}</p><p>Updated {projectDate(project.updatedAt)}</p></div>}
            {project.languages.length > 0 && <div><h3><Layers3 size={15} /> Languages</h3><div className="fact-tags">{project.languages.map((item) => <span className="category-chip" key={item}>{item}</span>)}</div></div>}
            {project.topics.length > 0 && <div><h3>Topics</h3><div className="fact-tags">{project.topics.map((item) => <span className="category-chip" key={item}>{item}</span>)}</div></div>}
          </aside>
        </div>
      </main>
    </Shell>
  );
}
