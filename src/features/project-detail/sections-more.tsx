import { router, type Href } from 'expo-router';
import { useRef } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import {
  formatDistanceKm,
  locationFacts,
  mapsSearchUrl,
  nearbyIconFile,
} from '@/api/domain/project-sections';
import { imageUrl } from '@/api/images';
import type { ProjectDetail, ProjectSummary } from '@/api/schemas/project';
import {
  Accordion,
  AccordionItem,
  BottomSheet,
  Button,
  Card,
  Icon,
  Image,
  ProjectCard,
  RichText,
  Text,
  type BottomSheetHandle,
} from '@/components/ui';
import { openExternal } from '@/lib/links';
import { useTheme } from '@/theme';

const AMENITIES_PREVIEW = 8;

function SectionTitle({ children, trailing }: { children: string; trailing?: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.row, { gap: theme.spacing.sm }]}>
      <Text variant="title2" accessibilityRole="header" style={styles.flex}>
        {children}
      </Text>
      {trailing ? (
        <Text variant="label" color="textMuted">
          {trailing}
        </Text>
      ) : null}
    </View>
  );
}

type Amenity = ProjectDetail['amenities'][number];

function AmenityTile({ amenity, width }: { amenity: Amenity; width: number }) {
  const theme = useTheme();
  const icon = imageUrl({ type: 'amenity', file: amenity.image });
  return (
    <View
      style={[styles.amenity, { width, gap: theme.spacing.xs, paddingVertical: theme.spacing.sm }]}
      accessible
      accessibilityLabel={amenity.title}
      testID="amenity-tile"
    >
      <View
        style={{
          backgroundColor: theme.colors.primarySoft,
          borderRadius: theme.radius.pill,
          padding: theme.spacing.sm,
        }}
      >
        {icon ? (
          <Image uri={icon} alt="" contentFit="contain" style={{ width: 32, height: 32 }} />
        ) : (
          <Icon name="sparkles-outline" size={32} color="primary" />
        )}
      </View>
      <Text variant="caption" align="center" numberOfLines={2}>
        {amenity.title}
      </Text>
    </View>
  );
}

