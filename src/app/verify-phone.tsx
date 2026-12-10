import { useLocalSearchParams } from 'expo-router';

import { VerifyPhoneScreen } from '@/features/auth/VerifyPhoneScreen';

/** /verify-phone?reason=call|whatsapp — opened by Call / WhatsApp when the number isn't verified */
export default function VerifyPhoneRoute() {
  const { reason } = useLocalSearchParams<{ reason?: string }>();
  return <VerifyPhoneScreen reason={reason === 'whatsapp' ? 'whatsapp' : 'call'} />;
}
