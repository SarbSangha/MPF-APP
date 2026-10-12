import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { builderInitials } from '@/api/domain/builders';
import { imageUrl } from '@/api/images';
import { ErrorState, Image, RichText, Skeleton, Text } from '@/components/ui';
import { BUILDER_LOGOS } from '@/config/builder-logos.generated';
import { useTheme } from '@/theme';

import type { BuilderPage } from './useBuilderPage';

/** Builder logo, or initials on a tinted circle when there is none. */
export function BuilderLogo({
  slug,
  name,
  size = 56,
}: {
  slug: string;
  name: string;
  size?: number;
}) {
  const theme = useTheme();
  const file = BUILDER_LOGOS[slug];
  const uri = file ? imageUrl({ type: 'builder', builderSlug: slug, file }) : null;
  const box = {
    width: size,
    height: size,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
    borderWidth: theme.layout.hairline,
  };
  return uri ? (
    <Image uri={uri} alt="" contentFit="contain" style={box} />
  ) : (
    <View
      style={[box, styles.center, { backgroundColor: theme.colors.primarySoft }]}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      <Text variant="title3" color="onPrimarySoft">
        {builderInitials(name)}
      </Text>
    </View>
  );
}

/**
 * Builder header (website builder page): banner from the developer gallery when there is one,
 * logo, name, project count and the description (collapsed).
 */
export function BuilderIntro({ slug, page }: { slug: string; page: BuilderPage }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { builder, query } = page;
  if (query.isPending) {
    return (
      <View style={{ gap: theme.spacing.md, paddingTop: theme.spacing.lg }}>
        <Skeleton height={140} radius="lg" />
        <Skeleton width="60%" height={22} />
        <Skeleton height={14} />
      </View>
    );
  }
  if (!builder) {
    return (
      <View style={{ paddingTop: theme.spacing.lg }}>
        <ErrorState compact error={query.error} onRetry={() => void query.refetch()} />
      </View>
    );
  }
  const name = builder.builderName.trim();
  const banner = builder.developerGalleryImageNames[0]
    ? imageUrl({ type: 'builder', builderSlug: slug, file: builder.developerGalleryImageNames[0] })
    : null;
  return (
    <View style={{ gap: theme.spacing.md, paddingTop: theme.spacing.lg }} testID="builder-intro">
      {banner ? (
        <Image uri={banner} alt="" style={{ height: 140, borderRadius: theme.radius.lg }} />
      ) : null}
      <View style={[styles.row, { gap: theme.spacing.md }]}>
        <BuilderLogo slug={slug} name={name} />
        <View style={styles.flex}>
          <Text variant="title1" accessibilityRole="header">
            {name}
          </Text>
          <Text variant="label" color="textMuted">
            {t('builders.projectCount', { count: builder.projectList.length })}
          </Text>
        </View>
      </View>
      {builder.builderDescription ? (
        <RichText
          html={builder.builderDescription}
          collapsedLines={4}
          testID="builder-description"
        />
      ) : null}
      <Text variant="title2" accessibilityRole="header" style={{ paddingTop: theme.spacing.sm }}>
        {t('builders.projectsBy', { name })}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
});
