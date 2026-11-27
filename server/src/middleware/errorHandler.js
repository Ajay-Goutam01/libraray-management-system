import { Prisma } from '@prisma/client';
import { ApiError } from '../utils/ApiError.js';
export function errorHandler(error, req, res, _next) {
  let normalized = error;
  if (error.type === 'entity.too.large') {
    normalized = new ApiError(413, 'Request body is too large', 'PAYLOAD_TOO_LARGE');
  } else if (error.type === 'entity.parse.failed') {
    normalized = new ApiError(400, 'Request body is not valid JSON', 'VALIDATION_ERROR');
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    const map = { P2002: [409, 'A record with this value already exists', 'CONFLICT'], P2003: [409, 'This record is referenced by another record', 'FOREIGN_KEY_CONSTRAINT'], P2025: [404, 'Requested record was not found', 'NOT_FOUND'] };
    const [statusCode, message, code] = map[error.code] || [500, 'Database operation failed', 'DATABASE_ERROR']; normalized = new ApiError(statusCode, message, code);
  }
  if (!(normalized instanceof ApiError)) normalized = new ApiError(500, 'Internal server error', 'INTERNAL_ERROR');
  const logInfo = { requestId: req.id, code: normalized.code, statusCode: normalized.statusCode };
  if (process.env.NODE_ENV === 'production') {
    if (error instanceof Prisma.PrismaClientKnownRequestError) logInfo.databaseCode = error.code;
    const level = normalized.statusCode >= 500 ? 'error' : 'info';
    req.log?.[level](logInfo, normalized.statusCode >= 500 ? 'Request failed' : 'Request rejected');
  } else {
    req.log?.error({ ...logInfo, err: error }, normalized.message);
  }
  const payload = { success: false, message: normalized.message, code: normalized.code };
  if (normalized.details && process.env.NODE_ENV !== 'production') payload.details = normalized.details;
  res.status(normalized.statusCode).json(payload);
}
