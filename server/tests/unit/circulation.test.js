import {describe,it,expect} from 'vitest';
import {calendarDate,addDays,overdueDays,estimatedFine,checkPayment} from '../../src/utils/circulation.js';
import {issueSchema} from '../../src/modules/loans/loans.validation.js';
import {paymentSchema} from '../../src/modules/fines/fines.validation.js';
describe('circulation rules',()=>{
it('uses Kolkata calendar rollover',()=>expect(calendarDate(new Date('2026-11-26T20:00:00Z')).toISOString()).toBe('2026-11-27T00:00:00.000Z'));
it('due date is inclusive',()=>expect(overdueDays(new Date('2026-11-26'),new Date('2026-11-26'))).toBe(0));
it('counts calendar days',()=>expect(overdueDays(new Date('2026-11-26'),new Date('2026-12-01'))).toBe(5));
it('retains fine precision and snapshot rate',()=>expect(estimatedFine({dueDate:new Date('2026-11-26'),fineRatePerDay:'0.10'},new Date('2026-11-29')).toFixed(2)).toBe('0.30'));
it('extends due dates across months',()=>expect(addDays(new Date('2026-11-26'),14).toISOString().slice(0,10)).toBe('2026-12-10'));
it('rejects overpayment',()=>expect(()=>checkPayment({amount:'10',paidAmount:'7',waivedAmount:'1'},'3')).toThrow());
it('accepts exact remaining balance',()=>expect(checkPayment({amount:'10',paidAmount:'7',waivedAmount:'1'},'2').toFixed(2)).toBe('2.00'));
it('rejects incomplete issuance and client-controlled due date',()=>expect(issueSchema.safeParse({dueDate:'2026-01-01'}).success).toBe(false));
it('rejects excessive payment precision',()=>expect(paymentSchema.safeParse({amount:'1.001',paymentMethod:'CASH',idempotencyKey:'12345678'}).success).toBe(false));
});
