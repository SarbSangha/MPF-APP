import { z } from 'zod';

/**
 * The backend is loose with nulls: any optional text field may be missing, null or "".
 * These helpers keep the schemas readable and the output types honest.
 */
export const text = z.string().nullish();
export const num = z.number().nullish();
export const bool = z.boolean().nullish();

/** A list that may be null or missing in the API; always an array in the app. */
export function list<T extends z.ZodType>(item: T) {
  return z
    .array(item)
    .nullish()
    .transform((value) => value ?? []);
}

export const faqSchema = z.object({
  id: num,
  question: z.string(),
  answer: z.string(),
});
export type Faq = z.output<typeof faqSchema>;
