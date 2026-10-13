import { Controller, useFormContext } from 'react-hook-form';
import { View } from 'react-native';

import type { ListingForm } from '@/api/domain/post-property';
import { Checkbox, Chip, Input, Text, type InputProps } from '@/components/ui';
import { useTheme } from '@/theme';

type TextFieldName = {
  [K in keyof ListingForm]: ListingForm[K] extends string ? K : never;
}[keyof ListingForm];
type BooleanFieldName = {
  [K in keyof ListingForm]: ListingForm[K] extends boolean ? K : never;
}[keyof ListingForm];

/** A text input bound to the wizard's form. */
export function TextField({
  name,
  ...input
}: { name: TextFieldName } & Omit<InputProps, 'value' | 'onChangeText' | 'error'>) {
  const { control, clearErrors } = useFormContext<ListingForm>();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Input
          {...input}
          value={field.value}
          // An error from the last "Save and continue" goes away as soon as the field changes
          onChangeText={(value) => {
            field.onChange(value);
            if (fieldState.error) clearErrors(name);
          }}
          onBlur={field.onBlur}
          error={fieldState.error?.message}
          testID={`listing-${name}`}
        />
      )}
    />
  );
}

/** Whole numbers or decimals from the number pad (areas, prices, floors). */
export function NumberField(props: Parameters<typeof TextField>[0]) {
  return <TextField keyboardType="numeric" inputMode="decimal" {...props} />;
}

export interface ChoiceOption {
  value: string;
  label: string;
}

/**
 * One choice from a short list, as chips (a radio group to screen readers). `onPick` lets a step
 * apply side effects (changing the property type clears fields that no longer apply).
 */
export function ChoiceField({
  name,
  label,
  options,
  required = false,
  onPick,
}: {
  name: TextFieldName;
  label: string;
  options: readonly ChoiceOption[];
  required?: boolean;
  onPick?: (value: string) => void;
}) {
  const theme = useTheme();
  const { control, clearErrors } = useFormContext<ListingForm>();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <View
          style={{ gap: theme.spacing.sm }}
          accessibilityRole="radiogroup"
          accessibilityLabel={label}
        >
          <Text variant="label" color="textMuted">
            {label}
            {required ? ' *' : ''}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
            {options.map((option) => (
              <Chip
                key={option.value}
                label={option.label}
                selected={field.value === option.value}
                testID={`listing-${name}-${option.value}`}
                onPress={() => {
                  // Optional choices can be cleared by tapping the selected chip again
                  const next = field.value === option.value && !required ? '' : option.value;
                  if (onPick) onPick(next);
                  else field.onChange(next);
                  if (fieldState.error) clearErrors(name);
                }}
              />
            ))}
          </View>
          {fieldState.error ? (
            <Text variant="label" color="danger" accessibilityLiveRegion="polite">
              {fieldState.error.message}
            </Text>
          ) : null}
        </View>
      )}
    />
  );
}

export function CheckField({ name, label }: { name: BooleanFieldName; label: string }) {
  const { control, clearErrors } = useFormContext<ListingForm>();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Checkbox
          checked={field.value}
          onChange={(value) => {
            field.onChange(value);
            if (fieldState.error) clearErrors(name);
          }}
          label={label}
          accessibilityLabel={label}
          error={fieldState.error?.message}
          testID={`listing-${name}`}
        />
      )}
    />
  );
}

export const options = (values: readonly string[]): ChoiceOption[] =>
  values.map((value) => ({ value, label: value }));
