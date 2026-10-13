/**
 * The website's two calculators, with the same maths:
 *  - EMI: (home)/emi-calculator/calculator.js `calculateEMI`
 *  - Loan eligibility: (home)/home-loan-calculator/loanMath.js
 *
 * Tests compare against values produced by running the website's code
 * (src/api/__fixtures__/website-calculators.json).
 */

// ---------- Indian number formatting ----------

/** "12,50,000": Indian digit grouping (the website's toLocaleString('en-IN')). */
export function formatIndianNumber(value: number, decimals = 0): string {
  if (!Number.isFinite(value)) return '—';
  const [whole = '0', fraction] = Math.abs(value).toFixed(decimals).split('.');
  const lastThree = whole.slice(-3);
  const rest = whole.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  const grouped = rest ? `${rest},${lastThree}` : lastThree;
  return `${value < 0 ? '-' : ''}${grouped}${fraction ? `.${fraction}` : ''}`;
}

/** "₹ 12,50,000" (the website's formatINR: rounded to whole rupees). */
export function formatINR(value: number | null | undefined): string {
  if (value == null || Number.isNaN(Number(value))) return '₹ —';
  return `₹ ${formatIndianNumber(Math.round(Number(value)))}`;
}

/** "₹ 1.25 Cr", "₹ 85 L", "₹ 45,000": a short form for sliders and summaries. */
export function formatLakhCrore(rupees: number): string {
  const trim = (value: number) => String(Number(value.toFixed(2)));
  if (rupees >= 1e7) return `₹ ${trim(rupees / 1e7)} Cr`;
  if (rupees >= 1e5) return `₹ ${trim(rupees / 1e5)} L`;
  return `₹ ${formatIndianNumber(Math.round(rupees))}`;
}

/** "8%" / "8.5%" (the website's formatPercent). */
export function formatPercent(value: number): string {
  if (Number.isNaN(Number(value))) return '—';
  return `${value % 1 === 0 ? value.toFixed(0) : value.toFixed(1)}%`;
}

// ---------- EMI ----------

export interface EmiInput {
  /** Loan amount in rupees */
  principal: number;
  /** Annual interest rate, per cent */
  annualRate: number;
  /** Loan tenure in months (the website's input is months) */
  months: number;
}

export interface EmiResult {
  /** Monthly EMI, rounded to paise */
  emi: number;
  /** Total interest payable */
  interest: number;
  /** Total amount paid (principal + interest) */
  total: number;
}

/** The app's slider ranges; typed values can go outside them, as on the website. */
export const EMI_LIMITS = {
  principal: { min: 100_000, max: 100_000_000, step: 50_000, initial: 5_000_000 },
  annualRate: { min: 5, max: 20, step: 0.05, initial: 8.5 },
  years: { min: 1, max: 30, step: 1, initial: 20 },
} as const;

/**
 * The website's EMI: P·r·(1+r)^n / ((1+r)^n − 1) with r = annual rate / 12. Like the website,
 * the EMI is rounded to 2 decimals first, and interest and total are computed from the rounded
 * EMI. Null when any input is missing or zero (the website asks to "fill in all the fields").
 */
export function calculateEmi({ principal, annualRate, months }: EmiInput): EmiResult | null {
  if (!(principal > 0) || !(annualRate > 0) || !(months > 0)) return null;
  const monthlyRate = annualRate / 100 / 12;
  const growth = Math.pow(1 + monthlyRate, months);
  const emi = Number(((principal * monthlyRate * growth) / (growth - 1)).toFixed(2));
  if (!Number.isFinite(emi)) return null;
  return {
    emi,
    interest: Number((emi * months - principal).toFixed(2)),
    total: emi * months,
  };
}

export interface AmortisationYear {
  year: number;
  /** Principal repaid during the year */
  principal: number;
  /** Interest paid during the year */
  interest: number;
  /** Loan still owed at the end of the year */
  balance: number;
}

/**
 * Year-by-year split of the same loan (an app addition: the website shows only the totals).
 * Standard reducing-balance schedule on the rounded EMI; the last payment clears the balance.
 */
export function amortisation(input: EmiInput): AmortisationYear[] {
  const result = calculateEmi(input);
  if (!result) return [];
  const monthlyRate = input.annualRate / 100 / 12;
  const years: AmortisationYear[] = [];
  let balance = input.principal;
  const months = Math.round(input.months);
  for (let month = 1; month <= months; month += 1) {
    const interest = balance * monthlyRate;
    const principal = month === months ? balance : Math.min(balance, result.emi - interest);
    balance = Math.max(0, balance - principal);
    const index = Math.ceil(month / 12) - 1;
    const year = (years[index] ??= { year: index + 1, principal: 0, interest: 0, balance: 0 });
    year.principal += principal;
    year.interest += interest;
    year.balance = balance;
  }
  return years;
}

// ---------- Loan eligibility (loanMath.js) ----------

export type EmploymentType = 'salaried' | 'self-employed';

/** Share of income a lender lets EMIs take */
const FOIR: Record<EmploymentType, number> = { salaried: 0.5, 'self-employed': 0.45 };
const RETIREMENT_AGE: Record<EmploymentType, number> = { salaried: 60, 'self-employed': 65 };

