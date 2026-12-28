/**
 * Keyboard and screen reader focus in pop-ups: a pop-up (anything with role="dialog") takes the focus when it opens,
 * keeps Tab inside while it is open, and gives the focus back to what opened it when it closes. It works for every
 * pop-up by itself; a new one only needs role="dialog".
 *
 * The pop-up itself gets the focus, not its first field, so the phone's keyboard stays down.
 */
type Open = { el: HTMLElement; opener: Opener | null };
/** What opened a pop-up, and what it sat in: an attack's button, for one, is drawn anew once it has rolled. */
type Opener = { el: HTMLElement; around: HTMLElement[] };
let open: Open[] = [];
/** Where the focus last was. Some buttons are gone by the time their pop-up is there. */
let last: Opener | null = null;

const FIELDS = 'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]), textarea';
const CONTROLS = 'a[href], button, input, select, textarea, summary, [tabindex]';

const enter = (el: HTMLElement) => {
  if (!el.hasAttribute('tabindex')) el.tabIndex = -1;
  el.focus({ preventScroll: true });
};

/** What Tab stops at inside a pop-up. Of a group of radio buttons that is only the chosen one. */
function stops(el: HTMLElement): HTMLElement[] {
  return [...el.querySelectorAll<HTMLElement>(CONTROLS)].filter((x) => {
    if (x.tabIndex < 0 || x.matches(':disabled') || !x.getClientRects().length || getComputedStyle(x).visibility === 'hidden') return false;
    if (!(x instanceof HTMLInputElement) || x.type !== 'radio' || x.checked || !x.name) return true;
    return !el.querySelector(`input[type="radio"][name="${CSS.escape(x.name)}"]:checked`);
  });
}

const openerOf = (el: HTMLElement): Opener => {
  const around: HTMLElement[] = [];
  for (let x = el.parentElement; x && x !== document.body && around.length < 3; x = x.parentElement) around.push(x);
  return { el, around };
};

/** The opener, or if it is gone the first control of the place it was in. */
function placeOf(o: Opener | null): HTMLElement | null {
  if (!o || o.el.isConnected) return o?.el ?? null;
  const near = o.around.find((x) => x.isConnected);
  return near ? stops(near).find((x) => !x.matches(FIELDS)) ?? null : null;
}

function update() {
  const now = [...document.querySelectorAll<HTMLElement>('[role="dialog"]')];
  // Closed ones, the top one first, so that the last word goes to the opener of the lowest.
  let back: Opener | null = null;
  let closed = false;
  open = [...open].reverse().filter((o) => {
    if (o.el.isConnected) return true;
    closed = true;
    back = o.opener;
    return false;
  }).reverse();
  const active = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
  for (const el of now) {
    if (open.some((o) => o.el === el)) continue;
    // One that takes another's place also takes over its opener.
    open.push({ el, opener: active && !el.contains(active) ? openerOf(active) : back ?? (last?.el.isConnected ? null : last) });
    if (!el.contains(document.activeElement)) enter(el);
    closed = false;
  }
  if (!closed || active) return;
  const opener = placeOf(back);
  const top = open[open.length - 1]?.el;
  // Not back into a text field: that would raise the phone's keyboard.
  if (opener && !opener.matches(FIELDS) && (!top || top.contains(opener))) opener.focus({ preventScroll: true });
  else if (top) enter(top);
}

function onTab(e: KeyboardEvent) {
  const top = open[open.length - 1]?.el;
  if (e.key !== 'Tab' || !top?.isConnected) return;
  const list = stops(top);
  if (!list.length) { e.preventDefault(); return; }
  const at = document.activeElement;
  const first = list[0];
  const end = list[list.length - 1];
  const outside = !top.contains(at);
  if (e.shiftKey ? outside || at === top || at === first : outside || at === end) {
    e.preventDefault();
    (e.shiftKey ? end : first).focus();
  }
}

export function setUpFocus() {
  new MutationObserver(update).observe(document.body, { childList: true, subtree: true });
  document.addEventListener('keydown', onTab);
  document.addEventListener('focusin', (e) => { if (e.target instanceof HTMLElement) last = openerOf(e.target); });
}
