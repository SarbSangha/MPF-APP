import { Pressable, StyleSheet, View } from 'react-native';

import { formatPriceForA11y } from '@/api/domain/price';
import { statusFromName } from '@/api/domain/status';
import { imageUrl } from '@/api/images';
import type { ProjectSummary } from '@/api/schemas/project';
import { useTheme } from '@/theme';
import { configurationChips } from '@/utils/configurations';

import { Badge, badgeKindForStatus } from './Badge';
import { Card } from './Card';
import { Chip } from './Chip';
import { Icon } from './Icon';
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

export const PROJECT_CARD_IMAGE_HEIGHT = 172;

/**
 * Listing card (Clarity): inset photo with status badge and save button; name and price; place
 * and builder; configuration chips. The whole card is one touch target. Answers what / where /
 * how much / what size / when at a glance.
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
  const chips = configurationChips(project.projectConfiguration, 3);
  const place = [project.projectLocality, project.cityName].filter(Boolean).join(', ');
  const uri = imageUrl({
    type: 'project',
    projectSlug: project.slugURL,
    file: project.projectThumbnailImage ?? project.projectBannerImage,
  });

  const summary = [
    project.projectName,
    place,
    formatPriceForA11y(project.projectPrice),
    status?.label,
    chips.join(', '),
  ]
    .filter(Boolean)
    .join('. ');

  return (
    <View style={fill ? styles.flex : undefined}>
      <Card
        onPress={onPress}
        accessibilityLabel={summary}
        accessibilityHint="Opens project details"
        testID={testID}
        style={[{ padding: theme.spacing.md }, fill && styles.flex]}
      >
        <View>
          <Image
            uri={uri}
            alt=""
            style={{ height: PROJECT_CARD_IMAGE_HEIGHT, borderRadius: theme.radius.md }}
          />
          {status ? (
            <View style={[styles.badge, { top: theme.spacing.sm, left: theme.spacing.sm }]}>
              <Badge label={status.label} kind={badgeKindForStatus(status.key)} />
            </View>
          ) : null}
        </View>

        <View
          style={[{ paddingTop: theme.spacing.md, gap: theme.spacing.xs }, fill && styles.flex]}
        >
          <View style={[styles.row, { gap: theme.spacing.md }]}>
            <Text variant="title3" numberOfLines={2} style={styles.flex}>
              {project.projectName}
            </Text>
            <PriceTag price={project.projectPrice} />
          </View>
          <Text variant="label" color="textMuted" numberOfLines={1}>
            {place}
            {project.builderName ? ` · by ${project.builderName}` : ''}
          </Text>
          {chips.length ? (
            <View
              style={[
                styles.chips,
                { gap: theme.spacing.sm, paddingTop: theme.spacing.xs },
                fill && styles.bottom,
              ]}
            >
              {chips.map((chip) => (
                <Chip key={chip} label={chip} />
              ))}
            </View>
          ) : null}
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
            styles.save,
            { top: theme.spacing.md + 4, right: theme.spacing.md + 4 },
            {
              width: theme.layout.minTouch,
              height: theme.layout.minTouch,
              borderRadius: theme.radius.pill,
              backgroundColor: theme.colors.backdrop,
            },
          ]}
        >
          <Icon name={saved ? 'heart' : 'heart-outline'} size={24} color="onPhoto" />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { position: 'absolute' },
  save: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  flex: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  bottom: { marginTop: 'auto' },
});
