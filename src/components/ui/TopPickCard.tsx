import { StyleSheet, View } from 'react-native';

import { configurationSummary } from '@/api/domain/card-facts';
import { formatPriceForA11y } from '@/api/domain/price';
import { statusFromName } from '@/api/domain/status';
import { imageUrl } from '@/api/images';
import type { ProjectSummary } from '@/api/schemas/project';
import type { TopPickEditorial } from '@/config/top-picks-editorial';
import { useTheme } from '@/theme';

import { Badge, badgeKindForStatus } from './Badge';
import { Card } from './Card';
import { Icon } from './Icon';
import { Image } from './Image';
import { PriceTag } from './PriceTag';
import { Text } from './Text';

export interface TopPickCardProps {
  project: ProjectSummary;
  /** The website's hand-written tagline, possession and USPs for this pick (may be empty) */
  editorial?: TopPickEditorial;
  onPress: () => void;
  testID?: string;
}

/** The spotlight photo: the project banner, taller than list cards so it reads as a feature */
export const TOP_PICK_IMAGE_RATIO = 4 / 3;
const LOGO_WIDTH = 96;
const LOGO_HEIGHT = 56;

/**
 * The website's "My Property Fact's Top Picks" spotlight card: developer logo and name, project
 * name, price and status; the facts (configuration, possession); then the banner
 * photo with the location, the tagline and the project's three highlights over it; "Explore
 * project". The whole card is one touch target.
 */
