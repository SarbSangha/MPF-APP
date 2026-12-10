import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { INSTAGRAM_URL, SOCIAL_LINKS, SOCIAL_VIDEO_BASE_URL, SOCIAL_VIDEOS } from '../social';

const root = join(__dirname, '../../..');

describe('SOCIAL_VIDEOS', () => {
  it('has the website’s four videos, each with a unique id and a caption', () => {
    expect(SOCIAL_VIDEOS).toHaveLength(4);
    expect(new Set(SOCIAL_VIDEOS.map((video) => video.id)).size).toBe(SOCIAL_VIDEOS.length);
    for (const video of SOCIAL_VIDEOS) expect(video.caption.trim()).not.toBe('');
  });

  it('encodes file names into valid URLs (the website has "V1 40MB .mp4")', () => {
    for (const video of SOCIAL_VIDEOS) {
      expect(video.uri.startsWith(SOCIAL_VIDEO_BASE_URL)).toBe(true);
      expect(video.uri).not.toMatch(/\s/);
      expect(video.uri).toMatch(/\.mp4$/);
    }
    expect(SOCIAL_VIDEOS.map((video) => video.uri)).toContain(
      `${SOCIAL_VIDEO_BASE_URL}V1%2040MB%20.mp4`,
    );
  });

  it('has a bundled poster for every video', () => {
    for (const video of SOCIAL_VIDEOS) {
      expect(existsSync(join(root, `assets/images/social/${video.id}.webp`))).toBe(true);
    }
  });

  it('is fully readable by scripts/generate-social-posters.mjs', () => {
    // Same pattern as the script: a video it can't read would never get a new poster
    const source = readFileSync(join(root, 'src/config/social.ts'), 'utf8');
    const ids = [...source.matchAll(/id: '([^']+)',\s*file: '([^']+)'/g)].map(([, id]) => id);
    expect(ids).toEqual(SOCIAL_VIDEOS.map((video) => video.id));
  });

  it('links MPF’s Instagram over https', () => {
    expect(INSTAGRAM_URL).toBe('https://www.instagram.com/my.property.fact/');
  });
});

describe('SOCIAL_LINKS (the website footer)', () => {
  it('lists the five networks in the website’s order, each an https URL', () => {
    expect(SOCIAL_LINKS.map((link) => link.key)).toEqual([
      'facebook',
      'x',
      'instagram',
      'linkedin',
      'youtube',
    ]);
    for (const link of SOCIAL_LINKS) expect(link.url).toMatch(/^https:\/\//);
  });
});
