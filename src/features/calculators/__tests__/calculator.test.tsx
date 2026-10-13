import website from '@/api/__fixtures__/website-calculators.json';
import { formatIndianNumber, formatINR } from '@/api/domain/calculators';
import { analytics } from '@/lib/analytics';
import { mapIncomingLink } from '@/lib/deep-links';
import { fireEvent, renderWithProviders, screen } from '@/test-utils/render';

import { CalculatorScreen } from '../CalculatorScreen';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true },
}));

const type = (id: string, value: string) => {
  fireEvent(screen.getByTestId(id), 'focus');
  fireEvent.changeText(screen.getByTestId(id), value);
};

describe('EMI calculator', () => {
  it('starts with a worked example and shows EMI, interest, total and the yearly split', () => {
    renderWithProviders(<CalculatorScreen />);
    // ₹ 50 L at 8.5 % for 240 months: the website's result
    const [, expected] = [website.emi[0]!.input, website.emi[0]!.expected];
    expect(screen.getByTestId('calc-emi-value')).toHaveTextContent(
      `₹ ${formatIndianNumber(Number(expected.emi), 2)}`,
    );
    expect(screen.getByTestId('calc-interest-value')).toHaveTextContent(
      formatINR(Number(expected.interestPayable)),
    );
    expect(screen.getByTestId('calc-total-value')).toHaveTextContent(
      formatINR(expected.totalAmountPaid),
    );
    expect(screen.getByText('₹ 50 L')).toBeOnTheScreen();
    expect(screen.getByText('20 years')).toBeOnTheScreen();
    expect(screen.getByText('Year by year')).toBeOnTheScreen();
    expect(screen.getByText('Show all 20 years')).toBeOnTheScreen();
  });

  it.each(website.emi)('typed values give the website’s EMI (case %#)', ({ input, expected }) => {
    const [principal, rate, months] = input as [number, number, number];
    renderWithProviders(<CalculatorScreen />);
    type('calc-amount', String(principal));
    type('calc-rate', String(rate));
    type('calc-tenure', String(months));
    expect(screen.getByTestId('calc-emi-value')).toHaveTextContent(
      `₹ ${formatIndianNumber(Number(expected.emi), 2)}`,
    );
  });

  it('the sliders change the values too', () => {
    renderWithProviders(<CalculatorScreen />);
    fireEvent(screen.getByTestId('calc-amount-slider'), 'valueChange', 2_500_000);
    fireEvent(screen.getByTestId('calc-rate-slider'), 'valueChange', 9);
    fireEvent(screen.getByTestId('calc-tenure-slider'), 'valueChange', 180);
    expect(screen.getByTestId('calc-emi-value')).toHaveTextContent('₹ 25,356.66');
    expect(screen.getByText('₹ 25 L')).toBeOnTheScreen();
    expect(screen.getByText('15 years')).toBeOnTheScreen();
  });

  it('asks for all three values when one is empty', () => {
    renderWithProviders(<CalculatorScreen />);
    type('calc-amount', '');
    expect(screen.getByTestId('calc-emi-empty')).toBeOnTheScreen();
    expect(screen.queryByTestId('calc-emi-result')).toBeNull();
  });

  it('opened from a project: the loan amount starts at 80 % of its price', () => {
    renderWithProviders(
      <CalculatorScreen priceRupees={18_800_000} projectName="ACE Hanei" source="project" />,
    );
    expect(screen.getByTestId('calc-project-note')).toHaveTextContent(
      /80% of the price of ACE Hanei/,
    );
    expect(screen.getByTestId('calc-amount').props.value).toBe('15050000');
    expect(screen.getByText('₹ 1.5 Cr')).toBeOnTheScreen();
  });

  it('a project without a price opens the plain calculator', () => {
    renderWithProviders(<CalculatorScreen projectName="ACE 153" source="project" />);
    expect(screen.queryByTestId('calc-project-note')).toBeNull();
    expect(screen.getByTestId('calc-amount').props.value).toBe('5000000');
  });

  it('expands the yearly table', () => {
    renderWithProviders(<CalculatorScreen />);
    expect(screen.queryByLabelText(/^Year 20:/)).toBeNull();
    fireEvent.press(screen.getByTestId('calc-schedule-toggle'));
    expect(screen.getByLabelText(/^Year 20:.*balance ₹ 0$/)).toBeOnTheScreen();
  });

  it('records use without any of the amounts', () => {
    const track = jest.spyOn(analytics, 'track');
    renderWithProviders(<CalculatorScreen source="project" />);
    expect(track).toHaveBeenCalledWith({
      name: 'calculator_use',
      params: { calculator: 'emi', source: 'project' },
    });
    track.mockRestore();
  });
});

