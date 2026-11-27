import { z } from 'zod';
export const idSchema=z.object({id:z.string().uuid()});
export const querySchema=z.object({page:z.coerce.number().int().min(1).default(1),limit:z.coerce.number().int().min(1).max(100).default(20),search:z.string().trim().max(200).optional(),status:z.enum(['ACTIVE','RETURNED','LOST']).optional(),overdue:z.enum(['true','false']).optional(),issuedFrom:z.coerce.date().optional(),issuedTo:z.coerce.date().optional(),dueFrom:z.coerce.date().optional(),dueTo:z.coerce.date().optional()}).strict();
export const issueSchema=z.object({studentId:z.string().uuid().optional(),enrollmentNumber:z.string().trim().min(1).max(100).optional(),bookCopyId:z.string().uuid().optional(),accessionNumber:z.string().trim().min(1).max(100).optional(),notes:z.string().max(2000).optional()}).strict().refine(v=>Boolean(v.studentId||v.enrollmentNumber)&&Boolean(v.bookCopyId||v.accessionNumber),'Student and copy identifiers required');
export const returnSchema=z.object({condition:z.enum(['NEW','GOOD','FAIR','POOR','DAMAGED']).default('GOOD'),notes:z.string().max(2000).optional()}).strict();
export const notesSchema=z.object({notes:z.string().max(2000).optional()}).strict();
