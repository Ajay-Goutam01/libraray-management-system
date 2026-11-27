import { Prisma } from '@prisma/client';
import { prisma } from '../config/database.js';
import { ApiError } from './ApiError.js';
export const calendarDate = (instant = new Date()) => new Date(`${new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(instant)}T00:00:00.000Z`);
export const addDays = (date, days) => new Date(date.getTime() + days * 86400000);
export const overdueDays = (due, today=calendarDate()) => Math.max(0, Math.round((today-new Date(due))/86400000));
export const estimatedFine = (loan, today=calendarDate()) => new Prisma.Decimal(loan.fineRatePerDay).mul(overdueDays(loan.dueDate,today));
export const balance = f => new Prisma.Decimal(f.amount).minus(f.paidAmount).minus(f.waivedAmount);
export function checkPayment(f, amount) { const a=new Prisma.Decimal(amount); if(a.lte(0)||a.gt(balance(f))) throw new ApiError(409,'Payment exceeds outstanding balance or is not positive','INVALID_PAYMENT'); return a; }
export async function atomic(work) { for(let i=0;i<3;i++){try{return await prisma.$transaction(work,{isolationLevel:'Serializable',maxWait:10000,timeout:60000});}catch(e){if(e.code!=='P2034')throw e;}}throw new ApiError(409,'Concurrent update; retry the request','CONFLICT'); }
export const audit = (tx,actorId,action,entityType,entityId) => tx.auditLog.create({data:{actorId,action,entityType,entityId}});
export const notify = (tx,userId,type,message) => tx.notification.create({data:{userId,type,title:message,message}});
export async function policies(tx){const s=await tx.librarySettings.findFirst();if(!s)throw new ApiError(503,'Library policies not initialized','POLICY_UNAVAILABLE');return s;}
export async function fineEligibility(tx,studentId,s){const sums=await tx.fine.aggregate({where:{studentId},_sum:{amount:true,paidAmount:true,waivedAmount:true}});const outstanding=new Prisma.Decimal(sums._sum.amount||0).minus(sums._sum.paidAmount||0).minus(sums._sum.waivedAmount||0);if(s.blockOnUnpaidFines&&outstanding.gt(s.maxOutstandingFine))throw new ApiError(409,'Outstanding fine policy prevents borrowing','FINE_RESTRICTION');}
