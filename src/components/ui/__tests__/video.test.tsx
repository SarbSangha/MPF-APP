import { act, fireEvent, renderWithProviders, screen } from '@/test-utils/render';

import { VideoReels } from '../VideoReels';
import { VideoViewer } from '../VideoViewer';

interface MockPlayer {
  status: string;
  play: jest.Mock;
  replaceAsync: jest.Mock;
}
const { mockPlayer } = jest.requireMock<{
  mockPlayer: { status: string; last: MockPlayer | null };
}>('expo-video');

const videos = [
  { id: 'eden', caption: 'Eden: India’s next lifestyle landmark.', poster: 1 },
  { id: 'eternia', caption: 'Experience the beauty of balanced living at Eternia.', poster: 2 },
];

beforeEach(() => {
  mockPlayer.status = 'loading';
  mockPlayer.last = null;
});

describe('VideoReels', () => {
  it('reads each card by its caption and opens the one tapped', () => {
    const onOpen = jest.fn();
    renderWithProviders(<VideoReels videos={videos} onOpen={onOpen} label="MPF videos" />);
    expect(screen.getByLabelText('MPF videos')).toBeOnTheScreen();
    fireEvent.press(screen.getByRole('button', { name: videos[1]!.caption }));
    expect(onOpen).toHaveBeenCalledWith(1);
  });

  it('shows the optional last tile as a link', () => {
    const onPress = jest.fn();
    renderWithProviders(
      <VideoReels
        videos={videos}
        onOpen={jest.fn()}
        label="MPF videos"
        more={{
          label: 'Follow on Instagram',
          hint: 'Opens MPF’s Instagram page',
          icon: 'logo-instagram',
          onPress,
        }}
      />,
    );
    fireEvent.press(screen.getByRole('link', { name: 'Follow on Instagram' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe('VideoViewer', () => {
  const video = { uri: 'https://example.com/eden.mp4', caption: 'Eden reel' };

  it('creates no player while closed', () => {
    renderWithProviders(<VideoViewer video={null} onClose={jest.fn()} />);
    expect(screen.queryByTestId('video-player')).toBeNull();
    expect(mockPlayer.last).toBeNull();
  });

  it('plays the chosen video on a loop, with its caption and a loading indicator', () => {
    renderWithProviders(<VideoViewer video={video} onClose={jest.fn()} />);
    expect(screen.getByTestId('video-player')).toBeOnTheScreen();
    expect(screen.getByText('Eden reel')).toBeOnTheScreen();
    expect(screen.getByLabelText('Loading video')).toBeOnTheScreen();
    expect(mockPlayer.last?.play).toHaveBeenCalled();
    expect(mockPlayer.last).toMatchObject({ loop: true, source: video.uri });
  });

  it('closes from its close button', () => {
    const onClose = jest.fn();
    renderWithProviders(<VideoViewer video={video} onClose={onClose} />);
    fireEvent.press(screen.getByRole('button', { name: 'Close video' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('explains a failed load and retries it', async () => {
    mockPlayer.status = 'error';
    renderWithProviders(<VideoViewer video={video} onClose={jest.fn()} />);
    expect(
      screen.getByText('The video couldn’t load. Check your connection and try again.'),
    ).toBeOnTheScreen();
    const player = mockPlayer.last!;
    player.play.mockClear();
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    });
    expect(player.replaceAsync).toHaveBeenCalledWith(video.uri);
    expect(player.play).toHaveBeenCalled();
  });
});
