// A small Markdown reader that builds elements directly, so note text can never run as code.
import { html } from '../vendor/preact.js';

const INLINE = /(`[^`\n]+`)|(\*\*[^*\n]+?\*\*)|(\*[^*\s][^*\n]*?\*|_[^_\s][^_\n]*?_(?!\w))|(~~[^~\n]+?~~)|(\[[^\]\n]+\]\((?:https?:|mailto:)[^)\s]+\))|(https?:\/\/[^\s<>()]+[^\s<>().,;:!?'"])/;
export function inline(text) {
  const out = [];
  while (text) {
    const m = INLINE.exec(text);
    if (!m) { out.push(text); break; }
    if (m.index) out.push(text.slice(0, m.index));
    const t = m[0];
    if (m[1]) out.push(html`<code>${t.slice(1, -1)}</code>`);
    else if (m[2]) out.push(html`<strong>${inline(t.slice(2, -2))}</strong>`);
    else if (m[3]) out.push(html`<em>${inline(t.slice(1, -1))}</em>`);
    else if (m[4]) out.push(html`<del>${inline(t.slice(2, -2))}</del>`);
    else { const link = /^\[([^\]]+)\]\((.+)\)$/.exec(t); out.push(html`<a href=${link ? link[2] : t} target="_blank" rel="noopener noreferrer">${link ? link[1] : t}</a>`); }
    text = text.slice(m.index + t.length);
  }
  return out;
}
/** Splits text into blocks; each keeps its line number so ticks can be written back. */
export function blocks(text) {
  const lines = text.split('\n'), out = [];
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]; let m;
    if (/^```/.test(l)) { const code = []; while (++i < lines.length && !/^```/.test(lines[i])) code.push(lines[i]); out.push({ type: 'code', text: code.join('\n') }); }
    else if ((m = /^(#{1,3})\s+(.*)/.exec(l))) out.push({ type: 'h', level: m[1].length, text: m[2] });
    else if ((m = /^(\s*)[-*]\s+\[([ xX])\]\s*(.*)/.exec(l))) out.push({ type: 'check', line: i, done: m[2] !== ' ', text: m[3], indent: Math.min(4, m[1].length >> 1) });
    else if ((m = /^(\s*)[-*]\s+(.*)/.exec(l))) out.push({ type: 'li', text: m[2], indent: Math.min(4, m[1].length >> 1) });
    else if ((m = /^(\s*)(\d{1,4})[.)]\s+(.*)/.exec(l))) out.push({ type: 'li', num: m[2], text: m[3], indent: Math.min(4, m[1].length >> 1) });
    else if (/^\s*(-{3,}|\*{3,})\s*$/.test(l)) out.push({ type: 'hr' });
    else if ((m = /^>\s?(.*)/.exec(l))) out.push({ type: 'quote', text: m[1] });
    else if (l.trim()) { const last = out.at(-1); if (last?.type === 'p' && last.end === i - 1) { last.lines.push(l); last.end = i; } else out.push({ type: 'p', lines: [l], end: i }); }
  }
  return out;
}
export const toggleLine = (text, line) => text.split('\n').map((l, i) => (i === line ? l.replace(/\[([ xX])\]/, (_, c) => (c === ' ' ? '[x]' : '[ ]')) : l)).join('\n');
export const plain = (text) => text.replace(/^```.*$/gm, '').replace(/^\s*(#{1,3}|>|[-*](\s+\[[ xX]\])?)\s+/gm, '').replace(/(\*\*|~~|`)/g, '').replace(/(^|\W)[*_](\S[^*_\n]*?)[*_](?=\W|$)/g, '$1$2').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').trim();

export const Markdown = ({ text, onChange, check: Check }) => html`<div class="md">${blocks(text).map((b, i) => {
  const pad = b.indent ? `margin-left:${b.indent * 20}px` : '';
  if (b.type === 'h') return b.level === 1 ? html`<h2 key=${i}>${inline(b.text)}</h2>` : html`<h3 key=${i}>${inline(b.text)}</h3>`;
  if (b.type === 'check') return html`<div key=${i} class=${`md-check ${b.done ? 'done' : ''}`} style=${pad}><${Check} done=${b.done} label=${plain(b.text) || 'Item'} onToggle=${() => onChange(toggleLine(text, b.line))} /><span>${inline(b.text)}</span></div>`;
  if (b.type === 'li') return html`<div key=${i} class="md-li" style=${pad}><i>${b.num ? `${b.num}.` : '•'}</i><span>${inline(b.text)}</span></div>`;
  if (b.type === 'code') return html`<pre key=${i}>${b.text}</pre>`;
  if (b.type === 'hr') return html`<hr key=${i} />`;
  if (b.type === 'quote') return html`<blockquote key=${i}>${inline(b.text)}</blockquote>`;
  return html`<p key=${i}>${b.lines.flatMap((l, j) => (j ? [html`<br />`, ...inline(l)] : inline(l)))}</p>`;
})}</div>`;
