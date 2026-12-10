import { z } from 'zod';

import type { PropertyListing } from '../schemas/property-listing';

import { validateLeadEmail, validateLeadName, validateLeadPhone } from './lead-validation';

/**
 * Post Property, as the website's owner portal does it
 * ((adminside)/portal/_components/ModernPropertyListing.jsx): the same options, the same rules
 * for which fields a property type shows, the same validation, and the same request body
 * (`preparePropertyData`). The website's five steps are kept; the app adds a review step.
 *
 * Differences, on purpose (client decisions, 12 Oct 2026):
 *  - photos are capped at MAX_PHOTOS (the website has no limit);
 *  - a field the website hides for a property type is never required (the website requires
 *    bedrooms for a Residential plot although it hides the field).
 */

export const LISTING_TYPES = ['Residential', 'Commercial'] as const;
export type ListingType = (typeof LISTING_TYPES)[number];

/** The website offers Sale only ("Rent" is commented out in its form). */
export const TRANSACTION = 'Sale';

export const SUB_TYPES: Record<ListingType, readonly string[]> = {
  Residential: ['Apartment', 'Villa', 'Plot', 'Studio', 'Independent House'],
  Commercial: ['Office', 'Retail', 'Showroom'],
};

export const STATUSES = [
  { value: 'Ready to Move', label: 'Ready to Move' },
  { value: 'Under-Construction', label: 'Under Construction' },
] as const;

export const OCCUPANCY = ['Vacant', 'Tenanted', 'Self Occupied'] as const;
export const FACINGS = [
  'North',
  'South',
  'East',
  'West',
  'North-East',
  'North-West',
  'South-East',
  'South-West',
] as const;
export const BEDROOMS = [
  { value: '1', label: '1 BHK' },
  { value: '2', label: '2 BHK' },
  { value: '3', label: '3 BHK' },
  { value: '4', label: '4 BHK' },
  { value: '5', label: '5 BHK' },
  { value: '6', label: '6 BHK' },
  { value: '7', label: '7+ BHK' },
] as const;
/** Studios also offer "1 RK" (sent as 1 bedroom, as the website does) */
export const BEDROOM_RK = { value: '1RK', label: '1 RK' } as const;
export const BATHROOMS = ['1', '2', '3', '4', '5'] as const;
export const BALCONIES = [
  { value: '0', label: 'No Balcony' },
  { value: '1', label: '1 Balcony' },
  { value: '2', label: '2 Balconies' },
  { value: '3', label: '3 Balconies' },
  { value: '4', label: '4+ Balconies' },
] as const;
export const FURNISHING = ['Fully Furnished', 'Semi Furnished', 'Unfurnished'] as const;
/** The website's parking choices (lib/utils.js PARKING_OPTIONS); "No Parking" stands alone */
export const NO_PARKING = 'No Parking';
export const PARKING_OPTIONS = [
  NO_PARKING,
  '1 Covered',
  '1 Open',
  '2 Covered',
  '2 Open',
  'Multiple',
] as const;
export const PREFERRED_TIMES = [
  'Morning (9 AM - 12 PM)',
  'Afternoon (12 PM - 5 PM)',
  'Evening (5 PM - 8 PM)',
  'Any Time',
] as const;
/**
 * The website's virtual tour link check, with two fixes: no nested repeat (the website's
 * `([/\w .-]*)*` can hang on a long non-link) and query strings allowed (the website rejects
 * ordinary video links such as youtube.com/watch?v=…, which the backend accepts).
 */
