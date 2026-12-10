import { StyleSheet } from 'react-native';

import { fireEvent, renderWithProviders, screen } from '@/test-utils/render';
import { darkColors, lightColors } from '@/theme';

import { RichText } from '../RichText';

jest.mock('@/lib/links', () => ({ openLink: jest.fn() }));
const { openLink } = jest.requireMock<{ openLink: jest.Mock }>('@/lib/links');

const LONG = `<h2>Living in Noida</h2>${'<p>Noida is a planned city with wide roads and metro links. </p>'.repeat(12)}<ul><li>Metro</li><li>Expressway</li></ul>`;

describe('RichText', () => {
  it('renders headings, paragraphs, lists and marks with design-system text', () => {
    renderWithProviders(
      <RichText html='<h3 style="font-size:30px">Highlights</h3><p>Close to <strong>metro</strong></p><ul><li>Parks</li></ul>' />,
    );
    expect(screen.getByRole('header', { name: 'Highlights' })).toBeOnTheScreen();
    expect(screen.getByText('metro')).toBeOnTheScreen();
    expect(screen.getByText('Parks')).toBeOnTheScreen();
    // CMS inline styles are ignored
    expect(StyleSheet.flatten(screen.getByText('Highlights').props.style).fontSize).toBe(16);
  });

  it('opens links through the app link handler', () => {
    renderWithProviders(
      <RichText html='<p>See <a href="https://mypropertyfact.in/flats-in-noida">flats in Noida</a></p>' />,
    );
    fireEvent.press(screen.getByRole('link', { name: 'flats in Noida' }));
    expect(openLink).toHaveBeenCalledWith('https://mypropertyfact.in/flats-in-noida');
  });

  it('accepts a custom link handler', () => {
    const onLinkPress = jest.fn();
    renderWithProviders(<RichText html='<a href="tel:+911">Call</a>' onLinkPress={onLinkPress} />);
    fireEvent.press(screen.getByRole('link', { name: 'Call' }));
    expect(onLinkPress).toHaveBeenCalledWith('tel:+911');
  });

  it('collapses long content to a preview and expands on Read more', () => {
    renderWithProviders(<RichText html={LONG} collapsedLines={4} testID="guide" />);
    expect(screen.getByTestId('guide-preview')).toHaveProp('numberOfLines', 4);
    // Not parsed until expanded
    expect(screen.queryByRole('header')).toBeNull();

    fireEvent.press(screen.getByRole('button', { name: 'Read more' }));
    expect(screen.getByRole('header', { name: 'Living in Noida' })).toBeOnTheScreen();
    expect(screen.getByText('Expressway')).toBeOnTheScreen();

    fireEvent.press(screen.getByRole('button', { name: 'Show less' }));
    expect(screen.queryByRole('header')).toBeNull();
  });

  it('shows short content in full without a toggle', () => {
    renderWithProviders(<RichText html="<p>Short.</p>" collapsedLines={4} />);
    expect(screen.getByText('Short.')).toBeOnTheScreen();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('renders tables and nothing for empty HTML', () => {
    const { rerender } = renderWithProviders(
      <RichText html="<table><tr><th>Sector</th><th>Price</th></tr><tr><td>150</td><td>₹2 Cr</td></tr></table>" />,
    );
    expect(screen.getByText('Sector')).toBeOnTheScreen();
    expect(screen.getByText('₹2 Cr')).toBeOnTheScreen();

    rerender(<RichText html="<p>&nbsp;</p>" testID="empty" />);
    expect(screen.queryByTestId('empty')).toBeNull();
  });

  it('uses theme colours in dark mode', () => {
    renderWithProviders(<RichText html="<p>Dark <a href='https://x.com'>link</a></p>" />, {
      scheme: 'dark',
    });
    expect(StyleSheet.flatten(screen.getByText(/Dark/).props.style).color).toBe(darkColors.text);
    expect(StyleSheet.flatten(screen.getByText('link').props.style).color).toBe(darkColors.primary);
    expect(darkColors.text).not.toBe(lightColors.text);
  });

  it('articles (reading): headings, bold text and bullets in brand green, like the website blog', () => {
    const html =
      '<h2>Why Noida</h2><p>Close to <strong>the metro</strong> and parks</p><ul><li>Expressway</li></ul>';
    const colorOf = (text: string | RegExp) =>
      StyleSheet.flatten(screen.getByText(text).props.style).color;
    for (const [scheme, colors] of [
      ['light', lightColors],
      ['dark', darkColors],
    ] as const) {
      const view = renderWithProviders(<RichText html={html} variant="reading" />, { scheme });
      expect(colorOf('Why Noida')).toBe(colors.primary);
      expect(colorOf('the metro')).toBe(colors.primary);
      expect(colorOf(/and parks/)).toBe(colors.text);
      expect(colorOf('•')).toBe(colors.primary);
      view.unmount();
    }
    // Elsewhere (project descriptions) bold text stays in the text colour
    renderWithProviders(<RichText html={html} />);
    expect(colorOf('the metro')).toBeUndefined();
    expect(colorOf('Why Noida')).toBe(lightColors.text);
  });
});
