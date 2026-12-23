import type { Project } from "./api-types";

/** The server calls it just "Default", and does not let anybody rename or delete it. */
export const DEFAULT_PROJECT_NAME = "Default Project";

export const withFullNames = (projects: Project[]): Project[] =>
  projects.map((project) => (project.isDefault ? { ...project, name: DEFAULT_PROJECT_NAME } : project));
