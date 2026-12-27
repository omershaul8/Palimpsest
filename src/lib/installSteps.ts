/** How to put the site on the home screen by hand, per browser. Checked against the browsers' help pages in December 2026; their menus move, so look again when a step no longer fits. */
export type StepIcon = 'page' | 'lines' | 'dots' | 'share' | 'more' | 'plus' | 'install' | 'home' | 'open' | 'done';
/** Words between stars are the button's own name. */
export interface InstallStep { icon: StepIcon; text: string; hint?: string }
export interface InstallGuide {
  title: string;
  steps: InstallStep[];
  /** The installed app has its own storage, so the characters don't come along: the browser they stay in. */
  startsEmpty?: 'Safari' | 'Chrome' | 'Firefox' | 'Edge';
  /** This browser can't install at all; the steps say where to go instead. */
  elsewhere?: boolean;
}

const HOME: InstallStep = { icon: 'plus', text: 'Tap *Add to Home Screen*' };
const MORE: InstallStep = { icon: 'more', text: 'Tap *View More*, or scroll down' };
const WEB_APP: InstallStep = { icon: 'done', text: 'Keep *Open as Web App* on and tap *Add*' };
const ADD: InstallStep = { icon: 'done', text: 'Tap *Add*' };

export function installGuide(agent: string, touchPoints = 0): InstallGuide {
  // An iPad says it's a Mac, but no Mac has a touch screen.
  const pad = /iPad/.test(agent) || (/Macintosh/.test(agent) && touchPoints > 1);
  if (pad || /iP(hone|od)/.test(agent)) return apple(agent, pad ? 'iPad' : 'iPhone');
  if (/Android/.test(agent)) return android(agent);
  return computer(agent);
}

/** Pages opened inside another app (a chat, a feed) can't be installed from there. */
const inside = (icon: StepIcon, browser: string): InstallGuide => ({
  title: 'Open it in your browser first', elsewhere: true,
  steps: [{ icon, text: `Open this app’s menu and choose to open the page in *${browser}*` }, { icon: 'install', text: 'Tap *Install* there' }],
});
const IN_APP = /FBAN|FBAV|Instagram|Line\/|; wv\)/;

function apple(agent: string, device: 'iPhone' | 'iPad'): InstallGuide {
  if (IN_APP.test(agent)) return inside('open', 'Safari');
  if (/CriOS/.test(agent)) return { title: `${device} · Chrome`, startsEmpty: 'Chrome', steps: [{ icon: 'share', text: 'Tap *Share* in the address bar' }, MORE, HOME, ADD] };
  if (/FxiOS|EdgiOS/.test(agent)) {
    const browser = /FxiOS/.test(agent) ? 'Firefox' : 'Edge';
    return { title: `${device} · ${browser}`, startsEmpty: browser, steps: [{ icon: 'lines', text: 'Open the *menu* in the toolbar' }, { icon: 'share', text: 'Tap *Share*' }, MORE, HOME, ADD] };
  }
  const version = Number(/Version\/(\d+)/.exec(agent)?.[1] ?? 0);
  if (device === 'iPhone' && version >= 27) {
    return { title: 'iPhone · Safari', startsEmpty: 'Safari', steps: [
      { icon: 'page', text: 'Tap the *three lines* at the left of the address bar', hint: 'If you don’t see them, tap the address once.' },
      { icon: 'share', text: 'Tap *Share*' }, { icon: 'more', text: 'Tap *View More*' }, HOME, WEB_APP,
    ] };
  }
  return { title: `${device} · Safari`, startsEmpty: 'Safari', steps: [
    { icon: 'share', text: 'Tap *Share*', ...(version >= 26 && { hint: 'If you don’t see it, open the menu by the address first.' }) },
    version >= 26 ? MORE : { icon: 'more', text: 'Scroll down' }, HOME, version >= 26 ? WEB_APP : ADD,
  ] };
}

function android(agent: string): InstallGuide {
  if (IN_APP.test(agent)) return inside('dots', 'Chrome');
  if (/SamsungBrowser/.test(agent)) {
    return { title: 'Samsung Internet', steps: [
      { icon: 'lines', text: 'Tap the *three lines* at the bottom right' }, { icon: 'plus', text: 'Tap *Add page to*' }, { icon: 'home', text: 'Tap *Home screen*' }, ADD,
    ] };
  }
  if (/Firefox/.test(agent)) return { title: 'Android · Firefox', steps: [{ icon: 'dots', text: 'Tap the *three dots*' }, { icon: 'install', text: 'Tap *Install*' }, { icon: 'done', text: 'Tap *Add automatically*' }] };
  // Other browsers on Android are mostly Chrome underneath, with a menu of their own.
  const chrome = !/EdgA|OPR|DuckDuckGo|YaBrowser|Vivaldi/.test(agent);
  return { title: chrome ? 'Android · Chrome' : 'On Android', steps: [
    { icon: 'dots', text: chrome ? 'Tap the *three dots* at the top right' : 'Open the browser’s *menu*' },
    { icon: 'install', text: 'Tap *Add to Home screen*', hint: 'It can also be called *Install and create shortcut*.' },
    { icon: 'done', text: 'Tap *Install*' },
  ] };
}

function computer(agent: string): InstallGuide {
  if (/Firefox/.test(agent)) return { title: 'Firefox on a computer', elsewhere: true, steps: [{ icon: 'open', text: 'Open this page in *Chrome* or *Edge*' }, { icon: 'install', text: 'Click *Install* there' }] };
  if (/Edg\//.test(agent)) return { title: 'Edge', steps: [{ icon: 'dots', text: 'Click the *three dots* at the top right' }, { icon: 'more', text: 'Choose *More tools*, then *Apps*' }, { icon: 'install', text: 'Click *Install this site as an app*' }] };
  if (/Chrome\//.test(agent)) return { title: 'Chrome', steps: [{ icon: 'dots', text: 'Click the *three dots* at the top right' }, { icon: 'share', text: 'Choose *Cast, save, and share*' }, { icon: 'install', text: 'Click *Install page as app*' }] };
  return { title: 'Mac · Safari', startsEmpty: 'Safari', steps: [{ icon: 'lines', text: 'Open the *File* menu at the top of the screen' }, { icon: 'plus', text: 'Choose *Add to Dock*', hint: 'Needs macOS 14 or newer.' }, { icon: 'done', text: 'Click *Add*' }] };
}
