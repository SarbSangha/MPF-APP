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

/**
 * The website footer's social links, in its order (my-property-fact/src/app/(home)/components/
 * footer/NewFooterDesign.jsx). `icon` is an Ionicons name.
 */
export const SOCIAL_LINKS = [
  {
    key: 'facebook',
    label: 'Facebook',
    icon: 'logo-facebook',
    url: 'https://www.facebook.com/mypropertyfact1/',
  },
  { key: 'x', label: 'X', icon: 'logo-x', url: 'https://x.com/my_propertyfact' },
  { key: 'instagram', label: 'Instagram', icon: 'logo-instagram', url: INSTAGRAM_URL },
  {
    key: 'linkedin',
    label: 'LinkedIn',
    icon: 'logo-linkedin',
    url: 'https://www.linkedin.com/company/my-property-fact/',
  },
  {
    key: 'youtube',
    label: 'YouTube',
    icon: 'logo-youtube',
    url: 'https://www.youtube.com/@my.propertyfact/',
  },
] as const;

/**
 * The website's Vastu reels strip ("Drag, scroll, or use arrows to browse reels"): Instagram
 * reels with no video file, so the app shows the website's thumbnail and opens the reel on
 * Instagram. Source: my-property-fact/src/app/(home)/components/home/vaastu-strip/
 * VaastuStripSection.jsx (MEDIA_CARDS). Titles exactly as the website has them; the website's
 * two `signal-…_002/_003.jpeg` thumbnails are `.jpg` files on disk, bundled here as such.
 *
 * TODO(backend #15): serve with SOCIAL_VIDEOS from the app config endpoint; with an MP4 for each
 * reel the app could play them like the other shorts.
 */
export interface InstagramReel {
  /** Instagram reel id (instagram.com/reel/<id>/) */
  id: string;
  title: string;
  thumbnail: number;
}

export const VASTU_REELS: readonly InstagramReel[] = [
  {
    id: 'DaXEro5gddT',
    title: 'EAST-FACING GHAR NAHI... TOH?',
    thumbnail: require('../../assets/images/social/vastu-DaXEro5gddT.jpg'),
  },
  {
    id: 'DaFC1n1grCs',
    title: 'AMBANI HOUSE KA SABSE POWERFUL VASTU',
    thumbnail: require('../../assets/images/social/vastu-DaFC1n1grCs.jpg'),
  },
  {
    id: 'DZy2IFyk2Mp',
    title: 'MULANK 1, 2 AUR 5 DHYAN DE!',
    thumbnail: require('../../assets/images/social/vastu-DZy2IFyk2Mp.jpg'),
  },
  {
    id: 'DZg62TblKL-',
    title: 'BUSINESS GROWTH SECRET TIPS',
    thumbnail: require('../../assets/images/social/vastu-DZg62TblKL-.jpg'),
  },
  {
    id: 'DZOyVGPiaPw',
    title: 'AMBANI HOUSE KA SABSE POWERFUL VASTU',
    thumbnail: require('../../assets/images/social/vastu-DZOyVGPiaPw.jpg'),
  },
  {
    id: 'DY9kSk2THeq',
    title: 'AAPKI KAI PROBLEMS KA EK SIMPLE SOLUTION!',
    thumbnail: require('../../assets/images/social/vastu-DY9kSk2THeq.jpg'),
  },
];

export const instagramReelUrl = (id: string) => `https://www.instagram.com/reel/${id}/`;

/** One Shorts feed: the playable MPF videos first, then the Vastu reels (open on Instagram) */
export type Short =
  | { kind: 'video'; id: string; caption: string; uri: string; poster: number }
  | { kind: 'instagram'; id: string; caption: string; url: string; poster: number };

export const SHORTS: readonly Short[] = [
  ...SOCIAL_VIDEOS.map((video): Short => ({ kind: 'video', ...video })),
  ...VASTU_REELS.map((reel): Short => ({
    kind: 'instagram',
    id: reel.id,
    caption: reel.title,
    url: instagramReelUrl(reel.id),
    poster: reel.thumbnail,
  })),
];
