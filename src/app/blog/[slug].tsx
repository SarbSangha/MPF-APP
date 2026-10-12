import { useLocalSearchParams } from 'expo-router';

import { BlogPostScreen } from '@/features/blog/BlogPostScreen';

export default function BlogPostRoute() {
  const { slug } = useLocalSearchParams<{ slug?: string }>();
  return <BlogPostScreen slug={slug ?? ''} />;
}
