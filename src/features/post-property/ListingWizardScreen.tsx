import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Controller, FormProvider, useForm, useFormContext, useWatch } from 'react-hook-form';
import { BackHandler, StyleSheet, View } from 'react-native';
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
  formFromListing,
  FURNISHING,
  LISTING_TYPES,
  listingPayload,
  listingTitle,
  OCCUPANCY,
  PARKING_OPTIONS,
  PREFERRED_TIMES,
  STATUSES,
  STEP_COUNT,
  STEP_FIELDS,
  stepErrors,
  SUB_TYPES,
  toggleParking,
  withTypeChange,
  type ListingForm,
  type ListingStep,
  type ListingType,
} from '@/api/domain/post-property';
import { STATIC_CITIES } from '@/api/domain/static-cities';
import { listingPhotoUrl, listingService } from '@/api/listings';
import { catalogQueries } from '@/api/queries';
import {
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorState,
  Header,
  Image,
  Input,
  Screen,
  Select,
  Skeleton,
  SkeletonGroup,
  Text,
  useToast,
} from '@/components/ui';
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
      {shows.noticePeriod ? (
        <NumberField
          name="noticePeriod"
          label={t('postProperty.fields.noticePeriod')}
          inputMode="numeric"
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
      <TextField name="builderName" label={t('postProperty.fields.builderName')} />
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
  const { control, setValue } = useFormContext<ListingForm>();
  const [listingType, subType, status, parking] = useWatch({
    control,
    name: ['listingType', 'subType', 'status', 'parking'],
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
      {shows.ageOfConstruction ? (
        <TextField
          name="ageOfConstruction"
          label={t('postProperty.fields.ageOfConstruction')}
          placeholder={t('postProperty.fields.ageOfConstructionHint')}
        />
      ) : null}
      {shows.parking ? (
        <View style={{ gap: theme.spacing.sm }}>
          <Text variant="label" color="textMuted">
            {t('postProperty.fields.parking')}
          </Text>
          <View style={[styles.wrap, { gap: theme.spacing.sm }]}>
            {PARKING_OPTIONS.map((option) => (
              <Chip
                key={option}
                label={option}
                selected={parking.includes(option)}
                onPress={() =>
                  setValue('parking', toggleParking(parking, option), { shouldDirty: true })
                }
                testID={`listing-parking-${option}`}
              />
            ))}
          </View>
        </View>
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

/** A searchable-free chip list that toggles ids in a number[] field (amenities, features). */
function IdChips({
  name,
  label,
  items,
}: {
  name: 'amenityIds' | 'featureIds';
  label: string;
  items: { id: number; title: string }[];
}) {
  const theme = useTheme();
  const { control, setValue } = useFormContext<ListingForm>();
  const ids = useWatch({ control, name });
  if (!items.length) return null;
  return (
    <View style={{ gap: theme.spacing.sm }} accessibilityLabel={label}>
      <Text variant="label" color="textMuted">
        {label}
      </Text>
      <View style={[styles.wrap, { gap: theme.spacing.sm }]}>
        {items.map((item) => {
          const selected = ids.includes(item.id);
          return (
            <Chip
              key={item.id}
              label={item.title}
              selected={selected}
              testID={`listing-${name === 'amenityIds' ? 'amenity' : 'feature'}-${item.id}`}
              onPress={() =>
                setValue(name, selected ? ids.filter((id) => id !== item.id) : [...ids, item.id], {
                  shouldDirty: true,
                })
              }
            />
          );
        })}
      </View>
    </View>
  );
}

/** The website's "Nearby Benefits": pick a place, then give its distance in km. */
function NearbyField() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { control, setValue, formState, clearErrors } = useFormContext<ListingForm>();
  const chosen = useWatch({ control, name: 'nearbyBenefits' });
  const benefits = useQuery(catalogQueries.nearbyBenefits());
  if (!benefits.data?.length) return null;
  const update = (next: ListingForm['nearbyBenefits']) => {
    setValue('nearbyBenefits', next, { shouldDirty: true });
    if (formState.errors.nearbyBenefits) clearErrors('nearbyBenefits');
  };
  return (
    <View style={{ gap: theme.spacing.sm }}>
      <Text variant="label" color="textMuted">
        {t('postProperty.fields.nearby')}
      </Text>
      <View style={[styles.wrap, { gap: theme.spacing.sm }]}>
        {benefits.data.map((benefit) => {
          const selected = chosen.some((item) => item.id === benefit.id);
          return (
            <Chip
              key={benefit.id}
              label={benefit.benefitName}
              selected={selected}
              testID={`listing-nearby-${benefit.id}`}
              onPress={() =>
                update(
                  selected
                    ? chosen.filter((item) => item.id !== benefit.id)
                    : [...chosen, { id: benefit.id, distance: '' }],
                )
              }
            />
          );
        })}
      </View>
      {chosen.map((item) => {
        const name =
          benefits.data.find((benefit) => benefit.id === item.id)?.benefitName ?? String(item.id);
        return (
          <Input
            key={item.id}
            label={t('postProperty.fields.nearbyDistance', { place: name })}
            required
            keyboardType="numeric"
            inputMode="decimal"
            value={item.distance}
            onChangeText={(distance) =>
              update(chosen.map((other) => (other.id === item.id ? { ...other, distance } : other)))
            }
            testID={`listing-nearby-${item.id}-distance`}
          />
        );
      })}
      {formState.errors.nearbyBenefits?.message ? (
        <Text variant="label" color="danger" accessibilityLiveRegion="polite">
          {formState.errors.nearbyBenefits.message}
        </Text>
      ) : null}
    </View>
  );
}

function ContactStep() {
  const theme = useTheme();
  const { t } = useTranslation();
  const amenities = useQuery(catalogQueries.amenities());
  const features = useQuery(catalogQueries.features());
  return (
    <View style={{ gap: theme.spacing.lg }} testID="listing-step-5">
      <IdChips
        name="amenityIds"
        label={t('postProperty.fields.amenities')}
        items={amenities.data ?? []}
      />
      <IdChips
        name="featureIds"
        label={t('postProperty.fields.features')}
        items={(features.data ?? []).filter((feature) => feature.status !== false)}
      />
      <NearbyField />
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
      <ChoiceField
        name="preferredTime"
        label={t('postProperty.fields.preferredTime')}
        options={options(PREFERRED_TIMES)}
      />
      <TextField name="ownershipType" label={t('postProperty.fields.ownershipType')} />
      <View style={[styles.row, { gap: theme.spacing.md }]}>
        <View style={styles.flex}>
          <TextField
            name="reraId"
            label={t('postProperty.fields.reraId')}
            autoCapitalize="characters"
          />
        </View>
        <View style={styles.flex}>
          <TextField name="reraState" label={t('postProperty.fields.reraState')} />
        </View>
      </View>
      <TextField
        name="additionalNotes"
        label={t('postProperty.fields.additionalNotes')}
        multiline
        maxLength={DESCRIPTION_MAX}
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
        [f('noticePeriod'), form.noticePeriod],
        [f('description'), form.description.trim()],
      ])}
      {section(2, [
        [f('projectName'), form.projectName],
        [f('builderName'), form.builderName],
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
        [f('ageOfConstruction'), form.ageOfConstruction],
        [f('parking'), form.parking.join(', ')],
        [f('totalPrice'), form.totalPrice ? formatRupees(Number(form.totalPrice)) : ''],
      ])}
      {section(4, [
        [t('postProperty.steps.s4'), t('postProperty.photos.total', { count: form.photos.length })],
        [f('virtualTour'), form.virtualTour],
      ])}
      {section(5, [
        [f('amenities'), form.amenityIds.length ? String(form.amenityIds.length) : ''],
        [f('features'), form.featureIds.length ? String(form.featureIds.length) : ''],
        [f('nearby'), form.nearbyBenefits.length ? String(form.nearbyBenefits.length) : ''],
        [f('contactName'), form.contactName],
        [f('contactPhone'), form.contactPhone],
        [f('contactEmail'), form.contactEmail],
        [f('contactPreference'), form.contactPreference],
        [f('preferredTime'), form.preferredTime],
        [f('reraId'), form.reraId],
      ])}
    </View>
  );
}

/** My listings → Edit: the saved listing, loaded once, as the form */
function useListingToEdit(listingId: string | undefined, userId: string | undefined) {
  return useQuery({
    queryKey: ['my-listing', userId, listingId],
    enabled: Boolean(listingId && userId),
    queryFn: () => authSession().withAuth((token) => listingService().get(token, listingId!)),
    select: (listing) => formFromListing(listing, (path) => listingPhotoUrl(listing.id, path)),
    staleTime: Infinity,
    gcTime: 0,
  });
}

/**
 * Post Property: the website's five steps plus a review, one screen per step.
 * - New listing: every Next, Back and exit keeps a draft on the phone, to resume later.
 * - "Save draft" stores it in the account as the website's DRAFT (not sent for approval);
 *   later saves update that draft, and it shows in My listings to continue from any phone.
 * - Submit sends it for approval (PENDING), as a new listing or the draft / listing being edited.
 * - Edit (`listingId`, from My listings) loads the saved listing. Its photos stay; new ones are
 *   added (the website can't remove saved photos either).
 */
export function ListingWizardScreen({ listingId: editId }: { listingId?: string } = {}) {
  const user = useAuthStore((state) => state.user);
  const editing = useListingToEdit(editId, user?.id);
  const theme = useTheme();
  const { t } = useTranslation();
  const exit = () => (router.canGoBack() ? router.back() : router.replace('/post-property'));

  if (editId && user && !editing.data) {
    return (
      <View style={[styles.flex, { backgroundColor: theme.colors.background }]}>
        <Header title={t('postProperty.editTitle')} onBack={exit} />
        <View style={{ padding: theme.layout.screenPadding }}>
          {editing.error ? (
            <ErrorState error={editing.error} onRetry={() => void editing.refetch()} />
          ) : (
            <SkeletonGroup>
              <View style={{ gap: theme.spacing.md }}>
                <Skeleton height={56} radius="md" />
                <Skeleton height={56} radius="md" />
                <Skeleton height={120} radius="md" />
              </View>
            </SkeletonGroup>
          )}
        </View>
      </View>
    );
  }
  return <ListingWizard key={editId ?? 'new'} editId={editId} loaded={editing.data} />;
}

function ListingWizard({ editId, loaded }: { editId?: string; loaded?: ListingForm }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  // Only a new listing resumes (and keeps) the draft on this phone
  const [initial] = useState(() => (editId ? null : useListingDraftStore.getState().draft));
  const [step, setStep] = useState<ListingStep>(initial?.step ?? 1);
  const [phase, setPhase] = useState<'editing' | 'saving' | 'submitting' | 'done'>('editing');
  const [failure, setFailure] = useState<string | null>(null);
  /** The listing in the account once saved (a draft) or being edited */
  const [listingId, setListingId] = useState<string | undefined>(editId);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  const defaults = useMemo<ListingForm>(
    () =>
      loaded ??
      initial?.form ?? {
        ...EMPTY_LISTING,
        contactName: user?.name ?? '',
        contactPhone: user?.phone ?? '',
        contactEmail: user?.email ?? '',
      },
    [loaded, initial, user],
  );
  const methods = useForm<ListingForm>({ defaultValues: defaults });
  const { getValues, setError, clearErrors, setValue } = methods;

  /** The phone's draft, for a new listing not yet saved to the account */
  const saveDraft = useCallback(
    (at: ListingStep) => {
      if (!listingId) useListingDraftStore.getState().save(getValues(), at);
    },
    [getValues, listingId],
  );

  const goTo = useCallback(
    (next: ListingStep) => {
      saveDraft(next);
      setStep(next);
      setFailure(null);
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

  /** Saves to the account: a draft, or (submit) the listing for approval. */
  const persist = async (submit: boolean) => {
    const form = getValues();
    if (submit) {
      const invalid = firstInvalidStep(form);
      if (invalid) {
        goTo(invalid);
        validate(invalid);
        return;
      }
    }
    setPhase(submit ? 'submitting' : 'saving');
    setFailure(null);
    try {
      if (await isOffline()) throw new Error(t('postProperty.offline'));
      const saved = await authSession().withAuth((token) =>
        listingService().save(
          token,
          listingPayload(form, null),
          form.photos.filter((photo) => !photo.remote),
          { submit, id: listingId },
        ),
      );
      setListingId(saved.id);
      // Uploaded now: later saves don't send them again
      setValue(
        'photos',
        form.photos.map((photo) => ({ ...photo, remote: true })),
      );
      useListingDraftStore.getState().discard();
      await queryClient.invalidateQueries({ queryKey: myListingsKey(user?.id) });
      if (!submit) {
        toast({ message: t('postProperty.draftSaved'), kind: 'success' });
        setPhase('editing');
        return;
      }
      analytics.track({
        name: 'post_property_submit',
        params: {
          listingType: form.listingType,
          subType: form.subType,
          city: form.city,
          photoCount: form.photos.length,
        },
      });
      setSubmittedId(saved.id);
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
          message={`${t('postProperty.doneMessage')}${
            submittedId ? `\n\n${t('postProperty.reference', { id: submittedId })}` : ''
          }`}
          actionLabel={t('postProperty.viewListings')}
          onAction={() => router.replace('/post-property')}
        />
      </View>
    );
  }

  const busy = phase === 'saving' || phase === 'submitting';
  const header = (
    <>
      <Header
        title={t(editId ? 'postProperty.editTitle' : 'postProperty.title')}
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
    </>
  );
  const footer = (
    <View
      style={[
        styles.footer,
        {
          gap: theme.spacing.sm,
          backgroundColor: theme.colors.surface,
          borderTopColor: theme.colors.border,
          borderTopWidth: theme.layout.hairline,
          paddingHorizontal: theme.layout.screenPadding,
          paddingTop: theme.spacing.md,
          paddingBottom: insets.bottom + theme.spacing.md,
        },
      ]}
    >
      <View style={styles.flex}>
        <Button
          variant="secondary"
          label={t('postProperty.saveDraft')}
          size="lg"
          fullWidth
          loading={phase === 'saving'}
          disabled={busy}
          onPress={() => void persist(false)}
          testID="listing-save-draft"
        />
      </View>
      <View style={styles.flex}>
        {step < 6 ? (
          <Button
            label={step === 5 ? t('postProperty.review') : t('postProperty.next')}
            size="lg"
            fullWidth
            disabled={busy}
            onPress={next}
            testID="listing-next"
          />
        ) : (
          <Button
            label={t('postProperty.submit')}
            size="lg"
            fullWidth
            loading={phase === 'submitting'}
            disabled={busy}
            onPress={() => void persist(true)}
            testID="listing-submit"
          />
        )}
      </View>
    </View>
  );

  return (
    <FormProvider {...methods}>
      {/* A new key per step: each step starts scrolled to the top */}
      <Screen
        key={step}
        keyboard
        header={header}
        footer={footer}
        contentContainerStyle={{ paddingTop: theme.layout.screenPadding }}
      >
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
      </Screen>
    </FormProvider>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  reviewValue: { flex: 1.4, textAlign: 'right' },
  footer: { flexDirection: 'row' },
});
