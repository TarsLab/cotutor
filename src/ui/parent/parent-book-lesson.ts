/**
 * 家长课本页内的「看一课」。共用课本页的 DOM 工具、助手弹层和权限，PDF 仍由舞台的 pdf.js 分段读取。
 * 桌面三栏；手机先选课，轻点页上位置后从底部查看说明。
 */
export const LESSON_CSS = `
body.preview main{max-width:1500px;height:100dvh;padding:16px 22px;display:flex;flex-direction:column}
body.preview .top{display:none}body.preview #view{display:flex;flex:1;min-height:0;flex-direction:column;gap:12px}
.pv-head,.pv-foot{display:flex;align-items:center;gap:12px;flex-wrap:wrap}.pv-head a,.pv-name{color:var(--accent)}
.pv-head h1{font-size:19px}.pv-head small,.pv-foot small{color:var(--dim)}.pv-foot{background:white;border-radius:14px;padding:12px 16px}.pv-foot small{flex:1}
.pv-grid{display:grid;grid-template-columns:minmax(165px,.8fr) minmax(270px,1.72fr) minmax(240px,1.05fr);gap:14px;flex:1;min-height:0}
.pv-dir,.pv-panel{background:white;border-radius:14px;overflow:auto}.pv-dir h2,.pv-panel h2{font-size:15px;padding:11px 14px;border-bottom:1px solid var(--line)}
.pv-dir h3{padding:6px 14px;background:var(--soft);color:var(--dim);font-weight:500}
.pv-link{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:7px 12px;border-bottom:1px solid var(--line);font-size:14px;color:inherit;text-decoration:none}
.pv-link[aria-current]{background:#f7e9de;color:#903f15;font-weight:650}.pv-link small{white-space:nowrap;font-weight:400;font-size:12px;padding:1px 5px;background:#f1eee8;border-radius:5px}.pv-link small.saved{background:#eaf0f7;color:#425e85}
.pv-pages{min-width:0;min-height:0;background:#ebe8e1;overflow:auto;border-radius:14px;padding:20px clamp(12px,2.6vw,40px);scrollbar-gutter:stable}
.pv-page{position:relative;background:white;margin:0 auto 18px;max-width:710px;box-shadow:0 1px 5px #0002;isolation:isolate}.pv-page canvas,.pv-overlay{position:absolute;inset:0;width:100%;height:100%}
.pv-overlay{cursor:crosshair}.pv-box,.pv-cell,.pv-point{position:absolute;pointer-events:none;border:1.5px solid #5b6b80;border-radius:4px}
.pv-box span{position:absolute;top:-10px;left:4px;max-width:95%;overflow:hidden;white-space:nowrap;background:#596b83;color:white;font:11px/17px sans-serif;padding:0 4px;border-radius:4px}
.pv-box.active{border-color:#b4531f;border-width:2px;background:#b4531f0b}.pv-box.inner{border-style:dashed;border-color:#b4531f}.pv-box.active span,.pv-box.inner span{background:#b4531f}
.pv-cell{border:1px solid #df8b3b;background:#e7a05222;border-radius:2px}.pv-point{width:19px;height:19px;transform:translate(-50%,-50%);border:2px solid #292827;border-radius:50%;background:#fff9}
.pv-side{display:flex;min-height:0;flex-direction:column;gap:14px}.pv-panel{padding-bottom:12px}.pv-panel p{font-size:14px;color:var(--dim);margin:10px 14px}.pv-summary{margin:8px 14px;padding:10px;background:var(--soft);border-radius:9px;font-size:15px}.pv-summary b{display:block}.pv-summary .btn{margin-top:6px}
.pv-text{flex:1;min-height:0;overflow:auto}.pv-lines{margin:10px;font-size:14px}.pv-lines div{white-space:pre-wrap;overflow-wrap:anywhere;padding:2px 5px;border-radius:4px}.pv-lines .active{background:#f7e8dd}
.pv-phone{display:none}.pv-page-error{position:absolute;inset:15% 10% auto;background:white;z-index:2;padding:8px}.pv-name{font-weight:550;text-decoration:none}.pv-name:hover{text-decoration:underline}
@media(max-width:720px){
 body.preview main{padding:0}.pv-head{background:var(--ground);padding:12px 16px 8px;gap:3px;align-items:flex-start;flex-direction:column}.pv-head small:first-of-type{display:none}
 body.preview #view{gap:0}.pv-grid{display:flex;flex-direction:column;gap:0}.pv-dir{border-radius:0;flex:1}.pv-dir .pv-link{min-height:44px}
 .pv-pages,.pv-side,.pv-foot{display:none}.pv-open .pv-dir{display:none}.pv-open .pv-pages{display:block;flex:1;width:100%;border-radius:0;padding:14px 18px}
 .pv-open .pv-side{display:none}.pv-open .pv-side.sheet{display:flex;max-height:48dvh;background:white;border-radius:18px 18px 0 0;box-shadow:0 -6px 24px #0002;position:relative;gap:0;padding:9px 0 max(10px,env(safe-area-inset-bottom))}
 .sheet:before{content:'';display:block;min-height:4px;width:40px;margin:0 auto 4px;background:#d6d1c6;border-radius:4px}.sheet .pv-panel{border-radius:0}.sheet .pv-panel h2{border:0;padding:4px 16px}.sheet .pv-panel p{margin:4px 16px}
 .sheet .pv-text{display:none}.sheet.show-text .pv-text{display:block;flex:1 1 auto}.sheet.show-text .pv-hit{display:none}.pv-phone{display:flex;gap:8px;align-items:center;padding:4px 14px}.pv-phone button{min-height:42px}.pv-dismiss{margin-left:auto}
}
`;

