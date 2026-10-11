import Ionicons from '@expo/vector-icons/Ionicons';
import { Image, type ImageLoadEventData } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatPrice, formatPriceForA11y } from '@/api/domain/price';
import { statusFromId, statusFromName, type ProjectStatusKey } from '@/api/domain/status';
import { IMAGE_CACHE_POLICY, imageUrl } from '@/api/images';
import type { ProjectDetail, ProjectSummary } from '@/api/schemas/project';
import { logger } from '@/lib/logger';
import type { ColorScheme, Direction, Palette } from '@/theme/directions';
import { configurationChips } from '@/utils/configurations';

/** On-device cache check: cacheType "none" = downloaded, "disk"/"memory" = served from cache. */
const logCacheHit = (event: ImageLoadEventData) =>
  logger.debug('[image-cache]', event.cacheType, event.source.url.split('/').pop());

/**
 * Throwaway building blocks for comparing the three Sprint 0 directions. The real design-system
 * components (step 8) replace these once a direction is chosen.
 */
export interface PreviewProps {
  direction: Direction;
  scheme: ColorScheme;
}

function statusBadge(palette: Palette, key: ProjectStatusKey | undefined) {
  switch (key) {
    case 'new-launch':
      return palette.badge.newLaunch;
    case 'under-construction':
      return palette.badge.underConstruction;
    case 'ready-to-move':
    case 'completed':
      return palette.badge.readyToMove;
    default:
      return undefined;
  }
}

