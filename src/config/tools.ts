import type { IconName } from '@/components/ui/Icon';

export type ToolKey = 'emi' | 'eligibility' | 'locate-score';

/**
 * The website's tools (header "Tools": EMI calculator, Home loan calculator, Locate Score), in one
 * list for the Tools screen, the Home section and the quick link. Text is in i18n `tools.<key>`.
 */
export const TOOLS: readonly { key: ToolKey; icon: IconName; path: string }[] = [
  { key: 'locate-score', icon: 'locate-outline', path: '/locate-score' },
  { key: 'emi', icon: 'calculator-outline', path: '/calculator' },
  { key: 'eligibility', icon: 'wallet-outline', path: '/calculator?tab=eligibility' },
];
