import { z } from 'zod';
const password = z.string().min(8).refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'Password must be at most 72 UTF-8 bytes');
export const staffLoginSchema = z.object({ email: z.string().email().transform((v) => v.trim().toLowerCase()), password });
export const studentLoginSchema = z.object({ identifier: z.string().min(1).max(320).transform((v) => v.trim()), password });
export const changePasswordSchema = z.object({ currentPassword: z.string(), newPassword: password, confirmPassword: z.string() }).refine((v) => v.newPassword === v.confirmPassword, { path: ['confirmPassword'], message: 'Passwords do not match' });
