import projectDetail from '../../__fixtures__/project-detail.json';
import { projectDetailSchema } from '../../schemas/project';
import {
  heroPhotos,
  floorPlanArea,
  floorPlanGroupLabel,
  floorPlanGroups,
  floorPlanImageUrl,
  floorPlanPrice,
  galleryGrid,
  projectPhotos,
} from '../project-media';

const detail = projectDetailSchema.parse(projectDetail);

describe('project photos (website allImagesForHero)', () => {
  it('desktop banners then gallery photos, as full URLs', () => {
    const photos = projectPhotos(detail);
    expect(photos).toHaveLength(5);
    expect(photos[0]!.url).toMatch(/\/get\/images\/properties\/ace-hanei\/.+/);
    expect(photos[2]!.url).toContain(detail.galleryImages[0]!.imageName);
  });

  it('gallery grid opens the viewer after the banners', () => {
    expect(galleryGrid(detail).map((item) => item.viewerIndex)).toEqual([2, 3, 4]);
  });

  it('skips empty file names', () => {
    const photos = projectPhotos({
      ...detail,
      desktopImages: [{ desktopImage: null, desktopAltTag: null }],
      galleryImages: [{ id: 1, imageName: 'a.jpg', altTag: 'Pool' }],
    });
    expect(photos).toEqual([{ url: expect.stringContaining('a.jpg'), alt: 'Pool' }]);
  });
});

describe('floor plans (website getBhkLabel / getFloorPlanArea)', () => {
  it.each([
    ['2 BHK', '2 BHK'],
    ['4BHK', '4 BHK'],
    ['3 bhk + Study', '3 BHK'],
    ['Penthouse Duplex Sky Villa', 'Penthouse Duplex…'],
    ['Shop', 'Shop'],
    ['  ', 'Other'],
  ])('%s → %s', (planType, label) => {
    expect(floorPlanGroupLabel({ planType })).toBe(label);
  });

  it('groups in API order', () => {
    const groups = floorPlanGroups([
      ...detail.floorPlans,
      { planType: '2 BHK + Study', areaSqFt: 1400, areaSqMt: 130.06 },
    ]);
    expect(groups.map((g) => [g.label, g.plans.length])).toEqual([
      ['2 BHK', 2],
      ['4 BHK', 1],
      ['3 BHK', 1],
    ]);
  });

  it('areas: sq ft as given, sq m to 2 decimals, missing → null', () => {
    expect(floorPlanArea({ areaSqFt: 1342, areaSqMt: 124.675826 })).toEqual({
      sqFt: '1342',
      sqM: '124.68',
    });
    expect(floorPlanArea({ areaSqFt: null, areaSqMt: null })).toEqual({ sqFt: null, sqM: null });
  });
});

describe('floor plan image and price (shown only when the API sends them)', () => {
  it('image URL under the project folder, or null', () => {
    expect(floorPlanImageUrl('ace-hanei', { floorPlanImage: '2bhk.jpg' })).toMatch(
      /properties\/ace-hanei\/2bhk\.jpg$/,
    );
    expect(floorPlanImageUrl('ace-hanei', { floorPlanImage: null })).toBeNull();
  });

  it.each([
    ['1.25', '1.25'],
    [0.85, '0.85'],
    ['Price on Request', null],
    ['0', null],
    ['', null],
    [null, null],
  ])('price %s → %s', (price, expected) => {
    expect(floorPlanPrice({ price })).toBe(expected);
  });
});

describe('heroPhotos (the photo strip on a phone)', () => {
  // Fixture: 2 desktop banners, 2 mobile banners, 3 gallery photos
  it('mobile banners in the desktop ones’ places; same count and gallery as the viewer', () => {
    const hero = heroPhotos(detail);
    const viewer = projectPhotos(detail);
    expect(hero).toHaveLength(viewer.length);
    expect(hero[0]!.url).toContain(encodeURIComponent(detail.mobileImages[0]!.mobileImage!));
    expect(hero[1]!.url).toContain(encodeURIComponent(detail.mobileImages[1]!.mobileImage!));
    expect(hero.slice(2)).toEqual(viewer.slice(2));
  });

  it('keeps the desktop banners unless every one has a mobile banner', () => {
    expect(heroPhotos({ ...detail, mobileImages: detail.mobileImages.slice(0, 1) })).toEqual(
      projectPhotos(detail),
    );
    expect(heroPhotos({ ...detail, mobileImages: [] })).toEqual(projectPhotos(detail));
  });
});