describe('loan eligibility calculator', () => {
  const open = () => {
    renderWithProviders(<CalculatorScreen tab="eligibility" />);
  };

  it('validates like the website', () => {
    open();
    fireEvent.press(screen.getByTestId('calc-eligibility-submit'));
    expect(screen.getByTestId('calc-error')).toHaveTextContent(
      'Enter a valid monthly income of at least ₹1,000.',
    );
    fireEvent.changeText(screen.getByTestId('calc-income'), '100000');
    fireEvent.press(screen.getByTestId('calc-eligibility-submit'));
    expect(screen.getByTestId('calc-error')).toHaveTextContent(
      'Enter your age between 18 and 70 years.',
    );
    expect(screen.queryByTestId('calc-eligibility-result')).toBeNull();
  });

  it('gives the website’s result for a salaried 30-year-old on ₹ 1 L', () => {
    const { expected } = website.eligibility[0]!;
    open();
    fireEvent.changeText(screen.getByTestId('calc-income'), '100000');
    fireEvent.changeText(screen.getByTestId('calc-age'), '30');
    fireEvent.press(screen.getByTestId('calc-eligibility-submit'));
    expect(screen.getByTestId('calc-eligible-value')).toHaveTextContent(
      formatINR(expected.eligibleAmount),
    );
    expect(screen.getByText(formatINR(expected.monthlyEmi))).toBeOnTheScreen();
    expect(screen.queryByTestId('calc-tenure-capped')).toBeNull();
  });

  it('caps the tenure at retirement and says so', () => {
    const { expected } = website.eligibility[1]!;
    open();
    fireEvent.changeText(screen.getByTestId('calc-income'), '150000');
    fireEvent.changeText(screen.getByTestId('calc-existing'), '20000');
    fireEvent.changeText(screen.getByTestId('calc-age'), '45');
    fireEvent.press(screen.getByTestId('calc-tenure-30'));
    fireEvent.press(screen.getByTestId('calc-rate-9'));
    fireEvent.press(screen.getByTestId('calc-eligibility-submit'));
    expect(screen.getByTestId('calc-eligible-value')).toHaveTextContent(
      formatINR(expected.eligibleAmount),
    );
    expect(screen.getByTestId('calc-tenure-capped')).toHaveTextContent(
      /Tenure reduced from 30 to 15 years/,
    );
  });

  it('explains when existing EMIs leave no room', () => {
    open();
    fireEvent.changeText(screen.getByTestId('calc-income'), '40000');
    fireEvent.changeText(screen.getByTestId('calc-existing'), '25000');
    fireEvent.changeText(screen.getByTestId('calc-age'), '30');
    fireEvent.press(screen.getByTestId('calc-eligibility-submit'));
    expect(screen.getByTestId('calc-not-eligible')).toBeOnTheScreen();
  });

  it('switches between the two calculators', () => {
    renderWithProviders(<CalculatorScreen />);
    fireEvent.press(screen.getByTestId('calc-tab-eligibility'));
    expect(screen.getByTestId('calc-eligibility')).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('calc-tab-emi'));
    expect(screen.getByTestId('calc-emi')).toBeOnTheScreen();
  });
});

describe('website links', () => {
  it('open the matching calculator', () => {
    expect(mapIncomingLink('https://www.mypropertyfact.in/emi-calculator')).toBe('/calculator');
    expect(mapIncomingLink('https://www.mypropertyfact.in/home-loan-calculator')).toBe(
      '/calculator?tab=eligibility',
    );
  });
});
