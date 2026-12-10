import { Pressable, StyleSheet, View } from 'react-native';

import { configurationSummary } from '@/api/domain/card-facts';
import { formatPriceForA11y, parsePrice } from '@/api/domain/price';
import { statusFromName } from '@/api/domain/status';
import { imageUrl } from '@/api/images';
import type { ProjectSummary } from '@/api/schemas/project';
import { useTheme } from '@/theme';

import { Badge, badgeKindForStatus } from './Badge';
import { Card } from './Card';
import { Icon, type IconName } from './Icon';
import { Image } from './Image';
import { PriceTag } from './PriceTag';
import { Text } from './Text';

export interface ProjectCardProps {
  project: ProjectSummary;
  onPress: () => void;
  saved?: boolean;
  /** Omit to hide the save button (e.g. before login exists) */
  onToggleSave?: () => void;
  /**
   * Fill the parent's height. Carousels set it so every card in the row is as tall as the tallest
   * (names wrap to 1 or 2 lines); the chips then line up along the bottom.
   */
  fill?: boolean;
  /** For end-to-end tests */
  testID?: string;
}

/**
 * The photo's shape. Project thumbnails are square (600 or 800 px): at the old 2:1 the card cut
 * away half of every photo, tower tops first. 4:3 keeps three quarters, like the project page.
 * (The 2:1 banners would fit without cropping but are ~5× the download, too heavy for lists.)
 */
export const PROJECT_CARD_IMAGE_RATIO = 4 / 3;

/**
 * Project card (the website's "showcase" card): full-bleed photo with status badge, save button
 * and locality pill; name with the price ("Onwards" when it's an amount); builder; a hairline,
 * then two facts (configuration, property type); "View details" with an arrow. The whole card is
 * one touch target, so the arrow is decorative.
 */
export function ProjectCard({
  project,
  onPress,
  saved = false,
  onToggleSave,
  fill = false,
  testID,
}: ProjectCardProps) {
  const theme = useTheme();
  const status = statusFromName(project.projectStatusName);
  const configuration = configurationSummary(
    project.projectConfiguration,
    project.propertyTypeName,
  );
  const type = project.propertyTypeName?.trim();
  const place = [project.projectLocality, project.cityName].filter(Boolean).join(', ');
  const isAmount = parsePrice(project.projectPrice).kind === 'amount';
  const uri = imageUrl({
    type: 'project',
    projectSlug: project.slugURL,
    file: project.projectThumbnailImage ?? project.projectBannerImage,
  });

  const summary = [
    project.projectName,
    place,
    isAmount
      ? `${formatPriceForA11y(project.projectPrice)} onwards`
      : formatPriceForA11y(project.projectPrice),
    status?.label,
    configuration,
    project.builderName ? `by ${project.builderName}` : undefined,
  ]
    .filter(Boolean)
    .join('. ');

  return (
    <View style={fill ? styles.flex : undefined}>
      <Card
        padded={false}
        onPress={onPress}
        accessibilityLabel={summary}
        accessibilityHint="Opens project details"
        testID={testID}
        style={fill && styles.flex}
      >
        <View>
          <Image uri={uri} alt="" style={{ aspectRatio: PROJECT_CARD_IMAGE_RATIO }} />
          {status ? (
            <View style={[styles.absolute, { top: theme.spacing.md, left: theme.spacing.md }]}>
              <Badge label={status.label} kind={badgeKindForStatus(status.key)} />
            </View>
          ) : null}
          {place ? (
            <View
              style={[
                styles.absolute,
                styles.row,
                styles.pill,
                {
                  left: theme.spacing.md,
                  bottom: theme.spacing.sm,
                  gap: theme.spacing.xs,
                  paddingVertical: theme.spacing.xs,
                  paddingHorizontal: theme.spacing.sm,
                  borderRadius: theme.radius.pill,
                  backgroundColor: theme.colors.photoScrim,
                },
              ]}
            >
              <Icon name="location" size={16} color="onPhoto" />
              <Text variant="label" color="onPhoto" numberOfLines={1} style={styles.shrink}>
                {place}
              </Text>
            </View>
          ) : null}
        </View>

        <View
          style={[
            { padding: theme.spacing.lg, paddingTop: theme.spacing.md, gap: theme.spacing.xs },
            fill && styles.flex,
          ]}
        >
          <View style={[styles.row, styles.top, { gap: theme.spacing.md }]}>
            <View style={[styles.flex, { gap: theme.spacing.xxs }]}>
              <Text variant="title3" numberOfLines={2}>
                {project.projectName}
              </Text>
              {project.builderName ? (
                <Text variant="label" color="textMuted" numberOfLines={1}>
                  By {project.builderName}
                </Text>
              ) : null}
            </View>
            <View style={styles.end}>
              <PriceTag price={project.projectPrice} />
              {isAmount ? (
                <Text variant="caption" color="textMuted">
                  Onwards
                </Text>
              ) : null}
            </View>
          </View>

          {configuration || type ? (
            <View
              style={[
                styles.row,
                {
                  gap: theme.spacing.md,
                  marginTop: theme.spacing.sm,
                  paddingTop: theme.spacing.md,
                  borderTopWidth: theme.layout.hairline,
                  borderTopColor: theme.colors.border,
                },
              ]}
            >
              {configuration ? <Fact icon="home-outline" label={configuration} /> : null}
              {type && type !== configuration ? (
                <Fact icon="sparkles-outline" label={type} />
              ) : null}
            </View>
          ) : null}

          <View
            style={[
              styles.row,
              { gap: theme.spacing.sm, paddingTop: theme.spacing.md },
              fill && styles.bottom,
            ]}
          >
            <Text variant="button" color="primary" style={styles.flex}>
              View details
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
        </View>
      </Card>
      {/* Sibling, not child: TalkBack/VoiceOver can't reach buttons nested in an accessible card */}
      {onToggleSave ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={saved ? 'Remove from saved' : 'Save project'}
          accessibilityState={{ selected: saved }}
          onPress={onToggleSave}
          style={[
            styles.absolute,
            styles.center,
            {
              top: theme.spacing.xs,
              right: theme.spacing.xs,
              width: theme.layout.minTouch,
              height: theme.layout.minTouch,
            },
          ]}
        >
          <View
            style={[
              styles.center,
              {
                width: theme.spacing.xxxl + theme.spacing.xs,
                height: theme.spacing.xxxl + theme.spacing.xs,
                borderRadius: theme.radius.pill,
                backgroundColor: theme.colors.backdrop,
              },
            ]}
          >
            <Icon name={saved ? 'heart' : 'heart-outline'} size={20} color="onPhoto" />
          </View>
        </Pressable>
      ) : null}
    </View>
  );
}

function Fact({ icon, label }: { icon: IconName; label: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.row, styles.flex, styles.top, { gap: theme.spacing.xs }]}>
      <Icon name={icon} size={16} color="primary" />
      <Text variant="caption" color="textMuted" numberOfLines={2} style={styles.flex}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  absolute: { position: 'absolute' },
  // Hugs the place name; long names stop short of the card's right edge
  pill: { maxWidth: '85%' },
  row: { flexDirection: 'row', alignItems: 'center' },
  top: { alignItems: 'flex-start' },
  end: { alignItems: 'flex-end' },
  center: { alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  bottom: { marginTop: 'auto' },
});
