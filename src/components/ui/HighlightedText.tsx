import { Text, type TextProps } from './Text';

export interface HighlightedTextProps extends Omit<TextProps, 'children'> {
  text: string;
  /** [start, end) of the part to emphasise */
  match?: [number, number];
}

/** Text with the matched part in bold (search suggestions). Read as plain text. */
export function HighlightedText({ text, match, variant = 'body', ...rest }: HighlightedTextProps) {
  if (!match || match[0] >= match[1]) {
    return (
      <Text variant={variant} {...rest}>
        {text}
      </Text>
    );
  }
  const [start, end] = match;
  return (
    <Text variant={variant} accessibilityLabel={text} {...rest}>
      {text.slice(0, start)}
      <Text variant="bodyStrong" color={rest.color ?? 'text'}>
        {text.slice(start, end)}
      </Text>
      {text.slice(end)}
    </Text>
  );
}
