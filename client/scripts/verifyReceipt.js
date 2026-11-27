// Read-only follow-up to browserSmoke.js using its synthetic loan.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
process.env.LOG_LEVEL = 'silent';
const { env } = await import('../../server/src/config/env.js');
const fixture = JSON.parse(await readFile(new URL('../artifacts/browser-smoke.json', import.meta.url), 'utf8'));
assert.equal(fixture.status, 'passed');
const base = 'http://localhost:5173';
let browser, context;
try {
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  page.setDefaultTimeout(60000);
  await page.goto(base + '/admin/login');
  await page.getByLabel('Email address', { exact: true }).fill(env.ADMIN_EMAIL);
  await page.getByLabel('Password', { exact: true }).fill(env.ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('heading', { name: 'Library overview', exact: true }).waitFor();
  const filtered = page.waitForResponse(r => new URL(r.url()).pathname === '/api/v1/fines' && new URL(r.url()).searchParams.get('loanId') === fixture.loanId);
  await page.goto(base + '/admin/loans/' + fixture.loanId);
  const response = await filtered;
  assert(response.ok());
  const result = (await response.json()).data;
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].loanId, fixture.loanId);
  await page.getByText('Finalized fine', { exact: true }).waitFor();
  await page.getByRole('link', { name: /View fine and record payment/ }).waitFor();
  await page.screenshot({ path: fileURLToPath(new URL('../artifacts/loan-receipt-final.png', import.meta.url)), fullPage: true });
  await page.goto(base + '/admin/settings');
  const limit = page.locator('#field-maxBorrowLimit');
  await limit.waitFor();
  await limit.fill('');
  await page.getByRole('button', { name: 'Review changes', exact: true }).click();
  await page.locator('.field-error').first().waitFor();
  assert.equal(await page.getByRole('dialog').count(), 0);
  const summary = { status: 'passed', checks: ['Exact-loan fine API filter', 'Finalized fine receipt UI', 'Required policy field validation without mutation'] };
  await writeFile(new URL('../artifacts/receipt-check.json', import.meta.url), JSON.stringify(summary, null, 2));
  process.stdout.write(JSON.stringify(summary) + '\n');
} catch (error) {
  // Exception messages may contain input values; report only the error type.
  process.stdout.write(JSON.stringify({ status: 'failed', error: error.name }) + '\n');
  process.exitCode = 1;
} finally {
  if (context) {
    try {
      const response = await context.request.get(base + '/api/v1/auth/csrf');
      const csrf = (await response.json()).data.csrfToken;
      const logout = await context.request.post(base + '/api/v1/auth/logout', { headers: { 'X-CSRF-Token': csrf, Origin: base } });
      assert(logout.ok());
    } catch { process.stderr.write('Verification session revocation could not be confirmed.\n'); process.exitCode = 1; }
  }
  if (browser) await browser.close();
}
