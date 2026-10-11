import { forwardRef, useImperativeHandle, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { SORT_OPTIONS } from '@/api/domain/listing';
import { BottomSheet, RadioList, type BottomSheetHandle } from '@/components/ui';
import { analytics } from '@/lib/analytics';

import { useListing } from './listing-store';

export interface SortSheetHandle {
  open: () => void;
}

const OPTIONS = SORT_OPTIONS.map((option) => ({ value: option.key, label: option.label }));

/** The website's four sort orders; choosing one applies it immediately. */
export const SortSheet = forwardRef<SortSheetHandle, { onApplied: () => void }>(function SortSheet(
  { onApplied },
  ref,
) {
  const { t } = useTranslation();
  const sheet = useRef<BottomSheetHandle>(null);
  const sort = useListing((state) => state.filters.sort);
  const setFilter = useListing((state) => state.setFilter);

  useImperativeHandle(ref, () => ({ open: () => sheet.current?.present() }));

  return (
    <BottomSheet ref={sheet} title={t('listing.sortTitle')}>
      <RadioList
        accessibilityLabel={t('listing.sortTitle')}
        options={OPTIONS}
        value={sort}
        onChange={(next) => {
          if (next !== sort) {
            setFilter('sort', next);
            analytics.track({ name: 'sort_change', params: { sort: next } });
            onApplied();
          }
          sheet.current?.dismiss();
        }}
      />
    </BottomSheet>
  );
});
