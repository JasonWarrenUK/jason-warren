import { describe, expect, it } from 'vitest';
import { PREPAINT_SCRIPT, THEME_KEY, wireThemeControl } from './theme.js';

/** Just enough DOM for the theme scripts: attributes, buttons, listeners, storage. */
function fakePage(stored: Record<string, string> = {}, metaOff = false) {
	const attrs = new Map<string, string>();
	const html = {
		dataset: new Proxy({} as Record<string, string>, {
			set: (_, key, value) => (attrs.set(`data-${String(key)}`, value), true),
			get: (_, key) => attrs.get(`data-${String(key)}`)
		}),
		hasAttribute: (name: string) => attrs.has(name),
		getAttribute: (name: string) => attrs.get(name) ?? null,
		setAttribute: (name: string, value: string) => void attrs.set(name, value),
		removeAttribute: (name: string) => void attrs.delete(name)
	};
	const buttons = ['light', 'system', 'dark'].map((choice) => {
		const own = new Map<string, string>([['data-corridor-theme', choice]]);
		return {
			getAttribute: (name: string) => own.get(name) ?? null,
			setAttribute: (name: string, value: string) => void own.set(name, value),
			removeAttribute: (name: string) => void own.delete(name),
			closest: function () {
				return this;
			},
			pressed: () => own.get('aria-pressed')
		};
	});
	const listeners: Record<string, (event: unknown) => void> = {};
	const store = new Map(Object.entries(stored));
	const localStorage = {
		getItem: (key: string) => store.get(key) ?? null,
		setItem: (key: string, value: string) => void store.set(key, value),
		removeItem: (key: string) => void store.delete(key)
	};
	const look = { fixed: metaOff };
	const observers: (() => void)[] = [];
	const document = {
		head: {},
		documentElement: html,
		querySelector: () => (look.fixed ? {} : null),
		querySelectorAll: () => buttons,
		addEventListener: (type: string, fn: (event: unknown) => void) => (listeners[type] = fn),
		defaultView: {
			MutationObserver: class {
				constructor(callback: () => void) {
					observers.push(callback);
				}
				observe(): void {}
			},
			addEventListener: (type: string, fn: (event: unknown) => void) => (listeners[type] = fn)
		}
	};
	return { html, buttons, listeners, store, localStorage, document, look, observers };
}

function runPrepaint(page: ReturnType<typeof fakePage>): void {
	new Function('document', 'localStorage', PREPAINT_SCRIPT)(page.document, page.localStorage);
}

describe('PREPAINT_SCRIPT', () => {
	it('applies a stored choice to <html>', () => {
		const page = fakePage({ [THEME_KEY]: 'dark' });
		runPrepaint(page);
		expect(page.html.getAttribute('data-theme')).toBe('dark');
	});

	it("folds Goblin Mode's old key into the shared one, once", () => {
		const page = fakePage({ 'goblin-theme': 'light' });
		runPrepaint(page);
		expect(page.store.get(THEME_KEY)).toBe('light');
		expect(page.store.has('goblin-theme')).toBe(false);
		expect(page.html.getAttribute('data-theme')).toBe('light');
	});

	it('lets the shared choice win over an old one', () => {
		const page = fakePage({ [THEME_KEY]: 'dark', 'goblin-theme': 'light' });
		runPrepaint(page);
		expect(page.html.getAttribute('data-theme')).toBe('dark');
		expect(page.store.has('goblin-theme')).toBe(false);
	});

	it('still applies an old choice when storage refuses writes', () => {
		const page = fakePage({ 'goblin-theme': 'dark' });
		page.localStorage.setItem = () => {
			throw new Error('QuotaExceededError');
		};
		runPrepaint(page);
		expect(page.html.getAttribute('data-theme')).toBe('dark');
	});

	it('migrates the old key even on a page that opted out', () => {
		const page = fakePage({ 'goblin-theme': 'dark' }, true);
		runPrepaint(page);
		expect(page.store.get(THEME_KEY)).toBe('dark');
		expect(page.html.getAttribute('data-theme')).toBeNull();
	});

	it('lets an old choice through when the shared key holds nonsense', () => {
		const page = fakePage({ [THEME_KEY]: 'system', 'goblin-theme': 'dark' });
		runPrepaint(page);
		expect(page.html.getAttribute('data-theme')).toBe('dark');
		expect(page.store.get(THEME_KEY)).toBe('dark');
	});

	it('leaves a page that opted out alone', () => {
		const page = fakePage({ [THEME_KEY]: 'dark' }, true);
		runPrepaint(page);
		expect(page.html.getAttribute('data-theme')).toBeNull();
	});
});

describe('wireThemeControl', () => {
	function wired(stored: Record<string, string> = {}, metaOff = false) {
		const page = fakePage(stored, metaOff);
		runPrepaint(page);
		// Run the serialised copy, exactly as the proxy inlines it.
		new Function(
			'document',
			'localStorage',
			`(${wireThemeControl.toString()})(document, "${THEME_KEY}")`
		)(page.document, page.localStorage);
		return page;
	}

	const pressed = (page: ReturnType<typeof fakePage>) =>
		page.buttons
			.filter((button) => button.pressed() === 'true')
			.map((b) => b.getAttribute('data-corridor-theme'));

	it('presses the button for the current choice', () => {
		expect(pressed(wired())).toEqual(['system']);
		expect(pressed(wired({ [THEME_KEY]: 'dark' }))).toEqual(['dark']);
	});

	it('applies and stores a choice, and forgets it for system', () => {
		const page = wired();
		page.listeners.click({ target: page.buttons[2] });
		expect(page.html.getAttribute('data-theme')).toBe('dark');
		expect(page.store.get(THEME_KEY)).toBe('dark');
		expect(pressed(page)).toEqual(['dark']);

		page.listeners.click({ target: page.buttons[1] });
		expect(page.html.getAttribute('data-theme')).toBeNull();
		expect(page.store.has(THEME_KEY)).toBe(false);
	});

	it('keeps the control on a fixed-look page, disabled, showing the saved choice', () => {
		const page = wired({ [THEME_KEY]: 'dark' }, true);
		expect(pressed(page)).toEqual(['dark']);
		expect(page.buttons.every((b) => b.getAttribute('aria-disabled') === 'true')).toBe(true);
		expect(page.buttons[0].getAttribute('title')).toContain('keeps its own look');

		page.listeners.click({ target: page.buttons[0] });
		expect(page.html.getAttribute('data-theme')).toBeNull();
		expect(page.store.get(THEME_KEY)).toBe('dark');
	});

	it('follows the page when a client-side navigation swaps it', () => {
		const page = wired({}, true);
		page.look.fixed = false;
		page.observers.forEach((notify) => notify());
		expect(page.buttons.some((b) => b.getAttribute('aria-disabled') === 'true')).toBe(false);
		expect(page.buttons[0].getAttribute('aria-label')).not.toContain('keeps its own look');

		page.listeners.click({ target: page.buttons[2] });
		expect(page.html.getAttribute('data-theme')).toBe('dark');

		page.look.fixed = true;
		page.observers.forEach((notify) => notify());
		expect(page.buttons.every((b) => b.getAttribute('aria-disabled') === 'true')).toBe(true);
	});

	it('follows a choice made in another tab', () => {
		const page = wired();
		page.listeners.storage({ key: THEME_KEY, newValue: 'light' });
		expect(page.html.getAttribute('data-theme')).toBe('light');
	});

	it('wires a page only once', () => {
		const page = wired();
		const before = page.listeners.click;
		wireThemeControl(page.document as unknown as Document, THEME_KEY);
		expect(page.listeners.click).toBe(before);
	});
});
