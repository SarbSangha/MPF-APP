import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import type { OwnerCardLabels } from '@/api/domain/owner-listings';
import { formatRupees } from '@/api/domain/post-property';
import { listingPhotoUrl } from '@/api/listings';

/** The owner listing card's words and formats, for Home and the owner listings screens */
export function useOwnerCardLabels(): OwnerCardLabels {
  const { t } = useTranslation();
  return useMemo(
    () => ({
      bhk: (count) => t('ownerListings.bhk', { count }),
      baths: (count) => t('ownerListings.baths', { count }),
      priceOnRequest: t('ownerListings.priceOnRequest'),
      by: {
        OWNER: t('ownerListings.by.OWNER'),
        BROKER: t('ownerListings.by.BROKER'),
        any: t('ownerListings.by.any'),
      },
      price: formatRupees,
      photo: listingPhotoUrl,
    }),
    [t],
  );
}
