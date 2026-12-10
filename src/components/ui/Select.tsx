import { useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme';

import { BottomSheet, type BottomSheetHandle } from './BottomSheet';
import { Icon } from './Icon';
import { RadioList, type RadioOption } from './RadioList';
import { SheetSearchField } from './SheetSearchField';
import { Text } from './Text';

export type SelectOption<V extends string> = RadioOption<V>;

export interface SelectProps<V extends string> {
  label: string;
  value: V | null;
  options: readonly SelectOption<V>[];
  onChange: (value: V) => void;
  placeholder?: string;
  error?: string;
  /**
   * Long lists (localities): a search box at the top of the sheet filters the options as you type
   * (any part of the label, any case).
   */
  searchable?: boolean;
  searchPlaceholder?: string;
  /** "No locality matches “…”" */
  noMatchText?: (query: string) => string;
  /**
   * With `searchable`: offer what was typed as a choice when it isn't in the list ("Use “…”").
   * The typed text becomes the value, so only for free-text values.
   */
  customOption?: (query: string) => string;
  /** For tests: the field; its search box is `${testID}-search` */
  testID?: string;
}

/** Field that opens a bottom sheet of options (city picker, sort, enquiry type). */
export function Select<V extends string>({
  label,
  value,
  options,
  onChange,
  placeholder = 'Choose',
  error,
  searchable = false,
  searchPlaceholder = 'Search',
  noMatchText = (query) => `Nothing matches “${query}”`,
  customOption,
  testID,
}: SelectProps<V>) {
  const theme = useTheme();
  const sheet = useRef<BottomSheetHandle>(null);
  const [query, setQuery] = useState('');
  const custom = customOption && value && !options.some((option) => option.value === value);
  const selected =
    options.find((option) => option.value === value) ??
    (custom ? { value, label: value } : undefined);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!searchable || !q) return options;
    const matches = options.filter((option) => option.label.toLowerCase().includes(q));
    const exact = matches.some((option) => option.label.toLowerCase() === q);
    return customOption && !exact
      ? [
          ...matches,
          {
            value: query.trim() as V,
            label: customOption(query.trim()),
            icon: 'add-circle-outline' as const,
          },
        ]
      : matches;
  }, [options, query, searchable, customOption]);

  return (
    <View style={{ gap: theme.spacing.xs }}>
      <Text variant="label">{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${selected?.label ?? 'not chosen'}`}
        accessibilityHint="Opens a list of options"
        testID={testID}
        onPress={() => {
          setQuery('');
          sheet.current?.present();
        }}
        style={({ pressed }) => [
          styles.field,
          {
            minHeight: theme.layout.minTouch,
            borderRadius: theme.radius.md,
            borderWidth: error ? 2 : theme.layout.hairline,
            borderColor: error ? theme.colors.danger : theme.colors.borderStrong,
            backgroundColor: pressed ? theme.colors.surfacePressed : theme.colors.surface,
            paddingHorizontal: theme.spacing.md,
          },
        ]}
      >
        <Text variant="body" color={selected ? 'text' : 'textSubtle'} style={styles.flex}>
          {selected?.label ?? placeholder}
        </Text>
        <Icon name="chevron-down" size={20} color="textMuted" />
      </Pressable>
      {error ? (
        <Text variant="caption" color="danger">
          {error}
        </Text>
      ) : null}

      <BottomSheet ref={sheet} title={label}>
        {searchable ? (
          <SheetSearchField
            value={query}
            onChangeText={setQuery}
            placeholder={searchPlaceholder}
            testID={testID && `${testID}-search`}
          />
        ) : null}
        {shown.length ? (
          <RadioList
            accessibilityLabel={label}
            options={shown}
            value={value}
            onChange={(next) => {
              onChange(next);
              sheet.current?.dismiss();
            }}
          />
        ) : (
          <Text variant="body" color="textMuted" style={{ paddingVertical: theme.spacing.md }}>
            {noMatchText(query.trim())}
          </Text>
        )}
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
});
