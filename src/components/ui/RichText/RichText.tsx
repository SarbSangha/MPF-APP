import { useMemo, useState, type ReactNode } from 'react';
import {
  Text as RNText,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type TextStyle,
} from 'react-native';
import { useTranslation } from 'react-i18next';

import { openLink } from '@/lib/links';
import { fontFamily, useTheme, type TypographyVariant } from '@/theme';

import { Button } from '../Button';
import { Text } from '../Text';
import { htmlToBlocks, htmlToPlainText, type Block, type Inline } from './parse';

export interface RichTextProps {
  /** HTML from the API */
  html: string | null | undefined;
  /**
   * Show a plain-text preview of this many lines with "Read more". The full content is only
   * parsed and laid out when expanded, so long city guides cost nothing until opened.
   */
  collapsedLines?: number;
  /** Defaults to the app's link handling (website links open app screens) */
  onLinkPress?: (href: string) => void;
  /** Base text style for paragraphs; `reading` (articles) also spaces blocks further apart */
  variant?: Extract<TypographyVariant, 'body' | 'label' | 'caption' | 'reading'>;
  testID?: string;
}

/** Below this many characters per collapsed line the preview would show everything anyway. */
const CHARS_PER_LINE = 42;

/**
 * Renders CMS HTML with design-system text: headings, paragraphs, bold/italic/underline, links,
 * lists and tables (scrollable sideways). Inline styles from the CMS are ignored so dark mode
 * and large text work. Unknown tags degrade to their text. See ./parse.ts.
 */
export function RichText({
  html,
  collapsedLines,
  onLinkPress = (href) => void openLink(href),
  variant = 'body',
  testID,
}: RichTextProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);

  const previewLength = collapsedLines ? collapsedLines * CHARS_PER_LINE * 2 : 0;
  const preview = useMemo(
    () => (collapsedLines ? htmlToPlainText(html, previewLength) : ''),
    [html, collapsedLines, previewLength],
  );
  const collapsible =
    Boolean(collapsedLines) && preview.length > (collapsedLines ?? 0) * CHARS_PER_LINE;
  const showFull = !collapsible || expanded;
  const blocks = useMemo(() => (showFull ? htmlToBlocks(html) : []), [html, showFull]);

  if (!html || (showFull && !blocks.length) || (!showFull && !preview)) return null;

  return (
    <View
      style={{ gap: variant === 'reading' ? theme.spacing.lg : theme.spacing.md }}
      testID={testID}
    >
      {showFull ? (
        blocks.map((block, index) => (
          <BlockView key={index} block={block} variant={variant} onLinkPress={onLinkPress} />
        ))
      ) : (
        <Text
          variant={variant}
          color="text"
          numberOfLines={collapsedLines}
          testID={testID && `${testID}-preview`}
        >
          {preview}
        </Text>
      )}
      {collapsible ? (
        <View style={styles.toggle}>
          <Button
            variant="ghost"
            label={expanded ? t('common.showLess') : t('common.readMore')}
            icon={expanded ? 'chevron-up' : 'chevron-down'}
            onPress={() => setExpanded((value) => !value)}
            testID={testID && `${testID}-toggle`}
          />
        </View>
      ) : null}
    </View>
  );
}

const HEADING_VARIANT: Record<1 | 2 | 3 | 4, TypographyVariant> = {
  1: 'title1',
  2: 'title2',
  3: 'title3',
  4: 'bodyStrong',
};

