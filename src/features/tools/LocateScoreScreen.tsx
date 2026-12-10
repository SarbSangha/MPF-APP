import { useQuery } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { findCity } from '@/api/domain/cities';
import { STATIC_CITIES } from '@/api/domain/static-cities';
import { isApiError } from '@/api/errors';
import { cityQueries, locateScoreQueries } from '@/api/queries';
import type { LocateScoreReport } from '@/api/schemas/locate-score';
import {
  Accordion,
  AccordionItem,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Header,
  Icon,
  Screen,
  Select,
  Text,
  type BadgeKind,
  type IconName,
} from '@/components/ui';
import { LOCATE_SCORE } from '@/config/locate-score';
import { analytics } from '@/lib/analytics';
import { useTheme } from '@/theme';

const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** "2026-12-03" → "3 December 2026"; anything else as given */
function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
}

/** Locate Score covers the NCR cities the website offers (LOCATE_SCORE.cities) */
const CITY_OPTIONS = STATIC_CITIES.filter((city) =>
  (LOCATE_SCORE.cities as readonly string[]).includes(city.slug),
).map((city) => ({ value: city.slug, label: city.name, detail: city.state }));

/** A–B good, C middling, below that weak (the service's own grade letters, shown as given) */
function gradeKind(grade: string | null | undefined): BadgeKind {
  const letter = (grade ?? '').trim().charAt(0).toUpperCase();
  if (letter === 'A' || letter === 'B') return 'readyToMove';
  if (letter === 'C') return 'newLaunch';
  if (letter) return 'underConstruction';
  return 'neutral';
}

function ScoreBar({ score, max }: { score: number; max: number }) {
  const theme = useTheme();
  const share = max > 0 ? Math.min(Math.max(score / max, 0), 1) : 0;
  return (
    <View
      style={{
        height: theme.spacing.sm,
        borderRadius: theme.radius.pill,
        backgroundColor: theme.colors.surfaceAlt,
        overflow: 'hidden',
      }}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      <View
        style={{
          width: `${share * 100}%`,
          height: '100%',
          borderRadius: theme.radius.pill,
          backgroundColor: theme.colors.primary,
        }}
      />
    </View>
  );
}

function Bullets({
  items,
  icon,
  color,
}: {
  items: string[];
  icon: IconName;
  color: 'primary' | 'accentText';
}) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.spacing.sm }}>
      {items.map((item, index) => (
        <View key={index} style={[styles.row, styles.top, { gap: theme.spacing.sm }]}>
          <Icon name={icon} size={20} color={color} />
          <Text variant="body" style={styles.flex}>
            {item}
          </Text>
        </View>
      ))}
    </View>
  );
}

