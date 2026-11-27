import { ApiError } from '../utils/ApiError.js';
export function requirePasswordChange(req, _res, next) { if (req.user?.mustChangePassword) return next(new ApiError(403, 'Password change required', 'PASSWORD_CHANGE_REQUIRED')); next(); }
