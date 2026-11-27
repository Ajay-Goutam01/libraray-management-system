import { Router } from 'express';
import { apiResponse } from '../utils/ApiResponse.js';
import { parsePagination } from '../utils/pagination.js';
const router = Router();
router.get('/', (_req, res) => res.json(apiResponse({ version: 'v1' }, 'Library API v1')));
router.get('/pagination-check', (req, res, next) => { try { res.json(apiResponse(parsePagination(req.query))); } catch (error) { next(error); } });
export default router;
