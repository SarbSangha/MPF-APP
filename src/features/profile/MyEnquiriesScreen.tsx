import { FlashList } from '@shopify/flash-list';
import { router, type Href } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LEAD_PURPOSES, type LeadKind, type LeadPurpose } from '@/api/leads';
import { Badge, Card, EmptyState, Header, Text } from '@/components/ui';
import { useEnquiryStore } from '@/stores/enquiry-store';
import { useLeadStore } from '@/stores/lead-store';
import { useTheme } from '@/theme';

export interface EnquiryRow {
  id: string;
  status: 'sent' | 'waiting';
  kind: LeadKind;
  projectSlug: string | null;
  projectName: string | null;
  purpose: LeadPurpose | null;
  plan: string | null;
  at: number;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "13 Oct 2026" */
export function formatEnquiryDate(at: number): string {
  const date = new Date(at);
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

/** Waiting enquiries first (they need attention), then sent ones, newest first in each group. */
export function enquiryRows(
  sent: ReturnType<typeof useEnquiryStore.getState>['sent'],
  pending: ReturnType<typeof useLeadStore.getState>['pending'],
): EnquiryRow[] {
  const waiting: EnquiryRow[] = Object.entries(pending)
    .map(([key, item]) => ({
      id: `waiting-${key}`,
      status: 'waiting' as const,
      kind: item.input.kind,
      projectSlug: item.input.project?.slug ?? null,
      projectName: item.input.project?.name ?? null,
      purpose: item.input.purpose ?? null,
      plan: item.input.plan ?? null,
      at: item.savedAt,
    }))
    .sort((a, b) => b.at - a.at);
  const done: EnquiryRow[] = sent.map((item) => ({
    id: item.id,
    status: 'sent',
    kind: item.kind,
    projectSlug: item.projectSlug,
    projectName: item.projectName,
    purpose: item.purpose,
    plan: item.plan,
    at: item.sentAt,
  }));
  return [...waiting, ...done];
}

const back = () => (router.canGoBack() ? router.back() : router.replace('/profile'));

function Separator() {
  const theme = useTheme();
  return <View style={{ height: theme.spacing.md }} />;
}

/**
 * Enquiries made from this phone: what each was about, when, and whether it was sent or is still
 * waiting (offline or a server error). A waiting enquiry opens its form again, details restored;
 * a sent one opens the project. Nothing here comes from the server (no endpoint for app users).
 */
export function MyEnquiriesScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const sent = useEnquiryStore((state) => state.sent);
  const pending = useLeadStore((state) => state.pending);
  const rows = useMemo(() => enquiryRows(sent, pending), [sent, pending]);

  const open = (row: EnquiryRow) => {
    if (row.status === 'waiting') {
      router.push(
        (row.projectSlug
          ? `/enquiry?project=${row.projectSlug}&source=my_enquiries`
          : '/enquiry?source=my_enquiries') as Href,
      );
    } else if (row.projectSlug) {
      router.push(`/project/${row.projectSlug}` as Href);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <Header title={t('enquiries.title')} onBack={back} />
      <FlashList
        data={rows}
        keyExtractor={(item) => item.id}
        ItemSeparatorComponent={Separator}
        contentContainerStyle={{
          padding: theme.layout.screenPadding,
          paddingBottom: insets.bottom + theme.spacing.xxxl,
        }}
        renderItem={({ item, index }) => {
          const title =
            item.projectName ??
            (item.kind === 'expert-advice' ? t('enquiries.expert') : t('enquiries.general'));
          const purpose = item.purpose
            ? LEAD_PURPOSES.find((option) => option.key === item.purpose)?.label
            : item.plan
              ? t('enquiries.plan', { plan: item.plan })
              : item.kind === 'expert-advice'
                ? t('enquiries.expert')
                : t('enquiries.callback');
          const status = t(`enquiries.status.${item.status}`);
          const date = formatEnquiryDate(item.at);
          const pressable = item.status === 'waiting' || Boolean(item.projectSlug);
          const body = (
            <>
              <View style={[styles.row, { gap: theme.spacing.md }]}>
                <Text variant="title3" numberOfLines={2} style={styles.flex}>
                  {title}
                </Text>
                <Badge
                  label={status}
                  kind={item.status === 'sent' ? 'readyToMove' : 'underConstruction'}
                />
              </View>
              <Text variant="label" color="textMuted">
                {purpose} · {date}
              </Text>
              {item.status === 'waiting' ? (
                <Text variant="label" color="primary">
                  {t('enquiries.sendNow')}
                </Text>
              ) : null}
            </>
          );
          const label = [title, purpose, date, status].join('. ');
          return pressable ? (
            <Card
              onPress={() => open(item)}
              accessibilityLabel={label}
              accessibilityHint={
                item.status === 'waiting' ? t('enquiries.sendNow') : t('enquiries.openProject')
              }
              style={{ gap: theme.spacing.xs }}
              testID={`enquiry-${index}`}
            >
              {body}
            </Card>
          ) : (
            <Card
              accessible
              accessibilityLabel={label}
              style={{ gap: theme.spacing.xs }}
              testID={`enquiry-${index}`}
            >
              {body}
            </Card>
          );
        }}
        ListHeaderComponent={
          rows.length ? (
            <Text variant="label" color="textMuted" style={{ paddingBottom: theme.spacing.md }}>
              {t('enquiries.note')}
            </Text>
          ) : null
        }
        ListEmptyComponent={
          <EmptyState
            icon="chatbubble-ellipses-outline"
            title={t('enquiries.emptyTitle')}
            message={t('enquiries.emptyMessage')}
            actionLabel={t('saved.browse')}
            onAction={() => router.push('/projects/all' as Href)}
          />
        }
        testID="enquiries-list"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  flex: { flex: 1 },
});