export function TopPickCard({ project, editorial = {}, onPress, testID }: TopPickCardProps) {
  const theme = useTheme();
  const status = statusFromName(project.projectStatusName);
  const configuration = configurationSummary(
    project.projectConfiguration,
    project.propertyTypeName,
  );
  const place = [project.projectLocality, project.cityName].filter(Boolean).join(', ');
  const banner = imageUrl({
    type: 'project',
    projectSlug: project.slugURL,
    file: project.projectBannerImage ?? project.projectThumbnailImage,
  });
  const logo = project.projectLogo
    ? imageUrl({ type: 'project', projectSlug: project.slugURL, file: project.projectLogo })
    : null;

  // The website also repeats the price as "Starting from"; on a phone the big price above says it
  // and three columns would break "CONFIGURATION" mid-word
  const facts = [
    { label: 'Configuration', value: configuration },
    { label: 'Possession', value: editorial.possession },
  ].filter((fact): fact is { label: string; value: string } => Boolean(fact.value));

  const summary = [
    `Top pick: ${project.projectName}`,
    project.builderName ? `by ${project.builderName}` : undefined,
    formatPriceForA11y(project.projectPrice),
    status?.label,
    configuration,
    editorial.possession ? `Possession ${editorial.possession}` : undefined,
    place,
    editorial.tagline,
    editorial.usps?.map((usp) => `${usp.title} ${usp.note}`).join(', '),
  ]
    .filter(Boolean)
    .join('. ');

  return (
    <Card
      padded={false}
      onPress={onPress}
      accessibilityLabel={summary}
      accessibilityHint="Opens project details"
      testID={testID}
    >
      <View style={{ padding: theme.spacing.lg, gap: theme.spacing.md }}>
        <View style={[styles.row, { gap: theme.spacing.md }]}>
          {logo ? (
            <View
              style={[
                styles.center,
                {
                  width: LOGO_WIDTH,
                  height: LOGO_HEIGHT,
                  padding: theme.spacing.xs,
                  borderRadius: theme.radius.sm,
                  borderWidth: theme.layout.hairline,
                  borderColor: theme.colors.border,
                  // Logos are designed for white backgrounds, in both themes
                  backgroundColor: '#FFFFFF',
                },
              ]}
            >
              <Image
                uri={logo}
                alt=""
                contentFit="contain"
                style={[styles.fill, { backgroundColor: 'transparent' }]}
              />
            </View>
          ) : null}
          <View style={[styles.flex, { gap: theme.spacing.xxs }]}>
            {project.builderName ? (
              <>
                <Text variant="caption" color="textMuted" style={styles.caps}>
                  Developer
                </Text>
                <Text variant="label" numberOfLines={1}>
                  {project.builderName}
                </Text>
              </>
            ) : null}
          </View>
          {status ? <Badge label={status.label} kind={badgeKindForStatus(status.key)} /> : null}
        </View>

        <View style={{ gap: theme.spacing.xs }}>
          <Text variant="display" numberOfLines={2}>
            {project.projectName}
          </Text>
          <PriceTag price={project.projectPrice} size="lg" />
        </View>

        {facts.length ? (
          <View
            style={[
              styles.row,
              styles.top,
              {
                paddingTop: theme.spacing.md,
                borderTopWidth: theme.layout.hairline,
                borderTopColor: theme.colors.border,
              },
            ]}
          >
            {facts.map((fact, index) => (
              <View
                key={fact.label}
                style={[
                  styles.flex,
                  { gap: theme.spacing.xxs },
                  index > 0 && {
                    paddingLeft: theme.spacing.md,
                    marginLeft: theme.spacing.md,
                    borderLeftWidth: theme.layout.hairline,
                    borderLeftColor: theme.colors.border,
                  },
                ]}
              >
                <Text variant="caption" color="textMuted" style={styles.caps}>
                  {fact.label}
                </Text>
                <Text variant="label" numberOfLines={2}>
                  {fact.value}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>

      <View>
        <Image uri={banner} alt="" style={{ aspectRatio: TOP_PICK_IMAGE_RATIO }} />
        <View
          style={[
            styles.absolute,
            styles.center,
            {
              top: theme.spacing.md,
              right: theme.spacing.md,
              width: theme.spacing.xxxl + theme.spacing.sm,
              height: theme.spacing.xxxl + theme.spacing.sm,
              borderRadius: theme.radius.pill,
              backgroundColor: theme.colors.surface,
            },
          ]}
        >
          <View style={styles.diagonal}>
            <Icon name="arrow-forward" size={20} color="text" />
          </View>
        </View>
        {place || editorial.tagline || editorial.usps?.length ? (
          <View
            style={[
              styles.absolute,
              styles.bottomBand,
              {
                padding: theme.spacing.lg,
                gap: theme.spacing.sm,
                backgroundColor: theme.colors.photoScrim,
              },
            ]}
          >
            {place ? (
              <View style={{ gap: theme.spacing.xxs }}>
                <Text variant="caption" color="onPhoto" style={styles.caps}>
                  Location
                </Text>
                <Text variant="bodyStrong" color="onPhoto" numberOfLines={1}>
                  {place}
                </Text>
              </View>
            ) : null}
            {editorial.tagline ? (
              <Text variant="title2" color="onPhoto">
                {editorial.tagline}
              </Text>
            ) : null}
            {editorial.usps?.length ? (
              <View style={[styles.row, styles.wrap, { gap: theme.spacing.xs }]}>
                {editorial.usps.map((usp) => (
                  <View
                    key={`${usp.title}-${usp.note}`}
                    style={[
                      styles.row,
                      {
                        gap: theme.spacing.xxs,
                        paddingVertical: theme.spacing.xxs,
                        paddingHorizontal: theme.spacing.sm,
                        borderRadius: theme.radius.sm,
                        backgroundColor: theme.colors.surface,
                      },
                    ]}
                  >
                    <Icon name={usp.icon} size={16} color="primary" />
                    <Text variant="caption" numberOfLines={1}>
                      {`${usp.title} ${usp.note}`}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        ) : null}
      </View>

      <View
        style={[
          styles.row,
          {
            gap: theme.spacing.sm,
            paddingHorizontal: theme.spacing.lg,
            paddingVertical: theme.spacing.md,
          },
        ]}
      >
        <Text variant="button" color="primary" style={styles.flex}>
          Explore project
        </Text>
        <View
          style={[
            styles.center,
            {
              width: theme.spacing.xxxl,
              height: theme.spacing.xxxl,
              borderRadius: theme.radius.pill,
              backgroundColor: theme.colors.primary,
            },
          ]}
        >
          <Icon name="arrow-forward" size={16} color="onPrimary" />
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  absolute: { position: 'absolute' },
  bottomBand: { left: 0, right: 0, bottom: 0 },
  row: { flexDirection: 'row', alignItems: 'center' },
  top: { alignItems: 'flex-start' },
  wrap: { flexWrap: 'wrap' },
  center: { alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  fill: { width: '100%', height: '100%' },
  caps: { textTransform: 'uppercase' },
  // The website's "open" arrow points up and to the right
  diagonal: { transform: [{ rotate: '-45deg' }] },
});
