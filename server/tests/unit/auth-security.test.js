import { describe, expect, it } from 'vitest';
import { accessToken, verifyAccessToken, hashToken } from '../../src/utils/tokenUtils.js';
import { passwordIsValid } from '../../src/utils/passwordUtils.js';
import { ROLE_PERMISSIONS, PERMISSIONS } from '../../src/constants/permissions.js';

describe('authentication security utilities', () => {
  it('signs and validates access tokens with minimal claims', () => {
    const token = accessToken({ id: '00000000-0000-4000-8000-000000000010', role: 'ADMIN' }, '00000000-0000-4000-8000-000000000011');
    const claims = verifyAccessToken(token);
    expect(claims).toMatchObject({ sub: '00000000-0000-4000-8000-000000000010', role: 'ADMIN', sid: '00000000-0000-4000-8000-000000000011' });
    expect(() => verifyAccessToken(`${token}x`)).toThrow();
  });
  it('enforces bcrypt-compatible password limits', () => {
    expect(passwordIsValid('short')).toBe(false); expect(passwordIsValid('valid-password')).toBe(true); expect(passwordIsValid('a'.repeat(73))).toBe(false);
  });
  it('hashes opaque tokens deterministically without retaining plaintext', () => {
    expect(hashToken('example')).toMatch(/^[a-f0-9]{64}$/); expect(hashToken('example')).toBe(hashToken('example'));
  });
  it('keeps restricted permissions out of librarian role', () => {
    expect(ROLE_PERMISSIONS.LIBRARIAN).not.toContain(PERMISSIONS.MANAGE_SETTINGS); expect(ROLE_PERMISSIONS.LIBRARIAN).not.toContain(PERMISSIONS.MANAGE_STAFF); expect(ROLE_PERMISSIONS.STUDENT).toEqual([PERMISSIONS.ACCESS_STUDENT_PORTAL]);
  });
});
