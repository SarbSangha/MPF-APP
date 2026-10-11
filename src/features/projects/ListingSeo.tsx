import { useQuery } from '@tanstack/react-query';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { listingPageQueries } from '@/api/queries';
import { Accordion, AccordionItem, RichText, Text } from '@/components/ui';
import { useTheme } from '@/theme';

/**
 * SEO copy for listing pages from listing-page-contents and listing-page-faqs, as the website
 * shows it (heading and intro above the list, content and FAQs below). Empty for almost every
 * page today (api-inventory → client question 14); failures are silent because the listing
 * is the page's real content.
 */
function useListingSeo(slug: string | undefined) {
  const content = useQuery({ ...listingPageQueries.content(slug ?? ''), enabled: Boolean(slug) });
  const faqs = useQuery({ ...listingPageQueries.faqs(slug ?? ''), enabled: Boolean(slug) });
  return { content: content.data, faqs: faqs.data ?? [] };
}

/** Admin heading (falls back to the page's own) and intro, above the toolbar. */
export function ListingIntro({ slug, heading }: { slug?: string; heading?: string }) {
  const theme = useTheme();
  const { content } = useListingSeo(slug);
  const title = content?.heading?.trim() || heading;
  const intro = content?.intro?.trim();
  if (!title && !intro) return null;
  return (
    <View style={{ gap: theme.spacing.xs, paddingTop: theme.spacing.lg }} testID="listing-intro">
      {title ? (
        <Text variant="title2" accessibilityRole="header">
          {title}
        </Text>
      ) : null}
      {intro ? (
        <Text variant="body" color="textMuted">
          {intro}
        </Text>
      ) : null}
    </View>
  );
}

/** SEO content (collapsed) and FAQs, after the last result. */
export function ListingOutro({ slug }: { slug?: string }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { content, faqs } = useListingSeo(slug);
  const html = content?.content?.trim();
  if (!html && !faqs.length) return null;
  return (
    <View style={{ gap: theme.spacing.xl }} testID="listing-outro">
      {html ? <RichText html={html} collapsedLines={6} testID="listing-seo-content" /> : null}
      {faqs.length ? (
        <View style={{ gap: theme.spacing.sm }}>
          <Text variant="title2" accessibilityRole="header">
            {t('listing.faqs')}
          </Text>
          <Accordion testID="listing-faqs">
            {faqs.map((faq, index) => (
              <AccordionItem key={faq.id ?? index} title={faq.question} testID={`faq-${index}`}>
                <RichText html={faq.answer} />
              </AccordionItem>
            ))}
          </Accordion>
        </View>
      ) : null}
    </View>
  );
}
