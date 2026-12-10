import { View } from 'react-native';

import { Card, PROJECT_CARD_IMAGE_RATIO, Skeleton, SkeletonGroup } from '@/components/ui';
import { useTheme } from '@/theme';

/** Placeholder cards in the exact shape of ProjectCard. */
export function ListingSkeleton({ count = 3 }: { count?: number }) {
  const theme = useTheme();
  return (
    <SkeletonGroup label="Loading projects">
      <View style={{ gap: theme.spacing.md }}>
        {Array.from({ length: count }, (_, index) => (
          <Card key={index} style={{ padding: theme.spacing.md, gap: theme.spacing.sm }}>
            <Skeleton aspectRatio={PROJECT_CARD_IMAGE_RATIO} radius="md" />
            <Skeleton width="70%" height={20} />
            <Skeleton width="45%" height={14} />
            <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
              <Skeleton width={64} height={32} radius="pill" />
              <Skeleton width={64} height={32} radius="pill" />
            </View>
          </Card>
        ))}
      </View>
    </SkeletonGroup>
  );
}
