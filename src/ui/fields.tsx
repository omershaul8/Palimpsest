import { useEffect, useLayoutEffect, useRef, useState, type TextareaHTMLAttributes } from 'react';

export function NumInput(props: {
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  label?: string;
  className?: string;
  width?: number;
  /** Take the number over only when the field is left, for numbers where "1" on the way to "15" would already change something. */
  late?: boolean;
}) {
  const { value, onChange, min, max, label, className, width, late } = props;
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const take = (typed: string) => {
    const n = Number(typed);
    if (typed.trim() !== '' && Number.isFinite(n)) onChange(Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n)));
  };
  return (
    <input
      className={`num ${className ?? ''}`}
      style={width ? { width } : undefined}
      inputMode="numeric"
      aria-label={label}
      value={text}
      enterKeyHint={late ? 'done' : undefined}
      onChange={(e) => { setText(e.target.value); if (!late) take(e.target.value); }}
      onKeyDown={late ? (e) => { if (e.key === 'Enter') e.currentTarget.blur(); } : undefined}
      onBlur={() => { if (late && text !== String(value)) take(text); setText(String(value)); }}
    />
  );
}

export function TextInput(props: { value: string; onChange: (s: string) => void; label?: string; placeholder?: string; className?: string; autoFocus?: boolean }) {
  return (
    <input
      className={`text ${props.className ?? ''}`}
      aria-label={props.label}
      placeholder={props.placeholder ?? props.label}
      value={props.value}
      autoFocus={props.autoFocus}
      onChange={(e) => props.onChange(e.target.value)}
    />
  );
}

/** The height of one line of text in the box as the screen really draws it. */
function lineHeight(t: HTMLTextAreaElement): number {
  const probe = t.cloneNode() as HTMLTextAreaElement;
  probe.placeholder = '';
  probe.style.cssText = 'position:absolute;visibility:hidden;height:0;min-height:0;transition:none';
  t.after(probe);
  probe.value = '';
  const one = probe.scrollHeight;
  probe.value = '\n'.repeat(40);
  const h = (probe.scrollHeight - one) / 40;
  probe.remove();
  return h;
}

/**
 * A text box that grows with what is written in it. Its ruled lines (Turning Pages, `--rule`) go by the measured height of a line:
 * phones and apps with their own text size (90 % on Omer's) change the text but not a background, so a fixed spacing cuts through the words.
 * `fixed` keeps its size, for long pasted texts.
 */
export function Writing({ fixed, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & { fixed?: boolean }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const watch = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)));
    watch.observe(ref.current!);
    return () => watch.disconnect();
  }, []);
  useLayoutEffect(() => {
    const h = lineHeight(ref.current!);
    if (h > 0) ref.current!.style.setProperty('--rule', `${h}px`);
  }, [width]);
  useLayoutEffect(() => {
    const t = ref.current!;
    if (fixed) return;
    // Measuring makes the box small for a moment, which would scroll the page under it.
    const above: [Element, number][] = [];
    for (let e = t.parentElement; e; e = e.parentElement) if (e.scrollTop) above.push([e, e.scrollTop]);
    t.style.height = 'auto';
    t.style.height = `${t.scrollHeight + t.offsetHeight - t.clientHeight}px`;
    for (const [e, top] of above) e.scrollTop = top;
  }, [props.value, width, fixed]);
  return <textarea ref={ref} {...props} className={`${fixed ? '' : 'grows '}${props.className ?? ''}`.trim() || undefined} />;
}

export function Area(props: { value: string; onChange: (s: string) => void; label: string; rows?: number }) {
  return (
    <label className="area">
      <span>{props.label}</span>
      <Writing rows={props.rows ?? 5} value={props.value} onChange={(e) => props.onChange(e.target.value)} />
    </label>
  );
}

export function Check(props: { checked: boolean; onChange: (b: boolean) => void; label: string; hideLabel?: boolean; disabled?: boolean }) {
  return (
    <label className="check" title={props.label}>
      <input type="checkbox" aria-label={props.hideLabel ? props.label : undefined} checked={props.checked} disabled={props.disabled} onChange={(e) => props.onChange(e.target.checked)} />
      {!props.hideLabel && <span>{props.label}</span>}
    </label>
  );
}

/** A row of pips, e.g. spell slots or death saves. Tap pip i to set the count to i+1 (or i if already set). */
export function Pips(props: { count: number; filled: number; onChange: (n: number) => void; label: string; kind?: string; made?: number }) {
  const firstMade = props.count - (props.made ?? 0);
  return (
    <span className={`pips ${props.kind ?? ''}`} role="group" aria-label={props.label}>
      {Array.from({ length: props.count }, (_, i) => (
        <button
          key={i}
          type="button"
          className={`${i < props.filled ? 'pip on' : 'pip'}${i >= firstMade ? ' made' : ''}`}
          aria-label={`${props.label} ${i + 1}${i >= firstMade ? ' (made with sorcery points)' : ''}`}
          onClick={() => props.onChange(i < props.filled ? i : i + 1)}
        />
      ))}
    </span>
  );
}

export function Section(props: { title: string; children: React.ReactNode; actions?: React.ReactNode; className?: string }) {
  return (
    <section className={props.className ? `card ${props.className}` : 'card'}>
      <header className="card-head">
        <h3>{props.title}</h3>
        {props.actions}
      </header>
      {props.children}
    </section>
  );
}