export const TENURE_OPTIONS = [5, 10, 15, 20, 25, 30] as const;
export const RATE_OPTIONS = [6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10, 10.5, 11, 11.5, 12] as const;

export interface EligibilityInput {
  monthlyIncome: number | string;
  existingEmi: number | string;
  tenureYears: number | string;
  interestRate: number | string;
  employmentType: EmploymentType;
  age: number | string;
}

export interface EligibilityResult {
  interestRate: number;
  /** After the retirement-age cap */
  tenureYears: number;
  requestedTenure: number;
  tenureCapped: boolean;
  eligibleAmount: number;
  monthlyEmi: number;
  totalInterest: number;
  totalPayable: number;
  principalPercent: number;
  interestPercent: number;
  notEligible: boolean;
}

function toNumber(value: number | string): number {
  const parsed = parseFloat(String(value).replace(/,/g, ''));
  return Number.isFinite(parsed) ? parsed : 0;
}

const requestedTenureYears = (years: number | string) =>
  Math.max(1, Math.min(30, toNumber(years) || 20));

/** The tenure a lender would allow: not past retirement (60 salaried, 65 self-employed). */
export function effectiveTenureYears(
  requestedYears: number | string,
  age: number | string,
  employmentType: EmploymentType,
): number {
  const requested = requestedTenureYears(requestedYears);
  const currentAge = toNumber(age);
  if (!currentAge) return requested;
  const retireAt = RETIREMENT_AGE[employmentType] ?? RETIREMENT_AGE.salaried;
  return Math.max(1, Math.min(requested, retireAt - currentAge, 30));
}

function loanFromEmi(emi: number, monthlyRate: number, months: number): number {
  if (emi <= 0 || months <= 0) return 0;
  if (monthlyRate <= 0) return emi * months;
  const factor = Math.pow(1 + monthlyRate, months);
  return emi * ((factor - 1) / (monthlyRate * factor));
}

/** How much can be borrowed: (income × FOIR − existing EMIs) turned back into a loan amount. */
export function calculateEligibility(input: EligibilityInput): EligibilityResult {
  const income = toNumber(input.monthlyIncome);
  const emiOut = Math.max(0, toNumber(input.existingEmi));
  const rate = toNumber(input.interestRate);
  const requestedTenure = requestedTenureYears(input.tenureYears);
  const years = effectiveTenureYears(input.tenureYears, input.age, input.employmentType);
  const foir = FOIR[input.employmentType] ?? FOIR.salaried;
  const eligibleEmi = income * foir - emiOut;
  const monthlyRate = rate / 12 / 100;
  const months = years * 12;
  const base = {
    interestRate: rate,
    tenureYears: years,
    requestedTenure,
    tenureCapped: years < requestedTenure,
  };

  if (income <= 0 || rate <= 0 || months <= 0 || eligibleEmi <= 0) {
    return {
      ...base,
      eligibleAmount: 0,
      monthlyEmi: 0,
      totalInterest: 0,
      totalPayable: 0,
      principalPercent: 0,
      interestPercent: 0,
      notEligible: eligibleEmi <= 0 && income > 0,
    };
  }

  const loanAmount = loanFromEmi(eligibleEmi, monthlyRate, months);
  const totalPayable = eligibleEmi * months;
  const totalInterest = Math.max(0, totalPayable - loanAmount);
  const principalPercent = totalPayable > 0 ? (loanAmount / totalPayable) * 100 : 0;
  return {
    ...base,
    eligibleAmount: loanAmount,
    monthlyEmi: eligibleEmi,
    totalInterest,
    totalPayable,
    principalPercent,
    interestPercent: 100 - principalPercent,
    notEligible: false,
  };
}

/** The website's input checks, with its messages. "" when the inputs are fine. */
export function validateEligibility(
  input: Pick<EligibilityInput, 'monthlyIncome' | 'interestRate' | 'age' | 'existingEmi'>,
): string {
  const income = toNumber(input.monthlyIncome);
  const rate = toNumber(input.interestRate);
  const currentAge = toNumber(input.age);
  const emiOut = toNumber(input.existingEmi);
  if (!income || income < 1000) return 'Enter a valid monthly income of at least ₹1,000.';
  if (emiOut < 0) return 'Existing EMI cannot be negative.';
  if (emiOut >= income) return 'Existing EMI should be less than your monthly income.';
  if (!rate || rate < 1 || rate > 24) return 'Enter an interest rate between 1% and 24%.';
  if (!currentAge || currentAge < 18 || currentAge > 70) {
    return 'Enter your age between 18 and 70 years.';
  }
  return '';
}

// ---------- Project price → loan amount ----------

/**
 * A starting loan amount for a project: 80 % of its price (a common loan-to-value; the user can
 * change it), rounded to the slider's step and kept inside its range. Null when the price is
 * not a number ("Price on Request").
 */
export function loanAmountForPrice(priceRupees: number | null | undefined): number | null {
  if (!priceRupees || !(priceRupees > 0)) return null;
  const { min, max, step } = EMI_LIMITS.principal;
  const amount = Math.round((priceRupees * 0.8) / step) * step;
  return Math.max(min, Math.min(max, amount));
}