const URL_PATTERN = /^(https?:\/\/)?[\da-z.-]+\.[a-z.]{2,6}([/?#][\w .\-/?=&%#:+~@!$,;]*)?$/i;
export const CONTACT_PREFERENCES = ['Phone', 'Email', 'Any'] as const;

export const DESCRIPTION_MIN = 50;
export const DESCRIPTION_MAX = 1200;

// ---------- Photos ----------

/** The website needs at least one photo and accepts images up to 5 MB each. */
export const MIN_PHOTOS = 1;
export const MAX_PHOTOS = 15;
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
/** Longest side after resizing on the phone; keeps a 12 MP photo well under 5 MB as JPEG */
export const PHOTO_MAX_SIDE = 1920;
export const PHOTO_JPEG_QUALITY = 0.8;

export interface ListingPhoto {
  /** Local file URI of the resized JPEG */
  uri: string;
  width: number;
  height: number;
  /** Bytes, when the file system reports it */
  size: number | null;
  /** Already uploaded with the listing (editing): shown, never sent again */
  remote?: boolean;
}

/**
 * The website's aspect-ratio rule (validateImageRatio): rectangular, not square (within 10 %),
 * and no more extreme than 3:1 or 1:3. Returns the website's message, or "" when fine.
 */
export function photoRatioError(width: number, height: number): string {
  if (!(width > 0) || !(height > 0)) {
    return 'Failed to load image. Please ensure the file is a valid image.';
  }
  const ratio = width / height;
  if (Math.abs(ratio - 1) < 0.1) return 'Image must be rectangular, not square';
  if (ratio > 3 || ratio < 1 / 3) {
    return 'Image aspect ratio is too extreme. Please use rectangular images (between 3:1 and 1:3)';
  }
  return '';
}

/** Size to resize a photo to so its longest side is at most PHOTO_MAX_SIDE (never enlarges). */
export function photoTargetSize(width: number, height: number): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= PHOTO_MAX_SIDE) return { width, height };
  const scale = PHOTO_MAX_SIDE / longest;
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/** How many more photos fit, and which of the picked ones are accepted. */
export function acceptPhotos(
  current: readonly ListingPhoto[],
  picked: readonly ListingPhoto[],
): { accepted: ListingPhoto[]; rejected: { photo: ListingPhoto; reason: string }[] } {
  const accepted: ListingPhoto[] = [];
  const rejected: { photo: ListingPhoto; reason: string }[] = [];
  for (const photo of picked) {
    const ratio = photoRatioError(photo.width, photo.height);
    if (ratio) rejected.push({ photo, reason: ratio });
    else if (photo.size !== null && photo.size > MAX_PHOTO_BYTES) {
      rejected.push({ photo, reason: 'Image is larger than 5 MB' });
    } else if (current.some((item) => item.uri === photo.uri)) {
      rejected.push({ photo, reason: 'This photo is already added' });
    } else if (current.length + accepted.length >= MAX_PHOTOS) {
      rejected.push({ photo, reason: `You can add up to ${MAX_PHOTOS} photos` });
    } else accepted.push(photo);
  }
  return { accepted, rejected };
}

/** Moves a photo one place earlier or later; the first photo is the cover. */
export function movePhoto<T>(photos: readonly T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  if (index < 0 || index >= photos.length || target < 0 || target >= photos.length) {
    return [...photos];
  }
  const next = [...photos];
  [next[index], next[target]] = [next[target]!, next[index]!];
  return next;
}

/** Puts a photo first (the cover). */
export function makeCover<T>(photos: readonly T[], index: number): T[] {
  if (index <= 0 || index >= photos.length) return [...photos];
  return [photos[index]!, ...photos.slice(0, index), ...photos.slice(index + 1)];
}

// ---------- Form ----------

export interface ListingForm {
  // Step 1: basic details
  listingType: string;
  subType: string;
  status: string;
  possession: string;
  occupancy: string;
  noticePeriod: string;
  description: string;
  // Step 2: location and area
  projectName: string;
  builderName: string;
  address: string;
  locality: string;
  city: string;
  pincode: string;
  carpetArea: string;
  builtUpArea: string;
  superBuiltUpArea: string;
  plotArea: string;
  // Step 3: property profile
  bedrooms: string;
  bathrooms: string;
  balconies: string;
  furnished: string;
  floor: string;
  totalFloors: string;
  facing: string;
  ageOfConstruction: string;
  /** PARKING_OPTIONS picked */
  parking: string[];
  totalPrice: string;
  pricePerSqFt: string;
  maintenanceCharges: string;
  bookingAmount: string;
  // Step 4: photos
  photos: ListingPhoto[];
  virtualTour: string;
  // Step 5: amenities and contact
  amenityIds: number[];
  featureIds: number[];
  /** Nearby places with the distance in km the owner typed */
  nearbyBenefits: { id: number; distance: string }[];
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  contactPreference: string;
  preferredTime: string;
  ownershipType: string;
  reraId: string;
  reraState: string;
  additionalNotes: string;
  truthfulDeclaration: boolean;
  dpdpConsent: boolean;
}

export const EMPTY_LISTING: ListingForm = {
  listingType: '',
  subType: '',
  status: '',
  possession: '',
  occupancy: '',
  noticePeriod: '',
  description: '',
  projectName: '',
  builderName: '',
  address: '',
  locality: '',
  city: '',
  pincode: '',
  carpetArea: '',
  builtUpArea: '',
  superBuiltUpArea: '',
  plotArea: '',
  bedrooms: '',
  bathrooms: '',
  balconies: '',
  furnished: '',
  floor: '',
  totalFloors: '',
  facing: '',
  ageOfConstruction: '',
  parking: [],
  totalPrice: '',
  pricePerSqFt: '',
  maintenanceCharges: '',
  bookingAmount: '',
  photos: [],
  virtualTour: '',
  amenityIds: [],
  featureIds: [],
  nearbyBenefits: [],
  contactName: '',
  contactPhone: '',
  contactEmail: '',
  contactPreference: 'Phone',
  preferredTime: '',
  ownershipType: '',
  reraId: '',
  reraState: '',
  additionalNotes: '',
  truthfulDeclaration: false,
  dpdpConsent: false,
};

export const STEP_COUNT = 6;
export type ListingStep = 1 | 2 | 3 | 4 | 5 | 6;

/** Which fields each step owns (step 6 is the review). */
export const STEP_FIELDS: Record<ListingStep, readonly (keyof ListingForm)[]> = {
  1: ['listingType', 'subType', 'status', 'possession', 'occupancy', 'noticePeriod', 'description'],
  2: [
    'projectName',
    'builderName',
    'address',
    'locality',
    'city',
    'pincode',
    'carpetArea',
    'builtUpArea',
    'superBuiltUpArea',
    'plotArea',
  ],
  3: [
    'bedrooms',
    'bathrooms',
    'balconies',
    'furnished',
    'floor',
    'totalFloors',
    'facing',
    'ageOfConstruction',
    'parking',
    'totalPrice',
    'pricePerSqFt',
    'maintenanceCharges',
    'bookingAmount',
  ],
  4: ['photos', 'virtualTour'],
  5: [
    'amenityIds',
    'featureIds',
    'nearbyBenefits',
    'contactName',
    'contactPhone',
    'contactEmail',
    'contactPreference',
    'preferredTime',
    'ownershipType',
    'reraId',
    'reraState',
    'additionalNotes',
    'truthfulDeclaration',
    'dpdpConsent',
  ],
  6: [],
};

/** Which optional fields a property type shows (the website's getFieldVisibility). */
export function fieldVisibility(form: Pick<ListingForm, 'listingType' | 'subType' | 'status'>) {
  const residential = form.listingType === 'Residential';
  const commercial = form.listingType === 'Commercial';
  const status = form.status.toLowerCase();
  const underConstruction =
    status.includes('under') || status.includes('construction') || status.includes('upcoming');
  const readyToMove =
    status.includes('ready') || status.includes('move') || status.includes('possession');
  const plot = form.subType === 'Plot';
  const apartment = form.subType === 'Apartment';
  const villa = form.subType === 'Villa';
  const house = form.subType === 'Independent House';
  const office = form.subType === 'Office';
  const retail = form.subType === 'Retail';
  return {
    // Required when shown, except for studios (website rule)
    possession: underConstruction && residential,
    occupancy: readyToMove && residential,
    noticePeriod: readyToMove && (residential || commercial),
    plotArea: plot || villa || house,
    carpetArea: !plot && (residential || commercial),
    builtUpArea: !plot && (residential || commercial),
    superBuiltUpArea: apartment || office || retail,
    bookingAmount: underConstruction,
    maintenanceCharges: apartment || office || retail,
    pricePerSqFt: !plot,
    floor: !plot,
    totalFloors: !plot,
    facing: residential && (apartment || villa || house),
    ageOfConstruction: readyToMove && !plot,
    parking: !plot,
    bedrooms: residential && !plot,
    bathrooms: !plot && (residential || commercial),
    balconies: residential && (apartment || villa),
    furnished: residential && !plot && readyToMove,
  };
}

const isNumber = (value: string) => /^\d+(\.\d+)?$/.test(value.trim()) && Number(value) > 0;
const isWhole = (value: string) => /^\d+$/.test(value.trim());

/**
 * The whole form with the website's rules. Steps validate their own fields against it
 * (`stepErrors`), so a later step never blocks an earlier one.
 */
export const listingSchema = z
  .object({
    listingType: z.string(),
    subType: z.string(),
    status: z.string(),
    possession: z.string(),
    occupancy: z.string(),
    noticePeriod: z.string(),
    description: z.string(),
    projectName: z.string(),
    builderName: z.string(),
    address: z.string(),
    locality: z.string(),
    city: z.string(),
    pincode: z.string(),
    carpetArea: z.string(),
    builtUpArea: z.string(),
    superBuiltUpArea: z.string(),
    plotArea: z.string(),
    bedrooms: z.string(),
    bathrooms: z.string(),
    balconies: z.string(),
    furnished: z.string(),
    floor: z.string(),
    totalFloors: z.string(),
    facing: z.string(),
    ageOfConstruction: z.string(),
    parking: z.array(z.string()),
    totalPrice: z.string(),
    pricePerSqFt: z.string(),
    maintenanceCharges: z.string(),
    bookingAmount: z.string(),
    photos: z.array(
      z.object({
        uri: z.string(),
        width: z.number(),
        height: z.number(),
        size: z.number().nullable(),
        remote: z.boolean().optional(),
      }),
    ),
    virtualTour: z.string(),
    amenityIds: z.array(z.number()),
    featureIds: z.array(z.number()),
    nearbyBenefits: z.array(z.object({ id: z.number(), distance: z.string() })),
    contactName: z.string(),
    contactPhone: z.string(),
    contactEmail: z.string(),
    contactPreference: z.string(),
    preferredTime: z.string(),
    ownershipType: z.string(),
    reraId: z.string(),
    reraState: z.string(),
    additionalNotes: z.string(),
    truthfulDeclaration: z.boolean(),
    dpdpConsent: z.boolean(),
  })
  .superRefine((form, ctx) => {
    const fail = (path: keyof ListingForm, message: string) =>
      ctx.addIssue({ code: 'custom', path: [path], message });
    const shows = fieldVisibility(form);

    // Step 1
    if (!LISTING_TYPES.includes(form.listingType as ListingType)) {
      fail('listingType', 'Please select listing type');
    }
    const subTypes = SUB_TYPES[form.listingType as ListingType] ?? [];
    if (!subTypes.includes(form.subType)) fail('subType', 'Please select property sub-type');
    if (!STATUSES.some((status) => status.value === form.status)) {
      fail('status', 'Please select property status');
    }
    if (shows.possession && form.subType !== 'Studio' && !form.possession.trim()) {
      fail('possession', 'Possession date is required');
    }
    if (shows.noticePeriod && form.noticePeriod.trim() && !isWhole(form.noticePeriod)) {
      fail('noticePeriod', 'Enter the notice period in days, numbers only');
    }
    const description = form.description.trim().length;
    if (description < DESCRIPTION_MIN || description > DESCRIPTION_MAX) {
      fail('description', 'Description must be between 50 and 1200 characters');
    }

    // Step 2
    if (!form.projectName.trim()) fail('projectName', 'Project/Building name is required');
    if (!form.address.trim()) fail('address', 'Address is required');
    if (!form.locality.trim()) fail('locality', 'Locality is required');
    if (!form.city.trim()) fail('city', 'City is required');
    if (!/^\d{6}$/.test(form.pincode.trim())) fail('pincode', 'PIN code must be 6 digits');
    for (const field of ['carpetArea', 'builtUpArea', 'superBuiltUpArea', 'plotArea'] as const) {
      if (shows[field] && form[field].trim() && !isNumber(form[field])) {
        fail(field, 'Enter the area in sq ft, numbers only');
      }
    }

    // Step 3
    if (shows.bedrooms && !form.bedrooms) fail('bedrooms', 'Number of bedrooms is required');
    if (shows.bathrooms && !form.bathrooms) fail('bathrooms', 'Number of bathrooms is required');
    for (const field of ['floor', 'totalFloors'] as const) {
      if (shows[field] && form[field].trim() && !isWhole(form[field])) {
        fail(field, 'Enter a whole number');
      }
    }
    if (
      shows.floor &&
      isWhole(form.floor) &&
      isWhole(form.totalFloors) &&
      Number(form.floor) > Number(form.totalFloors)
    ) {
      fail('floor', 'Floor can’t be higher than the total floors');
    }
    for (const field of ['pricePerSqFt', 'maintenanceCharges', 'bookingAmount'] as const) {
      if (shows[field] && form[field].trim() && !isNumber(form[field])) {
        fail(field, 'Enter an amount in rupees, numbers only');
      }
    }
    if (form.totalPrice.trim() && !isNumber(form.totalPrice)) {
      fail('totalPrice', 'Enter an amount in rupees, numbers only');
    }

    // Step 4
    if (form.photos.length < MIN_PHOTOS) {
      fail('photos', 'At least one property image is required');
    } else if (form.photos.length > MAX_PHOTOS) {
      fail('photos', `You can add up to ${MAX_PHOTOS} photos`);
    }

    if (form.virtualTour.trim() && !URL_PATTERN.test(form.virtualTour.trim())) {
      fail('virtualTour', 'Please enter a valid URL (e.g., https://example.com)');
    }

    // Step 5
    if (form.nearbyBenefits.some((benefit) => !isNumber(benefit.distance))) {
      fail('nearbyBenefits', 'Enter the distance in km for each nearby place (a positive number)');
    }
    const name = validateLeadName(form.contactName);
    if (name) fail('contactName', form.contactName.trim() ? name : 'Contact name is required');
    if (validateLeadPhone(form.contactPhone)) {
      fail('contactPhone', 'Valid 10-digit phone number required');
    }
    if (validateLeadEmail(form.contactEmail, { required: true })) {
      fail('contactEmail', 'Valid email address required');
    }
    if (!form.truthfulDeclaration) {
      fail('truthfulDeclaration', 'You must confirm the information is truthful');
    }
    if (!form.dpdpConsent) fail('dpdpConsent', 'You must consent to data processing');
  });

/** Errors for one step's fields only (first message per field). Empty object = step is valid. */
export function stepErrors(
  step: ListingStep,
  form: ListingForm,
): Partial<Record<keyof ListingForm, string>> {
  const result = listingSchema.safeParse(form);
  if (result.success) return {};
  const fields = new Set<string>(STEP_FIELDS[step]);
  const errors: Partial<Record<keyof ListingForm, string>> = {};
  for (const issue of result.error.issues) {
    const field = String(issue.path[0]);
    if (fields.has(field) && !errors[field as keyof ListingForm]) {
      errors[field as keyof ListingForm] = issue.message;
    }
  }
  return errors;
}

/** The first step that still has errors, or null when the listing can be submitted. */
export function firstInvalidStep(form: ListingForm): ListingStep | null {
  for (const step of [1, 2, 3, 4, 5] as const) {
    if (Object.keys(stepErrors(step, form)).length) return step;
  }
  return null;
}

/** Changing the property type clears the fields that no longer apply (and their old values). */
export function withTypeChange(form: ListingForm, change: Partial<ListingForm>): ListingForm {
  const next = { ...form, ...change };
  if (change.listingType !== undefined && change.listingType !== form.listingType) {
    next.subType = '';
  }
  const shows = fieldVisibility(next);
  for (const field of Object.keys(shows) as (keyof typeof shows)[]) {
    if (shows[field]) continue;
    if (field === 'parking') next.parking = [];
    else next[field] = '';
  }
  if (next.bedrooms === BEDROOM_RK.value && next.subType !== 'Studio') next.bedrooms = '';
  return next;
}

/** What the owner typed, in Indian units: "₹ 1.25 Cr", "₹ 85 L", "₹ 45,000". */
export function formatRupees(rupees: number): string {
  const trim = (value: number) => String(Number(value.toFixed(2)));
  if (rupees >= 1e7) return `₹ ${trim(rupees / 1e7)} Cr`;
  if (rupees >= 1e5) return `₹ ${trim(rupees / 1e5)} L`;
  return `₹ ${Math.round(rupees).toLocaleString('en-IN')}`;
}

// ---------- Request body ----------

/** The website's generated title: "3 BHK Apartment in Sector 150 Noida", "1200 sq ft Office in …". */
export function listingTitle(form: ListingForm): string {
  const parts: string[] = [];
  if (form.listingType === 'Commercial') {
    if (form.carpetArea) parts.push(`${form.carpetArea} sq ft`);
  } else if (form.bedrooms) {
    parts.push(form.bedrooms === '1RK' ? '1 RK' : `${form.bedrooms} BHK`);
  }
  if (form.subType) parts.push(form.subType);
  if (form.locality.trim()) parts.push(`in ${form.locality.trim()}`);
  if (form.city.trim()) parts.push(form.city.trim());
  return parts.length ? parts.join(' ') : 'Property Listing';
}

const text = (value: string) => value.trim() || null;

/** The website's car parking count: the digits in the chosen options ("No Parking" = 0) */
export function parkingSlots(parking: readonly string[]): number {
  return parking.reduce((sum, option) => sum + (Number(/\d+/.exec(option)?.[0]) || 0), 0);
}

/** Picking a parking option: "No Parking" clears the others and the others clear it */
export function toggleParking(parking: readonly string[], option: string): string[] {
  if (parking.includes(option)) return parking.filter((item) => item !== option);
  if (option === NO_PARKING) return [NO_PARKING];
  return [...parking.filter((item) => item !== NO_PARKING), option];
}
const decimal = (value: string) => (isNumber(value) ? Number(value) : null);
const whole = (value: string) => (isWhole(value) ? Number(value) : null);

/**
 * The JSON part of the website's `POST user/property-listings` (multipart: this + `images[]`),
 * field for field from preparePropertyData. Submitting sets approvalStatus PENDING (moderation).
 */
export function listingPayload(form: ListingForm, cityId: number | null) {
  const residential = form.listingType === 'Residential';
  return {
    listingType: text(form.listingType),
    transaction: TRANSACTION,
    subType: text(form.subType),
    title: listingTitle(form),
    description: text(form.description),
    status: text(form.status),
    possession: text(form.possession),
    occupancy: text(form.occupancy),
    noticePeriod: whole(form.noticePeriod),
    projectName: text(form.projectName),
    builderName: text(form.builderName),
    address: text(form.address),
    locality: text(form.locality),
    city: text(form.city),
    pinCode: text(form.pincode),
    carpetArea: decimal(form.carpetArea),
    builtUpArea: decimal(form.builtUpArea),
    superBuiltUpArea: decimal(form.superBuiltUpArea),
    plotArea: decimal(form.plotArea),
    totalPrice: decimal(form.totalPrice),
    pricePerSqft: decimal(form.pricePerSqFt),
    maintenanceCam: decimal(form.maintenanceCharges),
    bookingAmount: decimal(form.bookingAmount),
    floorNo: whole(form.floor),
    totalFloors: whole(form.totalFloors),
    facing: residential ? text(form.facing) : null,
    unitFacing: residential ? text(form.facing) : null,
    ageOfConstruction: text(form.ageOfConstruction),
    carParkingSlots: form.parking.length ? parkingSlots(form.parking) : null,
    parkingType: form.parking.length ? form.parking.join(' + ') : null,
    bedrooms: residential ? (form.bedrooms === '1RK' ? 1 : whole(form.bedrooms)) : null,
    bathrooms: whole(form.bathrooms),
    balconies: residential ? whole(form.balconies) : null,
    furnishingLevel: text(form.furnished),
    amenityIds: form.amenityIds,
    featureIds: form.featureIds,
    nearbyBenefits: form.nearbyBenefits.map((benefit) => ({
      id: benefit.id,
      distance: Number(benefit.distance),
    })),
    videoUrl: text(form.virtualTour),
    ownershipType: text(form.ownershipType),
    reraId: text(form.reraId),
    reraState: text(form.reraState),
    contactPreference: text(form.contactPreference) ?? 'Phone',
    contactName: text(form.contactName),
    contactPhone: text(form.contactPhone),
    contactEmail: text(form.contactEmail),
    preferredTime: text(form.preferredTime),
    // The website sends the notes as both fields
    additionalNotes: text(form.additionalNotes),
    renovationHistory: text(form.additionalNotes),
    truthfulDeclaration: form.truthfulDeclaration,
    dpdpConsent: form.dpdpConsent,
    cityId,
  };
}
export type ListingPayload = ReturnType<typeof listingPayload>;

// ---------- Editing ----------

const field = (value: string | number | null | undefined) =>
  value === null || value === undefined ? '' : String(value);

/**
 * A saved listing back in the form (Edit on My listings), reading both spellings the backend
 * answers with. Its photos are already uploaded: shown as `remote`, never sent again (the
 * website adds new photos on edit and can't remove saved ones).
 */
export function formFromListing(
  listing: PropertyListing,
  photoUrl: (path: string) => string | null,
): ListingForm {
  const bedrooms = listing.bedrooms;
  const parking = (listing.parkingType ?? listing.parking ?? '')
    .split('+')
    .map((option) => option.trim())
    .filter((option) => (PARKING_OPTIONS as readonly string[]).includes(option));
  return {
    ...EMPTY_LISTING,
    listingType: field(listing.listingType),
    subType: field(listing.subType),
    status: field(listing.status),
    possession: field(listing.possession),
    occupancy: field(listing.occupancy),
    noticePeriod: field(listing.noticePeriod),
    description: field(listing.description),
    projectName: field(listing.projectName),
    builderName: field(listing.builderName),
    address: field(listing.address),
    locality: field(listing.locality).trim(),
    city: field(listing.city),
    pincode: field(listing.pinCode ?? listing.pincode),
    carpetArea: field(listing.carpetArea),
    builtUpArea: field(listing.builtUpArea),
    superBuiltUpArea: field(listing.superBuiltUpArea),
    plotArea: field(listing.plotArea),
    bedrooms: bedrooms === 1 && listing.subType === 'Studio' ? BEDROOM_RK.value : field(bedrooms),
    bathrooms: field(listing.bathrooms),
    balconies: field(listing.balconies),
    furnished: field(listing.furnishingLevel ?? listing.furnished),
    floor: field(listing.floorNo ?? listing.floorNumber),
    totalFloors: field(listing.totalFloors),
    facing: field(listing.facing),
    ageOfConstruction: field(listing.ageOfConstruction),
    parking,
    totalPrice: field(listing.totalPrice),
    pricePerSqFt: field(listing.pricePerSqft),
    maintenanceCharges: field(listing.maintenanceCam ?? listing.maintenanceCharges),
    bookingAmount: field(listing.bookingAmount),
    photos: listing.imageUrls.flatMap((path) => {
      const uri = photoUrl(path);
      return uri ? [{ uri, width: 0, height: 0, size: null, remote: true }] : [];
    }),
    virtualTour: field(listing.videoUrl ?? listing.virtualTour),
    amenityIds: listing.amenityIds,
    featureIds: listing.featureIds,
    nearbyBenefits: listing.nearbyBenefits.flatMap((benefit) =>
      typeof benefit.id === 'number' ? [{ id: benefit.id, distance: field(benefit.distance) }] : [],
    ),
    contactName: field(listing.contactName),
    contactPhone: field(listing.contactPhone),
    contactEmail: field(listing.contactEmail),
    contactPreference: field(listing.contactPreference) || 'Phone',
    preferredTime: field(listing.preferredTime),
    ownershipType: field(listing.ownershipType),
    reraId: field(listing.reraId),
    reraState: field(listing.reraState),
    additionalNotes: field(listing.additionalNotes),
    // The owner confirms these again before sending changes
    truthfulDeclaration: false,
    dpdpConsent: false,
  };
}
