import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Controller, FormProvider, useForm, useFormContext, useWatch } from 'react-hook-form';
import {
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  BALCONIES,
  BATHROOMS,
  BEDROOM_RK,
  BEDROOMS,
  CONTACT_PREFERENCES,
  DESCRIPTION_MAX,
  EMPTY_LISTING,
  FACINGS,
  fieldVisibility,
  firstInvalidStep,
  formatRupees,
  FURNISHING,
  LISTING_TYPES,
  listingPayload,
  listingTitle,
  OCCUPANCY,
  STATUSES,
  STEP_COUNT,
  STEP_FIELDS,
  stepErrors,
  SUB_TYPES,
  withTypeChange,
  type ListingForm,
  type ListingStep,
  type ListingType,
} from '@/api/domain/post-property';
import { STATIC_CITIES } from '@/api/domain/static-cities';
import { listingService } from '@/api/listings';
import { catalogQueries } from '@/api/queries';
import { Button, Card, Chip, EmptyState, Header, Image, Select, Text } from '@/components/ui';
import { analytics } from '@/lib/analytics';
import type { Translation } from '@/lib/i18n/locales/en';
import { isOffline } from '@/lib/network';
import { authSession, useAuthStore } from '@/stores/auth-store';
import { useListingDraftStore } from '@/stores/listing-draft-store';
import { useTheme } from '@/theme';

import { CheckField, ChoiceField, NumberField, options, TextField } from './fields';
import { PhotosStep } from './PhotosStep';
import { myListingsKey } from './useMyListings';

const CITY_OPTIONS = STATIC_CITIES.map((city) => ({ value: city.name, label: city.name })).sort(
  (a, b) => a.label.localeCompare(b.label),
);

function BasicStep() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { control, getValues, reset } = useFormContext<ListingForm>();
  const [listingType, subType, status, description] = useWatch({
    control,
    name: ['listingType', 'subType', 'status', 'description'],
  });
  const shows = fieldVisibility({ listingType, subType, status });
  // Type changes clear the fields that no longer apply, in one update
  const change = (patch: Partial<ListingForm>) =>
    reset(withTypeChange(getValues(), patch), { keepErrors: true, keepDirty: true });

  return (
    <View style={{ gap: theme.spacing.lg }} testID="listing-step-1">
      <ChoiceField
        name="listingType"
        label={t('postProperty.fields.listingType')}
        required
        options={options(LISTING_TYPES)}
        onPick={(value) => change({ listingType: value })}
      />
      {listingType ? (
        <ChoiceField
          name="subType"
          label={t('postProperty.fields.subType')}
          required
          options={options(SUB_TYPES[listingType as ListingType] ?? [])}
          onPick={(value) => change({ subType: value })}
        />
      ) : null}
      <ChoiceField
        name="status"
        label={t('postProperty.fields.status')}
        required
        options={STATUSES}
        onPick={(value) => change({ status: value })}
      />
      {shows.possession ? (
        <TextField
          name="possession"
          label={t('postProperty.fields.possession')}
          required={subType !== 'Studio'}
          placeholder={t('postProperty.fields.possessionHint')}
        />
      ) : null}
      {shows.occupancy ? (
        <ChoiceField
          name="occupancy"
          label={t('postProperty.fields.occupancy')}
          options={options(OCCUPANCY)}
        />
      ) : null}
      <TextField
        name="description"
        label={t('postProperty.fields.description')}
        required
        multiline
        maxLength={DESCRIPTION_MAX}
        helper={t('postProperty.fields.descriptionHelper', {
          count: description.trim().length,
          max: DESCRIPTION_MAX,
        })}
      />
    </View>
  );
}

