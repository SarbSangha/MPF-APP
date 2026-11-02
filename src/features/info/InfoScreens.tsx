import { router, type Href } from 'expo-router';
import { Linking, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { formatIndianPhone } from '@/api/domain/lead-validation';
import {
  Accordion,
  AccordionItem,
  Badge,
  Button,
  Card,
  EmptyState,
  Header,
  Icon,
  RichText,
  Screen,
  Text,
  VideoReels,
  VideoViewer,
  type IconName,
} from '@/components/ui';
import { APP_LINKS } from '@/config/app-links';
import { CAREERS_EMAIL, WHATSAPP_E164 } from '@/config/contact';
import { INFO_CONTENT } from '@/config/info-content.generated';
import { useSocialVideos } from '@/hooks/useSocialVideos';
import { analytics } from '@/lib/analytics';
import { openExternal } from '@/lib/links';
import { useTheme } from '@/theme';

const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
const { about, careers, contact, privacy } = INFO_CONTENT;

function Heading({ children }: { children: string }) {
  return (
    <Text variant="title2" accessibilityRole="header">
      {children}
    </Text>
  );
}

/** The website's About and Contact pages end with MPF's social videos */
function SocialVideosSection({ source }: { source: 'about' | 'contact' }) {
  const theme = useTheme();
  const social = useSocialVideos(source);
  return (
    <View style={{ gap: theme.spacing.md }}>
      <Heading>{social.title}</Heading>
      <VideoReels {...social.reels} edge="bleed" />
      <VideoViewer {...social.viewer} />
    </View>
  );
}

// ---------- About us ----------

/** The website's /about-us: who MPF is, mission and vision, why choose it, the journey by year. */
export function AboutScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const [missionIntro, ...missionRest] = about.mission.paragraphs;
  const [missionHeading, ...missionTitles] = about.mission.headings;
  return (
    <Screen header={<Header title={t('info.about')} onBack={back} />} testID="about">
      <View style={{ gap: theme.spacing.xl, paddingTop: theme.spacing.lg }}>
        <View style={{ gap: theme.spacing.md }}>
          <Text variant="title1" accessibilityRole="header">
            {about.heading}
          </Text>
          {about.intro.map((paragraph) => (
            <Text key={paragraph} variant="body">
              {paragraph}
            </Text>
          ))}
        </View>

        <View style={{ gap: theme.spacing.md }}>
          {missionHeading ? <Heading>{missionHeading}</Heading> : null}
          {missionIntro ? <Text variant="body">{missionIntro}</Text> : null}
          {missionRest.map((paragraph, index) => (
            <Card key={paragraph} style={{ gap: theme.spacing.xs }}>
              {missionTitles[index] ? (
                <Text variant="title3" accessibilityRole="header">
                  {missionTitles[index]}
                </Text>
              ) : null}
              <Text variant="body" color="textMuted">
                {paragraph}
              </Text>
            </Card>
          ))}
        </View>

        <View style={{ gap: theme.spacing.md }}>
          <Heading>{t('info.whyTitle')}</Heading>
          {about.why.map((item) => (
            <View key={item.title} style={[styles.row, { gap: theme.spacing.md }]}>
              <Icon name="checkmark-circle-outline" size={24} color="primary" />
              <View style={[styles.flex, { gap: theme.spacing.xxs }]}>
                <Text variant="bodyStrong">{item.title}</Text>
                <Text variant="body" color="textMuted">
                  {item.text}
                </Text>
              </View>
            </View>
          ))}
        </View>

        <View style={{ gap: theme.spacing.md }}>
          <Heading>{t('info.journeyTitle')}</Heading>
          {about.timeline.map((item) => (
            <View key={item.year} style={[styles.row, { gap: theme.spacing.md }]}>
              <Text variant="bodyStrong" color="primary" style={styles.year}>
                {item.year}
              </Text>
              <Text variant="body" color="textMuted" style={styles.flex}>
                {item.text}
              </Text>
            </View>
          ))}
        </View>

        <SocialVideosSection source="about" />
      </View>
    </Screen>
  );
}

// ---------- Careers ----------

