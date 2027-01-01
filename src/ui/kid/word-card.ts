/**
 * 英语课本和拍照书长按共用的单词纸卡，kid-page 内联。拼读只改变示范的笔色和范围，读音交给原有 pickSay。
 * 试写用独立的空白纸，遮住书和示范，不借课本笔迹层，不随这节课下发。收卡时一起丢掉。
 */
export const WORD_CARD_CSS = `
  #st-pick[data-kind="word"] { padding:12px 14px 16px; background:#fffcf2; box-shadow:0 4px 0 #d2e1d7,0 13px 30px #243b363a,0 0 0 1px #bfd7cb; }
  #st-pick[data-kind="word"]::before { background:#fffcf2; }
  #st-pick[data-kind="word"] #st-pick-x { background:#e8f1e8; color:#245d54; }
  .pk-wd { width:min(520px,calc(100vw - 60px),108vh); color:#245544; text-align:center; }
  .pk-wd .pk-sheet { border-radius:12px; box-shadow:0 2px 0 #d8e5df,inset 0 0 0 1px #dfebe5; padding:0 10px; background:#fff; }
  .pk-wd .pk-heading { display:flex; height:42px; align-items:center; justify-content:center; gap:8px; font-size:17px; font-weight:700; }
  .pk-heading::before { content:''; width:13px; height:19px; background:#e4a94a; clip-path:polygon(0 0,100% 0,100% 100%,50% 78%,0 100%); }
  .pk-wd .wg svg { display:block; max-width:100%; max-height:min(200px,31vh); height:auto; margin:auto; }
  .pk-wd .grid line { stroke:#bcd7cd; stroke-width:1.4; vector-effect:non-scaling-stroke; }
  .pk-wd .grid .mid { stroke-dasharray:6 4; }
  .pk-wd .grid .base { stroke:#599989; }
  .pk-wd .hit { fill:transparent; }
  .pk-wd .gh,.pk-wd .ink { fill:none; stroke-width:21; stroke-linecap:round; stroke-linejoin:round; }
  .pk-wd .lt,.pk-ph button { color:#176b62; }
  .pk-wd .lt.k1,.pk-ph button:nth-child(even) { color:#975122; }
  .pk-wd .lt.dim { opacity:.27; }
  .pk-wd .gh { stroke:#d9e0dd; }
  .pk-wd .lt.done .gh,.pk-wd .ink { stroke:currentColor; }
  .pk-wd .ft { fill:currentColor; font-family:"Helvetica Neue",Arial,sans-serif; }
  .pk-wd button { border:none; cursor:pointer; touch-action:manipulation; height:44px; padding:0 14px; border-radius:14px; font:inherit; font-weight:700; }
  .pk-ph,.pk-actions { display:flex; justify-content:center; align-items:center; gap:8px; }
  .pk-ph { padding:10px 0 4px; overflow:auto; justify-content:safe center; }
  .pk-ph button { min-width:44px; padding:0 11px; flex:none; background:#def2e9; box-shadow:0 3px 0 #aecfc1; font:700 24px "Helvetica Neue",Arial,sans-serif; }
  .pk-ph button:nth-child(even) { background:#ffeed1; box-shadow:0 3px 0 #e7c493; }
  .pk-ph button[aria-pressed="true"] { box-shadow:inset 0 0 0 2px currentColor; transform:translateY(2px); }
  .pk-actions { margin-top:12px; font-size:17px; }
  .pk-actions button { background:#e7efe9; color:#245d54; box-shadow:0 3px 0 #bacfc3; }
  .pk-actions button:last-child { background:#176b62; color:white; box-shadow:0 3px 0 #094943; }
  .pk-actions button:disabled { opacity:.44; cursor:default; }
  .pk-actions button:enabled:active { transform:translateY(2px); box-shadow:none; }
  .pk-pad { background:#fffdf7; border:0; border-radius:22px; padding:12px; margin:auto; width:min(960px,calc(100vw - 24px),210vh); color:#245544; box-shadow:0 4px 0 #b7cdc1,0 14px 32px #2f504922; }
  .pk-pad::backdrop { background:#e8f2ed; }
  .pk-pad svg { display:block; width:100%; aspect-ratio:3; background:white; border-radius:12px; touch-action:none; cursor:crosshair; }
  .pk-pad .pk-actions { margin:10px 0 4px; }
  @media (max-height:420px) {
    .pk-wd .pk-heading { height:38px; }
    .pk-wd .wg svg { max-height:29vh; }
    .pk-actions { margin-top:6px; }
    .pk-pad { width:min(900px,calc(100vw - 24px),175vh); }
  }
  @media (prefers-reduced-motion:reduce) { #st-pick[data-kind="word"] { animation:none; } }
`;