/** Amenity icons with labels; the first 8 inline, "View all" opens a sheet (website "View more"). */
export function AmenitiesSection({
  amenities,
  description,
}: {
  amenities: Amenity[];
  description: string | null | undefined;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const sheet = useRef<BottomSheetHandle>(null);
  const tile = 80;
  return (
    <View style={{ gap: theme.spacing.md }} testID="section-amenities">
      <SectionTitle trailing={t('project.amenitiesCount', { count: amenities.length })}>
        {t('project.tabs.amenities')}
      </SectionTitle>
      {description ? <RichText html={description} collapsedLines={3} /> : null}
      <View style={[styles.wrap, { gap: theme.spacing.sm }]} accessibilityRole="list">
        {amenities.slice(0, AMENITIES_PREVIEW).map((amenity, index) => (
          <AmenityTile
            key={`${amenity.id ?? amenity.title}-${index}`}
            amenity={amenity}
            width={tile}
          />
        ))}
      </View>
      {amenities.length > AMENITIES_PREVIEW ? (
        <View style={styles.start}>
          <Button
            variant="secondary"
            label={t('project.viewAllAmenities', { count: amenities.length })}
            onPress={() => sheet.current?.present()}
            testID="amenities-view-all"
          />
        </View>
      ) : null}
      <BottomSheet ref={sheet} title={t('project.tabs.amenities')}>
        <View style={[styles.wrap, { gap: theme.spacing.sm }]} testID="amenities-sheet">
          {amenities.map((amenity, index) => (
            <AmenityTile
              key={`${amenity.id ?? amenity.title}-all-${index}`}
              amenity={amenity}
              width={tile}
            />
          ))}
        </View>
      </BottomSheet>
    </View>
  );
}

/**
 * Nearby places with icons and distances, the location description, the map image, address
 * facts and "Open in Maps" (a search; no coordinates yet, backend #12).
 */
export function LocationSection({
  project,
  nearbyCatalog,
}: {
  project: ProjectDetail;
  nearbyCatalog: readonly { benefitName: string; benefitIcon?: string | null }[];
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const facts = locationFacts(project);
  const map = imageUrl({
    type: 'project',
    projectSlug: project.slugURL,
    file: project.locationMap,
  });
  const mapsUrl = mapsSearchUrl(project, Platform.OS);
  const onRequest = t('project.onRequest');
  return (
    <View style={{ gap: theme.spacing.md }} testID="section-location">
      <SectionTitle
        trailing={
          project.locationBenefits.length
            ? t('project.nearbyCount', { count: project.locationBenefits.length })
            : undefined
        }
      >
        {t('project.tabs.location')}
      </SectionTitle>
      {project.locationDesc ? <RichText html={project.locationDesc} collapsedLines={3} /> : null}
      {project.locationBenefits.length ? (
        <View style={{ gap: theme.spacing.sm }} accessibilityRole="list">
          {project.locationBenefits.map((benefit, index) => {
            const icon = nearbyIconFile(benefit.benefitName, nearbyCatalog);
            const distance = formatDistanceKm(benefit.distance);
            return (
              <View
                key={`${benefit.benefitName}-${index}`}
                style={[styles.row, { gap: theme.spacing.md, minHeight: theme.layout.minTouch }]}
                accessible
                accessibilityLabel={[benefit.benefitName, distance].filter(Boolean).join(', ')}
              >
                {icon ? (
                  <Image
                    uri={imageUrl({ type: 'nearby-benefit', file: icon })}
                    alt=""
                    contentFit="contain"
                    style={{ width: 28, height: 28 }}
                  />
                ) : (
                  <Icon name="location-outline" size={24} color="primary" />
                )}
                <Text variant="body" style={styles.flex}>
                  {benefit.benefitName}
                </Text>
                {distance ? (
                  <Text variant="bodyStrong" color="textMuted">
                    {distance}
                  </Text>
                ) : null}
              </View>
            );
          })}
        </View>
      ) : null}
      {map ? (
        <Image
          uri={map}
          alt={t('project.locationMap', { name: project.projectName })}
          contentFit="cover"
          style={{ height: 200, borderRadius: theme.radius.md }}
          testID="location-map"
        />
      ) : null}
      <Card>
        <View style={[styles.wrap, { rowGap: theme.spacing.md, columnGap: theme.spacing.xl }]}>
          {(
            [
              ['address', facts.address],
              ['city', facts.city],
              ['state', facts.state],
              ['country', facts.country],
            ] as const
          ).map(([key, value]) => (
            <View key={key} style={styles.fact} accessible>
              <Text variant="caption" color="textMuted">
                {t(`project.facts.${key}`)}
              </Text>
              <Text variant="bodyStrong">{value ?? onRequest}</Text>
            </View>
          ))}
        </View>
      </Card>
      {mapsUrl ? (
        <View style={styles.start}>
          <Button
            variant="secondary"
            icon="map-outline"
            label={t('project.openInMaps')}
            onPress={() => void openExternal(mapsUrl)}
            testID="open-in-maps"
          />
        </View>
      ) : null}
    </View>
  );
}

/** "About The Builder {name}": logo, collapsed description, link to the builder page. */
export function BuilderSection({ builder }: { builder: NonNullable<ProjectDetail['builder']> }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const name = builder.builderName ?? '';
  const logo = builder.slugURL
    ? imageUrl({ type: 'builder', builderSlug: builder.slugURL, file: builder.builderLogo })
    : null;
  return (
    <View style={{ gap: theme.spacing.md }} testID="section-builder">
      <View style={[styles.row, { gap: theme.spacing.md }]}>
        {logo ? (
          <Image
            uri={logo}
            alt={t('project.builderLogo', { name })}
            contentFit="contain"
            style={{
              width: 64,
              height: 64,
              borderRadius: theme.radius.md,
              backgroundColor: theme.colors.surface,
            }}
          />
        ) : null}
        <View style={styles.flex}>
          <SectionTitle>{t('project.aboutBuilder', { name })}</SectionTitle>
        </View>
      </View>
      {builder.builderDescription ? (
        <RichText html={builder.builderDescription} collapsedLines={4} />
      ) : null}
      {builder.slugURL ? (
        <View style={styles.start}>
          <Button
            variant="secondary"
            label={t('project.moreByBuilder', { name })}
            icon="business-outline"
            onPress={() => router.push(`/builder/${builder.slugURL}` as Href)}
            testID="more-by-builder"
          />
        </View>
      ) : null}
    </View>
  );
}

export function FaqSection({ faqs }: { faqs: ProjectDetail['faqs'] }) {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <View style={{ gap: theme.spacing.sm }} testID="section-faqs">
      <SectionTitle>{t('project.faqsTitle')}</SectionTitle>
      <Accordion>
        {faqs.map((faq, index) => (
          <AccordionItem key={faq.id ?? index} title={faq.question} testID={`project-faq-${index}`}>
            <RichText html={faq.answer} />
          </AccordionItem>
        ))}
      </Accordion>
    </View>
  );
}

/** Website "Why consider this project": the overview's first sentences. */
export function WhySection({ bullets }: { bullets: string[] }) {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <Card testID="section-why">
      <View style={{ gap: theme.spacing.sm }}>
        <Text variant="title3" accessibilityRole="header">
          {t('project.whyTitle')}
        </Text>
        {bullets.map((bullet) => (
          <View key={bullet} style={[styles.row, styles.top, { gap: theme.spacing.sm }]}>
            <Icon name="checkmark-circle" size={20} color="primary" />
            <Text variant="body" style={styles.flex}>
              {bullet}
            </Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

/** Lead-gated brochure (no brochure files exist: client question 8). */
export function BrochureCard({
  projectName,
  onPress,
}: {
  projectName: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <Card testID="brochure-card">
      <View style={[styles.row, { gap: theme.spacing.md }]}>
        <Icon name="document-text-outline" size={32} color="primary" />
        <View style={styles.flex}>
          <Text variant="title3">{t('project.brochureTitle')}</Text>
          <Text variant="label" color="textMuted">
            {t('project.brochureSubtitle', { name: projectName })}
          </Text>
        </View>
      </View>
      <View style={{ paddingTop: theme.spacing.md }}>
        <Button
          variant="secondary"
          icon="download-outline"
          label={t('project.downloadBrochure')}
          fullWidth
          onPress={onPress}
          testID="download-brochure"
        />
      </View>
    </Card>
  );
}

/** Horizontal project cards (Similar projects, Projects in your price range). */
export function ProjectCarousel({
  title,
  projects,
  onOpen,
  testID,
  action,
}: {
  title: string;
  projects: ProjectSummary[];
  onOpen: (project: ProjectSummary, index: number) => void;
  testID: string;
  action?: { label: string; onPress: () => void };
}) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.spacing.md }} testID={testID}>
      <View style={[styles.row, { gap: theme.spacing.sm }]}>
        <Text variant="title2" accessibilityRole="header" style={styles.flex}>
          {title}
        </Text>
        {action ? <Button variant="ghost" label={action.label} onPress={action.onPress} /> : null}
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityLabel={title}
        style={{ marginHorizontal: -theme.layout.screenPadding }}
        contentContainerStyle={{
          paddingHorizontal: theme.layout.screenPadding,
          gap: theme.spacing.md,
        }}
      >
        {projects.map((project, index) => (
          <View key={project.id} style={{ width: 296 }}>
            <ProjectCard
              project={project}
              testID={`${testID}-card-${index}`}
              fill
              onPress={() => onOpen(project, index)}
            />
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  top: { alignItems: 'flex-start' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  flex: { flex: 1 },
  start: { alignItems: 'flex-start' },
  amenity: { alignItems: 'center' },
  fact: { minWidth: 120, flexShrink: 1 },
});

/** Opens the EMI calculator with this project's price (when it has one). */
export function EmiCard({ onPress }: { onPress: () => void }) {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <Card
      onPress={onPress}
      accessibilityRole="link"
      accessibilityLabel={`${t('calc.open')}. ${t('calc.openSubtitle')}`}
      style={[styles.row, { gap: theme.spacing.md }]}
      testID="emi-card"
    >
      <Icon name="calculator-outline" size={32} color="primary" />
      <View style={styles.flex}>
        <Text variant="title3">{t('calc.open')}</Text>
        <Text variant="label" color="textMuted">
          {t('calc.openSubtitle')}
        </Text>
      </View>
      <Icon name="chevron-forward" size={20} color="textSubtle" />
    </Card>
  );
}
