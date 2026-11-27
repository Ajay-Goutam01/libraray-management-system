import {z} from 'zod';
export const paymentSchema=z.object({amount:z.string().regex(/^\d{1,10}(\.\d{1,2})?$/),paymentMethod:z.enum(['CASH','UPI','BANK_TRANSFER','OTHER']),idempotencyKey:z.string().min(8).max(200),referenceNumber:z.string().max(200).optional(),notes:z.string().max(2000).optional()}).strict();
export const waiveSchema=z.object({reason:z.string().trim().min(3).max(2000)}).strict();
export const fineQuery=z.object({page:z.coerce.number().int().min(1).default(1),limit:z.coerce.number().int().min(1).max(100).default(20),status:z.enum(['UNPAID','PARTIALLY_PAID','PAID','WAIVED']).optional(),search:z.string().max(200).optional(),loanId:z.string().uuid().optional()}).strict();
