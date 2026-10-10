/**
 * Builders (and their projects) the website omits from every list, search and page.
 * Mirrors the website's app/_global_components/hiddenBuilderUtils.js.
 *
 * The paginated listing already excludes them server-side; city/get, builder/get,
 * builder/get-all, project-types/get and projects/get/{slug} do not.
 *
 * TODO(backend #17): replace with a `hidden` flag filtered by the API, then delete this file.
 */
const HIDDEN_BUILDER_SLUGS = new Set(['ashiana-housing']);
const HIDDEN_BUILDER_NAMES = new Set(['ashiana housing', 'ashiana']);
const HIDDEN_PROJECT_SLUGS = new Set([
  'ashiana-aaroham',
  'ashiana-amarah',
  'ashiana-anmol',
  'ashiana-mulberry',
  'ashiana-mulberry-blossom',
]);

const normalize = (value: string | null | undefined) => (value ?? '').toLowerCase().trim();

export function isHiddenProjectSlug(slug: string | null | undefined): boolean {
  const clean = normalize(slug);
  return HIDDEN_PROJECT_SLUGS.has(clean) || clean.startsWith('ashiana-');
}

export function isHiddenBuilder(builder: { slug?: string | null; name?: string | null }): boolean {
  const slug = normalize(builder.slug);
  const name = normalize(builder.name);
  return (
    HIDDEN_BUILDER_SLUGS.has(slug) || HIDDEN_BUILDER_NAMES.has(name) || name.startsWith('ashiana')
  );
}

interface ProjectLike {
  slugURL?: string | null;
  builderSlug?: string | null;
  builderName?: string | null;
}

export function isHiddenProject(project: ProjectLike): boolean {
  return (
    isHiddenProjectSlug(project.slugURL) ||
    isHiddenBuilder({ slug: project.builderSlug, name: project.builderName })
  );
}

export function withoutHiddenProjects<T extends ProjectLike>(projects: readonly T[]): T[] {
  return projects.filter((project) => !isHiddenProject(project));
}
