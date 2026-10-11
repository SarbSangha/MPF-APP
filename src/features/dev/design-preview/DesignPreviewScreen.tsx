import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { projectQueries } from '@/api/queries';
import { DIRECTIONS, findDirection, type ColorScheme } from '@/theme/directions';

import { ActionBarPreview, DetailHeaderPreview, ProjectCardPreview } from './PreviewParts';

const LOGOS = {
  'on-dark': require('../../../../assets/brand/logo-on-dark.webp'),
  'on-light': require('../../../../assets/brand/logo-on-light.png'),
} as const;

/** Real data, GET only: three Noida projects and ACE Hanei's detail. */
const SAMPLE_LISTING = { city: 'noida', limit: 3 } as const;
const SAMPLE_PROJECT = 'ace-hanei';

export function DesignPreviewScreen({
  initialDirection,
  initialScheme,
}: {
  initialDirection?: string;
  initialScheme?: string;
}) {
  const [direction, setDirection] = useState(() => findDirection(initialDirection));
  const [scheme, setScheme] = useState<ColorScheme>(initialScheme === 'dark' ? 'dark' : 'light');
  const insets = useSafeAreaInsets();
  const palette = direction.palette[scheme];

  const listing = useInfiniteQuery(projectQueries.listing(SAMPLE_LISTING));
  const detail = useQuery(projectQueries.detail(SAMPLE_PROJECT));
  const projects = listing.data?.pages[0]?.projects ?? [];

  const logoVariant = direction.headerLogo;

  return (
    <View style={[styles.root, { backgroundColor: palette.background }]}>
      <StatusBar style={palette.header === '#FFFFFF' ? 'dark' : 'light'} />

      <View style={{ backgroundColor: palette.header, paddingTop: insets.top + 8 }}>
        <View style={styles.headerRow}>
          <Image
            source={LOGOS[logoVariant]}
            style={styles.logo}
            contentFit="contain"
            accessibilityLabel="My Property Fact"
          />
          <View style={{ flex: 1 }}>
            <Text style={[direction.type.title, { color: palette.onHeader }]}>
              {direction.name}
            </Text>
            <Text style={[direction.type.caption, { color: palette.onHeader, opacity: 0.85 }]}>
              {direction.summary}
            </Text>
          </View>
        </View>

        <View style={styles.switcher} accessibilityRole="tablist">
          {DIRECTIONS.map((option, index) => {
            const selected = option.id === direction.id;
            return (
              <Pressable
                key={option.id}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                onPress={() => setDirection(option)}
                style={[
                  styles.segment,
                  {
                    backgroundColor: selected ? palette.accent : 'transparent',
                    borderColor: palette.onHeader,
                  },
                ]}
              >
                <Text
                  style={{
                    color: selected ? palette.onAccent : palette.onHeader,
                    fontWeight: '700',
                  }}
                >
                  {String.fromCharCode(65 + index)} · {option.name}
                </Text>
              </Pressable>
            );
          })}
          <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: scheme === 'dark' }}
            accessibilityLabel="Dark mode"
            onPress={() => setScheme(scheme === 'dark' ? 'light' : 'dark')}
            style={[styles.segment, { borderColor: palette.onHeader }]}
          >
            <Text style={{ color: palette.onHeader, fontWeight: '700' }}>
              {scheme === 'dark' ? '☾ Dark' : '☀ Light'}
            </Text>
          </Pressable>
        </View>
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 96 + insets.bottom }]}>
        <Text style={[direction.type.label, styles.section, { color: palette.textMuted }]}>
          Project detail header
        </Text>
        {detail.data ? (
          <DetailHeaderPreview project={detail.data} direction={direction} scheme={scheme} />
        ) : (
          <Status loading={detail.isPending} error={detail.error} color={palette.textMuted} />
        )}

        <Text style={[direction.type.label, styles.section, { color: palette.textMuted }]}>
          Project cards · Noida
        </Text>
        {projects.length ? (
          projects.map((project) => (
            <ProjectCardPreview
              key={project.id}
              project={project}
              direction={direction}
              scheme={scheme}
            />
          ))
        ) : (
          <Status loading={listing.isPending} error={listing.error} color={palette.textMuted} />
        )}
      </ScrollView>

      <View style={[styles.actionBarWrap, { paddingBottom: insets.bottom + 10 }]}>
        <ActionBarPreview direction={direction} scheme={scheme} />
        <View
          style={[
            StyleSheet.absoluteFill,
            { top: undefined, height: insets.bottom + 10, backgroundColor: palette.actionBar },
          ]}
        />
      </View>
    </View>
  );
}

function Status({ loading, error, color }: { loading: boolean; error: unknown; color: string }) {
  if (loading) return <ActivityIndicator color={color} style={{ padding: 24 }} />;
  return (
    <Text style={{ color, padding: 16 }}>
      Could not load sample data{error instanceof Error ? `: ${error.message}` : ''}
    </Text>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16 },
  logo: { width: 56, height: 52 },
  switcher: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 12 },
  segment: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: 'center',
  },
  content: { padding: 16, gap: 16 },
  section: { marginTop: 4 },
  actionBarWrap: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
