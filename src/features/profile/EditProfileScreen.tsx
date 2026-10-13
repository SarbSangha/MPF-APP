import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import {
  formatIndianPhone,
  validateLeadEmail,
  validateLeadName,
} from '@/api/domain/lead-validation';
import { Button, EmptyState, Header, Input, Screen, Text, useToast } from '@/components/ui';
import { authSession, useAuthStore } from '@/stores/auth-store';
import { useTheme } from '@/theme';

/** Name and email with the website's lead-form rules; email is optional on a profile. */
export const profileSchema = z.object({
  name: z.string().superRefine((value, ctx) => {
    const error = validateLeadName(value);
    if (error) ctx.addIssue({ code: 'custom', message: error });
  }),
  email: z.string().superRefine((value, ctx) => {
    const error = validateLeadEmail(value, { required: false });
    if (error) ctx.addIssue({ code: 'custom', message: error });
  }),
});
export type ProfileForm = z.infer<typeof profileSchema>;

const back = () => (router.canGoBack() ? router.back() : router.replace('/profile'));

export function EditProfileScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const toast = useToast();
  const user = useAuthStore((state) => state.user);
  const [failure, setFailure] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: user?.name ?? '', email: user?.email ?? '' },
  });

  const header = <Header title={t('editProfile.title')} onBack={back} />;
  if (!user) {
    return (
      <Screen header={header}>
        <EmptyState
          icon="person-outline"
          title={t('editProfile.signedOut')}
          actionLabel={t('profile.login')}
          onAction={() => router.push('/login')}
        />
      </Screen>
    );
  }

  const save = handleSubmit(async (values) => {
    setFailure(null);
    try {
      await authSession().updateProfile(values);
      toast({ message: t('editProfile.saved'), kind: 'success' });
      back();
    } catch (error) {
      setFailure(error instanceof Error ? error.message : t('errors.unexpected'));
    }
  });

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Screen scroll header={header}>
        <View style={{ gap: theme.spacing.lg, paddingTop: theme.spacing.lg }}>
          <Controller
            control={control}
            name="name"
            render={({ field, fieldState }) => (
              <Input
                label={t('editProfile.name')}
                required
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={fieldState.error?.message}
                autoComplete="name"
                textContentType="name"
                autoCapitalize="words"
                testID="edit-name"
              />
            )}
          />
          <Controller
            control={control}
            name="email"
            render={({ field, fieldState }) => (
              <Input
                label={t('editProfile.email')}
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={fieldState.error?.message}
                keyboardType="email-address"
                autoComplete="email"
                textContentType="emailAddress"
                autoCapitalize="none"
                testID="edit-email"
              />
            )}
          />
          <Input
            label={t('editProfile.phone')}
            value={formatIndianPhone(user.phone)}
            editable={false}
            helper={t('editProfile.phoneHelper')}
            testID="edit-phone"
          />
          {failure ? (
            <Text variant="label" color="danger" accessibilityLiveRegion="assertive">
              {failure}
            </Text>
          ) : null}
          <Button
            label={t('editProfile.save')}
            size="lg"
            fullWidth
            loading={formState.isSubmitting}
            onPress={() => void save()}
            testID="edit-save"
          />
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
});
