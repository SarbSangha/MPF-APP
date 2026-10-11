/**
 * English strings: the source language. Every other locale must have the same keys
 * (enforced by the `Translation` type in ./hi.ts and the i18n tests).
 *
 * Keys are grouped by feature. Add strings here first, then translate.
 */
export const en = {
  common: {
    appName: 'My Property Fact',
    retry: 'Try again',
    cancel: 'Cancel',
    close: 'Close',
    loading: 'Loading…',
    comingSoon: 'Coming in Sprint {{sprint}}',
    readMore: 'Read more',
    showLess: 'Show less',
  },
  errors: {
    network: 'No internet connection. Check your connection and try again.',
    timeout: 'This is taking too long. Please try again.',
    server: 'Something went wrong on our side. Please try again in a moment.',
    notFound: 'We couldn’t find this page.',
    unexpected: 'Something went wrong. Please try again.',
  },
  price: {
    onRequest: 'Price on Request',
  },
  listing: {
    titles: {
      all: 'All projects',
      residential: 'Residential projects',
      commercial: 'Commercial projects',
      newLaunches: 'New launches',
      plots: 'Plots & land',
    },
    count_one: '{{count}} project',
    count_other: '{{count}} projects',
    counting: 'Finding projects…',
    inCity: 'in {{city}}',
    sort: 'Sort',
    sortTitle: 'Sort by',
    filters: 'Filters',
    filtersActive: 'Filters, {{count}} active',
    clearAll: 'Clear all',
    showResults_one: 'Show {{count}} project',
    showResults_other: 'Show {{count}} projects',
    showResultsPending: 'Show projects',
    sections: {
      type: 'Property type',
      city: 'City',
      budget: 'Budget',
      bhk: 'Configuration',
      commercial: 'Commercial type',
      status: 'Status',
    },
    emptyTitle: 'No projects match',
    emptyMessage: 'Try fewer filters or another city.',
    clearFilters: 'Clear filters',
    end_one: 'That’s the only project',
    end_other: 'That’s all {{count}} projects',
    backToTop: 'Back to top',
    offline: 'You’re offline — showing saved results',
    removeFilter: 'Remove filter {{label}}',
  },
  home: {
    chooseCity: 'Choose city',
    allCities: 'All cities',
    cityButton: 'City: {{city}}. Change city',
    cityPickerTitle: 'Choose your city',
    citySearch: 'Search city',
    noCityMatch: 'No city matches “{{query}}”',
    notifications: 'Notifications',
    searchBar: 'Search project, builder, locality or city',
    viewAll: 'View all',
    viewAllLabel: 'View all {{section}}',
    quickLinks: {
      buy: 'Buy',
      newLaunch: 'New Launch',
      commercial: 'Commercial',
      plots: 'Plots / Land',
      all: 'All Projects',
    },
    sections: {
      featured: 'Featured new launches',
      featuredIn: 'New launches in {{city}}',
      topPicks: 'Top picks',
      developers: 'Top developers',
      testimonials: 'What our clients say',
    },
    expert: {
      title: 'Talk to a property expert',
      message: 'Free advice on projects, prices and site visits.',
      call: 'Call',
      whatsapp: 'WhatsApp',
      enquire: 'Enquire',
      whatsappText: 'Hi, I would like to know more about properties on My Property Fact.',
    },
  },
  search: {
    placeholder: 'Search project, builder, locality or city',
    seeAll: 'See all results for “{{query}}”',
    seeAllCount_one: '{{count}} project',
    seeAllCount_other: '{{count}} projects',
    recent: 'Recent searches',
    clearRecent: 'Clear all',
    removeRecent: 'Remove {{term}} from recent searches',
    popularCities: 'Popular cities',
    groups: {
      project: 'Projects',
      builder: 'Builders',
      locality: 'Localities',
      city: 'Cities',
    },
    noResultsTitle: 'No matches for “{{query}}”',
    noResultsMessage: 'Try a project name, builder, locality or city.',
    loading: 'Searching',
  },
  tabs: {
    home: 'Home',
    search: 'Search',
    saved: 'Saved',
    postProperty: 'Post Property',
    /** Visible tab label; fits 360 dp phones. Screen readers hear postProperty. */
    postPropertyShort: 'Post',
    profile: 'Profile',
  },
  /** Placeholder screens (Sprint 0 shell): title + what will be built */
  screens: {
    home: {
      title: 'My Property Fact',
      subtitle: 'Verified projects across India',
      summary: 'Search, featured new launches, top developers and cities.',
    },
    search: {
      title: 'Search',
      summary: 'Find projects by name, builder, locality or city, with filters and sort.',
    },
    saved: { title: 'Saved', summary: 'Projects and searches you save, synced to your account.' },
    postProperty: {
      title: 'Post Property',
      summary: 'List your property for free: details, location, price and photos.',
    },
    profile: {
      title: 'Profile',
      summary: 'Login with OTP, your enquiries, listings and settings.',
    },
    project: {
      title: 'Project',
      summary: 'Photos, price, RERA, floor plans, amenities, location, builder and FAQs.',
    },
    builder: { title: 'Builder', summary: 'About the developer and all their projects.' },
    city: { title: 'City', summary: 'Projects, localities and market overview for the city.' },
    listing: { title: 'Projects', summary: 'Projects for this city and property type.' },
    projects: { title: 'Projects', summary: 'All projects in this category, with filters.' },
    blog: { title: 'Articles & News', summary: 'Market news, guides and project updates.' },
    blogPost: { title: 'Article', summary: 'The full article with related projects.' },
    enquiry: {
      title: 'Enquire',
      summary: 'Request a callback, site visit, brochure or quotation.',
    },
    login: { title: 'Login', summary: 'Sign in with your mobile number and a one-time password.' },
    about: { title: 'About us', summary: 'Who we are and what we do.' },
    careers: { title: 'Join our team', summary: 'Open roles and how to apply.' },
    contact: { title: 'Contact us', summary: 'Call, email, WhatsApp or visit us.' },
    privacy: { title: 'Privacy policy', summary: 'How we collect and use your data.' },
    settings: { title: 'Settings', summary: 'Appearance, notifications, language and legal.' },
    notifications: { title: 'Notifications', summary: 'Enquiry updates, new launches and alerts.' },
    deleteAccount: {
      title: 'Delete account',
      summary: 'Permanently delete your account and personal data.',
    },
    notFound: { title: 'Page not found', summary: 'This link doesn’t open anything in the app.' },
  },
} as const;

/** Same shape as English with any string values, so other locales can differ in wording. */
type DeepStrings<T> = { [K in keyof T]: T[K] extends string ? string : DeepStrings<T[K]> };
export type Translation = DeepStrings<typeof en>;
