import { router } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Header, Icon, Screen, Text } from '@/components/ui';
import { analytics } from '@/lib/analytics';
import { setAfterVerify, takeAfterVerify } from '@/stores/verified-phone-store';
import { useTheme } from '@/theme';

import { PhoneVerify } from './PhoneVerify';

const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

/**
 * Before Call or WhatsApp (user decision, 3 Dec 2026): verify the number once, then the call or
 * chat that opened this screen goes ahead (useVerifiedContact) and a lead reaches the sales team.
 */
export function VerifyPhoneScreen({ reason }: { reason: 'call' | 'whatsapp' }) {
  const theme = useTheme();
  const { t } = useTranslation();

  useEffect(() => {
    analytics.track({ name: 'phone_verify', params: { step: 'shown', reason } });
  }, [reason]);

  const cancel = () => {
    setAfterVerify(null);
    close();
  };

  return (
    <Screen keyboard header={<Header title={t('verify.title')} onBack={cancel} />} testID="verify">
      <View style={{ gap: theme.spacing.xl, paddingTop: theme.spacing.lg }}>
        <View style={{ gap: theme.spacing.sm }}>
          <View style={[styles.icon, { backgroundColor: theme.colors.primarySoft }]}>
            <Icon
              name={reason === 'call' ? 'call-outline' : 'logo-whatsapp'}
              size={32}
              color="onPrimarySoft"
            />
          </View>
          <Text variant="title2" accessibilityRole="header">
            {t(reason === 'call' ? 'verify.headingCall' : 'verify.headingWhatsApp')}
          </Text>
          <Text variant="body" color="textMuted">
            {t('verify.intro')}
          </Text>
        </View>
        <PhoneVerify
          reason={reason}
          onVerified={() => {
            close();
            // The call / chat this screen was opened for, once we're back on that screen
            const action = takeAfterVerify();
            if (action) requestAnimationFrame(action);
          }}
          onSkip={cancel}
          skipLabel={t('verify.notNow')}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  icon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
