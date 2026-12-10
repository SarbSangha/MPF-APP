import { z } from 'zod';

const text = z.string().nullish();
const texts = z
  .array(z.string())
  .nullish()
  .transform((value) => value ?? []);

/** POST {LOCATE_SCORE.baseUrl}api/input → a job to poll */
export const locateScoreJobSchema = z.object({
  id: z.string(),
  status: z.string(),
});

const categorySchema = z.object({
  code: z.string(),
  name: z.string(),
  maxScore: z.number(),
  score: z.number(),
  sections: z
    .array(z.object({ title: text, body: text }))
    .nullish()
    .transform((value) => value ?? []),
});

const landmarkSchema = z.object({
  name: z.string(),
  category: text,
  distanceKm: z.number().nullish(),
});

export const locateScoreReportSchema = z.object({
  cityName: z.string(),
  localityName: text,
  focus: text,
  evaluationDate: text,
  categories: z.array(categorySchema),
  summary: z.object({
    totalScore: z.number(),
    maxTotalScore: z.number().nullish(),
    grade: text,
    gradeLabel: text,
    headlineVerdict: text,
  }),
  nearbyLandmarks: z
    .array(landmarkSchema)
    .nullish()
    .transform((value) => value ?? []),
  interpretation: z
    .object({ strengths: texts, watchOuts: texts })
    .nullish()
    .transform((value) => value ?? { strengths: [], watchOuts: [] }),
  recommendations: z
    .object({
      microMarketStrategy: texts,
      developerAndInfra: texts,
      assetType: texts,
      holdingHorizon: text,
    })
    .nullish(),
  verdictText: text,
});
export type LocateScoreReport = z.output<typeof locateScoreReportSchema>;

/** GET {LOCATE_SCORE.baseUrl}api/reply/{id} */
export const locateScoreReplySchema = z.object({
  status: z.string(),
  result: locateScoreReportSchema.nullish(),
  error: z.unknown().nullish(),
});
