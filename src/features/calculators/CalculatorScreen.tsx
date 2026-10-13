import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import {
  amortisation,
  calculateEligibility,
  calculateEmi,
  EMI_LIMITS,
  formatIndianNumber,
  formatINR,
  formatLakhCrore,
  formatPercent,
  loanAmountForPrice,
  RATE_OPTIONS,
  TENURE_OPTIONS,
  validateEligibility,
  type EligibilityResult,
  type EmploymentType,
} from '@/api/domain/calculators';
import { Button, Card, Chip, Header, Input, Screen, SliderField, Text } from '@/components/ui';
import { analytics } from '@/lib/analytics';
import { useTheme } from '@/theme';

export type CalculatorTab = 'emi' | 'eligibility';

export interface CalculatorScreenProps {
  tab?: CalculatorTab;
  /** A project's price in rupees: the loan amount starts at 80 % of it */
  priceRupees?: number;
  /** Shown above the calculator when it was opened from a project */
  projectName?: string;
  /** Where it was opened from (analytics) */
  source?: string;
}

const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
const YEARS_SHOWN = 5;

function Result({
  label,
  value,
  strong = false,
  testID,
}: {
  label: string;
  value: string;
  strong?: boolean;
  testID?: string;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.row, { gap: theme.spacing.md }]}>
      <Text variant="body" color="textMuted" style={styles.flex}>
        {label}
      </Text>
      <Text variant={strong ? 'title2' : 'bodyStrong'} testID={testID}>
        {value}
      </Text>
    </View>
  );
}

/** Principal against interest, as one bar with a legend (not colour alone: the amounts are written). */
function SplitBar({ principalPercent }: { principalPercent: number }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const principal = Math.max(0, Math.min(100, principalPercent));
  return (
    <View
      style={{ gap: theme.spacing.xs }}
      accessible
      accessibilityLabel={t('calc.split', {
        principal: Math.round(principal),
        interest: Math.round(100 - principal),
      })}
    >
      <View style={[styles.bar, { borderRadius: theme.radius.pill }]}>
        <View style={{ flex: principal, backgroundColor: theme.colors.primary }} />
        <View style={{ flex: 100 - principal, backgroundColor: theme.colors.borderStrong }} />
      </View>
      <Text variant="caption" color="textMuted">
        {t('calc.split', {
          principal: Math.round(principal),
          interest: Math.round(100 - principal),
        })}
      </Text>
    </View>
  );
}

