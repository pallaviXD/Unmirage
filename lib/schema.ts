import { z } from "zod";

export const MAX_REQUEST_CHARS = 4000;

export const PointCategorySchema = z.enum([
  "deliverable",
  "feature",
  "constraint",
  "date",
  "responsibility",
]);

export const PointLabelSchema = z.enum(["confirmed", "unclear", "missing"]);

export const PointSourceSchema = z.enum(["request", "client_choice"]);

export const PointSchema = z.object({
  id: z.string(),
  text: z.string().min(1),
  category: PointCategorySchema,
  label: PointLabelSchema,
  quote: z.string().optional(),
  source: PointSourceSchema,
});

export const ExtractRequestSchema = z.object({
  text: z.string(),
});

export const GeminiPointSchema = z.object({
  text: z.string().trim().min(1),
  category: PointCategorySchema,
  quote: z.string().nullable(),
});

export const GeminiResponseSchema = z.object({
  points: z.array(GeminiPointSchema),
});

export const ExtractResponseSchema = z.object({
  points: z.array(PointSchema),
});

export type PointCategory = z.infer<typeof PointCategorySchema>;
export type PointLabel = z.infer<typeof PointLabelSchema>;
export type PointSource = z.infer<typeof PointSourceSchema>;
export type Point = z.infer<typeof PointSchema>;
export type GeminiPoint = z.infer<typeof GeminiPointSchema>;
export type ExtractRequest = z.infer<typeof ExtractRequestSchema>;
export type ExtractResponse = z.infer<typeof ExtractResponseSchema>;
