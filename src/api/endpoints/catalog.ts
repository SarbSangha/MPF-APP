import { api } from '../client';
import { canonicalCitySlug, legacySlugsFor } from '../domain/cities';
import { isHiddenBuilder, withoutHiddenProjects } from '../domain/hidden';
import {
  amenitiesSchema,
  featuresSchema,
  builderDetailSchema,
  builderListSchema,
  cityDetailSchema,
  nearbyBenefitsSchema,
  projectStatusesSchema,
  projectTypesSchema,
  testimonialsSchema,
  type BuilderDetail,
  type BuilderListItem,
  type CityDetail,
} from '../schemas/catalog';
import { notFound, orNotFound } from './shared';

/** Light list (id, name, slug) of all builders, hidden ones removed. */
export async function getBuilders(signal?: AbortSignal): Promise<BuilderListItem[]> {
  const builders = await api.get('builder/get-all', { schema: builderListSchema, signal });
  return builders.filter(
    (builder) => !isHiddenBuilder({ slug: builder.slugUrl, name: builder.builderName }),
  );
}

export async function getBuilderDetail(slug: string, signal?: AbortSignal): Promise<BuilderDetail> {
  const path = `builder/get/${encodeURIComponent(slug)}`;
  if (isHiddenBuilder({ slug })) throw notFound(path);

  const builder = await orNotFound(path, () =>
    api.get(path, { schema: builderDetailSchema, signal }),
  );
  if (isHiddenBuilder({ slug: builder.slugURL, name: builder.builderName })) throw notFound(path);
  return { ...builder, projectList: withoutHiddenProjects(builder.projectList) };
}

/**
 * City page data. Heavy (~200 KB, mostly the description HTML), so only for the city screen.
 * For city pickers use domain/static-cities; for project lists use getProjectListing({ city }).
 */
export async function getCityDetail(slug: string, signal?: AbortSignal): Promise<CityDetail> {
  const canonical = canonicalCitySlug(slug);
  const path = `city/get/${encodeURIComponent(canonical)}`;
  const [city, ...legacy] = await Promise.all([
    orNotFound(path, () => api.get(path, { schema: cityDetailSchema, signal })),
    // Legacy slugs (dwarka → delhi) keep their own projects; the website's city page merges
    // them in (fetchCityDataWithAliases). A failed legacy fetch only loses those extra rows.
    ...legacySlugsFor(canonical).map((legacySlug) =>
      api
        .get(`city/get/${encodeURIComponent(legacySlug)}`, { schema: cityDetailSchema, signal })
        .catch(() => null),
    ),
  ]);
  const seen = new Set(city.projectList.map((project) => project.id));
  const merged = [...city.projectList];
  for (const extra of legacy) {
    for (const project of extra?.projectList ?? []) {
      if (seen.has(project.id)) continue;
      seen.add(project.id);
      merged.push(project);
    }
  }
  return { ...city, projectList: withoutHiddenProjects(merged) };
}

export const getProjectTypes = (signal?: AbortSignal) =>
  api.get('project-types/get-all', { schema: projectTypesSchema, signal });

export const getProjectStatuses = (signal?: AbortSignal) =>
  api.get('project-status', { schema: projectStatusesSchema, signal });

export const getAmenities = (signal?: AbortSignal) =>
  api.get('amenity/get-all', { schema: amenitiesSchema, signal });

export const getFeatures = (signal?: AbortSignal) =>
  api.get('feature/get-all', { schema: featuresSchema, signal });

export const getNearbyBenefits = (signal?: AbortSignal) =>
  api.get('nearby-benefit/get-all', { schema: nearbyBenefitsSchema, signal });

export const getTestimonials = (signal?: AbortSignal) =>
  api.get('testimonial/get-active', { schema: testimonialsSchema, signal });
