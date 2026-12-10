import { FlashList } from '@shopify/flash-list';
import { FEATURES } from '@/config/features';
import { router } from 'expo-router';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { EmptyState, Header, ProjectMiniCard, Text, useToast } from '@/components/ui';
import { useBackfillSnapshots } from '@/hooks/useBackfillSnapshots';
import { useOpenProject } from '@/hooks/useOpenProject';
import { analytics } from '@/lib/analytics';
import { useIsSignedIn } from '@/stores/auth-store';
import { useSavedStore, type SavedProject } from '@/stores/saved-store';
import { useTheme } from '@/theme';

/**
 * Saved tab: projects saved with the heart, kept on this phone (MMKV). They will sync with the
 * user's account after OTP login (Sprint 4, backend #5).
 */
export function SavedScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const toast = useToast();
  useBackfillSnapshots();
  const projects = useSavedStore((state) => state.projects);
  const signedIn = useIsSignedIn();
  const remove = useSavedStore((state) => state.remove);
  const toggle = useSavedStore((state) => state.toggle);
  const openProject = useOpenProject();

  const onRemove = (project: SavedProject) => {
    remove(project.slug);
    analytics.track({ name: 'save_item', params: { projectSlug: project.slug, saved: false } });
    toast({
      message: t('project.removed'),
      kind: 'info',
      action: { label: t('saved.undo'), onPress: () => toggle(project) },
    });
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <Header title={t('screens.saved.title')} />
      <FlashList
        data={projects}
        keyExtractor={(item) => item.slug}
        contentContainerStyle={{ padding: theme.layout.screenPadding }}
        ItemSeparatorComponent={() => <View style={{ height: theme.spacing.md }} />}
        ListHeaderComponent={
          projects.length ? (
            <View style={{ gap: theme.spacing.xxs, paddingBottom: theme.spacing.md }}>
              <Text variant="title3" accessibilityRole="header" accessibilityLiveRegion="polite">
                {t('saved.count', { count: projects.length })}
              </Text>
              <Text variant="caption" color="textMuted">
                {signedIn
                  ? t('saved.synced')
                  : FEATURES.accounts
                    ? t('saved.syncNote')
                    : t('saved.localNote')}
              </Text>
            </View>
          ) : null
        }
        renderItem={({ item, index }) => (
          <ProjectMiniCard
            name={item.name}
            image={item.image}
            locality={item.locality}
            price={item.price}
            builder={item.builder}
            status={item.status}
            onPress={() => openProject(item.slug)}
            action={{
              icon: 'heart',
              accessibilityLabel: t('saved.remove', { name: item.name }),
              onPress: () => onRemove(item),
            }}
            testID={`saved-project-${index}`}
          />
        )}
        ListEmptyComponent={
          <EmptyState
            icon="heart-outline"
            title={t('saved.emptyTitle')}
            message={t('saved.emptyMessage')}
            actionLabel={t('saved.browse')}
            onAction={() => router.push('/projects/all')}
          />
        }
        testID="saved-list"
      />
    </View>
  );
}
