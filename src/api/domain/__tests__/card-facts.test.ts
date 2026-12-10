import { configurationSummary } from '../card-facts';

describe('configurationSummary (website card line)', () => {
  it.each([
    ['3 BHK-3650 sq.ft, 4 BHK-4300 sq.ft', 'Residential', '3 & 4 BHK Apartments'],
    ['2 BHK , 3 BHK , 4 BHK ', 'Residential', '2 & 4 BHK Apartments'],
    ['4 BHK', 'Residential', '4 BHK Apartments'],
    ['3 BHK, 3 BHK', 'Residential', '3 BHK Apartments'],
    ['4 BHK Villa', 'Residential', '4 BHK Villas'],
    ['3 BHK, 4 BHK', 'Commercial', '3 & 4 BHK Units'],
  ])('%s (%s) → %s', (configuration, type, expected) => {
    expect(configurationSummary(configuration, type)).toBe(expected);
  });

  it('without BHK counts: up to two unit types, as given', () => {
    expect(configurationSummary('Offices, Shops, Food Court', 'Commercial')).toBe('Offices, Shops');
    expect(configurationSummary('Plots', 'Residential')).toBe('Plots');
  });

  it('falls back to the property type, then nothing', () => {
    expect(configurationSummary('', 'Commercial')).toBe('Commercial');
    expect(configurationSummary(null, null)).toBeUndefined();
  });
});
