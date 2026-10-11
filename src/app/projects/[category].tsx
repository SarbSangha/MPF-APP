import { useLocalSearchParams } from 'expo-router';

import {
  CategoryListingScreen,
  isListingCategory,
} from '@/features/projects/CategoryListingScreen';

/** /projects/all · residential · commercial · new-launches · plots, plus filters in the query. */
export default function ProjectsCategoryRoute() {
  const { category = 'all' } = useLocalSearchParams<{ category?: string }>();
  const known = isListingCategory(category) ? category : 'all';
  return <CategoryListingScreen key={known} category={known} />;
}
