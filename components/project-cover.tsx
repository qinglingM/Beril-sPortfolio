import { Box, Gamepad2, Layers3, Sparkles, Wrench } from "lucide-react";
import type { Project } from "@/lib/projects";

const icons = { "AI / SaaS": Sparkles, Games: Gamepad2, Tools: Wrench, Other: Box };

export function ProjectCover({ project }: { project: Project }) {
  const Icon = icons[project.category] ?? Layers3;
  // External cover URLs are loaded by the viewer; they never pass through a server-side image fetch.
  if (project.cover) return (
    <div className="cover cover-external" aria-hidden="true">
      <div className="cover-symbol"><Icon size={46} strokeWidth={1.35} /></div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={project.cover} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" />
    </div>
  );
  if (project.artwork !== undefined) return <div aria-hidden="true" className={`cover artwork artwork-${project.artwork}`} />;
  return (
    <div className={`cover default-cover tone-${project.id % 4}`} aria-hidden="true">
      <div className="cover-symbol"><Icon size={46} strokeWidth={1.35} /></div>
    </div>
  );
}
