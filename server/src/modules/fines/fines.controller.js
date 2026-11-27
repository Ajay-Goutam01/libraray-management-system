import * as s from './fines.service.js';import {asyncHandler} from '../../utils/asyncHandler.js';import {apiResponse} from '../../utils/ApiResponse.js';
export const list=asyncHandler(async(q,r)=>r.json(apiResponse(await s.list(q.validated.query))));
export const get=asyncHandler(async(q,r)=>r.json(apiResponse(await s.get(q.params.id))));
export const pay=asyncHandler(async(q,r)=>r.json(apiResponse(await s.pay(q.params.id,q.body,q.user.id))));
export const waive=asyncHandler(async(q,r)=>r.json(apiResponse(await s.waive(q.params.id,q.body.reason,q.user.id))));
export const payments=asyncHandler(async(q,r)=>{await s.get(q.params.id);r.json(apiResponse(await s.list(q.validated.query,undefined,true,q.params.id)));});
