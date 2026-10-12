import { Image as ExpoImage } from 'expo-image';

import { renderWithProviders, screen } from '@/test-utils/render';

import { Image } from '../Image';

describe('Image', () => {
  it('keys remote photos by URL so a recycled list cell never shows the previous photo', () => {
    renderWithProviders(<Image uri="https://example.test/a.jpg" alt="Tower" />);
    expect(screen.UNSAFE_getByType(ExpoImage).props.recyclingKey).toBe(
      'https://example.test/a.jpg',
    );
  });

  it('shows the fallback and no image view when the API sent no file', () => {
    renderWithProviders(<Image uri={null} alt="Tower" />);
    expect(screen.UNSAFE_queryByType(ExpoImage)).toBeNull();
    expect(screen.getByLabelText('Tower')).toBeTruthy();
  });
});