function EmiCalculator({ priceRupees, source }: { priceRupees?: number; source: string }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [principal, setPrincipal] = useState<number>(
    loanAmountForPrice(priceRupees) ?? EMI_LIMITS.principal.initial,
  );
  const [annualRate, setAnnualRate] = useState<number>(EMI_LIMITS.annualRate.initial);
  const [months, setMonths] = useState<number>(EMI_LIMITS.years.initial * 12);
  const [showAll, setShowAll] = useState(false);

  const input = useMemo(() => ({ principal, annualRate, months }), [principal, annualRate, months]);
  const result = useMemo(() => calculateEmi(input), [input]);
  const years = useMemo(() => amortisation(input), [input]);
  const rows = showAll ? years : years.slice(0, YEARS_SHOWN);

  useEffect(() => {
    analytics.track({ name: 'calculator_use', params: { calculator: 'emi', source } });
  }, [source]);

  return (
    <View style={{ gap: theme.spacing.lg }} testID="calc-emi">
      <Card style={{ gap: theme.spacing.lg }}>
        <SliderField
          label={t('calc.loanAmount')}
          value={principal}
          onChange={setPrincipal}
          {...EMI_LIMITS.principal}
          prefix="₹"
          hint={formatLakhCrore(principal)}
          testID="calc-amount"
        />
        <SliderField
          label={t('calc.rate')}
          value={annualRate}
          onChange={setAnnualRate}
          {...EMI_LIMITS.annualRate}
          suffix="%"
          decimal
          testID="calc-rate"
        />
        <SliderField
          label={t('calc.tenure')}
          value={months}
          onChange={setMonths}
          min={EMI_LIMITS.years.min * 12}
          max={EMI_LIMITS.years.max * 12}
          step={12}
          suffix={t('calc.months')}
          hint={t('calc.yearsHint', {
            count: Number((months / 12).toFixed(1)),
            years: Number((months / 12).toFixed(1)),
          })}
          testID="calc-tenure"
        />
      </Card>

      {result ? (
        <>
          <Card style={{ gap: theme.spacing.md }} testID="calc-emi-result">
            <Result
              label={t('calc.monthlyEmi')}
              value={`₹ ${formatIndianNumber(result.emi, 2)}`}
              strong
              testID="calc-emi-value"
            />
            <SplitBar principalPercent={(principal / result.total) * 100} />
            <Result label={t('calc.principal')} value={formatINR(principal)} />
            <Result
              label={t('calc.totalInterest')}
              value={formatINR(result.interest)}
              testID="calc-interest-value"
            />
            <Result
              label={t('calc.totalAmount')}
              value={formatINR(result.total)}
              testID="calc-total-value"
            />
          </Card>

          <Card style={{ gap: theme.spacing.sm }} testID="calc-schedule">
            <Text variant="title3" accessibilityRole="header">
              {t('calc.scheduleTitle')}
            </Text>
            <View style={[styles.row, { gap: theme.spacing.sm }]}>
              <Text variant="caption" color="textMuted" style={styles.year}>
                {t('calc.year')}
              </Text>
              <Text variant="caption" color="textMuted" style={styles.cell}>
                {t('calc.principal')}
              </Text>
              <Text variant="caption" color="textMuted" style={styles.cell}>
                {t('calc.interest')}
              </Text>
              <Text variant="caption" color="textMuted" style={styles.cell}>
                {t('calc.balance')}
              </Text>
            </View>
            {rows.map((row) => (
              <View
                key={row.year}
                style={[styles.row, { gap: theme.spacing.sm }]}
                accessible
                accessibilityLabel={t('calc.yearRow', {
                  year: row.year,
                  principal: formatLakhCrore(row.principal),
                  interest: formatLakhCrore(row.interest),
                  balance: formatLakhCrore(row.balance),
                })}
              >
                <Text variant="label" style={styles.year}>
                  {row.year}
                </Text>
                <Text variant="label" style={styles.cell}>
                  {formatLakhCrore(row.principal)}
                </Text>
                <Text variant="label" style={styles.cell}>
                  {formatLakhCrore(row.interest)}
                </Text>
                <Text variant="label" style={styles.cell}>
                  {formatLakhCrore(row.balance)}
                </Text>
              </View>
            ))}
            {years.length > YEARS_SHOWN ? (
              <View style={styles.start}>
                <Button
                  variant="ghost"
                  label={
                    showAll ? t('common.showLess') : t('calc.showAllYears', { count: years.length })
                  }
                  onPress={() => setShowAll((value) => !value)}
                  testID="calc-schedule-toggle"
                />
              </View>
            ) : null}
          </Card>
        </>
      ) : (
        <Text variant="body" color="textMuted" testID="calc-emi-empty">
          {t('calc.fillAll')}
        </Text>
      )}
    </View>
  );
}