function LocationStep() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { control, clearErrors } = useFormContext<ListingForm>();
  const [listingType, subType, status] = useWatch({
    control,
    name: ['listingType', 'subType', 'status'],
  });
  const shows = fieldVisibility({ listingType, subType, status });
  const area = { helper: t('postProperty.fields.sqft') };
  return (
    <View style={{ gap: theme.spacing.lg }} testID="listing-step-2">
      <TextField name="projectName" label={t('postProperty.fields.projectName')} required />
      <TextField name="address" label={t('postProperty.fields.address')} required />
      <TextField name="locality" label={t('postProperty.fields.locality')} required />
      <Controller
        control={control}
        name="city"
        render={({ field, fieldState }) => (
          <Select
            label={`${t('postProperty.fields.city')} *`}
            value={field.value || null}
            options={CITY_OPTIONS}
            onChange={(value) => {
              field.onChange(value);
              if (fieldState.error) clearErrors('city');
            }}
            placeholder={t('postProperty.fields.cityPlaceholder')}
            error={fieldState.error?.message}
          />
        )}
      />
      <NumberField
        name="pincode"
        label={t('postProperty.fields.pincode')}
        required
        maxLength={6}
        inputMode="numeric"
      />
      {shows.carpetArea ? (
        <NumberField name="carpetArea" label={t('postProperty.fields.carpetArea')} {...area} />
      ) : null}
      {shows.builtUpArea ? (
        <NumberField name="builtUpArea" label={t('postProperty.fields.builtUpArea')} {...area} />
      ) : null}
      {shows.superBuiltUpArea ? (
        <NumberField
          name="superBuiltUpArea"
          label={t('postProperty.fields.superBuiltUpArea')}
          {...area}
        />
      ) : null}
      {shows.plotArea ? (
        <NumberField name="plotArea" label={t('postProperty.fields.plotArea')} {...area} />
      ) : null}
    </View>
  );
}

function ProfileStep() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { control } = useFormContext<ListingForm>();
  const [listingType, subType, status] = useWatch({
    control,
    name: ['listingType', 'subType', 'status'],
  });
  const shows = fieldVisibility({ listingType, subType, status });
  const rupees = { helper: t('postProperty.fields.rupees') };
  return (
    <View style={{ gap: theme.spacing.lg }} testID="listing-step-3">
      {shows.bedrooms ? (
        <ChoiceField
          name="bedrooms"
          label={t('postProperty.fields.bedrooms')}
          required
          options={subType === 'Studio' ? [BEDROOM_RK, ...BEDROOMS] : BEDROOMS}
        />
      ) : null}
      {shows.bathrooms ? (
        <ChoiceField
          name="bathrooms"
          label={t('postProperty.fields.bathrooms')}
          required
          options={options(BATHROOMS)}
        />
      ) : null}
      {shows.balconies ? (
        <ChoiceField
          name="balconies"
          label={t('postProperty.fields.balconies')}
          options={BALCONIES}
        />
      ) : null}
      {shows.furnished ? (
        <ChoiceField
          name="furnished"
          label={t('postProperty.fields.furnished')}
          options={options(FURNISHING)}
        />
      ) : null}
      {shows.floor ? (
        <View style={[styles.row, { gap: theme.spacing.md }]}>
          <View style={styles.flex}>
            <NumberField name="floor" label={t('postProperty.fields.floor')} inputMode="numeric" />
          </View>
          <View style={styles.flex}>
            <NumberField
              name="totalFloors"
              label={t('postProperty.fields.totalFloors')}
              inputMode="numeric"
            />
          </View>
        </View>
      ) : null}
      {shows.facing ? (
        <ChoiceField
          name="facing"
          label={t('postProperty.fields.facing')}
          options={options(FACINGS)}
        />
      ) : null}
      <NumberField name="totalPrice" label={t('postProperty.fields.totalPrice')} {...rupees} />
      {shows.pricePerSqFt ? (
        <NumberField
          name="pricePerSqFt"
          label={t('postProperty.fields.pricePerSqFt')}
          {...rupees}
        />
      ) : null}
      {shows.maintenanceCharges ? (
        <NumberField
          name="maintenanceCharges"
          label={t('postProperty.fields.maintenance')}
          {...rupees}
        />
      ) : null}
      {shows.bookingAmount ? (
        <NumberField
          name="bookingAmount"
          label={t('postProperty.fields.bookingAmount')}
          {...rupees}
        />
      ) : null}
    </View>
  );
}

