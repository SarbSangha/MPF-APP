import { z } from 'zod';

import { bool, list, num, text } from './common';
import { projectSummarySchema } from './project';

/** GET builder/get-all — the light builders list */
export const builderListSchema = z
  .object({
    builders: z.array(z.object({ id: z.number(), builderName: z.string(), slugUrl: z.string() })),
  })
  .transform((value) => value.builders);
export type BuilderListItem = z.output<typeof builderListSchema>[number];

/** GET builder/get/{slug} */
export const builderDetailSchema = z.object({
  id: z.number(),
  builderName: z.string(),
  slugURL: z.string(),
  builderDescription: text,
  builderLogo: text,
  developerGalleryImageNames: list(z.string()),
  projectList: list(projectSummarySchema),
  metaTitle: text,
  metaDescription: text,
});
export type BuilderDetail = z.output<typeof builderDetailSchema>;

/** GET city/get/{slug}. Note: includes a ~75 KB HTML description. */
export const cityDetailSchema = z.object({
  id: z.number(),
  cityName: z.string(),
  slugURL: z.string(),
  stateName: text,
  cityDescription: text,
  monumentName: text,
  monumentImage: text,
  projectList: list(projectSummarySchema),
  localities: list(z.object({ id: num, localityName: z.string() })),
  metaTitle: text,
  metaDescription: text,
});
export type CityDetail = z.output<typeof cityDetailSchema>;

/** GET project-types/get-all */
export const projectTypesSchema = z.array(
  z.object({ id: z.number(), projectTypeName: z.string(), slugUrl: z.string() }),
);

/** GET project-status */
export const projectStatusesSchema = z.array(
  z.object({ id: z.number(), statusName: z.string(), code: z.string(), active: bool }),
);

/** GET amenity/get-all */
export const amenitiesSchema = z.array(
  z.object({ id: z.number(), title: z.string(), altTag: text, amenityImageUrl: text }),
);

/** GET feature/get-all (the website's Post Property "features" checklist) */
export const featuresSchema = z.array(
  z.object({ id: z.number(), title: z.string(), iconImageUrl: text, altTag: text, status: bool }),
);

/** GET nearby-benefit/get-all */
export const nearbyBenefitsSchema = z.array(
  z.object({ id: z.number(), benefitName: z.string(), benefitIcon: text, altTag: text }),
);

/** GET testimonial/get-active */
export const testimonialsSchema = z.array(
  z.object({
    id: z.number(),
    clientName: z.string(),
    clientRole: text,
    projectId: num,
    projectName: text,
    testimonialText: z.string(),
  }),
);
export type Testimonial = z.output<typeof testimonialsSchema>[number];
