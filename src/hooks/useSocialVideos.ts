import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { VideoReelsProps, VideoViewerProps } from '@/components/ui';
import { INSTAGRAM_URL, SOCIAL_VIDEOS } from '@/config/social';
import { analytics } from '@/lib/analytics';
import { openExternal } from '@/lib/links';

/**
 * The MPF social videos (the website's "Social Feeds from MPF on Instagram") for one screen:
 * props for the VideoReels strip and its VideoViewer, plus the Instagram tile.
 *
 *   const social = useSocialVideos('home');
 *   <VideoReels {...social.reels} />
 *   <VideoViewer {...social.viewer} />
 */
export function useSocialVideos(source: 'home' | 'blog' | 'about' | 'contact') {
  const { t } = useTranslation();
  const [open, setOpen] = useState<number | null>(null);
  const video = open === null ? null : (SOCIAL_VIDEOS[open] ?? null);

  const reels: VideoReelsProps = {
    videos: SOCIAL_VIDEOS,
    label: t('social.videos'),
    onOpen: (index) => {
      const chosen = SOCIAL_VIDEOS[index];
      if (!chosen) return;
      analytics.track({ name: 'video_start', params: { videoId: chosen.id, source } });
      setOpen(index);
    },
    more: {
      label: t('social.follow'),
      hint: t('social.followHint'),
      icon: 'logo-instagram',
      onPress: () => void openExternal(INSTAGRAM_URL),
    },
    testID: `social-${source}`,
  };
  const viewer: VideoViewerProps = { video, onClose: () => setOpen(null) };
  return { title: t('social.title'), reels, viewer };
}