function ContactStep() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { control, setValue } = useFormContext<ListingForm>();
  const amenityIds = useWatch({ control, name: 'amenityIds' });
  const amenities = useQuery(catalogQueries.amenities());
  return (
    <View style={{ gap: theme.spacing.lg }} testID="listing-step-5">
      {amenities.data?.length ? (
        <View
          style={{ gap: theme.spacing.sm }}
          accessibilityLabel={t('postProperty.fields.amenities')}
        >
          <Text variant="label" color="textMuted">
            {t('postProperty.fields.amenities')}
          </Text>
          <View style={[styles.wrap, { gap: theme.spacing.sm }]}>
            {amenities.data.map((amenity) => {
              const selected = amenityIds.includes(amenity.id);
              return (
                <Chip
                  key={amenity.id}
                  label={amenity.title}
                  selected={selected}
                  testID={`listing-amenity-${amenity.id}`}
                  onPress={() =>
                    setValue(
                      'amenityIds',
                      selected
                        ? amenityIds.filter((id) => id !== amenity.id)
                        : [...amenityIds, amenity.id],
                      { shouldDirty: true },
                    )
                  }
                />
              );
            })}
          </View>
        </View>
      ) : null}
      <TextField
        name="contactName"
        label={t('postProperty.fields.contactName')}
        required
        autoComplete="name"
        autoCapitalize="words"
      />
      <TextField
        name="contactPhone"
        label={t('postProperty.fields.contactPhone')}
        required
        prefix="+91"
        keyboardType="phone-pad"
        maxLength={16}
      />
      <TextField
        name="contactEmail"
        label={t('postProperty.fields.contactEmail')}
        required
        keyboardType="email-address"
        autoCapitalize="none"
      />
      <ChoiceField
        name="contactPreference"
        label={t('postProperty.fields.contactPreference')}
        required
        options={options(CONTACT_PREFERENCES)}
      />
      <CheckField name="truthfulDeclaration" label={t('postProperty.fields.truthful')} />
      <CheckField name="dpdpConsent" label={t('postProperty.fields.dpdp')} />
    </View>
  );
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.row, { gap: theme.spacing.md }]}>
      <Text variant="label" color="textMuted" style={styles.flex}>
        {label}
      </Text>
      <Text variant="label" style={styles.reviewValue}>
        {value}
      </Text>
    </View>
  );
}

function ReviewStep({ onEdit }: { onEdit: (step: ListingStep) => void }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { getValues } = useFormContext<ListingForm>();
  const form = getValues();
  const section = (step: ListingStep, rows: [string, string][]) => (
    <Card style={{ gap: theme.spacing.sm }} testID={`listing-review-${step}`}>
      <View style={[styles.row, { gap: theme.spacing.md }]}>
        <Text variant="title3" accessibilityRole="header" style={styles.flex}>
          {t(`postProperty.steps.s${step}`)}
        </Text>
        <Button
          variant="ghost"
          label={t('postProperty.edit')}
          onPress={() => onEdit(step)}
          testID={`listing-review-edit-${step}`}
        />
      </View>
      {rows
        .filter(([, value]) => value)
        .map(([label, value]) => (
          <ReviewRow key={label} label={label} value={value} />
        ))}
    </Card>
  );
  const f = (key: keyof Translation['postProperty']['fields']) => t(`postProperty.fields.${key}`);
  const sqft = (value: string) => (value ? `${value} sq ft` : '');
  return (
    <View style={{ gap: theme.spacing.lg }} testID="listing-step-6">
      <View style={{ gap: theme.spacing.xs }}>
        <Text variant="title2" accessibilityRole="header" testID="listing-review-title">
          {listingTitle(form)}
        </Text>
        <Text variant="body" color="textMuted">
          {t('postProperty.reviewIntro')}
        </Text>
      </View>
      {form.photos[0] ? (
        <Image
          uri={form.photos[0].uri}
          alt={t('postProperty.photos.cover')}
          style={{ height: 180, borderRadius: theme.radius.md }}
        />
      ) : null}
      {section(1, [
        [f('listingType'), `${form.listingType} · ${form.subType}`],
        [f('status'), STATUSES.find((item) => item.value === form.status)?.label ?? ''],
        [f('possession'), form.possession],
        [f('occupancy'), form.occupancy],
        [f('description'), form.description.trim()],
      ])}
      {section(2, [
        [f('projectName'), form.projectName],
        [f('address'), form.address],
        [f('locality'), `${form.locality}, ${form.city} ${form.pincode}`],
        [f('carpetArea'), sqft(form.carpetArea)],
        [f('builtUpArea'), sqft(form.builtUpArea)],
        [f('superBuiltUpArea'), sqft(form.superBuiltUpArea)],
        [f('plotArea'), sqft(form.plotArea)],
      ])}
      {section(3, [
        [
          f('bedrooms'),
          form.bedrooms === '1RK' ? '1 RK' : form.bedrooms ? `${form.bedrooms} BHK` : '',
        ],
        [f('bathrooms'), form.bathrooms],
        [f('balconies'), BALCONIES.find((item) => item.value === form.balconies)?.label ?? ''],
        [f('furnished'), form.furnished],
        [
          f('floor'),
          form.floor && form.totalFloors ? `${form.floor} of ${form.totalFloors}` : form.floor,
        ],
        [f('facing'), form.facing],
        [f('totalPrice'), form.totalPrice ? formatRupees(Number(form.totalPrice)) : ''],
      ])}
      {section(4, [
        [t('postProperty.steps.s4'), t('postProperty.photos.total', { count: form.photos.length })],
      ])}
      {section(5, [
        [f('amenities'), form.amenityIds.length ? String(form.amenityIds.length) : ''],
        [f('contactName'), form.contactName],
        [f('contactPhone'), form.contactPhone],
        [f('contactEmail'), form.contactEmail],
        [f('contactPreference'), form.contactPreference],
      ])}
    </View>
  );
}

