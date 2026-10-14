import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import {
  floorPlanArea,
  floorPlanImageUrl,
  floorPlanPrice,
  type ProjectPhoto,
} from '@/api/domain/project-media';
import type { ProjectStatus } from '@/api/domain/status';
import type { ProjectDetail } from '@/api/schemas/project';
import {
  Badge,
  badgeKindForStatus,
  Button,
  Card,
  Chip,
  Image,
  PriceTag,
  ReraBadge,
  RichText,
  Text,
} from '@/components/ui';
import { useTheme } from '@/theme';

function SectionTitle({ children }: { children: string }) {
  return (
    <Text variant="title2" accessibilityRole="header">
      {children}
    </Text>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  const theme = useTheme();
  return (
    <View style={[styles.fact, { gap: theme.spacing.xxs }]} accessible>
      <Text variant="caption" color="textMuted">
        {label}
      </Text>
      {children}
    </View>
  );
}

/** Price, RERA (with number), status from its ID, configurations, property type, builder. */
export function KeyFacts({
  project,
  status,
}: {
  project: ProjectDetail;
  status: ProjectStatus | undefined;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const builder = project.builder;
  return (
    <Card testID="key-facts">
      <View style={{ gap: theme.spacing.lg }}>
        <View style={[styles.wrap, { gap: theme.spacing.sm }]}>
          {status ? <Badge label={status.label} kind={badgeKindForStatus(status.key)} /> : null}
          <ReraBadge reraNo={project.reraNo} showNumber />
        </View>
        <PriceTag price={project.projectPrice} size="lg" label={t('project.facts.price')} />
        <View style={[styles.wrap, { rowGap: theme.spacing.lg, columnGap: theme.spacing.xl }]}>
          {project.projectConfiguration ? (
            <Fact label={t('project.facts.configurations')}>
              <Text variant="bodyStrong">{project.projectConfiguration}</Text>
            </Fact>
          ) : null}
          {project.propertyTypeName ? (
            <Fact label={t('project.facts.propertyType')}>
              <Text variant="bodyStrong">{project.propertyTypeName}</Text>
            </Fact>
          ) : null}
          {status ? (
            <Fact label={t('project.facts.status')}>
              <Text variant="bodyStrong">{status.label}</Text>
            </Fact>
          ) : null}
          {builder?.builderName ? (
            <Fact label={t('project.facts.builder')}>
              {builder.slugURL ? (
                <Pressable
                  accessibilityRole="link"
                  onPress={() => router.push(`/builder/${builder.slugURL}` as Href)}
                  hitSlop={{ top: 14, bottom: 14, left: 12, right: 12 }}
                >
                  <Text variant="bodyStrong" color="primary" style={styles.underline}>
                    {builder.builderName}
                  </Text>
                </Pressable>
              ) : (
                <Text variant="bodyStrong">{builder.builderName}</Text>
              )}
            </Fact>
          ) : null}
        </View>
      </View>
    </Card>
  );
}

export function OverviewSection({ html }: { html: string }) {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <View style={{ gap: theme.spacing.md }} testID="section-overview">
      <SectionTitle>{t('project.tabs.overview')}</SectionTitle>
      <RichText html={html} collapsedLines={6} testID="overview-text" />
    </View>
  );
}

type FloorPlan = ProjectDetail['floorPlans'][number];

/**
 * Plans grouped by BHK (chips with counts), sq ft and sq m. Each plan shows its image and price
 * when the API sends them; until then a clean card with "Price on request" and "Get price".
 */
export function FloorPlansSection({
  projectSlug,
  description,
  groups,
  onGetPrice,
}: {
  projectSlug: string;
  description: string | null | undefined;
  groups: { label: string; plans: FloorPlan[] }[];
  onGetPrice: (plan: FloorPlan) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [selected, setSelected] = useState(groups[0]?.label);
  const active = groups.find((group) => group.label === selected) ?? groups[0];

  return (
    <View style={{ gap: theme.spacing.md }} testID="section-floor-plans">
      <SectionTitle>{t('project.tabs.floorPlans')}</SectionTitle>
      {description ? <RichText html={description} collapsedLines={3} /> : null}
      {groups.length > 1 ? (
        <View style={[styles.wrap, { gap: theme.spacing.sm }]}>
          {groups.map((group) => (
            <Chip
              key={group.label}
              label={`${group.label} (${group.plans.length})`}
              accessibilityLabel={t('project.floorPlanGroup', {
                label: group.label,
                count: group.plans.length,
              })}
              selected={group.label === active?.label}
              onPress={() => setSelected(group.label)}
              testID={`floor-group-${group.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
            />
          ))}
        </View>
      ) : null}
      {active ? (
        <>
          <Text variant="label" color="textMuted">
            {t('project.floorPlansAvailable', { count: active.plans.length })}
          </Text>
          <View style={{ gap: theme.spacing.md }}>
            {active.plans.map((plan, index) => (
              <FloorPlanCard
                key={`${plan.planType}-${index}`}
                plan={plan}
                projectSlug={projectSlug}
                onGetPrice={() => onGetPrice(plan)}
              />
            ))}
          </View>
        </>
      ) : null}
    </View>
  );
}

function FloorPlanCard({
  plan,
  projectSlug,
  onGetPrice,
}: {
  plan: FloorPlan;
  projectSlug: string;
  onGetPrice: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const area = floorPlanArea(plan);
  const image = floorPlanImageUrl(projectSlug, plan);
  const price = floorPlanPrice(plan);
  const areaText =
    [
      area.sqFt ? t('project.sqft', { value: area.sqFt }) : null,
      area.sqM ? t('project.sqm', { value: area.sqM }) : null,
    ]
      .filter(Boolean)
      .join(' · ') || t('project.areaOnRequest');
  return (
    <Card padded={false} testID="floor-plan-card">
      {image ? (
        <Image
          uri={image}
          alt={t('project.floorPlanImage', { type: plan.planType })}
          contentFit="contain"
          style={{ height: 200 }}
          testID="floor-plan-image"
        />
      ) : null}
      <View style={{ padding: theme.spacing.lg, gap: theme.spacing.md }}>
        <View style={{ gap: theme.spacing.xxs }}>
          <Text variant="title3">{plan.planType}</Text>
          <Text variant="label" color="textMuted">
            {areaText}
          </Text>
        </View>
        {price ? (
          <PriceTag price={price} label={t('project.facts.price')} />
        ) : (
          <View style={[styles.row, styles.between, { gap: theme.spacing.md }]}>
            <Text variant="bodyStrong" color="price">
              {t('project.priceOnRequest')}
            </Text>
            <Button
              variant="secondary"
              label={t('project.getPrice')}
              accessibilityHint={t('project.getPriceHint', { type: plan.planType })}
              onPress={onGetPrice}
              testID="floor-plan-get-price"
            />
          </View>
        )}
      </View>
    </Card>
  );
}

/** Gallery photos in a 3-column grid; each opens the full-screen viewer. */
export function GallerySection({
  items,
  onOpen,
  name,
  total,
}: {
  items: { photo: ProjectPhoto; viewerIndex: number }[];
  onOpen: (viewerIndex: number) => void;
  name: string;
  total: number;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const columns = 3;
  const gap = theme.spacing.xs;
  const contentWidth =
    Math.min(width, theme.layout.maxContentWidth) - theme.layout.screenPadding * 2;
  const size = Math.floor((contentWidth - gap * (columns - 1)) / columns);

  return (
    <View style={{ gap: theme.spacing.md }} testID="section-gallery">
      <View style={[styles.row, { gap: theme.spacing.sm }]}>
        <View style={styles.flex}>
          <SectionTitle>{t('project.tabs.gallery')}</SectionTitle>
        </View>
        <Text variant="label" color="textMuted">
          {t('project.photos', { count: items.length })}
        </Text>
      </View>
      <View style={[styles.wrap, { gap }]}>
        {items.map(({ photo, viewerIndex }, index) => (
          <Pressable
            key={`${viewerIndex}-${photo.url}`}
            accessibilityRole="imagebutton"
            accessibilityLabel={t('project.photoOf', {
              name,
              index: viewerIndex + 1,
              count: total,
            })}
            accessibilityHint={t('project.openGallery')}
            onPress={() => onOpen(viewerIndex)}
            testID={`gallery-photo-${index}`}
            style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
          >
            <Image
              uri={photo.url}
              alt=""
              style={{ width: size, height: size, borderRadius: theme.radius.sm }}
            />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  fact: { minWidth: 136, flexShrink: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  between: { justifyContent: 'space-between', flexWrap: 'wrap' },
  flex: { flex: 1 },
  underline: { textDecorationLine: 'underline' },
});
