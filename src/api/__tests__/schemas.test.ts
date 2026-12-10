import blogDetail from '../__fixtures__/blog-detail.json';
import blogPage from '../__fixtures__/blog-page.json';
import builderDetail from '../__fixtures__/builder-detail.json';
import builderList from '../__fixtures__/builder-list.json';
import cityDetail from '../__fixtures__/city-detail.json';
import features from '../__fixtures__/features.json';
import projectDetail from '../__fixtures__/project-detail.json';
import projectListingPage from '../__fixtures__/project-listing-page.json';
import projectStatus from '../__fixtures__/project-status.json';
import projectTypes from '../__fixtures__/project-types.json';
import publicProperties from '../__fixtures__/public-properties.json';
import publicPropertyDetail from '../__fixtures__/public-property-detail.json';
import testimonials from '../__fixtures__/testimonials.json';
import {
  builderDetailSchema,
  builderListSchema,
  cityDetailSchema,
  projectStatusesSchema,
  projectTypesSchema,
  featuresSchema,
  testimonialsSchema,
} from '../schemas/catalog';
import { blogDetailSchema, blogPageSchema } from '../schemas/content';
import { projectDetailSchema, projectListingPageSchema } from '../schemas/project';
import {
  propertyListingResponseSchema,
  propertyListingsResponseSchema,
} from '../schemas/property-listing';

// Fixtures are trimmed copies of real production responses captured on 2026-10-10.
describe('schemas accept real API responses', () => {
  it.each([
    ['project listing page', projectListingPageSchema, projectListingPage],
    ['project detail', projectDetailSchema, projectDetail],
    ['builder detail', builderDetailSchema, builderDetail],
    ['builder list', builderListSchema, builderList],
    ['city detail', cityDetailSchema, cityDetail],
    ['blog page', blogPageSchema, blogPage],
    ['blog detail', blogDetailSchema, blogDetail],
    ['project statuses', projectStatusesSchema, projectStatus],
    ['project types', projectTypesSchema, projectTypes],
    ['testimonials', testimonialsSchema, testimonials],
    ['features', featuresSchema, features],
    ['owner listings (public)', propertyListingsResponseSchema, publicProperties],
    ['owner listing detail (public)', propertyListingResponseSchema, publicPropertyDetail],
  ])('%s', (_name, schema, fixture) => {
    const result = schema.safeParse(fixture);
    if (!result.success) throw new Error(JSON.stringify(result.error.issues, null, 2));
  });
});

describe('projectDetailSchema', () => {
  const parsed = projectDetailSchema.parse(projectDetail);

  it('keeps the fields the app needs', () => {
    expect(parsed).toMatchObject({
      projectName: 'ACE Hanei',
      slugURL: 'ace-hanei',
      projectPrice: '1.88',
      reraNo: 'UPRERAPRJ677887/10/2024',
      projectStatusId: 3,
    });
    expect(parsed.floorPlans[0]).toMatchObject({ planType: '2 BHK', areaSqFt: 1342 });
    expect(parsed.builder?.slugURL).toBe('ace');
  });

  it('turns null lists into empty arrays', () => {
    const withNulls = projectDetailSchema.parse({ ...projectDetail, faqs: null, amenities: null });
    expect(withNulls.faqs).toEqual([]);
    expect(withNulls.amenities).toEqual([]);
  });

  it('rejects a response without a slug', () => {
    const { slugURL: _omit, ...withoutSlug } = projectDetail;
    expect(projectDetailSchema.safeParse(withoutSlug).success).toBe(false);
  });
});

describe('builderListSchema', () => {
  it('unwraps the builders array', () => {
    expect(builderListSchema.parse(builderList)).toHaveLength(3);
  });
});
