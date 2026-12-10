import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { projectPhotos } from '@/api/domain/project-media';
import { statusFromId } from '@/api/domain/status';
import { ApiError } from '@/api/errors';
import { projectQueries } from '@/api/queries';
import {
  Accordion,
  Checkbox,
  OtpInput,
  AccordionItem,
  Badge,
  BottomSheet,
  Button,
  ButtonRow,
  ConfirmSheet,
  Card,
  Chip,
  EmptyState,
  ErrorState,
  Header,
  LoopCarousel,
  Marquee,
  SearchHeader,
  Icon,
  Input,
  PriceTag,
  ProjectCard,
  OwnerListingCard,
  QuoteMark,
  TopPickCard,
  ProjectHero,
  ProjectMiniCard,
  ReraBadge,
  Screen,
  Select,
  Skeleton,
  SkeletonGroup,
  StickyActionBar,
  Text,
  badgeKindForStatus,
  useToast,
  type BottomSheetHandle,
  type ConfirmSheetHandle,
  RichText,
  VideoReels,
  VideoViewer,
} from '@/components/ui';
import { PROJECT_CARD_IMAGE_RATIO } from '@/components/ui/ProjectCard';
import { topPickEditorial } from '@/config/top-picks-editorial';
import { SOCIAL_VIDEOS } from '@/config/social';
import { lightColors, typography, useTheme, useThemePreference, type ColorTokens } from '@/theme';

const RICH_TEXT_SAMPLE =
  '<h3>Why Sector 150</h3><p>One of Noida’s <strong>greenest sectors</strong>, close to the <a href="https://mypropertyfact.in/flats-in-noida">Noida–Greater Noida Expressway</a>.</p><ul><li>Metro: Sector 148</li><li>Airport: 45 min</li></ul><table><tr><th>Config</th><th>Size</th><th>Price</th></tr><tr><td>3 BHK</td><td>1,950 sq ft</td><td>₹2.4 Cr</td></tr></table>';

function StyleGuideLeadParts() {
  const theme = useTheme();
  const [checked, setChecked] = useState(false);
  const [code, setCode] = useState('24');
  return (
    <View style={{ gap: theme.spacing.md }}>
      <Checkbox
        checked={checked}
        onChange={setChecked}
        label="I agree to be contacted about this enquiry"
        accessibilityLabel="I agree to be contacted about this enquiry"
        error={checked ? undefined : 'Please agree to be contacted so we can reply'}
      />
      <OtpInput
        value={code}
        onChange={setCode}
        length={4}
        accessibilityLabel="Verification code, 4 digits"
      />
    </View>
  );
}

/** Cards and the full-screen player (plays a real video: uses data) */
function StyleGuideVideos() {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <>
      <VideoReels
        videos={SOCIAL_VIDEOS}
        onOpen={setOpen}
        edge="bleed"
        label="Sample videos"
        more={{
          label: 'Follow on Instagram',
          hint: 'Sample link',
          icon: 'logo-instagram',
          onPress: () => {},
        }}
      />
      <VideoViewer
        video={open === null ? null : (SOCIAL_VIDEOS[open] ?? null)}
        onClose={() => setOpen(null)}
      />
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.spacing.md }}>
      <Text variant="title2" accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

function Row({ children }: { children: React.ReactNode }) {
  const theme = useTheme();
  return <View style={[styles.row, { gap: theme.spacing.sm }]}>{children}</View>;
}

const SWATCHES: (keyof ColorTokens)[] = [
  'background',
  'surface',
  'surfaceAlt',
  'border',
  'text',
  'textMuted',
  'primary',
  'primarySoft',
  'accent',
  'accentText',
  'header',
  'danger',
];