/** "mailto:" link for a role: the website's CV upload writes to the live API, which the app must not. */
export function applyMailto(role: string): string {
  const subject = encodeURIComponent(`Application: ${role}`);
  const body = encodeURIComponent(
    `Hello,\n\nI would like to apply for the ${role} role at My Property Fact.\n\nName:\nMobile number:\n\nMy resume is attached.\n`,
  );
  return `mailto:${CAREERS_EMAIL}?subject=${subject}&body=${body}`;
}

/** The website's /join-our-team: why join, open roles, how hiring works. Apply is by email. */
export function CareersScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <Screen header={<Header title={t('info.careers')} onBack={back} />} testID="careers">
      <View style={{ gap: theme.spacing.xl, paddingTop: theme.spacing.lg }}>
        <View style={{ gap: theme.spacing.md }}>
          <Heading>{t('info.openRoles')}</Heading>
          <Text variant="label" color="textMuted" accessibilityLiveRegion="polite">
            {t('info.positions', { count: careers.jobs.length })}
          </Text>
          {careers.jobs.length ? (
            <Accordion>
              {careers.jobs.map((job) => (
                <AccordionItem key={job.id} title={job.title} testID={`job-${job.id}`}>
                  <View style={{ gap: theme.spacing.md }}>
                    <View style={[styles.wrap, { gap: theme.spacing.sm }]}>
                      {job.location ? (
                        <Badge label={job.location} kind="neutral" icon="location-outline" />
                      ) : null}
                      {job.vacancies ? (
                        <Badge
                          label={t('info.vacancies', { count: job.vacancies })}
                          kind="neutral"
                        />
                      ) : null}
                    </View>
                    {job.summary ? <Text variant="body">{job.summary}</Text> : null}
                    <RichText html={job.description} />
                    <Button
                      label={t('info.applyByEmail')}
                      icon="mail-outline"
                      fullWidth
                      onPress={() => void openExternal(applyMailto(job.title))}
                      testID={`job-${job.id}-apply`}
                    />
                  </View>
                </AccordionItem>
              ))}
            </Accordion>
          ) : (
            <Text variant="body" color="textMuted">
              {t('info.noRoles')}
            </Text>
          )}
          <Text variant="caption" color="textMuted">
            {t('info.applyNote', { email: CAREERS_EMAIL })}
          </Text>
        </View>

        <View style={{ gap: theme.spacing.md }}>
          <Heading>{t('info.whyJoin')}</Heading>
          {careers.perks.map((perk) => (
            <Card key={perk.title} style={{ gap: theme.spacing.xs }}>
              <Text variant="title3" accessibilityRole="header">
                {perk.title}
              </Text>
              <Text variant="body" color="textMuted">
                {perk.text}
              </Text>
            </Card>
          ))}
        </View>

        <View style={{ gap: theme.spacing.md }}>
          <Heading>{t('info.hiringTitle')}</Heading>
          {careers.hiringSteps.map((step, index) => (
            <View key={step.title} style={[styles.row, { gap: theme.spacing.md }]}>
              <Text variant="bodyStrong" color="primary" style={styles.step}>
                {index + 1}
              </Text>
              <View style={[styles.flex, { gap: theme.spacing.xxs }]}>
                <Text variant="bodyStrong">{step.title}</Text>
                <Text variant="body" color="textMuted">
                  {step.description}
                </Text>
              </View>
            </View>
          ))}
        </View>
      </View>
    </Screen>
  );
}

// ---------- Contact us ----------

function ContactRow({
  icon,
  label,
  value,
  onPress,
  testID,
}: {
  icon: IconName;
  label: string;
  value: string;
  onPress: () => void;
  testID: string;
}) {
  const theme = useTheme();
  return (
    <Card
      onPress={onPress}
      accessibilityRole="link"
      accessibilityLabel={`${label}, ${value}`}
      style={[styles.center, { gap: theme.spacing.md }]}
      testID={testID}
    >
      <Icon name={icon} size={24} color="primary" />
      <View style={[styles.flex, { gap: theme.spacing.xxs }]}>
        <Text variant="label" color="textMuted">
          {label}
        </Text>
        <Text variant="bodyStrong">{value}</Text>
      </View>
      <Icon name="open-outline" size={20} color="textSubtle" />
    </Card>
  );
}

/**
 * The website's /contact-us: office, phone, email, plus WhatsApp and Open in Maps. The website's
 * contact form is a lead form, so here it opens the app's one lead form (mock service).
 */
