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
  span: z.tuple([z.number(), z.number()]).optional(),
  source: PointSourceSchema,
});

export const ExtractRequestSchema = z.object({
  text: z.string(),
  allowFallback: z.boolean().optional(),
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
  mode: z.enum(["ai", "deterministic_fallback"]).optional(),
});

// --- Round 2 Schemas: 10 Blocks, 3 Readings, Merge, Brief, Blind Test, Reply ---

export const BLOCK_TYPES = [
  "HeroBlock",
  "MenuBlock",
  "OrderBlock",
  "GalleryBlock",
  "BookingBlock",
  "AuthBlock",
  "PaymentBlock",
  "PricingBlock",
  "ContactBlock",
  "FooterBlock",
] as const;

export const BlockTypeSchema = z.enum(BLOCK_TYPES);
export const BlockOriginSchema = z.enum(["said", "chosen", "assumed"]);
export const BlockDecisionSchema = z.enum(["keep", "remove", "undecided"]);

export const BlockSchema = z.object({
  id: z.string(),
  type: BlockTypeSchema,
  title: z.string().min(1),
  content: z.string().min(1),
  origin: BlockOriginSchema,
  decision: BlockDecisionSchema,
  linkedQuote: z.string().optional(),
});

export const ReadingSchema = z.object({
  id: z.string(),
  name: z.string().min(1),
  subtitle: z.string().min(1),
  blocks: z.array(BlockSchema).min(1),
});

export const InterpretRequestSchema = z.object({
  points: z.array(PointSchema),
  allowFallback: z.boolean().optional(),
});

export const InterpretResponseSchema = z.object({
  readings: z.tuple([ReadingSchema, ReadingSchema, ReadingSchema]),
  mode: z.enum(["ai", "deterministic_fallback"]).optional(),
});

export const ConflictFlagSchema = z.object({
  id: z.string(),
  severity: z.enum(["error", "warning"]),
  message: z.string(),
  blockIds: z.array(z.string()).optional(),
});

export const BriefFieldSchema = z.object({
  field: z.string(),
  value: z.string(),
  status: PointLabelSchema,
  source: z.string(),
});

export const ChecklistEntrySchema = z.object({
  label: z.string(),
  confirmed: z.boolean(),
  detail: z.string().optional(),
});

export const ClientQuestionSchema = z.object({
  id: z.string(),
  priority: z.number().int().min(1),
  question: z.string(),
  reason: z.string(),
  targetLabel: z.enum(["unclear", "missing"]),
});

export const BriefRequestSchema = z.object({
  points: z.array(PointSchema),
  blocks: z.array(BlockSchema).default([]),
  allowFallback: z.boolean().optional(),
});

export const BriefResponseSchema = z.object({
  briefText: z.string(),
  briefFields: z.array(BriefFieldSchema),
  checklist: z.array(ChecklistEntrySchema),
  questions: z.array(ClientQuestionSchema),
  conflicts: z.array(ConflictFlagSchema),
  status: z.enum(["READY", "NOT_READY"]),
  blocking: z.array(z.string()),
  mode: z.enum(["ai", "deterministic_fallback"]).optional(),
});

export const BlindTestRequestSchema = z.object({
  briefText: z.string().min(1),
  blockTypes: z.array(BlockTypeSchema),
  allowFallback: z.boolean().optional(),
});

export const BlindTestResponseSchema = z.object({
  rebuiltBlocks: z.array(BlockTypeSchema),
  missing: z.array(BlockTypeSchema),
  guessed: z.array(BlockTypeSchema),
  matchScore: z.number().min(0).max(100),
  summary: z.string(),
  mode: z.enum(["ai", "deterministic_fallback"]).optional(),
});

export const ReplyChangeSchema = z.object({
  pointId: z.string(),
  field: z.string(),
  previousLabel: PointLabelSchema,
  newLabel: PointLabelSchema,
  newValue: z.string(),
  quote: z.string().optional(),
});

export const ReplyRequestSchema = z.object({
  points: z.array(PointSchema),
  reply: z.string(),
  allowFallback: z.boolean().optional(),
});

export const ReplyResponseSchema = z.object({
  points: z.array(PointSchema),
  changes: z.array(ReplyChangeSchema),
  mode: z.enum(["ai", "deterministic_fallback"]).optional(),
});

export type PointCategory = z.infer<typeof PointCategorySchema>;
export type PointLabel = z.infer<typeof PointLabelSchema>;
export type PointSource = z.infer<typeof PointSourceSchema>;
export type Point = z.infer<typeof PointSchema>;
export type GeminiPoint = z.infer<typeof GeminiPointSchema>;
export type ExtractRequest = z.infer<typeof ExtractRequestSchema>;
export type ExtractResponse = z.infer<typeof ExtractResponseSchema>;

export type BlockType = z.infer<typeof BlockTypeSchema>;
export type BlockOrigin = z.infer<typeof BlockOriginSchema>;
export type BlockDecision = z.infer<typeof BlockDecisionSchema>;
export type Block = z.infer<typeof BlockSchema>;
export type Reading = z.infer<typeof ReadingSchema>;
export type ConflictFlag = z.infer<typeof ConflictFlagSchema>;
export type BriefField = z.infer<typeof BriefFieldSchema>;
export type ChecklistEntry = z.infer<typeof ChecklistEntrySchema>;
export type ClientQuestion = z.infer<typeof ClientQuestionSchema>;
export type BriefResponse = z.infer<typeof BriefResponseSchema>;
export type BlindTestResponse = z.infer<typeof BlindTestResponseSchema>;
export type ReplyChange = z.infer<typeof ReplyChangeSchema>;
export type ReplyResponse = z.infer<typeof ReplyResponseSchema>;
