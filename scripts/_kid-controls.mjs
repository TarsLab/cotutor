/** 浏览器探针从屏幕上点课页的控件，与孩子共用浏览器的命中判定。 */
export async function tapControl(send, evaluate, selector, frameSelector) {
  const locate = `(() => {
    const frame = ${frameSelector ? `document.querySelector(${JSON.stringify(frameSelector)})` : 'null'};
    const doc = frame?.contentDocument || document;
    const el = doc.querySelector(${JSON.stringify(selector)});
    if (!el?.getClientRects().length) return null;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    const x = r.x + r.width / 2, y = r.y + r.height / 2;
    if (!frame && (x < 0 || x >= innerWidth || y < 0 || y >= innerHeight)) {
      el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
      return null;
    }
    const offset = frame ? frame.getBoundingClientRect() : { x: 0, y: 0 };
    if (!frame && !el.contains(doc.elementFromPoint(x, y))) return null;
    return { x: x + offset.x, y: y + offset.y };
  })()`;
  let point;
  for (let i = 0; i < 40 && !point; i++) {
    point = await evaluate(locate);
    if (!point) await new Promise((resolve) => setTimeout(resolve, 100));
  }
  if (!point) throw new Error('控件无法点击 ' + selector + ' ' + await evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)}), r = el?.getBoundingClientRect();
    return JSON.stringify({ body: document.body.className, rect: r, hit: r && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.id });
  })()`));
  for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', {
    type, ...point, button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1,
  });
}

export async function typeOnLesson(send, evaluate, text) {
  await tapControl(send, evaluate, '#cv-type');
  if (!await evaluate("document.activeElement?.id === 'typed'")) throw new Error('课页输入框没有打开');
  await send('Input.insertText', { text });
  await tapControl(send, evaluate, '#go');
}
