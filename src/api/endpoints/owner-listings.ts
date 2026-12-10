import { api } from '../client';
import {
  propertyListingResponseSchema,
  propertyListingsResponseSchema,
} from '../schemas/property-listing';

/** GET public/properties: every approved owner / broker listing (~100 KB for 155; no paging) */
export const getOwnerListings = (signal?: AbortSignal) =>
  api.get('public/properties', { schema: propertyListingsResponseSchema, signal });

/** GET public/properties/{id}: one approved listing, every field */
export const getOwnerListing = (id: string, signal?: AbortSignal) =>
  api.get(`public/properties/${encodeURIComponent(id)}`, {
    schema: propertyListingResponseSchema,
    signal,
  });
