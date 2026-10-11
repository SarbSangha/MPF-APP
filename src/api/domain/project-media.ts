import { imageUrl } from '../images';
import type { ProjectDetail } from '../schemas/project';

/**
 * Project detail media and floor-plan rules from the website's project page
 * ((projects)/[slug]/propertypageV3.js). Kept here so the hero, gallery and floor plans show
 * the same photos, order and labels as the website.
 */

type MediaSource = Pick<ProjectDetail, 'slugURL' | 'desktopImages' | 'galleryImages'>;

export interface ProjectPhoto {
  url: string;
  alt: string | null;
}

/**
 * Hero and full-screen gallery: desktop banners, then gallery photos (website allImagesForHero).
 * The API's mobile banners are not used by the website's hero either.
 */
export function projectPhotos(project: MediaSource): ProjectPhoto[] {
  const photo = (file: string | null | undefined, alt: string | null | undefined) => {
    const url = imageUrl({ type: 'project', projectSlug: project.slugURL, file });
    return url ? { url, alt: alt ?? null } : null;
  };
  return [
    ...project.desktopImages.map((image) => photo(image.desktopImage, image.desktopAltTag)),
    ...project.galleryImages.map((image) => photo(image.imageName, image.altTag)),
  ].filter((value): value is ProjectPhoto => value !== null);
}

/**
 * The Gallery section shows gallery photos only; each opens the full-screen viewer at its
 * position in projectPhotos (website: allImagesForHero.indexOf(src)).
 */
export function galleryGrid(project: MediaSource): { photo: ProjectPhoto; viewerIndex: number }[] {
  const all = projectPhotos(project);
  const desktopCount = all.length - projectPhotos({ ...project, desktopImages: [] }).length;
  return all.slice(desktopCount).map((photo, i) => ({ photo, viewerIndex: desktopCount + i }));
}

type FloorPlan = ProjectDetail['floorPlans'][number];

/** "2 BHK", "3BHK Apartment" → "3 BHK"; other types keep their name (website getBhkLabel). */
export function floorPlanGroupLabel(plan: Pick<FloorPlan, 'planType'>): string {
  const raw = plan.planType.trim();
  if (!raw) return 'Other';
  const bhk = /(\d+)\s*BHK/i.exec(raw)?.[1];
  if (bhk) return `${bhk} BHK`;
  return raw.length > 16 ? `${raw.slice(0, 16)}…` : raw;
}

/** Plans grouped by BHK, groups in the API's order (website bhkGroups). */
export function floorPlanGroups(
  plans: readonly FloorPlan[],
): { label: string; plans: FloorPlan[] }[] {
  const groups = new Map<string, FloorPlan[]>();
  for (const plan of plans) {
    const label = floorPlanGroupLabel(plan);
    groups.set(label, [...(groups.get(label) ?? []), plan]);
  }
  return [...groups].map(([label, items]) => ({ label, plans: items }));
}

export interface FloorPlanArea {
  sqFt: string | null;
  sqM: string | null;
}

/**
 * Areas as the website prints them: square feet as given, square metres to 2 decimals
 * (getFloorPlanArea). Both null → "On request".
 */
export function floorPlanArea(plan: Pick<FloorPlan, 'areaSqFt' | 'areaSqMt'>): FloorPlanArea {
  const sqFt = plan.areaSqFt ? String(plan.areaSqFt).trim() : null;
  const sqMt = plan.areaSqMt !== null && plan.areaSqMt !== undefined ? Number(plan.areaSqMt) : NaN;
  return { sqFt, sqM: Number.isFinite(sqMt) ? sqMt.toFixed(2) : null };
}

/** The plan's image when the API sends one (website: properties/{slug}/{floorPlanImage}). */
export function floorPlanImageUrl(
  projectSlug: string,
  plan: Pick<FloorPlan, 'floorPlanImage'>,
): string | null {
  return imageUrl({ type: 'project', projectSlug, file: plan.floorPlanImage });
}

/** The plan's price when the API sends one; null → "Price on request" (website generatePrice). */
export function floorPlanPrice(plan: Pick<FloorPlan, 'price'>): string | null {
  const raw = plan.price === null || plan.price === undefined ? '' : String(plan.price).trim();
  if (!raw || /on\s*request/i.test(raw) || Number(raw) === 0) return null;
  return raw;
}
