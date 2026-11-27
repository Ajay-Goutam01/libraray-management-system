import { z } from 'zod';
export const categoryCreateSchema = z.object({ name: z.string().trim().min(2).max(120), description: z.string().trim().max(2000).optional().nullable() });
export const categoryUpdateSchema = categoryCreateSchema.partial();
