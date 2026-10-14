import { Redirect } from 'expo-router';
import { FEATURES } from '@/config/features';
import { PostPropertyScreen } from '@/features/post-property/PostPropertyScreen';

export default function PostPropertyTab() {
  // Not in this build's scope (src/config/features.ts): links land on Home
  if (!FEATURES.postProperty) return <Redirect href="/" />;
  return <PostPropertyScreen />;
}