function BlockView({
  block,
  variant,
  onLinkPress,
}: {
  block: Block;
  variant: TypographyVariant;
  onLinkPress: (href: string) => void;
}) {
  const theme = useTheme();
  const { fontScale } = useWindowDimensions();
  // Articles (the website's blog): headings and bold text in brand green
  const accent = variant === 'reading';

  switch (block.kind) {
    case 'paragraph':
      return (
        <Text variant={variant}>
          <Inlines inlines={block.inlines} onLinkPress={onLinkPress} accent={accent} />
        </Text>
      );
    case 'heading':
      return (
        <Text
          variant={HEADING_VARIANT[block.level]}
          accessibilityRole="header"
          // Articles: headings in brand green, like the website's blog
          color={accent ? 'primary' : undefined}
          // In articles a heading starts a new part: more room above than below
          style={variant === 'reading' ? { marginTop: theme.spacing.sm } : undefined}
        >
          <Inlines inlines={block.inlines} onLinkPress={onLinkPress} heading />
        </Text>
      );
    case 'list':
      return (
        <View
          style={{ gap: variant === 'reading' ? theme.spacing.md : theme.spacing.sm }}
          accessibilityRole="list"
        >
          {block.items.map((item, index) => (
            <View key={index} style={[styles.listItem, { gap: theme.spacing.sm }]}>
              <Text
                variant={variant}
                color={accent ? 'primary' : 'textMuted'}
                style={styles.marker}
              >
                {block.ordered ? `${index + 1}.` : '•'}
              </Text>
              <View style={[styles.flex, { gap: theme.spacing.sm }]}>
                {item.map((child, childIndex) => (
                  <BlockView
                    key={childIndex}
                    block={child}
                    variant={variant}
                    onLinkPress={onLinkPress}
                  />
                ))}
              </View>
            </View>
          ))}
        </View>
      );
    case 'table': {
      // Fixed column width so columns line up; grows with the system text size
      const columnWidth = Math.round(152 * Math.min(fontScale, theme.layout.maxFontScale));
      return (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator
          accessibilityRole="none"
          style={{
            borderColor: theme.colors.border,
            borderWidth: theme.layout.hairline,
            borderRadius: theme.radius.sm,
          }}
        >
          <View>
            {block.rows.map((row, rowIndex) => (
              <View
                key={rowIndex}
                style={[
                  styles.row,
                  {
                    backgroundColor: row.header ? theme.colors.surfaceAlt : theme.colors.surface,
                    borderTopColor: theme.colors.border,
                    borderTopWidth: rowIndex ? theme.layout.hairline : 0,
                  },
                ]}
              >
                {row.cells.map((cell, cellIndex) => (
                  <View
                    key={cellIndex}
                    style={{
                      width: columnWidth,
                      padding: theme.spacing.sm,
                      borderLeftColor: theme.colors.border,
                      borderLeftWidth: cellIndex ? theme.layout.hairline : 0,
                    }}
                  >
                    <Text variant={row.header ? 'label' : 'caption'} color="text">
                      <Inlines inlines={cell} onLinkPress={onLinkPress} heading={row.header} />
                    </Text>
                  </View>
                ))}
              </View>
            ))}
          </View>
        </ScrollView>
      );
    }
  }
}

function Inlines({
  inlines,
  onLinkPress,
  heading = false,
  accent = false,
}: {
  inlines: Inline[];
  onLinkPress: (href: string) => void;
  heading?: boolean;
  /** Bold text in brand green (articles) */
  accent?: boolean;
}): ReactNode {
  const theme = useTheme();
  return inlines.map((inline, index) => {
    if ('lineBreak' in inline) return '\n';
    const style: TextStyle = {};
    // Custom fonts need the matching family; Android won't synthesise weights
    if (inline.bold) style.fontFamily = heading ? fontFamily.bold : fontFamily.semibold;
    if (inline.bold && accent) style.color = theme.colors.primary;
    if (inline.italic) style.fontStyle = 'italic';
    if (inline.underline || inline.href) style.textDecorationLine = 'underline';
    if (inline.href) {
      const href = inline.href;
      return (
        <RNText
          key={index}
          style={[style, { color: theme.colors.primary }]}
          accessibilityRole="link"
          onPress={() => onLinkPress(href)}
        >
          {inline.text}
        </RNText>
      );
    }
    if (!inline.bold && !inline.italic && !inline.underline) return inline.text;
    return (
      <RNText key={index} style={style}>
        {inline.text}
      </RNText>
    );
  });
}

const styles = StyleSheet.create({
  toggle: { alignItems: 'flex-start' },
  listItem: { flexDirection: 'row' },
  marker: { minWidth: 16 },
  flex: { flex: 1 },
  row: { flexDirection: 'row' },
});
