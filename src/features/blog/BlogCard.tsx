import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { blogAuthor, blogExcerpt, blogTitle, formatBlogDate } from '@/api/domain/blog';
import { imageUrl } from '@/api/images';
import type { BlogSummary } from '@/api/schemas/content';
import { Card, Image, Text } from '@/components/ui';
import { useTheme } from '@/theme';

/** The website's featured images are 1200 × 628 */
export const BLOG_IMAGE_RATIO = 1200 / 628;

export interface BlogCardProps {
  blog: BlogSummary;
  onPress: () => void;
  /** compact: tile without the excerpt (Related Blogs) */
  compact?: boolean;
  testID?: string;
}

/** A blog post as the website lists it: image, title, "By author, date", excerpt, Read more. */
export function BlogCard({ blog, onPress, compact = false, testID }: BlogCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const title = blogTitle(blog.blogTitle);
  const byline = t('blog.byline', {
    author: blogAuthor(blog, 'Admin'),
    date: formatBlogDate(blog.createdAt, 'medium'),
  });
  const excerpt = compact ? '' : blogExcerpt(blog.blogMetaDescription);
  const uri = imageUrl({ type: 'blog', file: blog.blogImage });

  return (
    <Card
      onPress={onPress}
      accessibilityLabel={[title, byline, excerpt].filter(Boolean).join('. ')}
      accessibilityHint={t('blog.readHint')}
      testID={testID}
      style={{ padding: theme.spacing.md, gap: theme.spacing.md }}
    >
      {uri ? (
        <Image
          uri={uri}
          alt=""
          style={{ aspectRatio: BLOG_IMAGE_RATIO, borderRadius: theme.radius.md }}
        />
      ) : null}
      <View style={{ gap: theme.spacing.xs }}>
        <Text variant="title3" numberOfLines={compact ? 2 : 3}>
          {title}
        </Text>
        <Text variant="label" color="textMuted" numberOfLines={1}>
          {byline}
        </Text>
        {excerpt ? (
          <Text variant="body" color="textMuted" numberOfLines={4}>
            {excerpt}
          </Text>
        ) : null}
        {compact ? null : (
          <Text variant="label" color="primary">
            {t('blog.readMore')} →
          </Text>
        )}
      </View>
    </Card>
  );
}
