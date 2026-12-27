import { describe, expect, it, vi } from 'vitest';
import { formLogicFn } from '../src/components/formLogic.js';
import worker from '../src/worker.jsx';
import { MemoryKVAdapter } from '../src/adapters/kv/memoryKv.js';

const origin = 'https://example.com';
const kv = new MemoryKVAdapter();
const call = (path, options) => worker.fetch(new Request(new URL(path, origin), options), { SUBLINK_KV: kv }, {});

describe('Cloudflare subscription delivery', () => {
    it.each(['', 'chosen-code'])('uses one KV write for all four clients with code "%s"', async (customCode) => {
        const put = vi.spyOn(kv, 'put');
        try {
            const browser = { location: { origin }, APP_TRANSLATIONS: {} };
            const load = new Function('window', 'fetch', 'document', 'setTimeout',
                '(' + formLogicFn.toString() + ')(); return window.formData();');
            const form = load(browser, call, { querySelector: () => null }, () => {});
            form.input = 'test-only';
            form.customShortCode = customCode;
            await form.submitForm();
            await Promise.all([form.shortenLinks(), form.shortenLinks()]);
            expect(put).toHaveBeenCalledTimes(1);
            const code = put.mock.calls[0][0];
            expect(code).toBeTruthy();
            if (customCode) expect(code).toBe(customCode);
            for (const [type, prefix] of Object.entries({ xray: 'x', singbox: 'b', clash: 'c', surge: 's' })) {
                const url = form.shortenedLinks[type];
                expect(url).toBe(origin + '/' + prefix + '/' + code);
                const response = await call(url);
                expect(response.status).toBe(302);
                expect(response.headers.get('location')).toBe(form.generatedLinks[type]);
                expect(response.headers.get('cache-control')).toContain('no-store');
            }
        } finally {
            put.mockRestore();
        }
    });

    it('does not cache subscription responses or forward referrers', async () => {
        const response = await call('/xray?config=test-only');
        expect(response.status).toBe(200);
        expect(response.headers.get('cache-control')).toBe('private, no-store');
        expect(response.headers.get('referrer-policy')).toBe('no-referrer');
        expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    });
});
