/**
 * The website's "Find your dream property in the city you are searching in" strip on Home:
 * the same 22 cities in the same order, each with its line-drawn landmark icon
 * (website `src/app/(home)/components/home/dream-project/DreamPropertySection.jsx`, icons
 * `public/static/icon/icons-NN (1).png`, copied to `assets/images/cities/{slug}.png`).
 *
 * TODO(backend #15): serve the list from an app config endpoint, so marketing can change it
 * without an app release.
 */
export interface DreamCity {
  /** App city slug (`/city/{slug}`); every one is in STATIC_CITIES (a test checks) */
  slug: string;
  name: string;
  icon: number;
}

export const DREAM_CITIES: readonly DreamCity[] = [
  { slug: 'bareilly', name: 'Bareilly', icon: require('../../assets/images/cities/bareilly.png') },
  {
    slug: 'chandigarh',
    name: 'Chandigarh',
    icon: require('../../assets/images/cities/chandigarh.png'),
  },
  { slug: 'chennai', name: 'Chennai', icon: require('../../assets/images/cities/chennai.png') },
  { slug: 'dehradun', name: 'Dehradun', icon: require('../../assets/images/cities/dehradun.png') },
  {
    slug: 'faridabad',
    name: 'Faridabad',
    icon: require('../../assets/images/cities/faridabad.png'),
  },
  { slug: 'goa', name: 'Goa', icon: require('../../assets/images/cities/goa.png') },
  {
    slug: 'greater-noida',
    name: 'Greater Noida',
    icon: require('../../assets/images/cities/greater-noida.png'),
  },
  { slug: 'gurugram', name: 'Gurugram', icon: require('../../assets/images/cities/gurugram.png') },
  {
    slug: 'hyderabad',
    name: 'Hyderabad',
    icon: require('../../assets/images/cities/hyderabad.png'),
  },
  { slug: 'indore', name: 'Indore', icon: require('../../assets/images/cities/indore.png') },
  { slug: 'karnal', name: 'Karnal', icon: require('../../assets/images/cities/karnal.png') },
  { slug: 'kochi', name: 'Kochi', icon: require('../../assets/images/cities/kochi.png') },
  { slug: 'lucknow', name: 'Lucknow', icon: require('../../assets/images/cities/lucknow.png') },
  { slug: 'ludhiana', name: 'Ludhiana', icon: require('../../assets/images/cities/ludhiana.png') },
  { slug: 'meerut', name: 'Meerut', icon: require('../../assets/images/cities/meerut.png') },
  { slug: 'mohali', name: 'Mohali', icon: require('../../assets/images/cities/mohali.png') },
  {
    slug: 'noida-extension',
    name: 'Noida Extension',
    icon: require('../../assets/images/cities/noida-extension.png'),
  },
  { slug: 'panipat', name: 'Panipat', icon: require('../../assets/images/cities/panipat.png') },
  { slug: 'pune', name: 'Pune', icon: require('../../assets/images/cities/pune.png') },
  { slug: 'sonipat', name: 'Sonipat', icon: require('../../assets/images/cities/sonipat.png') },
  {
    slug: 'thiruvananthapuram',
    name: 'Thiruvananthapuram',
    icon: require('../../assets/images/cities/thiruvananthapuram.png'),
  },
  {
    slug: 'vrindavan',
    name: 'Vrindavan',
    icon: require('../../assets/images/cities/vrindavan.png'),
  },
];
