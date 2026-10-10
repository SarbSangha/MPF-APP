/**
 * GENERATED from GET city/all on 2026-10-10 (see docs/api-inventory.md). Do not edit by hand.
 *
 * TODO(backend #1): replace with a light cities endpoint. city/all is 1.4 MB because every
 * city carries a ~70 KB description, so the app must not call it.
 * Legacy aliases (gurgaon, dwarka) are excluded — see ./cities.ts.
 */
export interface StaticCity {
  slug: string;
  name: string;
  state: string;
  /** Filename under images/cities/ */
  image: string | null;
}

export const STATIC_CITIES: readonly StaticCity[] = [
  { slug: 'agra', name: 'Agra', state: 'Uttar Pradesh', image: 'agra-monument-1782118203975.jpeg' },
  {
    slug: 'bangalore',
    name: 'Bangalore',
    state: 'Karnataka',
    image: '1782882518176_Bangalore.jpg',
  },
  {
    slug: 'bareilly',
    name: 'Bareilly',
    state: 'Uttar Pradesh',
    image: '1782882518420_Bareilly.jpg',
  },
  {
    slug: 'chandigarh',
    name: 'Chandigarh',
    state: 'Punjab',
    image: '1782882518492_Chandigarh.jpg',
  },
  { slug: 'chennai', name: 'Chennai', state: 'Tamil Nadu', image: '1782882518563_Chennai.jpg' },
  { slug: 'dehradun', name: 'Dehradun', state: 'Uttarakhand', image: '1782882978385_Dehradun.png' },
  { slug: 'delhi', name: 'Delhi', state: 'Delhi', image: 'delhi-monument-1787222227775.jpeg' },
  { slug: 'faridabad', name: 'Faridabad', state: 'Haryana', image: '1782882519143_Faridabad.jpg' },
  {
    slug: 'ghaziabad',
    name: 'Ghaziabad',
    state: 'Uttar Pradesh',
    image: 'ghaziabad-monument-1782883723476.jpeg',
  },
  { slug: 'goa', name: 'Goa', state: 'Goa', image: '1782882519178_Goa.jpg' },
  {
    slug: 'greater-noida',
    name: 'Greater Noida',
    state: 'Uttar Pradesh',
    image: '1782882520570_Greater_Noida.jpg',
  },
  { slug: 'gurugram', name: 'Gurugram', state: 'Haryana', image: '1782882520590_Gurugram.jpg' },
  {
    slug: 'hyderabad',
    name: 'Hyderabad',
    state: 'Telangana',
    image: '1782882520846_Hyderabad.jpg',
  },
  {
    slug: 'indore',
    name: 'Indore',
    state: 'Madhya Pradesh',
    image: 'indore-monument-1782883802919.jpeg',
  },
  { slug: 'jaipur', name: 'Jaipur', state: 'Rajasthan', image: '1782882521033_Jaipur.jpg' },
  { slug: 'karnal', name: 'Karnal', state: 'Haryana', image: '1782882978948_Karnal.png' },
  { slug: 'kochi', name: 'Kochi', state: 'Kerala', image: '1782882521462_Kochi.jpg' },
  {
    slug: 'lucknow',
    name: 'Lucknow',
    state: 'Uttar Pradesh',
    image: 'lucknow-monument-1782883814662.jpeg',
  },
  { slug: 'ludhiana', name: 'Ludhiana', state: 'Punjab', image: '1782882521483_Ludhiana.jpg' },
  { slug: 'meerut', name: 'Meerut', state: 'Uttar Pradesh', image: '1782882521566_Meerut.jpg' },
  { slug: 'mohali', name: 'Mohali', state: 'Punjab', image: '1782882521973_Mohali.jpg' },
  { slug: 'mumbai', name: 'Mumbai', state: 'Maharashtra', image: '1782882521988_Mumbai.jpg' },
  { slug: 'noida', name: 'Noida', state: 'Uttar Pradesh', image: '1782882522303_Noida.jpg' },
  {
    slug: 'noida-extension',
    name: 'Noida extension',
    state: 'Uttar Pradesh',
    image: 'noida-extension-monument-1782883838490.jpeg',
  },
  { slug: 'north-goa', name: 'North Goa', state: 'Goa', image: null },
  { slug: 'panipat', name: 'Panipat', state: 'Haryana', image: '1782882522322_Panipat.jpg' },
  { slug: 'pune', name: 'Pune', state: 'Maharashtra', image: 'pune-monument-1782883852392.jpeg' },
  { slug: 'sonipat', name: 'Sonipat', state: 'Haryana', image: '1782882522406_Sonipat.jpg' },
  { slug: 'south-goa', name: 'South Goa', state: 'Goa', image: null },
  {
    slug: 'thiruvananthapuram',
    name: 'Thiruvananthapuram',
    state: 'Kerala',
    image: '1782882522503_thiruvananthapuram.jpg',
  },
  {
    slug: 'vrindavan',
    name: 'Vrindavan',
    state: 'Uttar Pradesh',
    image: '1782882522736_Vrindavan.jpg',
  },
];
