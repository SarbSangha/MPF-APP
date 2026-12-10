import { z } from 'zod';

import { bool, list, num, text } from './common';

/**
 * Owner / broker listings (the website's "Post a Property"): the backend's PropertyListing.
 * The same shape answers `GET user/property-listings` (the owner's own, with approvalStatus) and
 * the public `GET public/properties[/{id}]` (approved ones; the list rows carry fewer fields).
 * Field names vary between answers (pinCode / pincode, floorNo / floorNumber, maintenanceCam /
 * maintenanceCharges, furnishingLevel / furnished, parkingType / parking, videoUrl /
 * virtualTour), so both spellings are read. Numbers sometimes arrive as strings.
 */
const numeric = z
  .union([z.number(), z.string()])
  .nullish()
  .transform((value) => {
    if (value === null || value === undefined || value === '') return null;
    const parsed = typeof value === 'number' ? value : Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  });

export const nearbyBenefitSchema = z.object({
  id: num,
  benefitName: text,
  benefitIcon: text,
  distance: numeric,
});

export const LISTING_APPROVAL_STATUSES = [
  'DRAFT',
  'PENDING',
  'APPROVED',
  'REJECTED',
  'REQUIRES_CHANGES',
] as const;
export type ListingApprovalStatus = (typeof LISTING_APPROVAL_STATUSES)[number];

export const propertyListingSchema = z.object({
  id: z.union([z.number(), z.string()]).transform(String),
  listingType: text,
  transaction: text,
  subType: text,
  title: text,
  description: text,
  status: text,
  possession: text,
  occupancy: text,
  noticePeriod: numeric,
  projectName: text,
  builderName: text,
  builderId: numeric,
  address: text,
  locality: text,
  city: text,
  cityId: numeric,
  pinCode: text,
  pincode: text,
  carpetArea: numeric,
  builtUpArea: numeric,
  superBuiltUpArea: numeric,
  plotArea: numeric,
  totalPrice: numeric,
  pricePerSqft: numeric,
  maintenanceCam: numeric,
  maintenanceCharges: numeric,
  bookingAmount: numeric,
  floorNo: numeric,
  floorNumber: numeric,
  totalFloors: numeric,
  facing: text,
  ageOfConstruction: text,
  bedrooms: numeric,
  bathrooms: numeric,
  balconies: numeric,
  parkingType: text,
  parking: text,
  furnishingLevel: text,
  furnished: text,
  amenityIds: list(z.number()),
  amenityNames: list(z.string()),
  featureIds: list(z.number()),
  featureNames: list(z.string()),
  nearbyBenefits: list(nearbyBenefitSchema),
  imageUrls: list(z.string()),
  videoUrl: text,
  virtualTour: text,
  ownershipType: text,
  reraId: text,
  reraState: text,
  contactName: text,
  contactPhone: text,
  contactEmail: text,
  contactPreference: text,
  preferredTime: text,
  additionalNotes: text,
  truthfulDeclaration: bool,
  dpdpConsent: bool,
  approvalStatus: text,
  rejectionReason: text,
  listerType: text,
  createdAt: text,
  updatedAt: text,
  approvedAt: text,
});
export type PropertyListing = z.output<typeof propertyListingSchema>;

/** GET public/properties, GET user/property-listings[/status/{status}] */
export const propertyListingsResponseSchema = z.object({
  success: bool,
  count: num,
  properties: list(propertyListingSchema),
});

/** GET public/properties/{id}, GET user/property-listings/{id}, and the create / update answer */
export const propertyListingResponseSchema = z.object({
  success: bool,
  message: text,
  property: propertyListingSchema,
});
