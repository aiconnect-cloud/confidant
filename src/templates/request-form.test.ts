import { describe, expect, it, vi } from 'vitest';
import { routes } from '../routes.js';
import type { CreateSecretRequestResponse } from '../types.js';

async function createRequest(label?: string) {
  const response = await routes.request('/requests', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ label, expiresIn: 60 }),
  });
  expect(response.status).toBe(201);
  const { hash, id } = await response.json() as CreateSecretRequestResponse;
  return { path: '/requests/' + hash, poll: '/requests/' + id + '/poll' };
}

describe('Secret request page', () => {
  it('escapes the label and starts with a masked, empty field and disabled submit', async () => {
    const { path } = await createRequest('API <key> & "token"');
    const page = await routes.request(path);
    expect(page.headers.get('Cache-Control')).toBe('no-store');
    const html = await page.text();
    expect(html).toContain('API &lt;key&gt; &amp; &quot;token&quot;');
    expect(html).toContain('<textarea class="masked"');
    expect(html).toContain('id="submitBtn" disabled');
    expect(html).not.toContain('Local preview');
  });

  it('serves compressed HTML and both cacheable fonts locally', async () => {
    const { path } = await createRequest();
    const page = await routes.request(path, { headers: { 'Accept-Encoding': 'gzip' } });
    expect(page.headers.get('Content-Encoding')).toBe('gzip');
    await page.arrayBuffer();
    for (const name of ['display', 'text']) {
      const font = await routes.request('/fonts/' + name + '.woff2');
      expect(font.headers.get('Content-Type')).toBe('font/woff2');
      expect(font.headers.get('Cache-Control')).toContain('max-age=');
      expect(Buffer.from(await font.arrayBuffer()).toString('ascii', 0, 4)).toBe('wOF2');
    }
  });

  it('keeps the form available after rejecting an empty secret', async () => {
    const { path } = await createRequest();
    const response = await routes.request(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret: '' }),
    });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: expect.any(String) });
    expect(await (await routes.request(path)).text()).toContain('<form');
  });

  it('removes all controls once submitted, including after retrieval', async () => {
    const { path, poll } = await createRequest();
    const send = () => routes.request(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret: 'example\nvalue' }),
    });
    expect((await send()).status).toBe(200);
    expect((await send()).status).toBe(409);
    const page = await (await routes.request(path)).text();
    expect(page).toContain('Link already used');
    expect(page).not.toMatch(/<(form|textarea|button|time|script)\b/);
    expect(await (await routes.request(poll)).json()).toMatchObject({ secret: 'example\nvalue' });
    expect(await (await routes.request(path)).text()).toBe(page);
  });

  it('uses the remaining server lifetime without trusting the device clock', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      const { path } = await createRequest();
      vi.setSystemTime(Date.now() + 15_000);
      const html = await (await routes.request(path)).text();
      expect(html).toContain('performance.now() + 45000');
      expect(html).not.toContain('Date.now()');
    } finally {
      vi.useRealTimers();
    }
  });

  it('does not offer to send on expired or invalid links', async () => {
    const { path } = await createRequest();
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(Date.now() + 61_000);
      const expired = await routes.request(path);
      expect(expired.status).toBe(410);
      expect(await expired.text()).not.toContain('<form');
      const missing = await routes.request('/requests/unknown');
      expect(missing.status).toBe(404);
      expect(await missing.text()).not.toContain('<form');
    } finally {
      vi.useRealTimers();
    }
  });
});