/**
 * Post Property: the website's five steps plus a review, one screen per step. Every Next, Back
 * and exit saves the draft on the phone, so it can be resumed later. Submitting needs an account
 * and goes through ListingService (the mock until the backend has an app endpoint).
 */
export function ListingWizardScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const scroll = useRef<ScrollView>(null);
  const [initial] = useState(() => useListingDraftStore.getState().draft);
  const [step, setStep] = useState<ListingStep>(initial?.step ?? 1);
  const [phase, setPhase] = useState<'editing' | 'submitting' | 'done'>('editing');
  const [failure, setFailure] = useState<string | null>(null);

  const defaults = useMemo<ListingForm>(
    () =>
      initial?.form ?? {
        ...EMPTY_LISTING,
        contactName: user?.name ?? '',
        contactPhone: user?.phone ?? '',
        contactEmail: user?.email ?? '',
      },
    [initial, user],
  );
  const methods = useForm<ListingForm>({ defaultValues: defaults });
  const { getValues, setError, clearErrors } = methods;

  const saveDraft = useCallback(
    (at: ListingStep) => useListingDraftStore.getState().save(getValues(), at),
    [getValues],
  );

  const goTo = useCallback(
    (next: ListingStep) => {
      saveDraft(next);
      setStep(next);
      setFailure(null);
      scroll.current?.scrollTo({ y: 0, animated: false });
    },
    [saveDraft],
  );

  /** Shows this step's errors; true when there are none. */
  const validate = useCallback(
    (which: ListingStep) => {
      const errors = stepErrors(which, getValues());
      clearErrors([...STEP_FIELDS[which]]);
      for (const [field, message] of Object.entries(errors)) {
        setError(field as keyof ListingForm, { type: 'custom', message });
      }
      return Object.keys(errors).length === 0;
    },
    [getValues, clearErrors, setError],
  );

  const exit = useCallback(() => {
    if (phase === 'editing') saveDraft(step);
    if (router.canGoBack()) router.back();
    else router.replace('/post-property');
  }, [phase, saveDraft, step]);

  const back = useCallback(() => {
    if (phase === 'editing' && step > 1) goTo((step - 1) as ListingStep);
    else exit();
  }, [phase, step, goTo, exit]);

  // Android Back goes to the previous step, like the header arrow
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      back();
      return true;
    });
    return () => subscription.remove();
  }, [back]);

  const next = () => {
    if (!validate(step)) return;
    goTo((step + 1) as ListingStep);
  };

  const submit = async () => {
    const form = getValues();
    const invalid = firstInvalidStep(form);
    if (invalid) {
      goTo(invalid);
      validate(invalid);
      return;
    }
    setPhase('submitting');
    setFailure(null);
    try {
      if (await isOffline()) throw new Error(t('postProperty.offline'));
      await authSession().withAuth((token) =>
        listingService().submit(token, listingPayload(form, null), form.photos),
      );
      useListingDraftStore.getState().discard();
      await queryClient.invalidateQueries({ queryKey: myListingsKey(user?.id) });
      analytics.track({
        name: 'listing_submit',
        params: { listingType: form.listingType, subType: form.subType, city: form.city },
      });
      setPhase('done');
    } catch (error) {
      saveDraft(step);
      setFailure(error instanceof Error ? error.message : t('errors.unexpected'));
      setPhase('editing');
    }
  };

  if (!user) {
    return (
      <View style={[styles.flex, { backgroundColor: theme.colors.background }]}>
        <Header title={t('postProperty.title')} onBack={exit} />
        <EmptyState
          icon="person-outline"
          title={t('postProperty.signInTitle')}
          message={t('postProperty.signInMessage')}
          actionLabel={t('profile.login')}
          onAction={() => router.push('/login?next=/post-listing' as Href)}
        />
      </View>
    );
  }

  if (phase === 'done') {
    return (
      <View style={[styles.flex, { backgroundColor: theme.colors.background }]}>
        <Header title={t('postProperty.title')} onBack={exit} />
        <EmptyState
          icon="checkmark-circle-outline"
          title={t('postProperty.doneTitle')}
          message={t('postProperty.doneMessage')}
          actionLabel={t('postProperty.viewListings')}
          onAction={() => router.replace('/post-property')}
        />
      </View>
    );
  }

  return (
    <FormProvider {...methods}>
      <KeyboardAvoidingView
        style={[styles.flex, { backgroundColor: theme.colors.background }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Header
          title={t('postProperty.title')}
          subtitle={t('postProperty.stepOf', {
            step,
            total: STEP_COUNT,
            name: t(`postProperty.steps.s${step}`),
          })}
          onBack={back}
        />
        <View
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 1, max: STEP_COUNT, now: step }}
          style={{ height: 4, backgroundColor: theme.colors.surfaceAlt }}
        >
          <View
            style={{
              height: 4,
              width: `${(step / STEP_COUNT) * 100}%`,
              backgroundColor: theme.colors.primary,
            }}
          />
        </View>
        <ScrollView
          ref={scroll}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            padding: theme.layout.screenPadding,
            paddingBottom: theme.spacing.xxxl,
          }}
        >
          <View style={[styles.capped, { maxWidth: theme.layout.maxContentWidth }]}>
            {step === 1 ? <BasicStep /> : null}
            {step === 2 ? <LocationStep /> : null}
            {step === 3 ? <ProfileStep /> : null}
            {step === 4 ? <PhotosStep /> : null}
            {step === 5 ? <ContactStep /> : null}
            {step === 6 ? <ReviewStep onEdit={goTo} /> : null}
            {failure ? (
              <Text
                variant="label"
                color="danger"
                accessibilityLiveRegion="assertive"
                style={{ paddingTop: theme.spacing.lg }}
                testID="listing-failure"
              >
                {failure}
              </Text>
            ) : null}
          </View>
        </ScrollView>
        <View
          style={{
            backgroundColor: theme.colors.surface,
            borderTopColor: theme.colors.border,
            borderTopWidth: theme.layout.hairline,
            paddingHorizontal: theme.layout.screenPadding,
            paddingTop: theme.spacing.md,
            paddingBottom: insets.bottom + theme.spacing.md,
          }}
        >
          {step < 6 ? (
            <Button
              label={step === 5 ? t('postProperty.review') : t('postProperty.next')}
              size="lg"
              fullWidth
              onPress={next}
              testID="listing-next"
            />
          ) : (
            <Button
              label={t('postProperty.submit')}
              size="lg"
              fullWidth
              loading={phase === 'submitting'}
              onPress={() => void submit()}
              testID="listing-submit"
            />
          )}
        </View>
      </KeyboardAvoidingView>
    </FormProvider>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  capped: { width: '100%', alignSelf: 'center' },
  reviewValue: { flex: 1.4, textAlign: 'right' },
});
