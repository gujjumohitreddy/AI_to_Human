import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractCleanErrorMessage,
  looksLikeHtml,
  parseApiResponseText,
} from './apiClient';

test('looksLikeHtml detects lowercase <!doctype html> and text/html responses', () => {
  assert.equal(looksLikeHtml('<!doctype html><html><body>App</body></html>', 'text/html'), true);
  assert.equal(looksLikeHtml('  <!DOCTYPE html><html></html>', null), true);
  assert.equal(looksLikeHtml('{"humanizedText":"Hi"}', 'application/json'), false);
});

test('parseApiResponseText handles HTML fallback gracefully without throwing SyntaxError', () => {
  const html200 = parseApiResponseText('<!doctype html><html></html>', 200, true, 'text/html', false);
  assert.equal(html200.ok, false);
  assert.equal(html200.isHtmlResponse, true);
  assert.match(html200.error ?? '', /Refresh the page/i);

  const htmlRedirect = parseApiResponseText('<!doctype html><html>Login</html>', 200, true, 'text/html', true);
  assert.equal(htmlRedirect.ok, false);
  assert.match(htmlRedirect.error ?? '', /session expired/i);

  const htmlIframe = parseApiResponseText('<!doctype html><html></html>', 200, true, 'text/html', false, true);
  assert.equal(htmlIframe.ok, false);
  assert.match(htmlIframe.error ?? '', /new tab|Web Link/i);

  const html502 = parseApiResponseText('<html><body>502 Bad Gateway</body></html>', 502, false, 'text/html', false);
  assert.equal(html502.ok, false);
  assert.match(html502.error ?? '', /waking up|busy/i);
});

test('extractCleanErrorMessage unwraps nested JSON error payloads cleanly', () => {
  const raw = JSON.stringify({
    error: {
      code: 503,
      message: 'This model is currently experiencing high demand.',
      status: 'UNAVAILABLE',
    },
  });
  assert.equal(
    extractCleanErrorMessage(raw, 'Fallback'),
    'This model is currently experiencing high demand.'
  );
  assert.equal(extractCleanErrorMessage('Plain error', 'Fallback'), 'Plain error');
});

test('parseApiResponseText parses valid JSON success and API error responses', () => {
  const okRes = parseApiResponseText<{ ok: boolean }>('{"ok":true}', 200, true, 'application/json');
  assert.equal(okRes.ok, true);
  assert.deepEqual(okRes.data, { ok: true });

  const errRes = parseApiResponseText('{"error":"Rate limit reached.","code":"RESOURCE_EXHAUSTED"}', 429, false, 'application/json');
  assert.equal(errRes.ok, false);
  assert.equal(errRes.error, 'Rate limit reached.');
  assert.equal(errRes.code, 'RESOURCE_EXHAUSTED');
});
