/**
 * Skema zod boundary generik: envelope, page, primitif. Validasi di KEDUA mode
 * (mock & real) supaya mock tak bisa menyimpang dari kontrak (§7).
 */
import { z } from "zod";

export const uuidSchema = z.string().uuid();
/** Rupiah integer non-negatif. */
export const rupiahSchema = z.number().int().nonnegative();
export const positiveIntSchema = z.number().int().positive();

export const apiErrorPayloadSchema = z
  .object({ code: z.string().optional() })
  .catchall(z.unknown())
  .nullable();

export const apiResponseSchema = <T extends z.ZodTypeAny>(data: T) =>
  z.object({
    success: z.boolean(),
    message: z.string(),
    data: data.nullable(),
    errors: apiErrorPayloadSchema,
    timestamp: z.string().optional(),
    path: z.string().optional(),
    status: z.number().optional(),
  });

export const pageMetadataSchema = z.object({
  page: z.number().int(),
  size: z.number().int(),
  totalElements: z.number().int(),
  totalPages: z.number().int(),
  first: z.boolean(),
  last: z.boolean(),
  empty: z.boolean(),
});

export const pageResponseSchema = <T extends z.ZodTypeAny>(item: T) =>
  z.object({ content: z.array(item), metadata: pageMetadataSchema });
