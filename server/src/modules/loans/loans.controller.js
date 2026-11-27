import * as service from './loans.service.js';
import {asyncHandler} from '../../utils/asyncHandler.js';
import {apiResponse} from '../../utils/ApiResponse.js';
export const issue=asyncHandler(async(req,res)=>res.status(201).json(apiResponse(await service.issue(req.body,req.user.id))));
export const list=asyncHandler(async(req,res)=>res.json(apiResponse(await service.list(req.validated.query))));
export const get=asyncHandler(async(req,res)=>res.json(apiResponse(await service.get(req.params.id))));
export const mutate=action=>asyncHandler(async(req,res)=>res.json(apiResponse(await service.mutate(req.params.id,action,req.body,req.user.id))));