function Report({ report, citySlug }: { report: LocateScoreReport; citySlug: string }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { summary } = report;
  const max = summary.maxTotalScore ?? 1000;
  const place = [report.localityName, report.cityName].filter(Boolean).join(', ');
  const recommendations = report.recommendations;
  const recommendationRows: { label: string; items: string[] }[] = recommendations
    ? [
        { label: t('locateScore.rec.strategy'), items: recommendations.microMarketStrategy },
        { label: t('locateScore.rec.developer'), items: recommendations.developerAndInfra },
        { label: t('locateScore.rec.asset'), items: recommendations.assetType },
        {
          label: t('locateScore.rec.horizon'),
          items: recommendations.holdingHorizon ? [recommendations.holdingHorizon] : [],
        },
      ].filter((row) => row.items.length)
    : [];

  return (
    <View style={{ gap: theme.spacing.xl }} testID="locate-score-report">
      {/* The score */}
      <Card style={{ gap: theme.spacing.md }}>
        <Text variant="label" color="textMuted">
          {place}
        </Text>
        <View style={[styles.row, styles.bottom, { gap: theme.spacing.sm }]}>
          <Text
            variant="display"
            accessibilityLabel={t('locateScore.scoreSpoken', { score: summary.totalScore, max })}
          >
            {summary.totalScore}
          </Text>
          <Text variant="title3" color="textMuted" style={{ paddingBottom: theme.spacing.xxs }}>
            / {max}
          </Text>
          <View style={styles.flex} />
          {summary.grade ? (
            <Badge
              label={[summary.grade, summary.gradeLabel].filter(Boolean).join(' · ')}
              kind={gradeKind(summary.grade)}
            />
          ) : null}
        </View>
        <ScoreBar score={summary.totalScore} max={max} />
        {summary.headlineVerdict ? <Text variant="body">{summary.headlineVerdict}</Text> : null}
        {report.focus ? (
          <Text variant="label" color="textMuted">
            {report.focus}
          </Text>
        ) : null}
        {report.evaluationDate ? (
          <Text variant="caption" color="textMuted">
            {t('locateScore.evaluated', { date: formatDate(report.evaluationDate) })}
          </Text>
        ) : null}
      </Card>

      {/* The six LOCATE factors; each opens to its notes */}
      <View style={{ gap: theme.spacing.sm }}>
        <Text variant="title2" accessibilityRole="header">
          {t('locateScore.factors')}
        </Text>
        <Accordion>
          {report.categories.map((category) => (
            <View key={category.code}>
              <View style={{ gap: theme.spacing.xs, paddingTop: theme.spacing.md }}>
                <View style={[styles.row, { gap: theme.spacing.sm }]}>
                  <View
                    style={[
                      styles.center,
                      {
                        width: theme.spacing.xxl,
                        height: theme.spacing.xxl,
                        borderRadius: theme.radius.pill,
                        backgroundColor: theme.colors.primarySoft,
                      },
                    ]}
                  >
                    <Text variant="label" color="primary">
                      {category.code}
                    </Text>
                  </View>
                  <Text variant="bodyStrong" style={styles.flex}>
                    {category.name}
                  </Text>
                  <Text
                    variant="label"
                    accessibilityLabel={t('locateScore.scoreSpoken', {
                      score: category.score,
                      max: category.maxScore,
                    })}
                  >
                    {category.score} / {category.maxScore}
                  </Text>
                </View>
                <ScoreBar score={category.score} max={category.maxScore} />
              </View>
              {category.sections.length ? (
                <AccordionItem
                  title={t('locateScore.details')}
                  accessibilityLabel={t('locateScore.detailsSpoken', { factor: category.name })}
                >
                  <View style={{ gap: theme.spacing.md }}>
                    {category.sections.map((section, index) => (
                      <View key={index} style={{ gap: theme.spacing.xxs }}>
                        {section.title ? <Text variant="bodyStrong">{section.title}</Text> : null}
                        {section.body ? <Text variant="body">{section.body}</Text> : null}
                      </View>
                    ))}
                  </View>
                </AccordionItem>
              ) : null}
            </View>
          ))}
        </Accordion>
      </View>

      {report.interpretation.strengths.length ? (
        <View style={{ gap: theme.spacing.sm }}>
          <Text variant="title2" accessibilityRole="header">
            {t('locateScore.strengths')}
          </Text>
          <Bullets
            items={report.interpretation.strengths}
            icon="checkmark-circle"
            color="primary"
          />
        </View>
      ) : null}

      {report.interpretation.watchOuts.length ? (
        <View style={{ gap: theme.spacing.sm }}>
          <Text variant="title2" accessibilityRole="header">
            {t('locateScore.watchOuts')}
          </Text>
          <Bullets items={report.interpretation.watchOuts} icon="alert-circle" color="accentText" />
        </View>
      ) : null}

      {recommendationRows.length ? (
        <Card style={{ gap: theme.spacing.md }}>
          <Text variant="title2" accessibilityRole="header">
            {t('locateScore.recommendations')}
          </Text>
          {recommendationRows.map((row) => (
            <View key={row.label} style={{ gap: theme.spacing.xxs }}>
              <Text variant="label" color="textMuted">
                {row.label}
              </Text>
              {row.items.map((item, index) => (
                <Text key={index} variant="body">
                  {item}
                </Text>
              ))}
            </View>
          ))}
        </Card>
      ) : null}

      {report.verdictText ? (
        <View style={{ gap: theme.spacing.sm }}>
          <Text variant="title2" accessibilityRole="header">
            {t('locateScore.verdict')}
          </Text>
          <Text variant="body">{report.verdictText}</Text>
        </View>
      ) : null}

      {report.nearbyLandmarks.length ? (
        <View style={{ gap: theme.spacing.sm }}>
          <Text variant="title2" accessibilityRole="header">
            {t('locateScore.landmarks')}
          </Text>
          {report.nearbyLandmarks.map((landmark, index) => (
            <View key={index} style={[styles.row, { gap: theme.spacing.sm }]}>
              <Icon name="location-outline" size={20} color="textMuted" />
              <Text variant="body" style={styles.flex}>
                {landmark.name}
                {landmark.category ? ` · ${landmark.category}` : ''}
              </Text>
              {landmark.distanceKm != null ? (
                <Text variant="label" color="textMuted">
                  {t('locateScore.km', { km: landmark.distanceKm })}
                </Text>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}

      <View style={{ gap: theme.spacing.sm }}>
        <Button
          label={t('locateScore.seeProjects', { place: report.localityName ?? report.cityName })}
          icon="business-outline"
          variant="secondary"
          fullWidth
          onPress={() => {
            const params = new URLSearchParams({ city: citySlug });
            if (report.localityName) params.set('locality', report.localityName);
            router.push(`/projects/all?${params.toString()}` as Href);
          }}
          testID="locate-score-projects"
        />
        <Button
          label={t('locateScore.askExpert')}
          icon="chatbubble-ellipses"
          variant="accent"
          fullWidth
          onPress={() => {
            analytics.track({ name: 'enquiry_start', params: { source: 'locate_score' } });
            router.push('/enquiry?source=locate_score&kind=expert-advice' as Href);
          }}
          testID="locate-score-enquire"
        />
      </View>
    </View>
  );
}

/**
 * Locate Score (the website's /locate-score): pick a city and a locality, get the scoring
 * service's report — a score out of 1000 over six factors (LOCATE), strengths, watch-outs,
 * recommendations and a verdict. Text is shown exactly as the service writes it.
 */
export function LocateScoreScreen({
  initialCity,
  initialLocality,
}: {
  initialCity?: string;
  initialLocality?: string;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [citySlug, setCitySlug] = useState<string | null>(
    initialCity && CITY_OPTIONS.some((option) => option.value === initialCity) ? initialCity : null,
  );
  const [locality, setLocality] = useState<string | null>(initialLocality ?? null);
  const [asked, setAsked] = useState<{ city: string; slug: string; locality: string } | null>(null);

  const city = useQuery({ ...cityQueries.detail(citySlug ?? ''), enabled: Boolean(citySlug) });
  const localityOptions = useMemo(
    () =>
      [...new Set((city.data?.localities ?? []).map((item) => item.localityName.trim()))]
        .filter(Boolean)
        // Numbers in order: Sector 1, 2, … 10, 11 (plain text order put 10 before 2)
        .sort((a, b) => a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' }))
        .map((name) => ({ value: name, label: name })),
    [city.data],
  );

  const report = useQuery({
    ...locateScoreQueries.report(asked?.city ?? '', asked?.locality ?? ''),
    enabled: Boolean(asked),
  });

  const grade = report.data?.summary.grade ?? '';
  useEffect(() => {
    if (report.data && asked) {
      analytics.track({
        name: 'locate_score',
        params: { city: asked.city, locality: asked.locality, grade },
      });
    }
  }, [report.data, asked, grade]);

  const cityName = citySlug ? (findCity(citySlug)?.name ?? citySlug) : '';
  const canAsk = Boolean(citySlug && locality);
  const notFound = isApiError(report.error) && report.error.kind === 'not-found';

  return (
    <Screen header={<Header title={t('locateScore.title')} onBack={back} />} testID="locate-score">
      <View style={{ gap: theme.spacing.xl, paddingTop: theme.spacing.lg }}>
        <View style={{ gap: theme.spacing.xs }}>
          <Text variant="title1" accessibilityRole="header">
            {t('locateScore.heading')}
          </Text>
          <Text variant="body" color="textMuted">
            {t('locateScore.intro')}
          </Text>
          <View style={[styles.row, { gap: theme.spacing.xs, paddingTop: theme.spacing.xs }]}>
            <Icon name="location-outline" size={16} color="primary" />
            <Text variant="label" color="primary" style={styles.flex}>
              {t('locateScore.coverage')}
            </Text>
          </View>
        </View>

        <Card style={{ gap: theme.spacing.md }}>
          <Select
            label={t('locateScore.city')}
            value={citySlug}
            options={CITY_OPTIONS}
            onChange={(slug) => {
              setCitySlug(slug);
              setLocality(null);
            }}
            placeholder={t('locateScore.chooseCity')}
            searchable
            searchPlaceholder={t('locateScore.searchCity')}
            testID="locate-city"
            noMatchText={(query) => t('locateScore.noCityMatch', { query })}
          />
          {citySlug ? (
            city.isPending ? (
              <View style={[styles.row, { gap: theme.spacing.sm }]}>
                <ActivityIndicator color={theme.colors.primary} />
                <Text variant="label" color="textMuted">
                  {t('locateScore.loadingLocalities')}
                </Text>
              </View>
            ) : city.isError ? (
              <ErrorState compact error={city.error} onRetry={() => void city.refetch()} />
            ) : localityOptions.length ? (
              <Select
                label={t('locateScore.locality')}
                value={locality}
                options={localityOptions}
                onChange={setLocality}
                placeholder={t('locateScore.chooseLocality')}
                searchable
                searchPlaceholder={t('locateScore.searchLocality')}
                testID="locate-locality"
                noMatchText={(query) => t('locateScore.noLocalityMatch', { query })}
                // The scoring service takes any locality name: one missing from the list can
                // still be scored
                customOption={(query) => t('locateScore.useTyped', { query })}
              />
            ) : (
              <Text variant="body" color="textMuted">
                {t('locateScore.noLocalities', { city: cityName })}
              </Text>
            )
          ) : null}
          <Button
            label={t('locateScore.getScore')}
            icon="locate"
            fullWidth
            disabled={!canAsk || report.isFetching}
            onPress={() => {
              if (citySlug && locality) setAsked({ city: cityName, slug: citySlug, locality });
            }}
            testID="locate-score-submit"
          />
        </Card>

        {!asked ? null : report.isFetching ? (
          <Card
            style={[styles.center, { gap: theme.spacing.md, paddingVertical: theme.spacing.xxxl }]}
          >
            <ActivityIndicator size="large" color={theme.colors.primary} />
            <Text variant="bodyStrong" align="center" accessibilityLiveRegion="polite">
              {t('locateScore.working', { place: `${asked.locality}, ${asked.city}` })}
            </Text>
            <Text variant="label" color="textMuted" align="center">
              {t('locateScore.workingHint')}
            </Text>
          </Card>
        ) : notFound ? (
          <EmptyState
            icon="locate-outline"
            title={t('locateScore.noScoreTitle')}
            message={t('locateScore.noScoreMessage', { place: `${asked.locality}, ${asked.city}` })}
          />
        ) : report.isError ? (
          <ErrorState error={report.error} onRetry={() => void report.refetch()} />
        ) : report.data ? (
          <Report report={report.data} citySlug={asked.slug} />
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  top: { alignItems: 'flex-start' },
  bottom: { alignItems: 'flex-end' },
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
});
