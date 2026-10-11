import { BottomSheetTextInput } from '@gorhom/bottom-sheet';
import { forwardRef, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { STATIC_CITIES } from '@/api/domain/static-cities';
import { BottomSheet, Icon, RadioList, Text, type BottomSheetHandle } from '@/components/ui';
import { analytics } from '@/lib/analytics';
import { useCityStore } from '@/stores/city-store';
import { useTheme } from '@/theme';

export interface CityPickerHandle {
  open: () => void;
}

const ALL = '__all__';

/** City picker with search. The choice is remembered (city store) and drives Home's sections. */
export const CityPickerSheet = forwardRef<CityPickerHandle>(function CityPickerSheet(_props, ref) {
  const theme = useTheme();
  const { t } = useTranslation();
  const sheet = useRef<BottomSheetHandle>(null);
  const citySlug = useCityStore((state) => state.citySlug);
  const setCity = useCityStore((state) => state.setCity);
  const [query, setQuery] = useState('');
  // Uncontrolled input (no `value`): fast typing can't drop characters on Android. Re-keyed to
  // start empty each time the sheet opens.
  const [inputKey, setInputKey] = useState(0);

  useImperativeHandle(ref, () => ({
    open: () => {
      setQuery('');
      setInputKey((key) => key + 1);
      sheet.current?.present();
    },
  }));

  const options = useMemo(() => {
    const q = query.trim().toLowerCase();
    const cities = STATIC_CITIES.filter(
      (city) => !q || city.name.toLowerCase().includes(q) || city.state.toLowerCase().includes(q),
    ).map((city) => ({ value: city.slug, label: city.name, detail: city.state || undefined }));
    return q ? cities : [{ value: ALL, label: t('home.allCities') }, ...cities];
  }, [query, t]);

  return (
    <BottomSheet ref={sheet} title={t('home.cityPickerTitle')}>
      <View
        style={[
          styles.search,
          {
            backgroundColor: theme.colors.surfaceAlt,
            borderRadius: theme.radius.md,
            minHeight: theme.layout.minTouch,
            paddingHorizontal: theme.spacing.md,
            gap: theme.spacing.sm,
          },
        ]}
      >
        <Icon name="search" size={20} color="textMuted" />
        {/* BottomSheetTextInput keeps the field above the keyboard inside the sheet */}
        <BottomSheetTextInput
          key={inputKey}
          onChangeText={setQuery}
          placeholder={t('home.citySearch')}
          accessibilityLabel={t('home.citySearch')}
          placeholderTextColor={theme.colors.textSubtle}
          autoCorrect={false}
          style={[styles.input, theme.typography.body, { color: theme.colors.text }]}
        />
      </View>
      {options.length ? (
        <RadioList
          accessibilityLabel={t('home.cityPickerTitle')}
          options={options}
          value={citySlug ?? ALL}
          onChange={(value) => {
            const next = value === ALL ? null : value;
            setCity(next);
            analytics.track({
              name: 'city_change',
              params: { city: next ?? 'all', source: 'home' },
            });
            sheet.current?.dismiss();
          }}
        />
      ) : (
        <Text variant="body" color="textMuted">
          {t('home.noCityMatch', { query: query.trim() })}
        </Text>
      )}
    </BottomSheet>
  );
});

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center' },
  input: { flex: 1, paddingVertical: 8 },
});
