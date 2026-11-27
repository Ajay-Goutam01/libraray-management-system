import { ApiError } from '../utils/ApiError.js';
export const validate = (schema) => (req, _res, next) => {
  const candidate = typeof schema.safeParse === 'function' ? schema : {
    safeParse(value) {
      const parsed = {};
      for (const [key, validator] of Object.entries(schema)) {
        const result = validator.safeParse(value[key]);
        if (!result.success) return result;
        parsed[key] = result.data;
      }
      return { success: true, data: parsed };
    }
  };
  const result = candidate.safeParse({ body: req.body, query: req.query, params: req.params });
  if (!result.success) return next(new ApiError(400, 'Request validation failed', 'VALIDATION_ERROR', result.error.flatten()));
  req.validated = result.data;
  if (result.data.body !== undefined) req.body = result.data.body;
  return next();
};
