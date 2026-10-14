import Slider from '@react-native-community/slider';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { fontFamily, useTheme } from '@/theme';

import { Text } from './Text';

export interface SliderFieldProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  /** Slider range and step. Typed values may go outside the range (the slider then sits at an end). */
  min: number;
  max: number;
  step: number;
  /** Shown before the typed value, e.g. "₹" */
  prefix?: string;
  /** Shown after the typed value, e.g. "%" or "months" */
  suffix?: string;
  /** A readable form of the value under the field, e.g. "₹ 50 L" or "20 years" */
  hint?: string;
  /** Allow decimals in the typed value (interest rate) */
  decimal?: boolean;
  testID?: string;
}

const clean = (text: string, decimal: boolean) =>
  decimal ? text.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1') : text.replace(/[^0-9]/g, '');

/**
 * A number that can be dragged or typed: a text box (exact values) above a slider (quick
 * changes), kept in step. Screen readers get an adjustable slider with the value read out.
 */
export function SliderField({
  label,
  value,
  onChange,
  min,
  max,
  step,
  prefix,
  suffix,
  hint,
  decimal = false,
  testID,
}: SliderFieldProps) {
  const theme = useTheme();
  // While typing, the box shows what was typed; otherwise it follows the value (slider, prefill)
  const [draft, setDraft] = useState('');
  const [focused, setFocused] = useState(false);
  const text = focused ? draft : String(value);

  return (
    <View style={{ gap: theme.spacing.xs }}>
      <View style={[styles.row, { gap: theme.spacing.md }]}>
        <Text variant="label" color="textMuted" style={styles.flex}>
          {label}
        </Text>
        <View
          style={[
            styles.row,
            {
              gap: theme.spacing.xs,
              borderColor: focused ? theme.colors.focus : theme.colors.borderStrong,
              borderWidth: focused ? 2 : theme.layout.hairline,
              borderRadius: theme.radius.md,
              backgroundColor: theme.colors.surface,
              paddingHorizontal: theme.spacing.md,
              minHeight: theme.layout.minTouch,
              minWidth: 136,
            },
          ]}
        >
          {prefix ? (
            <Text variant="body" color="textMuted">
              {prefix}
            </Text>
          ) : null}
          <TextInput
            value={text}
            onChangeText={(next) => {
              const cleaned = clean(next, decimal);
              setDraft(cleaned);
              const parsed = Number(cleaned);
              if (cleaned !== '' && Number.isFinite(parsed)) onChange(parsed);
              else if (cleaned === '') onChange(0);
            }}
            onFocus={() => {
              setDraft(String(value));
              setFocused(true);
            }}
            onBlur={() => setFocused(false)}
            keyboardType={decimal ? 'decimal-pad' : 'number-pad'}
            accessibilityLabel={suffix ? `${label}, ${suffix}` : label}
            selectTextOnFocus
            style={[
              theme.typography.bodyStrong,
              styles.input,
              { color: theme.colors.text, fontFamily: fontFamily.semibold },
            ]}
            testID={testID}
          />
          {suffix ? (
            <Text variant="body" color="textMuted">
              {suffix}
            </Text>
          ) : null}
        </View>
      </View>
      <Slider
        value={Math.min(max, Math.max(min, value))}
        minimumValue={min}
        maximumValue={max}
        step={step}
        onValueChange={(next) => onChange(decimal ? Number(next.toFixed(2)) : Math.round(next))}
        minimumTrackTintColor={theme.colors.primary}
        maximumTrackTintColor={theme.colors.borderStrong}
        thumbTintColor={theme.colors.primary}
        accessibilityLabel={label}
        accessibilityValue={{ min, max, now: value, text: hint ?? String(value) }}
        style={{ height: theme.layout.minTouch }}
        testID={testID ? `${testID}-slider` : undefined}
      />
      {hint ? (
        <Text variant="caption" color="textMuted">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  input: { flex: 1, alignSelf: 'stretch', paddingVertical: 0, textAlign: 'right' },
});
