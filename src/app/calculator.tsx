import { useLocalSearchParams } from 'expo-router';

import { CalculatorScreen } from '@/features/calculators/CalculatorScreen';

/** /calculator?tab=eligibility&price=18800000&project=ACE%20Hanei&source=project */
export default function CalculatorRoute() {
  const params = useLocalSearchParams<{
    tab?: string;
    price?: string;
    project?: string;
    source?: string;
  }>();
  const price = Number(params.price);
  return (
    <CalculatorScreen
      // A link to the other calculator switches tabs even when this screen is already open
      key={params.tab === 'eligibility' ? 'eligibility' : 'emi'}
      tab={params.tab === 'eligibility' ? 'eligibility' : 'emi'}
      priceRupees={Number.isFinite(price) && price > 0 ? price : undefined}
      projectName={params.project}
      source={params.source}
    />
  );
}
