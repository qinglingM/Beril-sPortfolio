import type { Project } from "./projects";

const examples = [
  ["Hommio", "An in-home retention platform that makes it easier to build lasting customer relationships.", "AI / SaaS", "Live", "TypeScript"],
  ["Little Orbit", "An independent game playground for small adventures in big little worlds.", "Games", "Live", "JavaScript"],
  ["Inspiration Notes", "A quiet place to save the ideas, images, and links worth coming back to.", "Tools", "Building", "TypeScript"],
  ["Moonpile", "A tiny stacking game about balancing odd shapes under low gravity.", "Games", "Building", "JavaScript"],
  ["Personal Project Hub", "A live library of everything I build, kept in sync with GitHub.", "Tools", "Live", "TypeScript"],
  ["Focus Timer", "A small, distraction-free timer for making room for deep work.", "Tools", "Building", "CSS"],
] as const;

export const exampleProjects: Project[] = examples.map(([name, description, category, status, language], artwork) => ({
  id: artwork + 1, name, description, category, status, artwork,
  repository: artwork === 4 ? "https://github.com/qinglingM/Beril-sPortfolio" : null,
  demo: artwork === 4 ? "/" : null, cover: null, languages: [language], topics: [],
  updatedAt: null, createdAt: null, published: true, canPublish: true, sourceCategory: category, sourceStatus: status,
}));
