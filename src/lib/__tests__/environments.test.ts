import eas from '../../../eas.json';

const PROD_API = 'https://apis.mypropertyfact.in/api/v1/';
const PROD_IMAGES = 'https://apis.mypropertyfact.in/api/v1/get/images/';

type Profile = { env?: Record<string, string> };
const profiles = Object.entries(eas.build as Record<string, Profile>).filter(
  ([name]) => name !== 'base',
);

describe('every build reads the same data source as the website', () => {
  it.each(profiles)('EAS profile "%s" uses the production API and image base', (_name, profile) => {
    expect(profile.env?.EXPO_PUBLIC_API_URL).toBe(PROD_API);
    expect(profile.env?.EXPO_PUBLIC_IMAGE_URL).toBe(PROD_IMAGES);
  });

  it('images always come from {API}get/images/ (blog, project, builder, amenity, city…)', () => {
    for (const [, profile] of profiles) {
      expect(profile.env?.EXPO_PUBLIC_IMAGE_URL).toBe(
        `${profile.env?.EXPO_PUBLIC_API_URL}get/images/`,
      );
    }
  });
});