export function Badge({
  label,
  colors,
  direction,
  icon,
}: {
  label: string;
  colors: { bg: string; fg: string };
  direction: Direction;
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  return (
    <View
      style={[styles.badge, { backgroundColor: colors.bg, borderRadius: direction.radius.sm }]}
      accessibilityRole="text"
    >
      {icon ? <Ionicons name={icon} size={12} color={colors.fg} /> : null}
      <Text style={[direction.type.label, { color: colors.fg }]}>{label}</Text>
    </View>
  );
}

function Chip({
  label,
  direction,
  palette,
}: {
  label: string;
  direction: Direction;
  palette: Palette;
}) {
  return (
    <View
      style={[
        styles.chip,
        {
          backgroundColor: palette.chip.bg,
          borderRadius: direction.id === 'heritage' ? direction.radius.sm : direction.radius.pill,
          borderColor: palette.border,
          borderWidth: direction.id === 'clarity' ? StyleSheet.hairlineWidth : 0,
        },
      ]}
    >
      <Text
        numberOfLines={1}
        style={[direction.type.caption, { color: palette.chip.fg, fontWeight: '600' }]}
      >
        {label}
      </Text>
    </View>
  );
}

export function ProjectCardPreview({
  project,
  direction,
  scheme,
}: PreviewProps & { project: ProjectSummary }) {
  const palette = direction.palette[scheme];
  const { imagery, radius, type } = direction;
  const status = statusFromName(project.projectStatusName);
  const badge = statusBadge(palette, status?.key);
  const chips = configurationChips(project.projectConfiguration, 3);
  const uri = imageUrl({
    type: 'project',
    projectSlug: project.slugURL,
    file: project.projectThumbnailImage ?? project.projectBannerImage,
  });
  const place = [project.projectLocality, project.cityName].filter(Boolean).join(', ');
  const price = formatPrice(project.projectPrice);

  const photo = (
    <View
      style={{
        height: imagery.cardImageHeight,
        borderRadius: imagery.insetImage ? radius.md : 0,
        overflow: 'hidden',
        backgroundColor: palette.surfaceAlt,
      }}
    >
      {uri ? (
        <Image
          source={uri}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          cachePolicy={IMAGE_CACHE_POLICY}
          onLoad={logCacheHit}
          transition={150}
          accessibilityIgnoresInvertColors
        />
      ) : null}
      {badge && status ? (
        <View style={styles.badgeOnPhoto}>
          <Badge label={status.label} colors={badge} direction={direction} />
        </View>
      ) : null}
      <View style={[styles.save, { backgroundColor: 'rgba(0,0,0,0.35)' }]}>
        <Ionicons name="heart-outline" size={20} color="#FFFFFF" />
      </View>
      {imagery.textOnImage ? (
        <View style={[styles.scrim, { backgroundColor: palette.imageScrim[1] }]}>
          <Text style={[type.title, { color: '#FFFFFF' }]} numberOfLines={2}>
            {project.projectName}
          </Text>
          <Text style={[type.caption, { color: 'rgba(255,255,255,0.88)' }]} numberOfLines={1}>
            {place}
          </Text>
          <Text style={[type.price, { color: palette.price, marginTop: 4 }]}>{price}</Text>
        </View>
      ) : null}
    </View>
  );

  return (
    <View
      accessible
      accessibilityRole="button"
      accessibilityLabel={`${project.projectName}, ${place}, ${formatPriceForA11y(project.projectPrice)}`}
      style={[
        styles.card,
        direction.shadow[scheme],
        {
          backgroundColor: palette.surface,
          borderRadius: radius.lg,
          padding: imagery.insetImage ? 12 : 0,
          borderColor: palette.border,
          borderWidth: direction.id === 'clarity' ? StyleSheet.hairlineWidth : 0,
        },
      ]}
    >
      {photo}
      <View
        style={{
          padding: imagery.insetImage ? 0 : 14,
          paddingTop: imagery.insetImage ? 12 : 14,
          gap: 6,
        }}
      >
        {imagery.textOnImage ? null : (
          <>
            <View style={styles.row}>
              <Text style={[type.title, { color: palette.text, flex: 1 }]} numberOfLines={2}>
                {project.projectName}
              </Text>
              <Text style={[type.price, { color: palette.price }]}>{price}</Text>
            </View>
            <Text style={[type.caption, { color: palette.textMuted }]} numberOfLines={1}>
              {place}
              {project.builderName ? ` · by ${project.builderName}` : ''}
            </Text>
          </>
        )}
        <View style={styles.chips}>
          {chips.map((chip) => (
            <Chip key={chip} label={chip} direction={direction} palette={palette} />
          ))}
        </View>
      </View>
    </View>
  );
}

export function DetailHeaderPreview({
  project,
  direction,
  scheme,
}: PreviewProps & { project: ProjectDetail }) {
  const palette = direction.palette[scheme];
  const { type, radius } = direction;
  const status = statusFromId(project.projectStatusId);
  const badge = statusBadge(palette, status?.key);
  const hero =
    project.desktopImages[0]?.desktopImage ??
    project.galleryImages[0]?.imageName ??
    project.projectThumbnailImage;
  const uri = imageUrl({ type: 'project', projectSlug: project.slugURL, file: hero });
  const plans = [...new Set(project.floorPlans.map((plan) => plan.planType.trim()))];

  return (
    <View
      style={[
        styles.detail,
        direction.shadow[scheme],
        { backgroundColor: palette.surface, borderRadius: radius.lg, borderColor: palette.border },
      ]}
    >
      <View style={{ height: 200, backgroundColor: palette.surfaceAlt }}>
        {uri ? (
          <Image
            source={uri}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            cachePolicy={IMAGE_CACHE_POLICY}
            onLoad={logCacheHit}
            accessibilityIgnoresInvertColors
          />
        ) : null}
        <View style={[styles.photoCount, { borderRadius: radius.pill }]}>
          <Ionicons name="images-outline" size={14} color="#FFFFFF" />
          <Text style={[type.caption, { color: '#FFFFFF' }]}>
            {project.galleryImages.length + project.desktopImages.length}
          </Text>
        </View>
      </View>
      <View style={{ padding: 16, gap: 10 }}>
        <View style={styles.badges}>
          {badge && status ? (
            <Badge label={status.label} colors={badge} direction={direction} />
          ) : null}
          <Badge
            label={project.reraNo ? 'RERA registered' : 'RERA: not available'}
            colors={palette.badge.rera}
            direction={direction}
            icon="shield-checkmark"
          />
        </View>
        <Text style={[type.display, { color: palette.text }]}>{project.projectName}</Text>
        <Text style={[type.body, { color: palette.textMuted }]}>
          {project.projectLocality}
          {project.builder?.builderName ? ` · by ${project.builder.builderName}` : ''}
        </Text>
        <View style={styles.row}>
          <View>
            <Text style={[type.label, { color: palette.textMuted }]}>Starting price</Text>
            <Text
              style={[
                type.price,
                { color: direction.id === 'signature' ? palette.accentText : palette.price },
              ]}
              accessibilityLabel={formatPriceForA11y(project.projectPrice)}
            >
              {formatPrice(project.projectPrice)}
            </Text>
          </View>
        </View>
        {project.reraNo ? (
          <Text style={[type.caption, { color: palette.textMuted }]} selectable>
            RERA No. {project.reraNo}
          </Text>
        ) : null}
        <View style={styles.chips}>
          {plans.map((plan) => (
            <Chip key={plan} label={plan} direction={direction} palette={palette} />
          ))}
        </View>
      </View>
    </View>
  );
}

export function ActionBarPreview({ direction, scheme }: PreviewProps) {
  const palette = direction.palette[scheme];
  const { radius, type } = direction;
  const onSignatureBar = direction.id === 'signature' && scheme === 'light';
  const secondary = onSignatureBar
    ? { bg: 'rgba(255,255,255,0.14)', fg: '#FFFFFF' }
    : { bg: palette.secondary, fg: palette.onSecondary };
  const buttonRadius = direction.id === 'signature' ? radius.pill : radius.md;

  const button = (
    label: string,
    icon: keyof typeof Ionicons.glyphMap,
    colors: { bg: string; fg: string },
    flex: number,
  ) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint="Preview only"
      style={[styles.action, { backgroundColor: colors.bg, borderRadius: buttonRadius, flex }]}
    >
      <Ionicons name={icon} size={18} color={colors.fg} />
      <Text style={[type.body, { color: colors.fg, fontWeight: '700' }]}>{label}</Text>
    </Pressable>
  );

  return (
    <View
      style={[
        styles.actionBar,
        { backgroundColor: palette.actionBar, borderTopColor: palette.border },
      ]}
    >
      {button('Call', 'call', secondary, 1)}
      {button('WhatsApp', 'logo-whatsapp', secondary, 1.3)}
      {button(
        'Enquire',
        'chatbubble-ellipses',
        { bg: palette.primary, fg: palette.onPrimary },
        1.4,
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { overflow: 'hidden' },
  detail: { overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, minHeight: 32, justifyContent: 'center' },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  badgeOnPhoto: { position: 'absolute', top: 12, left: 12 },
  save: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrim: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 14, gap: 2 },
  photoCount: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  actionBar: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  action: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
});
