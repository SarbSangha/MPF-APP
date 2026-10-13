import { useQuery } from '@tanstack/react-query';

import { listingService } from '@/api/listings';
import { authSession, useAuthStore } from '@/stores/auth-store';

/** Per account, so one user's listings never show for the next person on the phone. */
export const myListingsKey = (userId: string | undefined) =>
  ['my-listings', userId ?? 'guest'] as const;

/** The signed-in user's posted properties (not persisted: it is account data). */
export function useMyListings() {
  const user = useAuthStore((state) => state.user);
  return useQuery({
    queryKey: myListingsKey(user?.id),
    queryFn: () => authSession().withAuth((token) => listingService().list(token)),
    enabled: Boolean(user),
    staleTime: 60_000,
    gcTime: 0,
    meta: { persist: false },
  });
}
