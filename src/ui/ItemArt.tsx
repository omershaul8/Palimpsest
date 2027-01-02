import art from '../data/item-art.json';
import type { ItemIcon } from '../lib/itemIcons';
import type { CSSProperties } from 'react';

const ART = art as unknown as Record<string, [tint: string, path: string]>;

/** Hand-coloured woodcuts from game-icons.net (CC BY 3.0; Omer chose B, project files item-form/icons.png). Made by scripts/build-item-art.mjs. Which item gets which: src/lib/itemIcons.ts. */
export function ItemArt({ icon }: { icon: ItemIcon | 'pack' }) {
  const [tint, d] = ART[icon];
  return <svg className="item-art" viewBox="-8 -8 528 528" style={{ '--tint': tint } as CSSProperties} aria-hidden><path d={d} /></svg>;
}
