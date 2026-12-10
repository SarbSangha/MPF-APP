import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Header, Icon, Screen, Text } from '@/components/ui';
import { TOOLS, type ToolKey } from '@/config/tools';
import { analytics } from '@/lib/analytics';
import { useTheme } from '@/theme';

const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** Opens a tool and records where from (Home, Tools screen, Profile) */
export function openTool(tool: ToolKey, path: string, source: string) {
  analytics.track({ name: 'tool_open', params: { tool, source } });
  router.push(path as Href);
}

/** One tool: icon, name, what it answers, arrow. The whole card is the button. */
export function ToolCard({
  tool,
  source,
  compact = false,
}: {
  tool: (typeof TOOLS)[number];
  source: string;
  /** Home's row: narrower, two-line description */
  compact?: boolean;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const title = t(`tools.${tool.key}.title`);
  const description = t(`tools.${tool.key}.description`);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${description}`}
      onPress={() => openTool(tool.key, tool.path, source)}
      testID={`tool-${tool.key}`}
      style={({ pressed }) => [
        compact ? styles.column : styles.row,
        {
          gap: theme.spacing.md,
          padding: theme.spacing.lg,
          borderRadius: theme.radius.lg,
          borderWidth: theme.layout.hairline,
          borderColor: theme.colors.border,
          backgroundColor: pressed ? theme.colors.surfacePressed : theme.colors.surface,
        },
      ]}
    >
      <View
        style={[
          styles.center,
          {
            width: theme.layout.minTouch,
            height: theme.layout.minTouch,
            borderRadius: theme.radius.pill,
            backgroundColor: theme.colors.primarySoft,
          },
        ]}
      >
        <Icon name={tool.icon} size={24} color="primary" />
      </View>
      <View style={[compact ? null : styles.flex, { gap: theme.spacing.xxs }]}>
        <View style={[styles.titleRow, { gap: theme.spacing.xs }]}>
          <Text variant="title3" numberOfLines={1} style={styles.shrink}>
            {title}
          </Text>
          {compact ? <Icon name="arrow-forward" size={16} color="text" /> : null}
        </View>
        <Text variant="label" color="textMuted" numberOfLines={compact ? 2 : 3}>
          {description}
        </Text>
      </View>
      {compact ? null : <Icon name="chevron-forward" size={20} color="textMuted" />}
    </Pressable>
  );
}

/** Tools: Locate Score and the two loan calculators, from Home and Profile. */
export function ToolsScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <Screen header={<Header title={t('tools.title')} onBack={back} />} testID="tools">
      <View style={{ gap: theme.spacing.md, paddingTop: theme.spacing.lg }}>
        <Text variant="body" color="textMuted">
          {t('tools.intro')}
        </Text>
        {TOOLS.map((tool) => (
          <ToolCard key={tool.key} tool={tool} source="tools" />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  column: { alignItems: 'flex-start' },
  titleRow: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
});