function Swatches() {
  const theme = useTheme();
  return (
    <View style={[styles.row, { gap: theme.spacing.sm }]}>
      {SWATCHES.map((key) => {
        const value = theme.colors[key] as string;
        return (
          <View key={key} style={{ width: 96, gap: theme.spacing.xs }}>
            <View
              style={{
                height: 48,
                borderRadius: theme.radius.sm,
                backgroundColor: value,
                borderColor: theme.colors.border,
                borderWidth: theme.layout.hairline,
              }}
            />
            <Text variant="caption">{key}</Text>
            <Text variant="caption" color="textMuted">
              {value}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const SORT_OPTIONS = [
  { value: 'relevance', label: 'Relevance' },
  { value: 'price-low', label: 'Price: low to high' },
  { value: 'price-high', label: 'Price: high to low' },
  { value: 'newest', label: 'Newest first' },
] as const;

/**
 * Living style guide (development builds only): every design-system component and state,
 * with real API data (GET only). Documented in docs/design/system.md.
 */
export function StyleGuideScreen({ initialScheme }: { initialScheme?: string }) {
  const theme = useTheme();
  const toast = useToast();
  const { preference, setPreference } = useThemePreference();
  const sheet = useRef<BottomSheetHandle>(null);
  const confirm = useRef<ConfirmSheetHandle>(null);
  const [sort, setSort] = useState<(typeof SORT_OPTIONS)[number]['value'] | null>('relevance');
  const [bhk, setBhk] = useState<string[]>(['3 BHK']);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (initialScheme === 'light' || initialScheme === 'dark') setPreference(initialScheme);
    // Only on mount: the switch below takes over afterwards
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const listing = useInfiniteQuery(projectQueries.listing({ city: 'noida', limit: 2 }));
  const detail = useQuery(projectQueries.detail('ace-hanei'));
  const projects = listing.data?.pages[0]?.projects ?? [];
  const project = detail.data;
  const status = statusFromId(project?.projectStatusId);

  const toggleBhk = (value: string) =>
    setBhk((current) =>
      current.includes(value) ? current.filter((item) => item !== value) : [...current, value],
    );

  return (
    <Screen
      header={
        <Header
          title="Design system"
          subtitle={`Clarity · ${theme.scheme} · ${typography.body.fontFamily}`}
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          actions={[
            {
              icon: theme.scheme === 'dark' ? 'sunny-outline' : 'moon-outline',
              accessibilityLabel: theme.scheme === 'dark' ? 'Use light mode' : 'Use dark mode',
              onPress: () => setPreference(theme.scheme === 'dark' ? 'light' : 'dark'),
            },
          ]}
        />
      }
      footer={
        <StickyActionBar
          onCall={() => toast({ message: 'Call (preview)', kind: 'info' })}
          onWhatsApp={() => toast({ message: 'WhatsApp (preview)', kind: 'info' })}
          onEnquire={() => toast({ message: 'Enquiry sent', kind: 'success' })}
        />
      }
    >
      <View style={{ gap: theme.spacing.xxxl, paddingTop: theme.spacing.lg }}>
        <Text variant="caption" color="textMuted">
          Theme preference: {preference}. Light-mode tokens are the reference set (
          {Object.keys(lightColors).length} colour tokens).
        </Text>

        <Section title="Project hero (detail screen only)">
          {project ? (
            <View style={{ marginHorizontal: -theme.layout.screenPadding, overflow: 'hidden' }}>
              <ProjectHero
                images={projectPhotos(project).map((photo) => photo.url)}
                name={project.projectName}
                place={[project.projectLocality, project.builder?.builderName]
                  .filter(Boolean)
                  .join(' · by ')}
                price={project.projectPrice}
                badges={
                  <>
                    {status ? (
                      <Badge label={status.label} kind={badgeKindForStatus(status.key)} />
                    ) : null}
                    <ReraBadge reraNo={project.reraNo} />
                  </>
                }
              />
            </View>
          ) : detail.error ? (
            <ErrorState error={detail.error} onRetry={() => detail.refetch()} />
          ) : (
            <Skeleton height={320} radius="md" />
          )}
        </Section>

        <Section title="Top pick card (Home spotlight) and quote mark">
          {projects[0] ? (
            <TopPickCard
              project={projects[0]}
              editorial={topPickEditorial('exotica-132')}
              onPress={() => router.push(`/project/${projects[0]!.slugURL}`)}
            />
          ) : null}
          <QuoteMark />
          <OwnerListingCard
            title="2 BHK Apartment in Sector 16 Noida"
            image={null}
            price="₹ 89 L"
            priceOnRequest="Price on Request"
            place="Sector 16, Noida"
            facts={['2 BHK', '2 baths', '1,035 sq ft', 'Apartment']}
            tag="By owner"
            onPress={() => router.push('/properties' as Href)}
          />
        </Section>

        <Section title="Project cards">
          {projects.length
            ? projects.map((item) => (
                <ProjectCard
                  key={item.id}
                  project={item}
                  onPress={() => router.push(`/project/${item.slugURL}`)}
                  saved={saved}
                  onToggleSave={() => {
                    setSaved(!saved);
                    toast({ message: saved ? 'Removed from saved' : 'Saved', kind: 'success' });
                  }}
                />
              ))
            : null}
          <Text variant="label" color="textMuted">
            Loading state
          </Text>
          <SkeletonGroup label="Loading projects">
            <Card style={{ gap: theme.spacing.sm, padding: theme.spacing.md }}>
              <Skeleton aspectRatio={PROJECT_CARD_IMAGE_RATIO} radius="md" />
              <Skeleton width="70%" height={20} />
              <Skeleton width="45%" height={14} />
              <Row>
                <Skeleton width={64} height={32} radius="pill" />
                <Skeleton width={64} height={32} radius="pill" />
              </Row>
            </Card>
          </SkeletonGroup>
        </Section>

        <Section title="Buttons">
          <Button label="Primary" onPress={() => {}} />
          <Button label="Enquire" variant="accent" icon="chatbubble-ellipses" onPress={() => {}} />
          <Row>
            <Button label="Call" variant="secondary" icon="call" onPress={() => {}} />
            <Button label="Ghost" variant="ghost" onPress={() => {}} />
          </Row>
          <Row>
            <Button label="Loading" loading onPress={() => {}} />
            <Button label="Disabled" disabled onPress={() => {}} />
          </Row>
          <Button label="Delete account" variant="danger" icon="trash-outline" onPress={() => {}} />
        </Section>

        <Section title="Button row">
          <Text variant="caption" color="textMuted">
            Measures its labels: icon beside the label when it fits, icon above a short label when
            it doesn’t, one per line as a last resort. Try a narrow screen or large text.
          </Text>
          <ButtonRow
            items={[
              { key: 'call', label: 'Call', icon: 'call', variant: 'secondary', onPress: () => {} },
              {
                key: 'whatsapp',
                label: 'WhatsApp',
                shortLabel: 'Chat',
                accessibilityLabel: 'Chat on WhatsApp',
                icon: 'logo-whatsapp',
                variant: 'secondary',
                onPress: () => {},
              },
            ]}
          />
        </Section>

        <Section title="Badges">
          <Row>
            <Badge label="New Launch" kind="newLaunch" />
            <Badge label="Under Construction" kind="underConstruction" />
            <Badge label="Ready to Move" kind="readyToMove" />
            <Badge label="Ultra Luxury" kind="ultraLuxury" />
          </Row>
          <Row>
            <ReraBadge reraNo="UPRERAPRJ677887/10/2024" />
            <ReraBadge reraNo={null} />
          </Row>
        </Section>

        <Section title="Marquee (scrolls by itself; still with Reduce motion)">
          <Marquee
            data={['Eldeco', 'M3M', 'ACE', 'Prateek', 'Gaurs', 'Sikka']}
            keyExtractor={(name) => name}
            accessibilityLabel="Developers"
            renderItem={(name) => <Chip label={name} />}
          />
        </Section>

        <Section title="LoopCarousel (swiped by hand, no end)">
          <LoopCarousel
            data={['One', 'Two', 'Three', 'Four']}
            keyExtractor={(name) => name}
            itemWidth={120}
            accessibilityLabel="Loop"
            renderItem={(name) => <Chip label={name} />}
          />
        </Section>

        <Section title="Chips">
          <Row>
            <Chip label="2 BHK" />
            <Chip label="Office" icon="briefcase-outline" />
          </Row>
          <Row>
            {['2 BHK', '3 BHK', '4 BHK'].map((value) => (
              <Chip
                key={value}
                label={value}
                selected={bhk.includes(value)}
                onPress={() => toggleBhk(value)}
              />
            ))}
          </Row>
          <Row>
            <Chip label="Noida" onRemove={() => toast({ message: 'Filter removed' })} />
            <Chip label="1 – 3 Cr" onRemove={() => toast({ message: 'Filter removed' })} />
          </Row>
          <Row>
            <Chip dropdown label="Budget" onPress={() => toast({ message: 'Opens budgets' })} />
            <Chip
              dropdown
              selected
              label="3 BHK"
              accessibilityLabel="BHK: 3 BHK"
              onPress={() => toast({ message: 'Opens BHK' })}
            />
          </Row>
        </Section>

        <Section title="Search header (result screens)">
          <SearchHeader
            placeholder="Search city, locality or project"
            onSearchPress={() => toast({ message: 'Opens Search', kind: 'info' })}
            onBack={() => toast({ message: 'Back', kind: 'info' })}
            actions={[
              {
                icon: 'heart-outline',
                accessibilityLabel: 'Saved projects',
                onPress: () => toast({ message: 'Opens Saved', kind: 'info' }),
              },
            ]}
          />
        </Section>

        <Section title="Price">
          <Row>
            <PriceTag price="0.85" />
            <PriceTag price="1.88" />
            <PriceTag price="Price on Request" />
          </Row>
          <PriceTag price="5.84" size="lg" label="Starting price" />
        </Section>

        <Section title="Forms">
          <Input label="Full name" placeholder="Your name" autoComplete="name" required />
          <Input
            label="Mobile number"
            prefix="+91"
            keyboardType="phone-pad"
            autoComplete="tel"
            helper="We'll send a one-time password"
          />
          <Input label="Email" error="Enter a valid email address" defaultValue="name@" />
          <Input label="City" editable={false} defaultValue="Noida" />
          <Select
            label="Sort by"
            value={sort}
            options={SORT_OPTIONS}
            onChange={(value) => setSort(value)}
          />
          <Button
            label="Open filters sheet"
            variant="secondary"
            icon="options-outline"
            onPress={() => sheet.current?.present()}
          />
          <BottomSheet
            ref={sheet}
            title="Filters"
            footerAction={{ label: 'Show 159 projects', onPress: () => sheet.current?.dismiss() }}
          >
            <Text variant="label" color="textMuted">
              Configuration
            </Text>
            <Row>
              {['1 BHK', '2 BHK', '3 BHK', '4 BHK', 'Villa', 'Plots'].map((value) => (
                <Chip
                  key={value}
                  label={value}
                  selected={bhk.includes(value)}
                  onPress={() => toggleBhk(value)}
                />
              ))}
            </Row>
          </BottomSheet>
          <Button
            label="Open confirm sheet"
            variant="secondary"
            onPress={() => confirm.current?.open()}
          />
          <ConfirmSheet
            ref={confirm}
            title="Log out?"
            message="Your saved projects and details are removed from this phone. They come back when you sign in again."
            confirmLabel="Log out"
            cancelLabel="Cancel"
            destructive
            onConfirm={() => {}}
            testIDPrefix="style-confirm"
          />
        </Section>

        <Section title="States">
          <Card padded={false}>
            <EmptyState
              title="No projects match"
              message="Try fewer filters or another city."
              actionLabel="Clear filters"
              onAction={() => setBhk([])}
            />
          </Card>
          <Card padded={false}>
            <ErrorState
              error={new ApiError({ kind: 'network', path: 'preview', message: 'offline' })}
              onRetry={() => toast({ message: 'Retrying…' })}
            />
          </Card>
          <ErrorState
            compact
            error={new ApiError({ kind: 'timeout', path: 'preview', message: 'slow' })}
            onRetry={() => {}}
          />
          <Button
            label="Show a toast"
            variant="ghost"
            icon="notifications-outline"
            onPress={() =>
              toast({
                message: 'Project saved',
                kind: 'success',
                action: { label: 'Undo', onPress: () => {} },
              })
            }
          />
        </Section>

        <Section title="Mini project card (saved, recently viewed)">
          <ProjectMiniCard
            name="ACE Hanei"
            image={null}
            locality="Sector 12, Noida Extension"
            price="1.88"
            onPress={() => {}}
            action={{ icon: 'heart', accessibilityLabel: 'Remove from saved', onPress: () => {} }}
          />
        </Section>

        <Section title="Video reels (tap to play full screen)">
          <StyleGuideVideos />
        </Section>

        <Section title="Lead form parts">
          <StyleGuideLeadParts />
        </Section>

        <Section title="Rich text (API HTML)">
          <RichText html={RICH_TEXT_SAMPLE} collapsedLines={3} />
          <Accordion>
            <AccordionItem title="Is the project RERA registered?">
              <RichText html="<p>Yes — <strong>UPRERAPRJ677887</strong>.</p>" />
            </AccordionItem>
          </Accordion>
        </Section>

        <Section title="Typography">
          {(Object.keys(typography) as (keyof typeof typography)[]).map((variant) => (
            <Text key={variant} variant={variant}>
              {variant} · ₹ 1.88 Cr · 3 BHK
            </Text>
          ))}
        </Section>

        <Section title="Colour">
          <Swatches />
        </Section>

        <Section title="Icons">
          <Row>
            {(
              ['home', 'search', 'heart', 'call', 'logo-whatsapp', 'location', 'business'] as const
            ).map((name) => (
              <Icon key={name} name={name} size={24} />
            ))}
          </Row>
        </Section>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
});
