import { View } from 'react-native';

import { formatPrice, formatPriceForA11y } from '@/api/domain/price';

import { Text, type TextColor } from './Text';

export interface PriceTagProps {
  /** Raw `projectPrice` from the API (crores string or "Price on Request") */
  price: string | number | null | undefined;
  size?: 'md' | 'lg';
  /** Small label above the amount, e.g. "Starting price" */
  label?: string;
  /** For prices on a photo scrim */
  onPhoto?: boolean;
}

/** ₹ 85 L · ₹ 1.88 Cr · Price on Request. Read as words by screen readers. */
export function PriceTag({ price, size = 'md', label, onPhoto = false }: PriceTagProps) {
  const amountColor: TextColor = onPhoto ? 'onPhotoPrice' : 'price';
  const labelColor: TextColor = onPhoto ? 'onPhoto' : 'textMuted';
  const spoken = formatPriceForA11y(price);
  return (
    <View accessible accessibilityLabel={label ? `${label}, ${spoken}` : spoken}>
      {label ? (
        <Text variant="caption" color={labelColor}>
          {label}
        </Text>
      ) : null}
      <Text variant={size === 'lg' ? 'priceLarge' : 'price'} color={amountColor} numberOfLines={1}>
        {formatPrice(price)}
      </Text>
    </View>
  );
}
