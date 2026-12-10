import type { IconName } from '@/components/ui';

import { FEATURES } from './features';
import { POPULAR_CITY_SLUGS } from './popular-cities';

/**
 * The Menu tab ("All categories", after 99acres' menu): sections down the left, each with groups
 * of tiles. Only what My Property Fact has: new projects to buy (no rent, PG or lease), the
 * listing filters the website offers (domain/listing.ts), cities, tools, articles, videos and the
 * reader's own activity. Every tile opens an existing app screen. Labels are i18n keys under
 * `menu.*`; city tiles use the city's name.
 */
export type MenuItemKey =
  | 'postProperty'
  | 'myListings'
  | 'ownerResidential'
  | 'ownerCommercial'
  | 'shorts'
  | 'apartments'
  | 'villas'
  | 'plots'
  | 'bhk2'
  | 'bhk3'
  | 'bhk4'
  | 'newLaunch'
  | 'underConstruction'
  | 'readyToMove'
  | 'ultraLuxury'
  | 'allCommercial'
  | 'office'
  | 'shops'
  | 'showroom'
  | 'foodCourt'
  | 'kiosk'
  | 'restaurant'
  | 'scoPlots'
  | 'allProjects'
  | 'locateScore'
  | 'emi'
  | 'eligibility'
  | 'articles'
  | 'developers'
  | 'saved'
  | 'enquiries'
  | 'profile'
  | 'ownerDashboard'
  | 'ownerLeads'
  | 'contact'
  | 'settings'
  | 'about'
  | 'careers'
  | 'privacy';

export type MenuGroupKey =
  | 'posting'
  | 'byOwners'
  | 'videos'
  | 'propertyTypes'
  | 'byStatus'
  | 'commercialTypes'
  | 'popularCities'
  | 'allCities'
  | 'cityMatches'
  | 'tools'
  | 'articles'
  | 'discover'
  | 'activity'
  | 'support';

export type MenuSectionKey =
  'post' | 'residential' | 'commercial' | 'cities' | 'insights' | 'account';

export interface MenuItem {
  /** i18n key under menu.items, or a city slug for city tiles */
  key: MenuItemKey | `city:${string}`;
  icon: IconName;
  href: string;
}

export interface MenuGroup {
  key: MenuGroupKey;
  items: MenuItem[];
}

export interface MenuSection {
  key: MenuSectionKey;
  icon: IconName;
  activeIcon: IconName;
  /** "FREE" on the rail, like the Home header's Post Property pill */
  free?: boolean;
  groups: MenuGroup[];
}

const residential = (query: string) => `/projects/residential?${query}`;
const commercial = (config: string) => `/projects/commercial?config=${config}`;

