import website from '../../__fixtures__/website-calculators.json';
import {
  amortisation,
  calculateEligibility,
  calculateEmi,
  effectiveTenureYears,
  EMI_LIMITS,
  formatIndianNumber,
  formatINR,
  formatLakhCrore,
  formatPercent,
  loanAmountForPrice,
  RATE_OPTIONS,
  TENURE_OPTIONS,
  validateEligibility,
  type EligibilityInput,
} from '../calculators';

/**
 * `website-calculators.json` was produced by running the website's own code: `calculateEMI`
 * from emi-calculator/calculator.js and loanMath.js from home-loan-calculator.
 */
describe('EMI: the same results as the website', () => {
  it.each(website.emi)('case %#', ({ input, expected }) => {
    const [principal, annualRate, months] = input as [number, number, number];
    const result = calculateEmi({ principal, annualRate, months })!;
    expect(result.emi.toFixed(2)).toBe(expected.emi);
    expect(result.interest.toFixed(2)).toBe(expected.interestPayable);
    expect(result.total).toBeCloseTo(expected.totalAmountPaid, 6);
  });

  it('has at least five website cases', () => {
    expect(website.emi.length).toBeGreaterThanOrEqual(5);
    expect(website.eligibility.length).toBeGreaterThanOrEqual(5);
  });

  it('needs every input, as the website does', () => {
    expect(calculateEmi({ principal: 0, annualRate: 8.5, months: 240 })).toBeNull();
    expect(calculateEmi({ principal: 5_000_000, annualRate: 0, months: 240 })).toBeNull();
    expect(calculateEmi({ principal: 5_000_000, annualRate: 8.5, months: 0 })).toBeNull();
    expect(calculateEmi({ principal: NaN, annualRate: 8.5, months: 240 })).toBeNull();
  });
});

describe('amortisation summary', () => {
  const input = { principal: 5_000_000, annualRate: 8.5, months: 240 };
  const years = amortisation(input);

  it('has one row per year and repays exactly the loan', () => {
    expect(years).toHaveLength(20);
    expect(years.map((row) => row.year)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
    const principal = years.reduce((sum, row) => sum + row.principal, 0);
    expect(principal).toBeCloseTo(input.principal, 4);
    expect(years.at(-1)!.balance).toBe(0);
  });

  it('interest falls and principal rises over time; total interest matches the EMI result', () => {
    expect(years[0]!.interest).toBeGreaterThan(years[0]!.principal);
    expect(years.at(-1)!.principal).toBeGreaterThan(years.at(-1)!.interest);
    for (let i = 1; i < years.length; i += 1) {
      expect(years[i]!.balance).toBeLessThan(years[i - 1]!.balance);
    }
    const interest = years.reduce((sum, row) => sum + row.interest, 0);
    // Within a rupee per year of the website's total (it rounds the EMI to paise)
    expect(Math.abs(interest - calculateEmi(input)!.interest)).toBeLessThan(20);
  });

  it('handles a part-year tenure and bad input', () => {
    expect(amortisation({ principal: 750_000, annualRate: 10.5, months: 18 })).toHaveLength(2);
    expect(amortisation({ principal: 0, annualRate: 10.5, months: 18 })).toEqual([]);
  });
});

describe('loan eligibility: the same results as the website (loanMath.js)', () => {
  it.each(website.eligibility)('case %#', ({ input, expected }) => {
    const result = calculateEligibility(input as EligibilityInput);
    expect(result.tenureYears).toBe(expected.tenureYears);
    expect(result.requestedTenure).toBe(expected.requestedTenure);
    expect(result.tenureCapped).toBe(expected.tenureCapped);
    expect(result.notEligible).toBe(expected.notEligible);
    for (const key of [
      'interestRate',
      'eligibleAmount',
      'monthlyEmi',
      'totalInterest',
      'totalPayable',
      'principalPercent',
      'interestPercent',
    ] as const) {
      expect(result[key]).toBeCloseTo(expected[key], 6);
    }
  });

  it.each(website.validate)('validation message %#', ({ input, expected }) => {
    expect(validateEligibility(input)).toBe(expected);
  });

  it('caps the tenure at retirement age', () => {
    expect(effectiveTenureYears(30, 45, 'salaried')).toBe(15);
    expect(effectiveTenureYears(30, 45, 'self-employed')).toBe(20);
    expect(effectiveTenureYears(20, 30, 'salaried')).toBe(20);
    expect(effectiveTenureYears(20, 59, 'salaried')).toBe(1);
    expect(effectiveTenureYears(20, '', 'salaried')).toBe(20);
  });

  it('offers the website’s tenure and rate options', () => {
    expect([...TENURE_OPTIONS]).toEqual(website.tenure);
    expect([...RATE_OPTIONS]).toEqual(website.rates);
  });
});

describe('formatting', () => {
  it.each(website.format)('formatINR(%s) matches the website', (value, expected) => {
    expect(formatINR(value as number)).toBe(expected);
  });

  it.each(website.percent)('formatPercent(%s) matches the website', (value, expected) => {
    expect(formatPercent(value as number)).toBe(expected);
  });

  it('groups digits the Indian way', () => {
    expect(formatIndianNumber(0)).toBe('0');
    expect(formatIndianNumber(999)).toBe('999');
    expect(formatIndianNumber(1000)).toBe('1,000');
    expect(formatIndianNumber(125000)).toBe('1,25,000');
    expect(formatIndianNumber(12345678)).toBe('1,23,45,678');
    expect(formatIndianNumber(43391.16, 2)).toBe('43,391.16');
    expect(formatIndianNumber(-125000)).toBe('-1,25,000');
    expect(formatINR(null)).toBe('₹ —');
  });

  it('shortens to lakh and crore', () => {
    expect(formatLakhCrore(12_500_000)).toBe('₹ 1.25 Cr');
    expect(formatLakhCrore(10_000_000)).toBe('₹ 1 Cr');
    expect(formatLakhCrore(8_500_000)).toBe('₹ 85 L');
    expect(formatLakhCrore(150_000)).toBe('₹ 1.5 L');
    expect(formatLakhCrore(45_000)).toBe('₹ 45,000');
  });
});

describe('prefill from a project price', () => {
  it('starts at 80 % of the price, on the slider’s step and inside its range', () => {
    expect(loanAmountForPrice(18_800_000)).toBe(15_050_000);
    expect(loanAmountForPrice(5_000_000)).toBe(4_000_000);
    expect(loanAmountForPrice(570_000_000)).toBe(EMI_LIMITS.principal.max);
    expect(loanAmountForPrice(50_000)).toBe(EMI_LIMITS.principal.min);
  });

  it('has no prefill for "Price on Request"', () => {
    expect(loanAmountForPrice(null)).toBeNull();
    expect(loanAmountForPrice(0)).toBeNull();
    expect(loanAmountForPrice(undefined)).toBeNull();
  });
});