export function ContactScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const phone = `+91${contact.phone}`;
  const track = (name: 'call_click' | 'whatsapp_click') =>
    analytics.track({ name, params: { source: 'contact' } });
  return (
    <Screen header={<Header title={t('info.contact')} onBack={back} />} testID="contact">
      <View style={{ gap: theme.spacing.md, paddingTop: theme.spacing.lg }}>
        <Text variant="body" color="textMuted">
          {t('info.contactIntro')}
        </Text>
        <ContactRow
          icon="call-outline"
          label={t('info.call')}
          value={formatIndianPhone(contact.phone)}
          onPress={() => {
            track('call_click');
            void Linking.openURL(`tel:${phone}`);
          }}
          testID="contact-call"
        />
        <ContactRow
          icon="logo-whatsapp"
          label={t('info.whatsapp')}
          value={formatIndianPhone(WHATSAPP_E164)}
          onPress={() => {
            track('whatsapp_click');
            void openExternal(
              `https://wa.me/${WHATSAPP_E164.replace('+', '')}?text=${encodeURIComponent(t('info.whatsappText'))}`,
            );
          }}
          testID="contact-whatsapp"
        />
        <ContactRow
          icon="mail-outline"
          label={t('info.email')}
          value={contact.email}
          onPress={() => void openExternal(`mailto:${contact.email}`)}
          testID="contact-email"
        />
        <ContactRow
          icon="location-outline"
          label={t('info.office')}
          value={contact.address}
          onPress={() =>
            void openExternal(
              `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`My Property Fact, ${contact.address}`)}`,
            )
          }
          testID="contact-maps"
        />
        <Card style={{ gap: theme.spacing.md, marginTop: theme.spacing.md }}>
          <View style={{ gap: theme.spacing.xs }}>
            <Text variant="title3" accessibilityRole="header">
              {t('info.callbackTitle')}
            </Text>
            <Text variant="body" color="textMuted">
              {t('info.callbackMessage')}
            </Text>
          </View>
          <Button
            label={t('info.callbackButton')}
            icon="chatbubble-ellipses"
            variant="accent"
            fullWidth
            onPress={() => {
              analytics.track({ name: 'enquiry_start', params: { source: 'contact' } });
              router.push('/enquiry?source=contact' as Href);
            }}
            testID="contact-enquire"
          />
        </Card>
        <View style={{ marginTop: theme.spacing.lg }}>
          <SocialVideosSection source="contact" />
        </View>
      </View>
    </Screen>
  );
}

// ---------- Privacy policy ----------

/** The website's /privacy-policy, section for section. */
export function PrivacyScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <Screen header={<Header title={t('info.privacy')} onBack={back} />} testID="privacy">
      <View style={{ gap: theme.spacing.lg, paddingTop: theme.spacing.lg }}>
        <View style={{ gap: theme.spacing.xs }}>
          <Text variant="title1" accessibilityRole="header">
            {privacy.title}
          </Text>
          <Text variant="label" color="textMuted">
            {privacy.updated}
          </Text>
        </View>
        {privacy.sections.map((section) => (
          <View key={section.id} style={{ gap: theme.spacing.xs }}>
            <Text variant="title3" accessibilityRole="header">
              {section.id}. {section.title}
            </Text>
            <Text variant="body">{section.content}</Text>
          </View>
        ))}
        <Button
          variant="secondary"
          label={t('info.privacyContact')}
          icon="mail-outline"
          onPress={() => router.push('/contact')}
          testID="privacy-contact"
        />
      </View>
    </Screen>
  );
}

// ---------- Terms ----------

/**
 * The website has no Terms page (client question 23). Nothing links here until
 * APP_LINKS.termsEnabled is true; a typed-in link gets an honest "not available yet".
 */
export function TermsScreen() {
  const { t } = useTranslation();
  return (
    <Screen header={<Header title={t('info.terms')} onBack={back} />} scroll={false}>
      <EmptyState
        icon="document-text-outline"
        title={t('info.termsUnavailable')}
        message={t('info.termsUnavailableMessage')}
        actionLabel={APP_LINKS.termsEnabled ? undefined : t('info.privacy')}
        onAction={APP_LINKS.termsEnabled ? undefined : () => router.replace('/privacy')}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  center: { flexDirection: 'row', alignItems: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  flex: { flex: 1 },
  year: { width: 48 },
  step: { width: 24 },
});
