import request from 'supertest';
import { describe, expect, it } from 'vitest';
import app from '../src/app.js';

describe('system endpoints', () => {
  it('returns the root API descriptor', async () => {
    const response = await request(app).get('/');
    expect(response.status).toBe(200); expect(response.body).toMatchObject({ success: true, data: { service: 'library-management-system' } });
  });
  it('returns health without a database query', async () => {
    const response = await request(app).get('/health');
    expect(response.status).toBe(200); expect(response.body.data.status).toBe('ok'); expect(response.body.data.uptime).toEqual(expect.any(Number));
  });
  it('uses the standard error format for unknown routes', async () => {
    const response = await request(app).get('/no-such-route');
    expect(response.status).toBe(404); expect(response.body).toMatchObject({ success: false, code: 'NOT_FOUND' });
  });
  it('rejects invalid pagination', async () => {
    const response = await request(app).get('/api/v1/pagination-check?limit=101');
    expect(response.status).toBe(400); expect(response.body).toMatchObject({ success: false, code: 'VALIDATION_ERROR' });
  });
  it('serves the versioned API and Swagger from the same Express export', async () => {
    await request(app).get('/api/v1').expect(200);
    await request(app).get('/api-docs.json').expect(200).expect('Content-Type', /json/);
    await request(app).get('/api-docs/').expect(200).expect('Content-Type', /html/);
    await request(app).get('/api-docs/swagger-ui-bundle.js').expect(200);
    await request(app).get('/api/api/v1').expect(404);
  });
  it('returns 413 before processing oversized JSON requests', async () => {
    const response = await request(app).post('/api/v1/auth/student/login')
      .send({ identifier: 'x'.repeat(1024 * 1024) });
    expect(response.status).toBe(413);
    expect(response.body.code).toBe('PAYLOAD_TOO_LARGE');
  });
});
