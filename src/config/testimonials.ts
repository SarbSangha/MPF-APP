/**
 * The website Home's "My Client's Stories": the website stopped showing `testimonial/get-active`
 * and now hard-codes these nine stories, each with a heading and a 5-star rating. Copied exactly
 * (my-property-fact/src/app/(home)/components/home/testimonials/TestimonialSection.jsx,
 * STATIC_TESTIMONIALS).
 *
 * TODO(backend #15): serve from the app config endpoint (or put the heading, city and rating in
 * `testimonial/get-active`), so marketing can change them without an app release.
 */
export interface ClientStory {
  id: string;
  clientName: string;
  clientLocation: string;
  projectName: string;
  storyHeading: string;
  testimonialText: string;
}

/** Every story on the website is shown with five stars */
export const CLIENT_STORY_RATING = 5;

export const CLIENT_STORIES: readonly ClientStory[] = [
  {
    id: 'rahul-sharma',
    clientName: 'Rahul Sharma',
    clientLocation: 'Noida',
    projectName: '3C Lotus 300',
    storyHeading: 'Confident Home Purchase Guidance',
    testimonialText:
      'Provided step-by-step guidance from builder verification to RERA checks. Best real estate advisory for first-time buyers.',
  },
  {
    id: 'vikram-malhotra',
    clientName: 'Vikram Malhotra',
    clientLocation: 'Gurgaon',
    projectName: 'DLF One Midtown',
    storyHeading: 'High-ROI Property Investment Insights',
    testimonialText:
      'Their insights and price trend analysis helped me identify high-appreciation properties in Noida and Gurgaon.',
  },
  {
    id: 'priya-ankit-verma',
    clientName: 'Priya & Ankit Verma',
    clientLocation: 'Gurgaon',
    projectName: 'Emaar Gurgaon Greens',
    storyHeading: 'Dream Home Found Within Budget',
    testimonialText:
      'They helped us find our dream 3BHK home in Gurgaon through project filtering and builder checks.',
  },
  {
    id: 'rajesh-nair',
    clientName: 'Rajesh Nair',
    clientLocation: 'Dubai',
    projectName: 'Ace Acreville',
    storyHeading: 'Easy Remote Investment Process',
    testimonialText:
      'As an NRI, MyPropertyFact made remote property investment easy with RERA verification, project research, and legal documentation.',
  },
  {
    id: 'sanjay-mehta',
    clientName: 'Sanjay Mehta',
    clientLocation: 'Mumbai',
    projectName: 'AJOD One',
    storyHeading: 'Informed Commercial Property Decision',
    testimonialText:
      'Detailed analysis of commercial projects, rental yields, and builder credibility. Best for out-of-city investors.',
  },
  {
    id: 'sunita-devi',
    clientName: 'Sunita Devi',
    clientLocation: 'Faridabad',
    projectName: 'ACE Hanei',
    storyHeading: 'Affordable, RERA-Verified Housing Solutions',
    testimonialText:
      'MyPropertyFact showed us RERA-verified affordable housing projects, helping us save with PMAY subsidy. Best for affordable homes.',
  },
  {
    id: 'neha-gupta',
    clientName: 'Neha Gupta',
    clientLocation: 'Noida',
    projectName: 'Aastha Greens',
    storyHeading: 'Informed, High-Yield Investment Choices',
    testimonialText:
      'Their consultation helped me make informed real estate investments in Noida with strong rental yield potential.',
  },
  {
    id: 'iyer-couple',
    clientName: 'Mr. & Mrs. Iyer',
    clientLocation: 'Chennai',
    projectName: 'Hiranandani Anchorage',
    storyHeading: 'Stress-Free, Clear Property Purchase',
    testimonialText:
      'Guided us to ready-to-move and legally clear properties. Stress-free process for senior buyers seeking safety and peace.',
  },
  {
    id: 'deepak-singhania',
    clientName: 'Deepak Singhania',
    clientLocation: 'Delhi',
    projectName: 'Ace Aquacasa',
    storyHeading: 'Expanded Portfolio with Expert Insights',
    testimonialText:
      'With perfect market analysis and builder verification, they helped me grow my real estate portfolio with high-value investments.',
  },
];
