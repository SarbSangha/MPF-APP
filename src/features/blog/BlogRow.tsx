import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { blogCategory, blogTitle, formatBlogDate } from '@/api/domain/blog';
import { imageUrl } from '@/api/images';
import type { BlogSummary } from '@/api/schemas/content';
import { Image, Text } from '@/components/ui';
import { useTheme } from '@/theme';

import { BLOG_IMAGE_RATIO } from './BlogCard';

/**
 * The whole featured image at its own shape (1200 × 628): the website's images carry their title
 * as text across the picture ("3BHK Properties in…"), so any crop cuts words off.
 */
export const BLOG_THUMB_WIDTH = 136;

export interface BlogRowProps {
  blog: BlogSummary;
  onPress: () => void;
  testID?: string;
}

/**
 * A post in the blog list (99acres' "News and Articles" row): thumbnail, then the category
 * in small capitals, the title and the date. The whole row is one touch target.
 */
export function BlogRow({ blog, onPress, testID }: BlogRowProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const title = blogTitle(blog.blogTitle);
  const category = blogCategory(blog);
  const date = formatBlogDate(blog.createdAt, 'medium');
  const uri = imageUrl({ type: 'blog', file: blog.blogImage });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[category, title, date].filter(Boolean).join('. ')}
      accessibilityHint={t('blog.readHint')}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.row,
        {
          gap: theme.spacing.md,
          paddingVertical: theme.spacing.md,
          borderRadius: theme.radius.md,
          backgroundColor: pressed ? theme.colors.surfacePressed : 'transparent',
        },
      ]}
    >
      <Image
        uri={uri}
        alt=""
        style={{
          width: BLOG_THUMB_WIDTH,
          aspectRatio: BLOG_IMAGE_RATIO,
          borderRadius: theme.radius.sm,
        }}
      />
      <View style={[styles.flex, { gap: theme.spacing.xs }]}>
        {category ? (
          <Text variant="caption" color="textMuted" numberOfLines={1} style={styles.caps}>
            {category}
          </Text>
        ) : null}
        <Text variant="bodyStrong" numberOfLines={3}>
          {title}
        </Text>
        {date ? (
          <Text variant="caption" color="textMuted">
            {date}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  flex: { flex: 1 },
  caps: { textTransform: 'uppercase' },
});