function EligibilityCalculator({ source }: { source: string }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [monthlyIncome, setMonthlyIncome] = useState('');
  const [existingEmi, setExistingEmi] = useState('');
  const [age, setAge] = useState('');
  const [tenureYears, setTenureYears] = useState<number>(20);
  const [interestRate, setInterestRate] = useState<number>(8.5);
  const [employmentType, setEmploymentType] = useState<EmploymentType>('salaried');
  const [error, setError] = useState('');
  const [result, setResult] = useState<EligibilityResult | null>(null);

  const calculate = () => {
    const message = validateEligibility({ monthlyIncome, interestRate, age, existingEmi });
    setError(message);
    if (message) {
      setResult(null);
      return;
    }
    setResult(
      calculateEligibility({
        monthlyIncome,
        existingEmi,
        tenureYears,
        interestRate,
        employmentType,
        age,
      }),
    );
    analytics.track({ name: 'calculator_use', params: { calculator: 'eligibility', source } });
  };

  const chips = <V extends string | number>(
    label: string,
    values: readonly V[],
    selected: V,
    onPick: (value: V) => void,
    text: (value: V) => string,
    id: string,
  ) => (
    <View
      style={{ gap: theme.spacing.sm }}
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
    >
      <Text variant="label" color="textMuted">
        {label}
      </Text>
      <View style={[styles.wrap, { gap: theme.spacing.sm }]}>
        {values.map((value) => (
          <Chip
            key={String(value)}
            label={text(value)}
            selected={selected === value}
            onPress={() => onPick(value)}
            testID={`calc-${id}-${value}`}
          />
        ))}
      </View>
    </View>
  );

  return (
    <View style={{ gap: theme.spacing.lg }} testID="calc-eligibility">
      <Card style={{ gap: theme.spacing.lg }}>
        <Input
          label={t('calc.income')}
          required
          prefix="₹"
          value={monthlyIncome}
          onChangeText={(value) => setMonthlyIncome(value.replace(/[^0-9]/g, ''))}
          keyboardType="number-pad"
          testID="calc-income"
        />
        <Input
          label={t('calc.existingEmi')}
          prefix="₹"
          value={existingEmi}
          onChangeText={(value) => setExistingEmi(value.replace(/[^0-9]/g, ''))}
          keyboardType="number-pad"
          testID="calc-existing"
        />
        <Input
          label={t('calc.age')}
          required
          value={age}
          onChangeText={(value) => setAge(value.replace(/[^0-9]/g, ''))}
          keyboardType="number-pad"
          maxLength={2}
          testID="calc-age"
        />
        {chips(
          t('calc.employment'),
          ['salaried', 'self-employed'] as const,
          employmentType,
          setEmploymentType,
          (value) => t(`calc.employmentTypes.${value}`),
          'employment',
        )}
        {chips(
          t('calc.tenureYears'),
          TENURE_OPTIONS,
          tenureYears,
          setTenureYears,
          (value) => t('calc.years', { count: value }),
          'tenure',
        )}
        {chips(t('calc.rate'), RATE_OPTIONS, interestRate, setInterestRate, formatPercent, 'rate')}
        {error ? (
          <Text
            variant="label"
            color="danger"
            accessibilityLiveRegion="assertive"
            testID="calc-error"
          >
            {error}
          </Text>
        ) : null}
        <Button
          label={t('calc.checkEligibility')}
          size="lg"
          fullWidth
          onPress={calculate}
          testID="calc-eligibility-submit"
        />
      </Card>

      {result ? (
        <Card style={{ gap: theme.spacing.md }} testID="calc-eligibility-result">
          {result.notEligible ? (
            <Text variant="body" testID="calc-not-eligible">
              {t('calc.notEligible')}
            </Text>
          ) : (
            <>
              <Result
                label={t('calc.eligibleAmount')}
                value={formatINR(result.eligibleAmount)}
                strong
                testID="calc-eligible-value"
              />
              <Text variant="caption" color="textMuted">
                {formatLakhCrore(result.eligibleAmount)}
              </Text>
              <SplitBar principalPercent={result.principalPercent} />
              <Result label={t('calc.monthlyEmi')} value={formatINR(result.monthlyEmi)} />
              <Result label={t('calc.totalInterest')} value={formatINR(result.totalInterest)} />
              <Result label={t('calc.totalAmount')} value={formatINR(result.totalPayable)} />
              <Result
                label={t('calc.tenureYears')}
                value={t('calc.years', { count: result.tenureYears })}
              />
              {result.tenureCapped ? (
                <Text variant="caption" color="textMuted" testID="calc-tenure-capped">
                  {t('calc.tenureCapped', {
                    requested: result.requestedTenure,
                    allowed: result.tenureYears,
                  })}
                </Text>
              ) : null}
            </>
          )}
        </Card>
      ) : null}
      <Text variant="caption" color="textMuted">
        {t('calc.disclaimer')}
      </Text>
    </View>
  );
}

/**
 * The website's two calculators on one screen: EMI (/emi-calculator) and loan eligibility
 * (/home-loan-calculator), with the same maths (src/api/domain/calculators.ts). Opened from a
 * project, the loan amount starts at 80 % of its price.
 */
export function CalculatorScreen({
  tab: initialTab = 'emi',
  priceRupees,
  projectName,
  source = 'direct',
}: CalculatorScreenProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [tab, setTab] = useState<CalculatorTab>(initialTab);
  return (
    <Screen keyboard header={<Header title={t('calc.title')} onBack={back} />} testID="calculator">
      <View style={{ gap: theme.spacing.lg, paddingTop: theme.spacing.lg }}>
        <View
          style={[styles.wrap, { gap: theme.spacing.sm }]}
          accessibilityRole="tablist"
          accessibilityLabel={t('calc.title')}
        >
          {(['emi', 'eligibility'] as const).map((key) => (
            <Chip
              key={key}
              label={t(`calc.tabs.${key}`)}
              selected={tab === key}
              onPress={() => setTab(key)}
              testID={`calc-tab-${key}`}
            />
          ))}
        </View>
        {projectName && tab === 'emi' && loanAmountForPrice(priceRupees) ? (
          <Text variant="label" color="textMuted" testID="calc-project-note">
            {t('calc.projectNote', { project: projectName })}
          </Text>
        ) : null}
        {tab === 'emi' ? (
          <EmiCalculator priceRupees={priceRupees} source={source} />
        ) : (
          <EligibilityCalculator source={source} />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  flex: { flex: 1 },
  start: { alignItems: 'flex-start' },
  bar: { flexDirection: 'row', height: 10, overflow: 'hidden' },
  year: { width: 36 },
  cell: { flex: 1, textAlign: 'right' },
});
