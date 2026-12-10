import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import {
  formatIndianPhone,
  validateLeadName,
  validateLeadPhone,
} from '@/api/domain/lead-validation';
import { portalInitials, portalPersona, profileCompletion } from '@/api/domain/portal';
import { portalService, type OwnerProfile, type OwnerProfileEdit } from '@/api/portal';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Header,
  Icon,
  Input,
  Screen,
  Skeleton,
  SkeletonGroup,
  Text,
  useToast,
} from '@/components/ui';
import { authSession, useAuthStore } from '@/stores/auth-store';
import { useTheme } from '@/theme';

const close = () => (router.canGoBack() ? router.back() : router.replace('/account'));

export const ownerProfileKey = (userId: string | undefined) =>
  ['owner-profile', userId ?? 'guest'] as const;

const editOf = (profile: OwnerProfile): OwnerProfileEdit => ({
  fullName: profile.fullName ?? '',
  phone: profile.phone ?? '',
  location: profile.location ?? '',
  experience: profile.experience ?? '',
  bio: profile.bio ?? '',
});

function InfoRow({ label, value }: { label: string; value: string | null | undefined }) {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <View style={{ gap: theme.spacing.xxs }}>
      <Text variant="caption" color="textMuted">
        {label}
      </Text>
      <Text variant="body" color={value?.trim() ? 'text' : 'textMuted'}>
        {value?.trim() || t('ownerProfile.notProvided')}
      </Text>
    </View>
  );
}

/**
 * The portal's Profile page: who you are as an owner / broker (users/me) with your rating,
 * deals, experience, location and bio, how complete the profile is, and Edit (PUT users/me:
 * name, phone, location, experience, bio; the email can't change, as on the website).
 */
