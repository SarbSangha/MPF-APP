import { cleanCityDescription } from '../city-content';

describe('cleanCityDescription (website sanitizeCityDescriptionHtml)', () => {
  it('removes repeated guide titles and keeps the rest', () => {
    const html =
      '<p><strong>Property in Noida: Your Complete Guide</strong></p><h2>About Noida</h2><h3 style="x">Property in Noida 2026</h3><h2>Why invest</h2><p>Text</p>';
    expect(cleanCityDescription(html, 'Noida')).toBe('<h2>Why invest</h2><p>Text</p>');
  });

  it('removes "About …" headings for other names and keeps ordinary first paragraphs', () => {
    expect(cleanCityDescription('<h1>About Gurgaon</h1><p>Gurugram is…</p>', 'Gurugram')).toBe(
      '<p>Gurugram is…</p>',
    );
    expect(cleanCityDescription('<p>Noida is planned.</p>', 'Noida')).toBe(
      '<p>Noida is planned.</p>',
    );
  });

  it('handles empty input', () => {
    expect(cleanCityDescription(null)).toBe('');
    expect(cleanCityDescription('')).toBe('');
  });
});
