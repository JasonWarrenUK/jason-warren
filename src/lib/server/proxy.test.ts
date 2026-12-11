import { describe, it, expect, vi } from 'vitest';
import type { RequestEvent } from '@sveltejs/kit';
import { createProxyHandler, DEFAULT_CACHE_CONTROL } from './proxy.js';

const ORIGIN = 'https://upstream.example';

function eventFor(path: string, init: RequestInit = {}): RequestEvent {
	const url = new URL(path, 'https://jason-warren.vercel.app');
	return { url, request: new Request(url, init) } as unknown as RequestEvent;
}

function upstreamReturning(response: Response): ReturnType<typeof vi.fn> {
	return vi.fn(async () => response);
}

describe('createProxyHandler', () => {
	it('forwards the path and query unchanged, swapping only the origin', async () => {
		const fetchImpl = upstreamReturning(new Response('ok'));
		const handler = createProxyHandler({ origin: ORIGIN }, fetchImpl as unknown as typeof fetch);

		await handler(eventFor('/goblin-mode/mods/goblin-scout/?tab=install'));

		const [requested] = fetchImpl.mock.calls[0] as [URL];
		expect(requested.href).toBe(`${ORIGIN}/goblin-mode/mods/goblin-scout/?tab=install`);
	});

	it('passes the body, status and content type through', async () => {
		const fetchImpl = upstreamReturning(
			new Response('<h1>Goblins</h1>', { status: 200, headers: { 'content-type': 'text/html' } })
		);
		const handler = createProxyHandler({ origin: ORIGIN }, fetchImpl as unknown as typeof fetch);

		const response = await handler(eventFor('/goblin-mode/'));

		expect(response.status).toBe(200);
		expect(response.headers.get('content-type')).toBe('text/html');
		expect(await response.text()).toBe('<h1>Goblins</h1>');
	});

	it('passes an upstream 404 through as a 404', async () => {
		const fetchImpl = upstreamReturning(new Response('nope', { status: 404 }));
		const handler = createProxyHandler({ origin: ORIGIN }, fetchImpl as unknown as typeof fetch);

		expect((await handler(eventFor('/goblin-mode/missing/'))).status).toBe(404);
	});

	it("keeps the upstream's cache-control, and sets an edge-cache default when it has none", async () => {
		const withHeader = createProxyHandler(
			{ origin: ORIGIN },
			upstreamReturning(
				new Response('', { headers: { 'cache-control': 'max-age=600' } })
			) as unknown as typeof fetch
		);
		const without = createProxyHandler(
			{ origin: ORIGIN },
			upstreamReturning(new Response('')) as unknown as typeof fetch
		);

		expect((await withHeader(eventFor('/x'))).headers.get('cache-control')).toBe('max-age=600');
		expect((await without(eventFor('/x'))).headers.get('cache-control')).toBe(
			DEFAULT_CACHE_CONTROL
		);
	});

	it('turns an upstream redirect to its own host back onto this domain', async () => {
		const fetchImpl = upstreamReturning(
			new Response(null, {
				status: 301,
				headers: { location: `${ORIGIN}/goblin-mode/skills/` }
			})
		);
		const handler = createProxyHandler({ origin: ORIGIN }, fetchImpl as unknown as typeof fetch);

		const response = await handler(eventFor('/goblin-mode/skills'));

		expect(response.status).toBe(301);
		expect(response.headers.get('location')).toBe('/goblin-mode/skills/');
	});

	it('leaves a redirect to some other host alone', async () => {
		const fetchImpl = upstreamReturning(
			new Response(null, { status: 302, headers: { location: 'https://github.com/x' } })
		);
		const handler = createProxyHandler({ origin: ORIGIN }, fetchImpl as unknown as typeof fetch);

		const response = await handler(eventFor('/goblin-mode/source'));

		expect(response.headers.get('location')).toBe('https://github.com/x');
	});

	it('forwards only negotiation and revalidation headers, never cookies', async () => {
		const fetchImpl = upstreamReturning(new Response(''));
		const handler = createProxyHandler({ origin: ORIGIN }, fetchImpl as unknown as typeof fetch);

		await handler(
			eventFor('/x', {
				headers: { accept: 'text/html', cookie: 'session=secret', 'if-none-match': '"abc"' }
			})
		);

		const [, init] = fetchImpl.mock.calls[0] as [URL, RequestInit];
		const sent = new Headers(init.headers);
		expect(sent.get('accept')).toBe('text/html');
		expect(sent.get('if-none-match')).toBe('"abc"');
		expect(sent.has('cookie')).toBe(false);
	});

	describe('with transformHtml', () => {
		const page = () =>
			new Response('<body>desk</body>', {
				headers: { 'content-type': 'text/html; charset=utf-8', etag: '"abc"' }
			});
		const mark = (html: string): string => html.replace('<body>', '<body><!--bar-->');

		it('rewrites a page navigation and drops the validators that no longer match it', async () => {
			const handler = createProxyHandler(
				{ origin: ORIGIN, transformHtml: mark },
				upstreamReturning(page()) as unknown as typeof fetch
			);
			const response = await handler(
				eventFor('/goblin-mode/', { headers: { accept: 'text/html' } })
			);

			expect(await response.text()).toBe('<body><!--bar-->desk</body>');
			expect(response.headers.get('etag')).toBeNull();
		});

		it('never asks the upstream for a 304 on a page navigation', async () => {
			const fetchImpl = upstreamReturning(page());
			const handler = createProxyHandler(
				{ origin: ORIGIN, transformHtml: mark },
				fetchImpl as unknown as typeof fetch
			);
			await handler(
				eventFor('/goblin-mode/', { headers: { accept: 'text/html', 'if-none-match': '"abc"' } })
			);

			const [, init] = fetchImpl.mock.calls[0] as [URL, RequestInit];
			expect(new Headers(init.headers).get('if-none-match')).toBeNull();
		});

		it('rewrites a not-found page, so it still has a way out', async () => {
			const handler = createProxyHandler(
				{ origin: ORIGIN, transformHtml: mark },
				upstreamReturning(
					new Response('<body>gone</body>', {
						status: 404,
						headers: { 'content-type': 'text/html' }
					})
				) as unknown as typeof fetch
			);
			const response = await handler(
				eventFor('/goblin-mode/x/', { headers: { accept: 'text/html' } })
			);
			expect(response.status).toBe(404);
			expect(await response.text()).toBe('<body><!--bar-->gone</body>');
		});

		it('leaves non-page requests, redirects and errors other than 404 alone', async () => {
			const forScript = createProxyHandler(
				{ origin: ORIGIN, transformHtml: mark },
				upstreamReturning(page()) as unknown as typeof fetch
			);
			expect(await (await forScript(eventFor('/goblin-mode/app.js'))).text()).toBe(
				'<body>desk</body>'
			);

			const broken = createProxyHandler(
				{ origin: ORIGIN, transformHtml: mark },
				upstreamReturning(
					new Response('<body>gone</body>', {
						status: 500,
						headers: { 'content-type': 'text/html' }
					})
				) as unknown as typeof fetch
			);
			const response = await broken(
				eventFor('/goblin-mode/x/', { headers: { accept: 'text/html' } })
			);
			expect(await response.text()).toBe('<body>gone</body>');
		});
	});
});
