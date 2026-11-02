import { View } from 'react-native';

import { formatPrice, formatPriceForA11y, PRICE_ON_REQUEST } from '@/api/domain/price';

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

/**
 * ₹ 85 L · ₹ 1.88 Cr · Price on Request. Read as words by screen readers. At the regular size
 * "Price on Request" is body text (up to 2 lines): in the price font it didn't fit narrow cards.
 */
export function PriceTag({ price, size = 'md', label, onPhoto = false }: PriceTagProps) {
  const amountColor: TextColor = onPhoto ? 'onPhotoPrice' : 'price';
  const labelColor: TextColor = onPhoto ? 'onPhoto' : 'textMuted';
  const spoken = formatPriceForA11y(price);
  const shown = formatPrice(price);
  const asText = size === 'md' && shown === PRICE_ON_REQUEST;
  return (
    <View accessible accessibilityLabel={label ? `${label}, ${spoken}` : spoken}>
      {label ? (
        <Text variant="caption" color={labelColor}>
          {label}
        </Text>
      ) : null}
      <Text
        variant={asText ? 'bodyStrong' : size === 'lg' ? 'priceLarge' : 'price'}
        color={amountColor}
        numberOfLines={asText ? 2 : 1}
      >
        {shown}
      </Text>
    </View>
  );
}
