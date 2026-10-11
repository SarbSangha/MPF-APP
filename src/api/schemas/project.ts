import { z } from 'zod';

import { bool, faqSchema, list, num, text } from './common';

export const locationBenefitSchema = z.object({
  benefitName: z.string(),
  distance: text,
});

/** One row in listings: get-projects-in-parts, builder/get, city/get, project-types/get. */
export const projectSummarySchema = z.object({
  id: z.number(),
  projectName: z.string(),
  slugURL: z.string(),
  /** Crores as a string, or "Price on Request" — parse with domain/price */
  projectPrice: text,
  projectLocality: text,
  projectAddress: text,
  projectConfiguration: text,
  cityName: text,
  citySlug: text,
  builderName: text,
  builderSlug: text,
  projectStatusName: text,
  propertyTypeName: text,
  status: bool,
  projectThumbnailImage: text,
  projectBannerImage: text,
  projectLogo: text,
  createdAt: text,
  updatedAt: text,
  locationBenefits: list(locationBenefitSchema),
  galleryImageNames: list(z.string()),
});
export type ProjectSummary = z.output<typeof projectSummarySchema>;

export const projectListingPageSchema = z.object({
  page: z.number(),
  limit: z.number(),
  total: z.number(),
  totalPages: z.number(),
  projects: z.array(projectSummarySchema),
  quickFilterCounts: z.record(z.string(), z.number()).nullish(),
});
export type ProjectListingPage = z.output<typeof projectListingPageSchema>;

const amenitySchema = z.object({
  id: num,
  title: z.string(),
  altTag: text,
  image: text,
});

const floorPlanSchema = z.object({
  planType: z.string(),
  areaSqFt: num,
  areaSqMt: num,
  /** Not sent today (none of 35 plans sampled, 12 Oct 2026); the website shows it when present */
  floorPlanImage: text,
  /** Crores, like projectPrice. Not sent today; "Price on request" until it is */
  price: z.union([z.string(), z.number()]).nullish(),
});

/** GET projects/get/{slug} */
export const projectDetailSchema = z.object({
  id: z.number(),
  projectName: z.string(),
  slugURL: z.string(),
  projectPrice: text,
  projectLocality: text,
  /** City and state names (null for some projects) */
  city: text,
  state: text,
  projectConfiguration: text,
  propertyTypeName: text,
  propertyTypeId: num,
  /** Only the ID — map with domain/status (backend #11) */
  projectStatusId: num,
  reraNo: text,
  reraWebsite: text,
  /** Project-specific call number */
  ivrNo: text,
  projectLogo: text,
  projectThumbnailImage: text,
  /** Image filename, not coordinates (backend #12) */
  locationMap: text,
  amenityDesc: text,
  floorPlanDesc: text,
  locationDesc: text,
  projectWalkthroughDescription: text,
  amenities: list(amenitySchema),
  desktopImages: list(z.object({ desktopImage: text, desktopAltTag: text })),
  mobileImages: list(z.object({ mobileImage: text, mobileAltTag: text })),
  galleryImages: list(z.object({ id: num, imageName: z.string(), altTag: text })),
  floorPlans: list(floorPlanSchema),
  locationBenefits: list(locationBenefitSchema),
  faqs: list(faqSchema),
  builder: z
    .object({
      id: num,
      builderName: text,
      builderDescription: text,
      slugURL: text,
      builderLogo: text,
    })
    .nullish(),
  metaTitle: text,
  metaDescription: text,
  createdAt: text,
  updatedAt: text,
});
export type ProjectDetail = z.output<typeof projectDetailSchema>;
