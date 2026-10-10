import { env } from '@/lib/env';

/**
 * Every API image lives under {IMAGE_URL}{folder}/… (verified 2026-10-10).
 * Filenames may already be absolute URLs or website-relative paths; those are resolved as-is.
 */
export type ImageRef =
  | { type: 'project'; projectSlug: string; file: string | null | undefined }
  | { type: 'builder'; builderSlug: string; file: string | null | undefined }
  | { type: 'blog'; file: string | null | undefined }
  | { type: 'city'; file: string | null | undefined }
  | { type: 'amenity'; file: string | null | undefined }
  | { type: 'nearby-benefit'; file: string | null | undefined }
  | { type: 'owner-listing'; listingId: number; file: string | null | undefined };

export interface ImageOptions {
  /** Display width in dp. Used once the API can resize (see RESIZE_SUPPORTED). */
  width?: number;
}

/**
 * The API ignores ?w= today and always returns the full file (~72 KB per thumbnail).
 * Adding a width now would only split the cache across identical files, so it is off.
 * TODO(backend #9): enable once the API or an image CDN resizes, and set the param name.
 */
const RESIZE_SUPPORTED = false;

/**
 * Cache policy for every <Image>. The API sends `Cache-Control: no-store`, but expo-image's
 * native caches (Glide / SDWebImage) key by URL and ignore HTTP cache headers, so images are
 * still kept in memory and on disk. See docs/api-inventory.md → Images.
 */
export const IMAGE_CACHE_POLICY = 'memory-disk' as const;

const enc = encodeURIComponent;

function pathFor(ref: ImageRef, file: string): string {
  switch (ref.type) {
    case 'project':
      return `properties/${enc(ref.projectSlug)}/${enc(file)}`;
    case 'builder':
      return `builders/${enc(ref.builderSlug)}/${enc(file)}`;
    case 'blog':
      return `blog/${enc(file)}`;
    case 'city':
      return `cities/${enc(file)}`;
    case 'amenity':
      return `amenity/${enc(file)}`;
    case 'nearby-benefit':
      return `nearby-benefit/${enc(file)}`;
    case 'owner-listing':
      return `property-listings/${ref.listingId}/${enc(file)}`;
  }
}

/** Full image URL, or null when the API sent no filename. */
export function imageUrl(ref: ImageRef, options: ImageOptions = {}): string | null {
  const file = ref.file?.trim();
  if (!file) return null;

  if (/^https?:\/\//i.test(file)) return file;
  // Website-local static files (e.g. "/static/no_image.png") are served by the website.
  if (file.startsWith('/')) return `${env.webUrl}${file}`;

  const url = `${env.imageUrl}${pathFor(ref, file)}`;
  if (RESIZE_SUPPORTED && options.width) {
    return `${url}?w=${Math.round(options.width)}`;
  }
  return url;
}
