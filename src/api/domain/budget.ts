/**
 * Budget buckets, matching the website (app/_global_components/projectFilterUtils.js).
 * `apiValue` is what get-projects-in-parts accepts for `budget`: the website's labels,
 * asterisk included. All five verified against the API on 2026-10-10.
 */
export const BUDGETS = [
  { key: 'under-50l', label: 'Under 50 L', apiValue: 'Under 50 Lakhs*' },
  { key: 'up-to-1cr', label: 'Up to 1 Cr', apiValue: 'Up to 1Cr*' },
  { key: '1-3cr', label: '1 – 3 Cr', apiValue: '1-3 Cr*' },
  { key: '3-5cr', label: '3 – 5 Cr', apiValue: '3-5 Cr*' },
  { key: 'above-5cr', label: 'Above 5 Cr', apiValue: 'Above 5 Cr*' },
] as const;

export type BudgetKey = (typeof BUDGETS)[number]['key'];

export function budgetApiValue(key: BudgetKey): string {
  const budget = BUDGETS.find((item) => item.key === key);
  if (!budget) throw new Error(`Unknown budget ${key}`);
  return budget.apiValue;
}