/** The menu for this build: sections whose feature is off are left out */
export function menuSections(features = FEATURES): MenuSection[] {
  const sections: (MenuSection | false)[] = [
    features.postProperty && {
      key: 'post',
      icon: 'add-circle-outline',
      activeIcon: 'add-circle',
      free: true,
      groups: [
        {
          key: 'posting',
          items: [
            { key: 'postProperty', icon: 'add-circle-outline', href: '/post-listing' },
            { key: 'myListings', icon: 'list-outline', href: '/post-property' },
          ],
        },
      ],
    },
    {
      key: 'residential',
      icon: 'home-outline',
      activeIcon: 'home',
      groups: [
        { key: 'videos', items: [{ key: 'shorts', icon: 'play-circle-outline', href: '/shorts' }] },
        {
          key: 'byOwners',
          items: [
            { key: 'ownerResidential', icon: 'key-outline', href: '/properties?type=Residential' },
          ],
        },
        {
          key: 'propertyTypes',
          items: [
            { key: 'apartments', icon: 'business-outline', href: '/projects/residential' },
            { key: 'villas', icon: 'home-outline', href: residential('bhk=villa') },
            { key: 'plots', icon: 'map-outline', href: residential('bhk=plots') },
            { key: 'bhk2', icon: 'bed-outline', href: residential('bhk=2-bhk') },
            { key: 'bhk3', icon: 'bed-outline', href: residential('bhk=3-bhk') },
            { key: 'bhk4', icon: 'bed-outline', href: residential('bhk=4-bhk') },
          ],
        },
        {
          key: 'byStatus',
          items: [
            { key: 'newLaunch', icon: 'sparkles-outline', href: residential('status=new') },
            {
              key: 'underConstruction',
              icon: 'construct-outline',
              href: residential('status=under-construction'),
            },
            { key: 'readyToMove', icon: 'key-outline', href: residential('status=ready') },
            {
              key: 'ultraLuxury',
              icon: 'diamond-outline',
              href: residential('status=ultra-luxury'),
            },
          ],
        },
      ],
    },
    {
      key: 'commercial',
      icon: 'storefront-outline',
      activeIcon: 'storefront',
      groups: [
        {
          key: 'commercialTypes',
          items: [
            { key: 'allCommercial', icon: 'grid-outline', href: '/projects/commercial' },
            { key: 'office', icon: 'briefcase-outline', href: commercial('office') },
            { key: 'shops', icon: 'storefront-outline', href: commercial('shops') },
            { key: 'showroom', icon: 'pricetags-outline', href: commercial('showroom') },
            { key: 'foodCourt', icon: 'fast-food-outline', href: commercial('food-court') },
            { key: 'kiosk', icon: 'cube-outline', href: commercial('kiosk') },
            { key: 'restaurant', icon: 'restaurant-outline', href: commercial('restaurant') },
            { key: 'scoPlots', icon: 'map-outline', href: commercial('sco-plots') },
          ],
        },
        {
          key: 'byOwners',
          items: [
            { key: 'ownerCommercial', icon: 'key-outline', href: '/properties?type=Commercial' },
          ],
        },
      ],
    },
    {
      key: 'cities',
      icon: 'location-outline',
      activeIcon: 'location',
      groups: [
        {
          key: 'popularCities',
          items: POPULAR_CITY_SLUGS.map((slug) => ({
            key: `city:${slug}` as const,
            icon: 'location-outline' as const,
            href: `/city/${slug}`,
          })),
        },
      ],
    },
    {
      key: 'insights',
      icon: 'stats-chart-outline',
      activeIcon: 'stats-chart',
      groups: [
        {
          key: 'tools',
          items: [
            { key: 'locateScore', icon: 'locate-outline', href: '/locate-score' },
            { key: 'emi', icon: 'calculator-outline', href: '/calculator' },
            { key: 'eligibility', icon: 'cash-outline', href: '/calculator?tab=eligibility' },
          ],
        },
        {
          key: 'articles',
          items: [{ key: 'articles', icon: 'newspaper-outline', href: '/blog' }],
        },
        {
          key: 'discover',
          items: [
            { key: 'developers', icon: 'ribbon-outline', href: '/builders' },
            { key: 'allProjects', icon: 'albums-outline', href: '/projects/all' },
          ],
        },
      ],
    },
    {
      key: 'account',
      icon: 'person-circle-outline',
      activeIcon: 'person-circle',
      groups: [
        {
          key: 'activity',
          items: [
            { key: 'saved', icon: 'heart-outline', href: '/saved' },
            { key: 'enquiries', icon: 'call-outline', href: '/my-enquiries' },
          ],
        },
        {
          key: 'support',
          items: [
            ...(features.accounts
              ? [{ key: 'profile' as const, icon: 'person-outline' as const, href: '/account' }]
              : []),
            ...(features.postProperty
              ? [
                  {
                    key: 'ownerDashboard' as const,
                    icon: 'grid-outline' as const,
                    href: '/post-property',
                  },
                  { key: 'ownerLeads' as const, icon: 'people-outline' as const, href: '/leads' },
                ]
              : []),
            { key: 'contact', icon: 'headset-outline', href: '/contact' },
            { key: 'settings', icon: 'settings-outline', href: '/settings' },
            { key: 'about', icon: 'information-circle-outline', href: '/about' },
            { key: 'careers', icon: 'people-outline', href: '/careers' },
            { key: 'privacy', icon: 'shield-checkmark-outline', href: '/privacy' },
          ],
        },
      ],
    },
  ];
  return sections.filter((section): section is MenuSection => Boolean(section));
}
