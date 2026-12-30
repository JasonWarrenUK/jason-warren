/**
 * The one light/dark choice, shared by every hub on this domain.
 *
 * The core site, Goblin Mode and the explainers are three apps on one origin
 * (the last two through the proxy), so they share one localStorage. The
 * contract every one of them keeps:
 *
 * - the choice lives under THEME_KEY as 'light' or 'dark'; no entry means
 *   "follow the system";
 * - it is applied as data-theme on <html>, which each site's CSS reads;
 * - it is applied before first paint by PREPAINT_SCRIPT, so dark never
 *   flashes light.
 *
 * Changing the key or the attribute breaks the subsites: livery-parity's
 * daily job checks they still use them.
 */

export const THEME_KEY = 'theme';

/** Keys an older build stored the choice under, folded into THEME_KEY once. */
export const LEGACY_THEME_KEYS = ['goblin-theme'] as const;

export type ThemeChoice = 'light' | 'system' | 'dark';

export const THEME_CHOICES: readonly ThemeChoice[] = ['light', 'system', 'dark'];

/**
 * Applies a stored choice to <html>, then folds a legacy key into the
 * shared one (applying first, so storage that reads but refuses writes still
 * gets the right theme). Written
 * as ES5 so it runs inline in any <head> before anything else has loaded.
 *
 * A page that keeps its own fixed look (an individual explainer) opts out
 * with <meta name="corridor-theme" content="off">; the script is placed at
 * the end of <head> on injected pages, so the meta has been parsed by then.
 */
export const PREPAINT_SCRIPT = `(function(){try{var d=document.documentElement,k=${JSON.stringify(THEME_KEY)},t=localStorage.getItem(k),l=${JSON.stringify(LEGACY_THEME_KEYS)};m=[];if(t!=='light'&&t!=='dark')t=null;for(var i=0;i<l.length;i++){var o=localStorage.getItem(l[i]);if(o===null)continue;m.push(l[i]);if(t===null&&(o==='light'||o==='dark')){t=o;m.n=o}}if((t==='light'||t==='dark')&&!document.querySelector('meta[name="corridor-theme"][content="off"]'))d.dataset.theme=t;if(m.n)localStorage.setItem(k,m.n);for(var j=0;j<m.length;j++)localStorage.removeItem(m[j])}catch(e){}})();`;

/**
 * Wires every theme control on the page ([data-corridor-theme] buttons) by
 * delegation, so markup rendered by Svelte in the core site and markup
 * injected into a subsite by the proxy behave identically. Self-contained on
 * purpose: the proxy inlines it with Function#toString, so it may not refer
 * to anything outside its own body.
 *
 * On a page with a fixed look of its own (<meta name="corridor-theme"
 * content="off">, an individual explainer) the control stays in the bar so
 * the bar keeps its shape, but it is marked aria-disabled, says why in its
 * label and title, shows the choice saved for the rest of the site, and
 * ignores clicks (Jason, 12 Dec 2026: hiding it left dark-mode visitors on
 * bright paper with no sign of the control they had used).
 */
export function wireThemeControl(doc: Document, key: string): void {
	const html = doc.documentElement;
	if (html.hasAttribute('data-corridor-wired')) return;
	html.setAttribute('data-corridor-wired', '');

	// Asked each time: a client-side navigation can swap the page under the bar.
	const fixedLook = (): boolean =>
		doc.querySelector('meta[name="corridor-theme"][content="off"]') !== null;
	const why = 'this page keeps its own look';

	const saved = (): string | null => {
		try {
			return localStorage.getItem(key);
		} catch {
			return null;
		}
	};

	const current = (): string => {
		// A fixed-look page never carries data-theme, so read the saved choice.
		const theme = fixedLook() ? saved() : html.getAttribute('data-theme');
		return theme === 'light' || theme === 'dark' ? theme : 'system';
	};

	const sync = (): void => {
		const choice = current();
		const fixed = fixedLook();
		doc.querySelectorAll('[data-corridor-theme]').forEach((button) => {
			button.setAttribute(
				'aria-pressed',
				String(button.getAttribute('data-corridor-theme') === choice)
			);
			const disabled = button.getAttribute('aria-disabled') === 'true';
			const label = (button.getAttribute('aria-label') || '').replace(' (' + why + ')', '');
			if (fixed && !disabled) {
				button.setAttribute('aria-disabled', 'true');
				button.setAttribute('aria-label', label + ' (' + why + ')');
				button.setAttribute('title', label + ': ' + why);
			} else if (!fixed && disabled) {
				button.removeAttribute('aria-disabled');
				button.setAttribute('aria-label', label);
				button.setAttribute('title', label);
			}
		});
	};

	const apply = (choice: string | null): void => {
		if (fixedLook()) return sync();
		if (choice === 'light' || choice === 'dark') html.setAttribute('data-theme', choice);
		else html.removeAttribute('data-theme');
		sync();
	};

	doc.addEventListener('click', (event) => {
		const target = event.target as Element | null;
		const button = target && target.closest ? target.closest('[data-corridor-theme]') : null;
		if (!button || fixedLook()) return;
		const choice = button.getAttribute('data-corridor-theme');
		apply(choice);
		try {
			if (choice === 'light' || choice === 'dark') localStorage.setItem(key, choice);
			else localStorage.removeItem(key);
		} catch {
			// Storage refused (private window, blocked site data): the choice holds for this page.
		}
	});

	// Another tab on this origin changed it: follow along.
	const view = doc.defaultView;
	if (view) {
		view.addEventListener('storage', (event) => {
			if (event.key === key) apply(event.newValue);
		});
		// The page beneath the bar changed without a reload: read it again.
		if (view.MutationObserver) {
			const observer = new view.MutationObserver(sync);
			observer.observe(doc.head, { childList: true });
			observer.observe(html, { attributes: true, attributeFilter: ['data-theme'] });
		}
	}

	sync();
}
