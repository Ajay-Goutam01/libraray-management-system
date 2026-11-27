import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { env } from '../config/env.js';
export const hashPassword = (password) => bcrypt.hash(password, env.BCRYPT_ROUNDS);
export const verifyPassword = (password, hash) => bcrypt.compare(password, hash);
export const temporaryPassword = () => randomBytes(18).toString('base64url');
export const passwordIsValid = (password) => typeof password === 'string' && password.length >= 8 && Buffer.byteLength(password, 'utf8') <= 72;
export const DUMMY_PASSWORD_HASH = bcrypt.hashSync('invalid-login-timing-value', env.BCRYPT_ROUNDS);
