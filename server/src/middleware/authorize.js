import { ApiError } from '../utils/ApiError.js';
import { ROLE_PERMISSIONS } from '../constants/permissions.js';
export const authorizeRoles = (...roles) => (req, _res, next) => req.user && roles.includes(req.user.role) ? next() : next(new ApiError(403, 'Forbidden', 'FORBIDDEN'));
export const requirePermissions = (...permissions) => (req, _res, next) => {
  const granted = ROLE_PERMISSIONS[req.user?.role] || [];
  if (!permissions.every((permission) => granted.includes(permission))) return next(new ApiError(403, 'Forbidden', 'FORBIDDEN'));
  next();
};
