import { findCity } from '@/api/domain/cities';

import { DREAM_CITIES } from '../dream-cities';

describe('DREAM_CITIES (the website’s city strip on Home)', () => {
  it('has the website’s 22 cities in its order, each with an app city page and an icon', () => {
    expect(DREAM_CITIES.map((city) => city.name)).toEqual([
      'Bareilly',
      'Chandigarh',
      'Chennai',
      'Dehradun',
      'Faridabad',
      'Goa',
      'Greater Noida',
      'Gurugram',
      'Hyderabad',
      'Indore',
      'Karnal',
      'Kochi',
      'Lucknow',
      'Ludhiana',
      'Meerut',
      'Mohali',
      'Noida Extension',
      'Panipat',
      'Pune',
      'Sonipat',
      'Thiruvananthapuram',
      'Vrindavan',
    ]);
    for (const city of DREAM_CITIES) {
      expect(findCity(city.slug)?.slug).toBe(city.slug);
      expect(city.icon).toBeDefined();
    }
  });
});