export const WORD_CARD_JS = `
  // 坐标随纸缩放，旋转屏幕后已写的笔画仍和原来的格线对齐。只接住一支笔，系统取消时撤回半笔。
  const wordPad = () => {
    const pad = h('dialog', { class:'pk-pad', 'aria-label':'我来写' });
    const paper = sv('svg', { viewBox:'0 0 900 300', 'aria-label':'空白四线三格' });
    const lines = sv('g', { class:'grid' });
    for (const [k,y] of [['top',30],['mid',110],['base',190],['bot',270]]) lines.append(sv('line', { class:k, x1:0, x2:900, y1:y, y2:y }));
    const ink = sv('g', { class:'pk-ink', stroke:'#244e70', 'stroke-width':9, 'stroke-linecap':'round', 'stroke-linejoin':'round', fill:'none' });
    paper.append(lines, ink);
    let pen = null;
    const refresh = () => { undo.disabled = clear.disabled = pen !== null || !ink.childElementCount; };
    const undo = h('button', { type:'button', on:{ click:() => { ink.lastElementChild?.remove(); refresh(); } } }, '撤一笔');
    const clear = h('button', { type:'button', on:{ click:() => { ink.replaceChildren(); refresh(); } } }, '清空');
    const cancel = () => { if (pen !== null) { ink.lastElementChild?.remove(); pen = null; refresh(); } };
    const back = h('button', { type:'button', on:{ click:() => pad.close() } }, '看词卡');
    pad.addEventListener('close', cancel);
    pad.append(paper, h('div', { class:'pk-actions' }, undo, clear, back));
    refresh();
    const xy = e => {
      const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(paper.getScreenCTM().inverse());
      return Math.round(pt.x) + ' ' + Math.round(pt.y);
    };
    paper.onpointerdown = e => {
      if (pen !== null || e.button !== 0) return;
      e.preventDefault();
      paper.setPointerCapture(e.pointerId);
      pen = e.pointerId;
      ink.append(sv('path', { d:'M' + xy(e) + 'l0 0' }));
      refresh();
    };
    paper.onpointermove = e => {
      if (pen !== e.pointerId) return;
      const path = ink.lastElementChild;
      path.setAttribute('d', path.getAttribute('d') + 'L' + xy(e));
    };
    paper.onpointerup = e => { if (pen === e.pointerId) { pen = null; refresh(); } };
    paper.onlostpointercapture = paper.onpointercancel = e => { if (pen === e.pointerId) cancel(); };
    return pad;
  };
  const wordCard = w => {
    const parts = phonicsParts(w);
    const grid = wordGrid(w, parts.length ? parts : null, { stage:true, joined:true });
    const el = h('div', { class:'pk-wd', 'data-w':w },
      h('div', { class:'pk-heading' }, parts.length ? '拼一拼，写一写' : '看一看，写一写'),
      h('div', { class:'pk-sheet' }, grid));
    const replay = (only = null) => {
      el.querySelectorAll('.pk-ph button').forEach((b,i) => b.setAttribute('aria-pressed',String(i === only)));
      for (const l of grid.querySelectorAll('.lt')) l.classList.toggle('dim', only !== null && Number(l.dataset.k) !== only);
      wordWrite(grid, only !== null, only);
    };
    if (parts.length) el.append(h('div', { class:'pk-ph', 'aria-label':parts.join(' '), lang:'en' },
      parts.map((x,i) => h('button', { type:'button', on:{ click:() => replay(i) } }, h('span', {}, x)))));
    const pad = wordPad();
    el.append(h('div', { class:'pk-actions' },
      h('button', { type:'button', on:{ click:() => replay() } }, '再写一遍'),
      h('button', { type:'button', on:{ click:() => { wordReset(grid); pad.showModal(); } } }, '我来写')), pad);
    return { el, play:() => replay() };
  };
`;
