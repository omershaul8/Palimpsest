import { useState } from 'react';
import { CHANGES } from '../data/changes';
import { loadCharacters } from '../lib/storage';
import { isNewer } from '../lib/updates';
import { newsFor, type News } from '../lib/whatsNew';
import { APP_VERSION } from '../version';
import { InfoPop } from './create/parts';

const SEEN = 'palimpsest.seenVersion.v1';
const remember = () => { try { localStorage.setItem(SEEN, APP_VERSION); } catch { /* storage blocked: asked again next time */ } };

function look(): News | null {
  try {
    const seen = localStorage.getItem(SEEN);
    const news = newsFor(CHANGES, seen, loadCharacters().length > 0, APP_VERSION);
    if (!news && (!seen || isNewer(APP_VERSION, seen))) remember();
    return news;
  } catch {
    return null;
  }
}

/** Once after an update: what changed in every version since the one before (Omer chose A, by version, from project files whats-new/). */
export function WhatsNew({ shown }: { shown: boolean }) {
  const [news, setNews] = useState(look);
  if (!news || !shown) return null;
  const close = () => { remember(); setNews(null); };
  return (
    <InfoPop title="What’s new" onClose={close}>
      <div className="news">
        <p className="news-from">{news.from ? `You went from v${news.from} to v${APP_VERSION}.` : `You now have v${APP_VERSION}.`}</p>
        <div className="news-list">
          {news.changes.map((c) => (
            <section key={c.version}>
              <h4>{c.version}</h4>
              <div>{c.lines.map((l) => <p key={l}>{l}</p>)}</div>
            </section>
          ))}
        </div>
        <button type="button" className="primary" onClick={close}>Continue</button>
      </div>
    </InfoPop>
  );
}
