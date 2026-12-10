import { SHORTS, SOCIAL_VIDEOS, VASTU_REELS } from '@/config/social';
import { analytics } from '@/lib/analytics';
import { openExternal } from '@/lib/links';
import { act, fireEvent, renderWithProviders, screen } from '@/test-utils/render';

import { ShortsScreen } from '../ShortsScreen';

/** Leaves the tab: runs the screen's focus-effect cleanup, as switching tabs does */
let mockBlur: (() => void) | undefined;
jest.mock('expo-router', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  return {
    useFocusEffect: (effect: () => (() => void) | undefined) =>
      React.useEffect(() => {
        const cleanup = effect();
        mockBlur = cleanup;
        return cleanup;
      }, [effect]),
  };
});
jest.mock('@/lib/links', () => ({ openExternal: jest.fn(() => Promise.resolve(true)) }));

const { mockPlayer } = jest.requireMock<{ mockPlayer: { status: string; last: unknown } }>(
  'expo-video',
);

function renderShorts(startId?: string) {
  renderWithProviders(<ShortsScreen startId={startId} />);
  // The feed lays out pages at the screen's measured height
  fireEvent(screen.getByTestId('shorts-screen'), 'layout', {
    nativeEvent: { layout: { width: 400, height: 800, x: 0, y: 0 } },
  });
}

beforeEach(() => {
  mockPlayer.status = 'readyToPlay';
  (openExternal as jest.Mock).mockClear();
});

describe('ShortsScreen', () => {
  it('one list: the MPF videos, then the Vastu reels', () => {
    expect(SHORTS.map((short) => short.id)).toEqual([
      ...SOCIAL_VIDEOS.map((video) => video.id),
      ...VASTU_REELS.map((reel) => reel.id),
    ]);
  });

  it('opens at the chosen short; only that short gets a player, which is tracked', () => {
    const track = jest.spyOn(analytics, 'track');
    const second = SOCIAL_VIDEOS[1]!;
    renderShorts(second.id);
    expect(screen.getByText(`2 / ${SHORTS.length}`)).toBeOnTheScreen();
    expect(screen.getAllByTestId('short-player')).toHaveLength(1);
    expect(track).toHaveBeenCalledWith({
      name: 'video_start',
      params: { videoId: second.id, source: 'shorts' },
    });
    track.mockRestore();
  });

  it('sound and play/pause controls are labelled', () => {
    renderShorts(SOCIAL_VIDEOS[0]!.id);
    fireEvent.press(screen.getByRole('button', { name: 'Sound off' }));
    expect(screen.getByRole('button', { name: 'Sound on' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Play' })).toBeOnTheScreen();
  });

  it('a Vastu reel has no player and opens on Instagram', () => {
    const reel = VASTU_REELS[0]!;
    renderShorts(reel.id);
    expect(screen.queryByTestId('short-player')).toBeNull();
    fireEvent.press(screen.getAllByRole('button', { name: 'Watch on Instagram' })[0]!);
    expect(openExternal).toHaveBeenCalledWith(`https://www.instagram.com/reel/${reel.id}/`);
  });

  it('an unknown start opens at the first short', () => {
    renderShorts('nope');
    expect(screen.getByText(`1 / ${SHORTS.length}`)).toBeOnTheScreen();
  });

  it('switching to another tab stops the video (no player while the tab is hidden)', () => {
    renderShorts(SOCIAL_VIDEOS[0]!.id);
    expect(screen.getAllByTestId('short-player')).toHaveLength(1);
    act(() => mockBlur?.());
    expect(screen.queryByTestId('short-player')).toBeNull();
  });
});
