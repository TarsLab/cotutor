/**
 * 家长的笔记和课本报告在服务端渲染。原文只能生成这里列出的元素，
 * 库内链接、老师实际读到的范围和话题来历由调用者提供，HTML 和网址分别处理。
 */
export const htmlText = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export interface NoteLink {
  label: string;
  href?: string;
}
interface RenderOptions {
  link?: (target: string, wiki: boolean, image: boolean) => string | undefined;
  annotation?: (line: string, index: number, kind: 'item' | 'heading') => NoteLink | undefined;
  heading?: (id: string) => void;
  observations?: boolean;
  cut?: { at: number; tail: boolean };
}

function safeUrl(url: string): boolean {
  return (
    !/[\s\\\u0000-\u001f]/.test(url) &&
    (/^https?:\/\//i.test(url) || /^mailto:/i.test(url) || (url.startsWith('/') && !url.startsWith('//')) || url.startsWith('#'))
  );
}

export function renderMarkdown(source: string, opts: RenderOptions = {}): string {
  const lines = source.split(/\r\n|\n/);
  const starts: number[] = [];
  let offset = 0;
  for (const line of lines) {
    starts.push(offset);
    offset += line.length + (source.startsWith('\r\n', offset + line.length) ? 2 : 1);
  }
  const cut = opts.cut;
  let marked = false;
  const divider = () => {
    marked = true;
    const label = cut!.tail ? '老师从这里读起' : '老师读到这里';
    const n = cut!.tail ? cut!.at : source.length - cut!.at;
    return `<span class="read-cut">${label} · ${cut!.tail ? '前面' : '后面'} ${n} 字没带上</span>`;
  };
  function literal(s: string, pos: number): string {
    if (!cut) return htmlText(s);
    const i = Math.min(s.length, Math.max(0, cut.at - pos));
    const dim = (v: string) => (v ? `<span class="faded">${htmlText(v)}</span>` : '');
    const mark = !marked && pos + s.length >= cut.at ? divider() : '';
    return (cut.tail ? dim(s.slice(0, i)) : htmlText(s.slice(0, i))) + mark + (cut.tail ? htmlText(s.slice(i)) : dim(s.slice(i)));
  }
  const token =
    /!?\[\[([^\]\n]+)\]\]|\[([^\]\n]+)\]\(([^()\s]+)\)|`([^`\n]+)`|\*\*([^*\n]+)\*\*|__([^_\n]+)__|==([^=\n]+)==|\*([^*\n]+)\*|_([^_\n]+)_/g;
  function inline(s: string, pos: number): string {
    let out = '',
      last = 0;
    for (const m of s.matchAll(token)) {
      const i = m.index!;
      out += literal(s.slice(last, i), pos + last);
      const [whole, wiki, label, url, code, bold, bold2, mark, em, em2] = m;
      if (wiki !== undefined || url !== undefined) {
        const [target, alias] = wiki !== undefined ? wiki.split('|', 2) : [url, label];
        const name = alias || target;
        const image = whole.startsWith('!');
        const href =
          opts.link?.(target.trim(), wiki !== undefined, image) ??
          (wiki === undefined && /^(?:https?:\/\/|mailto:|#)/i.test(target) ? target : undefined);
        const body = literal(name, pos + i + Math.max(0, whole.indexOf(name)));
        if (!href || !safeUrl(href)) out += `<span class="unresolved">${body}</span>`;
        else if (image && href.startsWith('/api/parent/vault/asset?'))
          out += `<img loading="lazy" src="${htmlText(href)}" alt="${htmlText(name)}">`;
        else out += `<a href="${htmlText(href)}" rel="noreferrer">${body}</a>`;
      } else {
        const val = code ?? bold ?? bold2 ?? mark ?? em ?? em2;
        const tag = code !== undefined ? 'code' : bold !== undefined || bold2 !== undefined ? 'strong' : mark !== undefined ? 'mark' : 'em';
        out += `<${tag}>${literal(val, pos + i + whole.indexOf(val))}</${tag}>`;
      }
      last = i + whole.length;
    }
    return out + literal(s.slice(last), pos + last);
  }
  function aside(line: string, i: number, kind: 'item' | 'heading') {
    const a = opts.annotation?.(line, i, kind);
    if (!a) return '';
    return a.href && safeUrl(a.href)
      ? ` <a class="origin" href="${htmlText(a.href)}">${htmlText(a.label)}</a>`
      : ` <small class="origin manual">${htmlText(a.label)}</small>`;
  }
  const out: string[] = [];
  let i = 0;
  if (lines[0]?.replace(/^\uFEFF/, '').trim() === '---') {
    const end = lines.findIndex((l, n) => n > 0 && l.trim() === '---');
    if (end > 0) {
      const props = lines.slice(1, end).map((line, n) => {
        const m = /^([^:\s][^:]*?):\s*(.*)$/.exec(line);
        return m
          ? `<dt>${literal(m[1], starts[n + 1])}</dt><dd>${literal(m[2], starts[n + 1] + line.length - m[2].length)}</dd>`
          : `<dd class="prop-line">${literal(line, starts[n + 1])}</dd>`;
      });
      out.push(`<dl class="properties">${props.join('')}</dl>`);
      i = end + 1;
    }
  }
  const heading = /^(#{1,6})\s+(.+)$/;
  const item = /^\s*([-+*]|\d+[.)])\s+(.+)$/;
  const fence = /^\s*(`{3,}|~{3,})(.*)$/;
  const hr = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/;
  const table = (n: number) => lines[n]?.includes('|') && /^\s*\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(lines[n + 1] ?? '');
  const headingIds = new Map<string, number>();
  while (i < lines.length) {
    const line = lines[i],
      pos = starts[i];
    if (!line.trim()) {
      i++;
      continue;
    }
    const f = fence.exec(line);
    if (f) {
      const first = ++i;
      while (i < lines.length && !(lines[i].trim().startsWith(f[1]) && [...lines[i].trim()].every((c) => c === f[1][0]))) i++;
      const body = source.slice(starts[first] ?? source.length, starts[i] ?? source.length).replace(/\r?\n$/, '');
      out.push(`<pre><code>${literal(body, starts[first] ?? source.length)}</code></pre>`);
      i++;
      continue;
    }
    const h = heading.exec(line);
    if (h) {
      const n = h[1].length,
        title = h[2].trim();
      const count = (headingIds.get(title) ?? 0) + 1;
      headingIds.set(title, count);
      const id = count > 1 ? title + '-' + count : title;
      opts.heading?.(id);
      out.push(`<h${n} id="note-${htmlText(id)}">${inline(h[2], pos + line.indexOf(h[2]))}${aside(line, i, 'heading')}</h${n}>`);
      i++;
      continue;
    }
    if (hr.test(line)) {
      out.push('<hr>');
      i++;
      continue;
    }
    if (table(i)) {
      const cells = (n: number, tag: string) => {
        const row = lines[n].trim().replace(/^\||\|$/g, '');
        let at = lines[n].indexOf(row);
        return (
          '<tr>' +
          row
            .split('|')
            .map((c) => {
              const val = inline(c.trim(), starts[n] + at + c.indexOf(c.trim()));
              at += c.length + 1;
              return `<${tag}>${val}</${tag}>`;
            })
            .join('') +
          '</tr>'
        );
      };
      out.push('<div class="table-wrap"><table><thead>' + cells(i, 'th') + '</thead><tbody>');
      i += 2;
      while (i < lines.length && lines[i].includes('|') && lines[i].trim()) out.push(cells(i++, 'td'));
      out.push('</tbody></table></div>');
      continue;
    }
    if (/^>\s?/.test(line)) {
      const call = /^>\s*\[![\w-]+\]\s*(.*)$/.exec(line);
      out.push(call ? '<blockquote class="callout">' : '<blockquote>');
      if (call) {
        out.push('<b>' + inline(call[1] || '提示', pos + line.length - call[1].length) + '</b>');
        i++;
      }
      while (i < lines.length && lines[i].startsWith('>')) {
        const s = lines[i].replace(/^>\s?/, '');
        out.push('<div>' + inline(s, starts[i] + lines[i].length - s.length) + '</div>');
        i++;
      }
      out.push('</blockquote>');
      continue;
    }
    const li = item.exec(line);
    if (li) {
      const ordered = /^\d/.test(li[1]),
        tag = ordered ? 'ol' : 'ul';
      out.push(ordered && parseInt(li[1], 10) !== 1 ? '<ol start="' + parseInt(li[1], 10) + '">' : '<' + tag + '>');
      while (i < lines.length) {
        const m = item.exec(lines[i]);
        if (!m || /^\d/.test(m[1]) !== ordered || hr.test(lines[i])) break;
        const task = /^\[([ xX])\]\s*/.exec(m[2]);
        const s = m[2].slice(task?.[0].length ?? 0);
        const cl = opts.observations && /^观察[:：]/.test(s) ? ' class="observation"' : '';
        out.push(
          `<li><span${cl}>${task ? (task[1] === ' ' ? '☐ ' : '☑ ') : ''}${inline(s, starts[i] + lines[i].length - s.length)}</span>${aside(lines[i], i, 'item')}</li>`
        );
        i++;
      }
      out.push(`</${tag}>`);
      continue;
    }
    const p = [inline(line, pos)];
    i++;
    while (
      i < lines.length &&
      lines[i].trim() &&
      !heading.test(lines[i]) &&
      !item.test(lines[i]) &&
      !fence.test(lines[i]) &&
      !hr.test(lines[i]) &&
      !lines[i].startsWith('>') &&
      !table(i)
    ) {
      p.push(inline(lines[i], starts[i]));
      i++;
    }
    out.push('<p>' + p.join('\n') + '</p>');
  }
  if (cut && !marked) out.push(divider());
  return out.join('\n');
}
