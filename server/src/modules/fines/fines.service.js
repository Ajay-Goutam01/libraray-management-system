import {prisma} from '../../config/database.js';
import {ApiError} from '../../utils/ApiError.js';
import {atomic,audit,notify,balance,checkPayment} from '../../utils/circulation.js';
export async function get(id,db=prisma){const f=await db.fine.findUnique({where:{id}});if(!f)throw new ApiError(404,'Fine not found','FINE_NOT_FOUND');return {...f,outstanding:balance(f).toFixed(2)};}
export async function pay(id,input,actor){return atomic(async tx=>{const existing=await tx.finePayment.findUnique({where:{idempotencyKey:input.idempotencyKey}});if(existing){if(existing.fineId!==id||!existing.amount.equals(input.amount)||existing.paymentMethod!==input.paymentMethod)throw new ApiError(409,'Idempotency key already used for a different payment','CONFLICT');return existing;}const f=await get(id,tx);const amount=checkPayment(f,input.amount);const p=await tx.finePayment.create({data:{...input,amount,fineId:id,receivedById:actor}});await tx.fine.update({where:{id},data:{paidAmount:{increment:amount},status:balance(f).equals(amount)?'PAID':'PARTIALLY_PAID',paidAt:balance(f).equals(amount)?new Date():null}});await audit(tx,actor,'FINE_PAYMENT','FinePayment',p.id);const student=await tx.studentProfile.findUnique({where:{id:f.studentId}});await notify(tx,student.userId,'FINE_PAID','Fine payment recorded');return p;});}
export async function waive(id,reason,actor){return atomic(async tx=>{const f=await get(id,tx);if(balance(f).lte(0))throw new ApiError(409,'Fine is already settled','CONFLICT');const result=await tx.fine.update({where:{id},data:{waivedAmount:{increment:balance(f)},waivedById:actor,waiverReason:reason,status:'WAIVED'}});await audit(tx,actor,'FINE_WAIVED','Fine',id);return result;});}
// Personal history joins only the book and loan fields needed on student receipts.
const loanSummary = {
  select: {
    issuedAt: true,
    bookCopy: { select: { accessionNumber: true, book: { select: { title: true } } } },
  },
};
export async function list(q,userId,payments=false,fineId,{ includeLoan = false } = {}){const student=userId?{student:{userId}}:{};const where=payments?{...(userId?{fine:student}:{}),...(fineId?{fineId}:{})}:{...student,...(q.loanId?{loanId:q.loanId}:{}),...(q.status?{status:q.status}:{}),...(q.search?{student:{...student.student,OR:[{enrollmentNumber:{contains:q.search,mode:'insensitive'}},{user:{name:{contains:q.search,mode:'insensitive'}}}]}}:{})};const model=payments?prisma.finePayment:prisma.fine;const related = includeLoan
  ? (payments ? { fine: { select: { loanId: true, loan: loanSummary } } } : { loan: loanSummary })
  : undefined;
const[items,total]=await prisma.$transaction([model.findMany({where,include:related,skip:(q.page-1)*q.limit,take:q.limit,orderBy:payments?{paidAt:'desc'}:{createdAt:'desc'}}),model.count({where})]);return {items:payments?items:items.map(f=>({...f,outstanding:balance(f).toFixed(2)})),pagination:{page:q.page,limit:q.limit,total}};}
