import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Header, Icon, Text } from '@/components/ui';
import { LICENCES, type Licence } from '@/config/licences.generated';
import { openExternal } from '@/lib/links';
import { useTheme } from '@/theme';

const back = () => (router.canGoBack() ? router.back() : router.replace('/settings'));

function Row({ item }: { item: Licence }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${item.name}, ${item.version}, ${item.licence}`}
      onPress={() => void openExternal(item.url)}
      style={({ pressed }) => [
        styles.row,
        {
          gap: theme.spacing.md,
          minHeight: theme.layout.minTouch + theme.spacing.sm,
          paddingVertical: theme.spacing.sm,
          borderBottomColor: theme.colors.border,
          borderBottomWidth: theme.layout.hairline,
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      <View style={styles.flex}>
        <Text variant="body" numberOfLines={1}>
          {item.name}
        </Text>
        <Text variant="caption" color="textMuted">
          {item.version} · {item.licence}
        </Text>
      </View>
      <Icon name="open-outline" size={20} color="textSubtle" />
    </Pressable>
  );
}

/** The open-source packages in the app, with version and licence (generated at build time). */
export function LicencesScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.flex, { backgroundColor: theme.colors.background }]}>
      <Header title={t('settings.licences')} onBack={back} />
      <FlashList
        data={LICENCES}
        keyExtractor={(item) => item.name}
        renderItem={({ item }) => <Row item={item} />}
        contentContainerStyle={{
          paddingHorizontal: theme.layout.screenPadding,
          paddingBottom: insets.bottom + theme.spacing.xxl,
        }}
        ListHeaderComponent={
          <Text variant="label" color="textMuted" style={{ paddingVertical: theme.spacing.md }}>
            {t('settings.licencesIntro', { count: LICENCES.length })}
          </Text>
        }
        testID="licences-list"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
});