export const LESSON_JS = String.raw`
const previewQuery = new URLSearchParams(location.search);
const previewMode = previewQuery.has('lesson');
function lessonHref(file, key, tutor) {
  const q = new URLSearchParams({ file, lesson: key });
  if (tutor) q.set('tutor', tutor);
  return '/parent/books?' + q;
}
function lessonLink(file, key, label, tutor) {
  return h('a', { href: lessonHref(file, key, tutor || previewQuery.get('tutor')), class: key ? 'pv-name' : 'btn' }, label);
}
// 报告是助手写的 Markdown。只把待核对段落里能唯一对到目录的课名、印刷页码变成链接。
function linkedReport(b) {
  const report = h('div', { class: 'report', html: b.reportHtml });
  const byName = new Map();
  for (const l of b.lessons) byName.set(l.title, byName.has(l.title) ? null : l);
  const titles = [...byName.keys()].filter(Boolean).sort((a, b) => b.length - a.length);
  const escape = (s) => s.replace(/[.*+?^{}$()|[\]\\]/g, '\\$&');
  const re = new RegExp(titles.map(escape).concat(['(?:印刷|印)?第\\s*\\d+\\s*页']).join('|'), 'gu');
  let depth = 0;
  for (const el of report.children) {
    const heading = /^H([1-6])$/.exec(el.tagName);
    const unsure = /拿不准|待核|不确定|需.{0,3}核对/.test(el.textContent);
    if (heading && depth && Number(heading[1]) <= depth) depth = 0;
    if (heading && unsure) depth = Number(heading[1]);
    if (!depth && !unsure) continue;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT),
      nodes = [];
    while (walker.nextNode()) if (!walker.currentNode.parentElement.closest('a,pre')) nodes.push(walker.currentNode);
    for (const node of nodes) {
      const s = node.textContent,
        frag = document.createDocumentFragment();
      let end = 0;
      for (const m of s.matchAll(re)) {
        let l = byName.get(m[0]);
        if (!l && !byName.has(m[0]) && !/PDF\s*$/i.test(s.slice(0, m.index))) {
          const n = Number(/\d+/.exec(m[0])?.[0]),
            hits = b.lessons.filter((v) => v.from <= n && n <= v.to);
          if (hits.length === 1) l = hits[0];
        }
        if (!l) continue;
        frag.append(s.slice(end, m.index), lessonLink(b.file, l.key, m[0]));
        end = m.index + m[0].length;
      }
      if (end) {
        frag.append(s.slice(end));
        node.replaceWith(frag);
      }
    }
  }
  return report;
}
async function openPreview() {
  document.body.classList.add('preview');
  const file = previewQuery.get('file'),
    key = previewQuery.get('lesson'),
    phone = matchMedia('(max-width:720px)');
  const view = $('#view');
  try {
    const b = await api('GET', path('result', file));
    workspace = b.workspace;
    inboxPath = b.inboxPath;
    const tutor = previewQuery.get('tutor') || (b.teachers.find((t) => t.active === file) || b.teachers[0])?.tutor;
    const row = key ? b.lessons.find((l) => l.key === key) : b.lessons[0];
    if (!row) throw Error(key ? '目录里找不到这一课。' : '这本书还没有可按课打开的目录。');
    const q = new URLSearchParams({ file, lesson: row.key });
    if (tutor) q.set('tutor', tutor);
    const endpoint = base + '/lesson?' + q;
    const back = h(
      'a',
      {
        class: 'pv-name',
        href:
          key && phone.matches ? lessonHref(file, '', tutor) : '/parent/books?' + new URLSearchParams(tutor ? { file, tutor } : { file })
      },
      '‹ 课本'
    );
    const showLesson = !!key || !phone.matches;
    const head = block(
      'pv-head',
      back,
      h('small', {}, b.title + ' /'),
      h('h1', {}, showLesson ? row.title : '选一课'),
      h('small', {}, showLesson ? '印 ' + row.from + (row.from === row.to ? '' : '–' + row.to) + ' 页' : b.title)
    );
    const dir = h('aside', { class: 'pv-dir', 'aria-label': '课目录' }, h('h2', {}, b.total + ' 课 · 已分好 ' + b.done + ' 课'));
    let unit;
    for (const l of b.lessons) {
      if (l.unit && l.unit !== unit) dir.append(h('h3', {}, l.unit));
      unit = l.unit;
      const who = l.done ? (l.by === 'pack' ? '分块包' : l.by === 'workbench' ? '工作台' : '助手') : '规则';
      const day = l.at ? new Date(l.at).toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' }).replace('/', '-') : '';
      dir.append(
        h(
          'a',
          { class: 'pv-link', href: lessonHref(file, l.key, tutor), 'aria-current': showLesson && l.key === row.key ? 'page' : null },
          l.title,
          h('small', { class: l.done ? 'saved' : '' }, who + (l.done && day ? ' ' + day : ''))
        )
      );
    }
    const grid = block('pv-grid', dir);
    view.replaceChildren(head, grid);
    view.setAttribute('aria-busy', 'false');
    // 转屏跨过手机断点时重取对应的目录／课页，保留地址中的课。
    phone.addEventListener('change', () => location.reload(), { once: true });
    if (!showLesson) return;
    document.body.classList.add('pv-open');
    const lesson = await api('GET', endpoint);
    document.title = row.title + ' · 家长课本';
    const pages = block('pv-pages'),
      side = block('pv-side');
    const hitPanel = block('pv-panel pv-hit', h('h2', {}, '当孩子点'), h('p', {}, '在页上点一下，这里说孩子点那儿会怎样。'));
    const summary = block('pv-summary');
    summary.hidden = true;
    hitPanel.append(summary);
    const lines = block('pv-lines', ...lesson.lines.map((l) => h('div', { 'data-id': l.id }, l.text)));
    const teacher = block(
      'pv-panel pv-text',
      h('h2', {}, '老师读到的这一课'),
      h('p', {}, '这里列出老师读到的课本文字。上课时，孩子点「给老师看」，老师还可以看到孩子眼前的画面。'),
      lines
    );
    const importPack = () => $('#packPicker').click();
    const toggleText = btn('老师读到的这一课', () => {
      const on = side.classList.toggle('show-text');
      toggleText.textContent = on ? '当孩子点' : '老师读到的这一课';
      if (on) revealLine();
    });
    const dismiss = () => {
      side.classList.remove('sheet', 'show-text');
      toggleText.textContent = '老师读到的这一课';
    };
    side.append(hitPanel, teacher, block('pv-phone', toggleText, btn('导入分块包', importPack), btn('收起', dismiss, 'pv-dismiss')));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !$('#modal').open) dismiss();
    });
    const guidesHref = '/parent/book-guides?' + new URLSearchParams({ file, lesson: row.key });
    const who = lesson.which === 'rules' ? '照规则分的块' : row.by === 'pack' ? '使用已安装的分块包' : row.by === 'workbench' ? '工作台存过这一课' : '助手分过这一课';
    const subject = b.teachers.find((t) => t.tutor === tutor)?.subject;
    head.lastElementChild.textContent = [subject, head.lastElementChild.textContent, lesson.pages.length + ' 页', who]
      .filter(Boolean)
      .join(' · ');
    const guideLink = h('a', { class: 'btn', href: guidesHref }, '试听讲稿');
    if (lesson.guides) head.append(guideLink);
    view.append(block('pv-foot', h('small', {}, who), btn('导入分块包', importPack, 'primary')));
    grid.append(pages, side);
    dir.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
    let seq = 0,
      audio = null,
      audioUrl = '',
      audioEpoch = 0;
    function stopAudio() {
      audioEpoch++;
      if (audio) audio.pause();
      audio = null;
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      audioUrl = '';
    }
    addEventListener('pagehide', stopAudio);
    async function listen(reading, button) {
      stopAudio();
      const id = audioEpoch;
      button.disabled = true;
      try {
        const r = await fetch(base + '/say', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ b: file, tutor: lesson.tutor, lesson: row.key, zone: reading.id, version: lesson.version })
        });
        if (!r.ok) throw Error((await r.json()).message || '暂时念不出来');
        const blob = await r.blob();
        if (id !== audioEpoch) return;
        audioUrl = URL.createObjectURL(blob);
        audio = new Audio(audioUrl);
        await audio.play();
      } catch (e) {
        if (id === audioEpoch) notice(e.message);
      } finally {
        button.disabled = false;
      }
    }
    function revealLine() {
      const first = lines.querySelector('.active');
      if (first) teacher.scrollTop += first.getBoundingClientRect().top - teacher.getBoundingClientRect().top - teacher.clientHeight / 2;
    }
    function rect(cl, box, label, id) {
      const [x, y, r, b] = box;
      return h(
        'span',
        {
          class: cl,
          'data-zone': id,
          style: 'left:' + x / 10 + '%;top:' + y / 10 + '%;width:' + (r - x) / 10 + '%;height:' + (b - y) / 10 + '%'
        },
        label ? h('span', {}, label) : null
      );
    }
    function overlay(el, p, selection, point) {
      const ids = new Set();
      let z = p.blocks.find((z) => z.id === selection);
      while (z && !ids.has(z.id)) {
        ids.add(z.id);
        z = p.blocks.find((v) => v.id === z.parent);
      }
      const boxes = p.blocks
        .filter((z) => !z.parent || ids.has(z.parent))
        .map((z) => rect('pv-box' + (z.parent ? ' inner' : '') + (ids.has(z.id) ? ' active' : ''), z.box, z.label, z.id));
      el.replaceChildren(...boxes, ...p.cells.map((c) => rect('pv-cell', c.box, null, c.id)));
      if (point) el.append(h('span', { class: 'pv-point', style: 'left:' + point[0] / 10 + '%;top:' + point[1] / 10 + '%' }));
      return new Set(p.blocks.filter((z) => ids.has(z.id)).map((z) => z.lineId));
    }
    let lastOverlay;
    async function tap(el, p, x, y) {
      const id = ++seq;
      stopAudio();
      try {
        const hit = await api('GET', endpoint + '&' + new URLSearchParams({ page: p.n, x, y }));
        if (id !== seq) return;
        if (hit.version !== lesson.version) {
          location.reload();
          return;
        }
        if (lastOverlay && lastOverlay.el !== el) overlay(lastOverlay.el, lastOverlay.p);
        lastOverlay = { el, p };
        const ids = overlay(el, p, hit.selected, [x, y]);
        for (const line of lines.children) line.classList.toggle('active', ids.has(line.dataset.id));
        summary.replaceChildren(hit.label ? '点在「' + hit.label + '」' : '点在这里', h('b', {}, hit.detail));
        summary.hidden = false;
        summary.dataset.kind = hit.kind;
        const at = new URLSearchParams({ page: String(p.n) });
        if (hit.guide) {
          at.set('zone', hit.guide.zone ?? hit.selected);
          at.set('method', hit.guide.method);
          at.set('step', String(hit.guide.step));
        }
        guideLink.href = guidesHref + '&' + at;
        if (hit.guide) summary.append(h('a', { class: 'btn', href: guideLink.href }, '预览这道题'));
        if (hit.reading) {
          const play = btn('▶ 念一遍', () => listen(hit.reading, play));
          play.title = hit.reading.text;
          summary.append(play);
        }
        side.classList.add('sheet');
        side.classList.remove('show-text');
        toggleText.textContent = '老师读到的这一课';
        if (!phone.matches) revealLine();
      } catch (e) {
        if (id === seq) notice(e.message);
      }
    }
    const pdfBase = '/stage/pdf/';
    const lib = await import(pdfBase + 'pdf.min.mjs');
    lib.GlobalWorkerOptions.workerSrc = pdfBase + 'pdf.worker.min.mjs';
    const pdf = await lib.getDocument({
      url: '/api/kid/textbook/pdf?' + new URLSearchParams({ b: file, v: b.sha }),
      cMapUrl: pdfBase + 'cmaps/',
      cMapPacked: true,
      standardFontDataUrl: pdfBase + 'standard_fonts/',
      wasmUrl: pdfBase + 'wasm/',
      disableAutoFetch: true,
      disableStream: true
    }).promise;
    async function draw(el) {
      try {
        const page = await pdf.getPage(Number(el.dataset.page)),
          canvas = el.querySelector('canvas');
        const scale = (el.clientWidth * Math.min(2, devicePixelRatio || 1)) / page.getViewport({ scale: 1 }).width;
        const vp = page.getViewport({ scale });
        canvas.width = Math.ceil(vp.width);
        canvas.height = Math.ceil(vp.height);
        await page.render({ canvas, viewport: vp, annotationMode: 0 }).promise;
        el.dataset.drawn = 'true';
      } catch (e) {
        el.append(h('p', { class: 'pv-page-error' }, '这页暂时画不出来。' + e.message));
      }
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries)
          if (e.isIntersecting) {
            observer.unobserve(e.target);
            void draw(e.target);
          }
      },
      { root: pages, rootMargin: '300px' }
    );
    for (const p of lesson.pages) {
      const layer = h('div', { class: 'pv-overlay' });
      overlay(layer, p);
      layer.onclick = (e) => {
        const r = layer.getBoundingClientRect();
        void tap(layer, p, (1000 * (e.clientX - r.left)) / r.width, (1000 * (e.clientY - r.top)) / r.height);
      };
      const el = h(
        'div',
        { class: 'pv-page', 'data-page': p.n, style: 'aspect-ratio:' + p.w + ' / ' + p.h },
        h('canvas', { 'aria-label': '课本第 ' + (p.printed ?? p.n) + ' 页' }),
        layer
      );
      pages.append(el);
      observer.observe(el);
    }
    if (lesson.start != null) {
      const first = pages.querySelector('.pv-page');
      if (first) pages.scrollTop = first.offsetHeight * lesson.start / 1000;
    }
  } catch (e) {
    view.replaceChildren(h('a', { class: 'pv-name', href: '/parent/books' }, '‹ 课本'), block('warn', e.message));
    view.setAttribute('aria-busy', 'false');
  }
}
`;
