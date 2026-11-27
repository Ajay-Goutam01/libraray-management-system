import {it,expect,vi} from 'vitest';
vi.mock('../../src/config/database.js',()=>({prisma:{fine:{findMany:vi.fn(async()=>[]),count:vi.fn(async()=>0)},finePayment:{findMany:vi.fn(async()=>[]),count:vi.fn(async()=>0)},$transaction:vi.fn(async v=>Promise.all(v))}}));
import {prisma} from '../../src/config/database.js';import {list} from '../../src/modules/fines/fines.service.js';import {fineQuery} from '../../src/modules/fines/fines.validation.js';
it('retrieves a loan fine directly without losing student ownership scope',async()=>{const loanId='00000000-0000-4000-8000-000000000001';await list(fineQuery.parse({loanId,limit:'1'}),'student-user');expect(prisma.fine.findMany).toHaveBeenCalledWith(expect.objectContaining({where:{student:{userId:'student-user'},loanId},take:1}));expect(fineQuery.safeParse({loanId:'bad-id'}).success).toBe(false);});
it('projects only the linked loan and book details for student fine and payment pages', async () => {
  const query = fineQuery.parse({});
  await list(query, 'student-user', false, undefined, { includeLoan: true });
  await list(query, 'student-user', true, undefined, { includeLoan: true });
  const loan = { select: { issuedAt: true, bookCopy: { select: { accessionNumber: true, book: { select: { title: true } } } } } };
  expect(prisma.fine.findMany).toHaveBeenLastCalledWith(expect.objectContaining({
    where: { student: { userId: 'student-user' } }, include: { loan }, take: 20,
  }));
  expect(prisma.finePayment.findMany).toHaveBeenLastCalledWith(expect.objectContaining({
    where: { fine: { student: { userId: 'student-user' } } },
    include: { fine: { select: { loanId: true, loan } } }, take: 20,
  }));
});
