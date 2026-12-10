import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import {
  inLeadGroup,
  LEAD_GROUPS,
  leadGroupCounts,
  newestLeads,
  searchLeads,
  type LeadGroup,
} from '@/api/domain/portal';
import { LEAD_STATUSES, portalService, type LeadStatus, type OwnerLead } from '@/api/portal';
import {
  Badge,
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorState,
  Header,
  Input,
  Screen,
  Select,
  Skeleton,
  SkeletonGroup,
  Text,
  useToast,
  type BadgeKind,
} from '@/components/ui';
import { openExternal } from '@/lib/links';
import { authSession, useAuthStore } from '@/stores/auth-store';
import { useTheme } from '@/theme';

const close = () => (router.canGoBack() ? router.back() : router.replace('/post-property'));

/** Per account; account data, so not kept between launches */
export const leadsKey = (userId: string | undefined) => ['owner-leads', userId ?? 'guest'] as const;

const STATUS_BADGE: Record<LeadStatus, BadgeKind> = {
  New: 'newLaunch',
  Contacted: 'underConstruction',
  Warm: 'underConstruction',
  Hot: 'ultraLuxury',
  Converted: 'readyToMove',
  Closed: 'neutral',
};

function LeadCard({
  lead,
  index,
  onStatus,
}: {
  lead: OwnerLead;
  index: number;
  onStatus: (lead: OwnerLead, status: LeadStatus) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const name = lead.name?.trim() || t('leadsPage.unnamed');
  const received = lead.createdAt ? new Date(lead.createdAt).toLocaleDateString('en-IN') : null;
  return (
    <Card style={{ gap: theme.spacing.sm }} testID={`lead-${index}`}>
      <View style={[styles.row, { gap: theme.spacing.sm }]}>
        <View style={[styles.flex, { gap: theme.spacing.xxs }]}>
          <Text variant="bodyStrong" numberOfLines={1}>
            {name}
          </Text>
          <Text variant="caption" color="textMuted">
            {[
              `#${lead.id}`,
              lead.propertyId ? t('leadsPage.property', { id: lead.propertyId }) : null,
              received,
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </View>
        <Badge label={t(`leadsPage.status.${lead.status}`)} kind={STATUS_BADGE[lead.status]} />
      </View>
      <Text variant="body" color={lead.message?.trim() ? 'text' : 'textMuted'} numberOfLines={4}>
        {lead.message?.trim() || t('leadsPage.noMessage')}
      </Text>
      {lead.enquiryFrom?.trim() || lead.pageName?.trim() ? (
        <Text variant="caption" color="textMuted">
          {t('leadsPage.source', {
            source: lead.enquiryFrom?.trim() || t('leadsPage.defaultSource'),
            page: lead.pageName?.trim() || '—',
          })}
        </Text>
      ) : null}
      <View style={[styles.row, styles.wrap, { gap: theme.spacing.sm }]}>
        {lead.phone ? (
          <Button
            variant="secondary"
            dense
            icon="call-outline"
            label={t('leadsPage.call')}
            accessibilityHint={name}
            onPress={() => void openExternal(`tel:${lead.phone}`)}
            testID={`lead-${index}-call`}
          />
        ) : null}
        {lead.email ? (
          <Button
            variant="ghost"
            dense
            icon="mail-outline"
            label={t('leadsPage.email')}
            accessibilityHint={name}
            onPress={() => void openExternal(`mailto:${lead.email}`)}
            testID={`lead-${index}-email`}
          />
        ) : null}
      </View>
      <Select
        label={t('leadsPage.statusLabel')}
        value={lead.status}
        options={LEAD_STATUSES.map((status) => ({
          value: status,
          label: t(`leadsPage.status.${status}`),
        }))}
        onChange={(status) => onStatus(lead, status)}
        testID={`lead-${index}-status`}
      />
    </Card>
  );
}

/**
 * The portal's Leads page: buyer enquiries on the user's listings, newest first, with the
 * website's count cards (each filters by the statuses it counts), search, call / email, and the
 * lead status (New → Contacted → Warm → Hot → Converted / Closed), saved straight away.
 */
export function LeadsScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const [group, setGroup] = useState<LeadGroup>('all');
  const [query, setQuery] = useState('');
  const leads = useQuery({
    queryKey: leadsKey(user?.id),
    queryFn: () => authSession().withAuth((token) => portalService().leads(token)),
    enabled: Boolean(user),
    staleTime: 60_000,
    gcTime: 0,
  });

  const counts = useMemo(() => leadGroupCounts(leads.data ?? []), [leads.data]);
  const shown = useMemo(
    () =>
      searchLeads(newestLeads(leads.data ?? []), query).filter((lead) => inLeadGroup(lead, group)),
    [leads.data, query, group],
  );

  const changeStatus = async (lead: OwnerLead, status: LeadStatus) => {
    if (status === lead.status) return;
    const key = leadsKey(user?.id);
    const before = queryClient.getQueryData<OwnerLead[]>(key);
    // Shown at once; put back if the server says no (the website does the same)
    queryClient.setQueryData<OwnerLead[]>(key, (current) =>
      current?.map((item) => (item.id === lead.id ? { ...item, status } : item)),
    );
    try {
      await authSession().withAuth((token) =>
        portalService().setLeadStatus(token, lead.id, status),
      );
    } catch {
      queryClient.setQueryData(key, before);
      toast({ message: t('leadsPage.statusFailed'), kind: 'error' });
    }
  };

  const header = <Header title={t('leadsPage.title')} onBack={close} />;

  if (!user) {
    return (
      <Screen header={header}>
        <EmptyState
          icon="person-outline"
          title={t('postProperty.signInTitle')}
          message={t('leadsPage.signIn')}
          actionLabel={t('profile.login')}
          onAction={() => router.push('/login?next=/leads' as Href)}
        />
      </Screen>
    );
  }

  return (
    <Screen
      scroll
      header={header}
      keyboard
      contentContainerStyle={{ paddingTop: theme.spacing.lg }}
    >
      <View style={{ gap: theme.spacing.lg }} testID="leads">
        <Text variant="body" color="textMuted">
          {t('leadsPage.subtitle')}
        </Text>
        {leads.isPending ? (
          <SkeletonGroup>
            <View style={{ gap: theme.spacing.md }}>
              <Skeleton height={40} radius="pill" />
              <Skeleton height={160} radius="lg" />
            </View>
          </SkeletonGroup>
        ) : leads.isError ? (
          <ErrorState error={leads.error} onRetry={() => void leads.refetch()} />
        ) : !leads.data.length ? (
          <EmptyState
            icon="people-outline"
            title={t('leadsPage.emptyTitle')}
            message={t('leadsPage.emptyMessage')}
            actionLabel={t('leadsPage.addListing')}
            onAction={() => router.push('/post-listing' as Href)}
          />
        ) : (
          <>
            <View style={[styles.row, styles.wrap, { gap: theme.spacing.sm }]}>
              {(Object.keys(LEAD_GROUPS) as LeadGroup[]).map((key) => (
                <Chip
                  key={key}
                  label={`${t(`leadsPage.groups.${key}`)} · ${counts[key]}`}
                  selected={group === key}
                  onPress={() => setGroup(key)}
                  testID={`leads-group-${key}`}
                />
              ))}
            </View>
            <Input
              label={t('leadsPage.search')}
              placeholder={t('leadsPage.searchPlaceholder')}
              value={query}
              onChangeText={setQuery}
              autoCapitalize="none"
              autoCorrect={false}
              testID="leads-search"
            />
            <Text variant="label" color="textMuted" testID="leads-count">
              {t('leadsPage.showing', { shown: shown.length, total: leads.data.length })}
            </Text>
            {shown.length ? (
              shown.map((lead, index) => (
                <LeadCard
                  key={lead.id}
                  lead={lead}
                  index={index}
                  onStatus={(item, status) => void changeStatus(item, status)}
                />
              ))
            ) : (
              <EmptyState
                icon="search"
                title={t('leadsPage.noMatchTitle')}
                message={t('leadsPage.noMatchMessage')}
                actionLabel={t('leadsPage.clear')}
                onAction={() => {
                  setGroup('all');
                  setQuery('');
                }}
              />
            )}
          </>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  wrap: { flexWrap: 'wrap' },
  flex: { flex: 1 },
});
