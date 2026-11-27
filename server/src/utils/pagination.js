import { z } from 'zod';
import { ApiError } from './ApiError.js';
const paginationSchema = z.object({ page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(20) });
export function parsePagination(query) {
  const result = paginationSchema.safeParse(query);
  if (!result.success) throw new ApiError(400, 'Invalid pagination parameters', 'VALIDATION_ERROR', result.error.flatten());
  return { ...result.data, skip: (result.data.page - 1) * result.data.limit };
}
