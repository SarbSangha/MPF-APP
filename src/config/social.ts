/**
 * "Social Feeds from MPF on Instagram": the videos the website shows on Home, Blog, About and
 * Contact, copied from its code (they are not in the API).
 * Source: my-property-fact/src/app/(home)/components/_homecomponents/SocialFeedsOfMPF.jsx
 * (SOCIAL_POSTS). Captions are shown exactly as the website has them.
 *
 * Posters are a frame from each video, bundled so the strip costs no video data until a video
 * is tapped (the files are 12–38 MB). After adding or changing a video, regenerate them:
 *   node scripts/generate-social-posters.mjs
 * (it reads the `id` and `file` lines below).
 *
 * TODO(backend #15): serve this list from the app config endpoint, so marketing can change the
 * videos without an app release.
 */

export interface SocialVideo {
  /** Stable id: analytics and the poster's file name (assets/images/social/<id>.webp) */
  id: string;
  caption: string;
  /** Full video URL */
  uri: string;
  /** Bundled poster frame */
  poster: number;
}

export const SOCIAL_VIDEO_BASE_URL = 'https://otherassets.blob.core.windows.net/mpf/social-media/';

const VIDEOS: { id: string; file: string; caption: string; poster: number }[] = [
  {
    id: 'eden',
    file: 'social11.mp4',
    caption:
      'Eden: India’s next lifestyle landmark. Watch the video to discover MORE! 83% Open Greens | 30,000 Sq. Ft. Clubhouse | 24×7 Security | Wave Galleria Market | Sector 62 Connectivity.',
    poster: require('../../assets/images/social/eden.webp'),
  },
  {
    id: 'palm-olympia',
    file: 'V1 40MB .mp4',
    caption:
      'Some assets lose value with time. The right home only grows stronger. Watch the video to discover Palm Olympia - premium lifestyle residences backed by legacy, connectivity, luxury, and long-term value',
    poster: require('../../assets/images/social/palm-olympia.webp'),
  },
  {
    id: 'eternia',
    file: 'social33.mp4',
    caption:
      'Experience the beauty of balanced living at Eternia. Watch the video to explore a lifestyle powered by: Spacious Homes  | 25+ Lifestyle Amenities | 130m Wide Road Access | Green Surroundings ',
    poster: require('../../assets/images/social/eternia.webp'),
  },
  {
    id: 'eternia-residences',
    file: 'social44.mp4',
    caption:
      'Watch the video before the best units are gone. Eternia Residences brings you open spaces, peaceful living, premium interiors, and everyday convenience : all in one iconic address.',
    poster: require('../../assets/images/social/eternia-residences.webp'),
  },
];

/** The website's file names contain spaces ("V1 40MB .mp4"), so they are URL-encoded here */
export const SOCIAL_VIDEOS: readonly SocialVideo[] = VIDEOS.map(({ file, ...video }) => ({
  ...video,
  uri: SOCIAL_VIDEO_BASE_URL + encodeURIComponent(file),
}));

/** MPF on Instagram (the website's header and footer link) */
export const INSTAGRAM_URL = 'https://www.instagram.com/my.property.fact/';