export function OwnerProfileScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const [editing, setEditing] = useState<OwnerProfileEdit | null>(null);
  const [errors, setErrors] = useState<Partial<Record<keyof OwnerProfileEdit, string>>>({});
  const [saving, setSaving] = useState(false);
  const profile = useQuery({
    queryKey: ownerProfileKey(user?.id),
    queryFn: () => authSession().withAuth((token) => portalService().profile(token)),
    enabled: Boolean(user),
    gcTime: 0,
  });

  const header = <Header title={t('ownerProfile.title')} onBack={close} />;

  if (!user) {
    return (
      <Screen header={header}>
        <EmptyState
          icon="person-outline"
          title={t('profile.guestTitle')}
          message={t('profile.guestMessage')}
          actionLabel={t('profile.login')}
          onAction={() => router.push('/login')}
        />
      </Screen>
    );
  }
  if (profile.isPending) {
    return (
      <Screen header={header}>
        <SkeletonGroup>
          <View style={{ gap: theme.spacing.md, paddingTop: theme.spacing.lg }}>
            <Skeleton height={120} radius="lg" />
            <Skeleton height={220} radius="lg" />
          </View>
        </SkeletonGroup>
      </Screen>
    );
  }
  if (profile.isError) {
    return (
      <Screen header={header}>
        <ErrorState error={profile.error} onRetry={() => void profile.refetch()} />
      </Screen>
    );
  }

  const data = profile.data;
  const name = data.fullName?.trim() || user.name || t('portal.fallbackName');
  const completion = profileCompletion(data);
  const set = (field: keyof OwnerProfileEdit) => (value: string) => {
    setEditing((current) => (current ? { ...current, [field]: value } : current));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const save = async () => {
    if (!editing) return;
    const found = {
      fullName: validateLeadName(editing.fullName) || undefined,
      phone: editing.phone.trim() ? validateLeadPhone(editing.phone) || undefined : undefined,
    };
    setErrors(found);
    if (found.fullName || found.phone) return;
    setSaving(true);
    try {
      const updated = await authSession().withAuth((token) =>
        portalService().updateProfile(token, editing),
      );
      queryClient.setQueryData(ownerProfileKey(user.id), updated);
      // The name on the account card and dashboard follows
      await authSession()
        .reloadProfile()
        .catch(() => undefined);
      setEditing(null);
      toast({ message: t('ownerProfile.saved'), kind: 'success' });
    } catch (error) {
      toast({
        message: error instanceof Error ? error.message : t('errors.unexpected'),
        kind: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const stats: [string, string][] = [
    [t('ownerProfile.deals'), String(data.totalDeals ?? 0)],
    [t('ownerProfile.experience'), data.experience?.trim() || '—'],
    [t('ownerProfile.completion'), `${completion}%`],
    [t('ownerProfile.rating'), data.rating ? data.rating.toFixed(1) : '—'],
  ];

  return (
    <Screen scroll keyboard header={header}>
      <View style={{ gap: theme.spacing.lg, paddingTop: theme.spacing.lg }} testID="owner-profile">
        <Card style={{ gap: theme.spacing.md }}>
          <View style={[styles.row, { gap: theme.spacing.md }]}>
            <View
              style={[
                styles.center,
                styles.avatar,
                { borderRadius: theme.radius.pill, backgroundColor: theme.colors.primarySoft },
              ]}
            >
              <Text variant="title2" color="onPrimarySoft">
                {portalInitials(name) || '?'}
              </Text>
            </View>
            <View style={[styles.flex, { gap: theme.spacing.xxs }]}>
              <Text variant="title2" numberOfLines={1} accessibilityRole="header">
                {name}
              </Text>
              <View style={[styles.row, styles.wrap, { gap: theme.spacing.sm }]}>
                <Badge
                  label={t(`ownerAuth.persona.${portalPersona(user.userType)}.title`)}
                  kind="readyToMove"
                />
                {data.verified ? (
                  <View style={[styles.row, { gap: theme.spacing.xxs }]}>
                    <Icon name="shield-checkmark" size={16} color="primary" />
                    <Text variant="label" color="primary">
                      {t('ownerProfile.verified')}
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>
          </View>
          <View
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={t('ownerProfile.completionA11y', { percent: completion })}
            style={{ gap: theme.spacing.xs }}
          >
            <Text variant="caption" color="textMuted">
              {t('ownerProfile.completionTip', { percent: completion })}
            </Text>
            <View
              style={{
                height: theme.spacing.xs,
                borderRadius: theme.radius.pill,
                backgroundColor: theme.colors.surfaceAlt,
                overflow: 'hidden',
              }}
            >
              <View
                style={{
                  height: '100%',
                  width: `${completion}%`,
                  backgroundColor: theme.colors.primary,
                }}
              />
            </View>
          </View>
        </Card>

        <View style={[styles.row, styles.wrap, { gap: theme.spacing.sm }]}>
          {stats.map(([label, value]) => (
            <Card key={label} style={[styles.stat, { gap: theme.spacing.xxs }]}>
              <Text variant="caption" color="textMuted">
                {label}
              </Text>
              <Text variant="title3" numberOfLines={1}>
                {value}
              </Text>
            </Card>
          ))}
        </View>

        {editing ? (
          <Card style={{ gap: theme.spacing.md }} testID="owner-profile-form">
            <Text variant="title3" accessibilityRole="header">
              {t('ownerProfile.editTitle')}
            </Text>
            <Input
              label={t('ownerProfile.fullName')}
              required
              value={editing.fullName}
              onChangeText={set('fullName')}
              error={errors.fullName}
              autoCapitalize="words"
              testID="owner-profile-name"
            />
            <Input
              label={t('ownerProfile.email')}
              value={data.email ?? ''}
              editable={false}
              helper={t('ownerProfile.emailFixed')}
            />
            <Input
              label={t('ownerProfile.phone')}
              prefix="+91"
              value={editing.phone}
              onChangeText={set('phone')}
              error={errors.phone}
              keyboardType="phone-pad"
              maxLength={16}
              testID="owner-profile-phone"
            />
            <Input
              label={t('ownerProfile.location')}
              placeholder={t('ownerProfile.locationHint')}
              value={editing.location}
              onChangeText={set('location')}
              testID="owner-profile-location"
            />
            <Input
              label={t('ownerProfile.experience')}
              placeholder={t('ownerProfile.experienceHint')}
              value={editing.experience}
              onChangeText={set('experience')}
              testID="owner-profile-experience"
            />
            <Input
              label={t('ownerProfile.bio')}
              value={editing.bio}
              onChangeText={set('bio')}
              multiline
              maxLength={1000}
              testID="owner-profile-bio"
            />
            <View style={[styles.row, { gap: theme.spacing.sm }]}>
              <View style={styles.flex}>
                <Button
                  variant="secondary"
                  label={t('profile.cancel')}
                  fullWidth
                  disabled={saving}
                  onPress={() => {
                    setEditing(null);
                    setErrors({});
                  }}
                />
              </View>
              <View style={styles.flex}>
                <Button
                  label={t('ownerProfile.save')}
                  fullWidth
                  loading={saving}
                  onPress={() => void save()}
                  testID="owner-profile-save"
                />
              </View>
            </View>
          </Card>
        ) : (
          <Card style={{ gap: theme.spacing.md }}>
            <View style={[styles.row, { gap: theme.spacing.md }]}>
              <Text variant="title3" accessibilityRole="header" style={styles.flex}>
                {t('ownerProfile.personal')}
              </Text>
              <Button
                variant="ghost"
                dense
                icon="create-outline"
                label={t('ownerProfile.edit')}
                onPress={() => setEditing(editOf(data))}
                testID="owner-profile-edit"
              />
            </View>
            <InfoRow label={t('ownerProfile.fullName')} value={data.fullName} />
            <InfoRow label={t('ownerProfile.email')} value={data.email} />
            <InfoRow
              label={t('ownerProfile.phone')}
              value={data.phone ? formatIndianPhone(data.phone) : null}
            />
            <InfoRow label={t('ownerProfile.location')} value={data.location} />
            <InfoRow label={t('ownerProfile.experience')} value={data.experience} />
            <InfoRow
              label={t('ownerProfile.memberSince')}
              value={data.createdAt ? new Date(data.createdAt).toLocaleDateString('en-IN') : null}
            />
            <InfoRow label={t('ownerProfile.bio')} value={data.bio} />
          </Card>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  wrap: { flexWrap: 'wrap' },
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  avatar: { width: 64, height: 64 },
  stat: { flexBasis: '47%', flexGrow: 1 },
});
