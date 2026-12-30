/** 把老师的记号、旧记号、原页笔迹和白纸条按层画在书上。保留没变的节点，避免一句话重复播放落笔动画。 */
import type { Box } from './book-geometry.ts';
import { answerType, dotSpots, el, fitTeacherText, pathD, ringPath, seedOf, skeletonEl, slotSkeletons, STRIP_EDGE, STRIP_FILL, stripType, TEACHER_INK, underPath } from './book-annotations.ts';
import { useCallback, useRef, useState } from 'react';
import { BOOK_W, KID_INK, KID_INK_WIDTH } from '../../chalk/index.ts';
import { lessonPage, markFresh } from '../../board/lesson.ts';
import { paperBox, paperOffset } from '../../board/photo-strip.ts';
import type { Lesson } from '../../schema/index.ts';
import { MARK_GONE_MS } from './book-stage-scene.ts';
import type { BookCanvas, BookNavigation, BookScene, BookStageProps } from './book-stage-scene.ts';

export function useBookLayers({
  props: { past },
  scene: { geo, latest, latestStrip },
  canvas: { svg },
  nav: { canTurn },
}: {
  props: Pick<BookStageProps, 'past'>;
  scene: Pick<BookScene, 'geo' | 'latest' | 'latestStrip'>;
  canvas: Pick<BookCanvas, 'svg'>;
  nav: Pick<BookNavigation, 'canTurn'>;
}) {
  /** 孩子的笔画(这一页的;页面发来的状态为准,落笔时先在这里画上) */
  const ink = useRef<[number, number][][]>([]);
  /** 开着的白纸条上孩子的笔画 */
  const sInk = useRef<[number, number][][]>([]);
  const [marks, setMarks] = useState(0);

  /** 老师那一层的样子(记号变了,窗里的图要重交) */
  const teacherKey = useRef('');

  /**
   * 老师的记号:圈(一笔画出来)、划、加点、盖拼音的块、盖住印好的字;孩子揭开过的不再盖。
   * 已经在页上的不重画(圈的画出来那一下只放一次),只换新旧(.bk-old);状态里没了的圈、划、加点淡出再拿掉
   */
  const paintTeacher = useCallback((l: Lesson) => {
    const layer = svg.current?.querySelector('.bk-teacher');
    const p = lessonPage(l);
    if (!layer || !p) return;
    const answers = svg.current?.querySelector('.bk-answers');
    if (answers) {
      answers.replaceChildren(...(p.teacher.answers ?? []).map(({ box, font, text }) => {
        const { x, y, width } = answerType(geo.current?.hw?.space ?? null, box);
        const word = el('text', { class: 'bk-photo-answer', x: String(x), y: String(y), 'font-size': String(font),
          'text-anchor': 'middle', 'dominant-baseline': 'central', fill: TEACHER_INK, 'data-width': String(width) });
        word.textContent = text;
        return word;
      }));
      fitTeacherText(answers);
    }
    const opened = new Set(p.kid.revealed);
    const fresh = markFresh(l, p);
    const have = new Map<string, Element>();
    for (const e of Array.from(layer.children)) if (!e.classList.contains('bk-gone')) have.set(e.getAttribute('data-key') ?? '', e);
    const make = (k: string, text: string, box: Box): SVGElement => {
      const line = { fill: 'none', stroke: TEACHER_INK, 'stroke-width': '3', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke' };
      if (k === '圈') return el('path', { d: pathD(ringPath(box, seedOf(text))), ...line, class: 'bk-mark bk-ring', 'data-text': text, pathLength: '1' });
      if (k === '划') return el('path', { d: pathD(underPath(box)), ...line, class: 'bk-mark bk-ring', 'data-text': text, pathLength: '1' });
      if (k === '加点') {
        const g = el('g', { class: 'bk-mark bk-dots', 'data-text': text });
        for (const d of dotSpots(box, text)) g.append(el('circle', { cx: String(d.cx), cy: String(d.cy), r: String(d.r), fill: TEACHER_INK }));
        return g;
      }
      // 遮:字头上一条(拼音印在字的正上方);盖:印好的字整个盖住(和 book.ts 的 build 一样大)
      const h = box[3] - box[1];
      const r = k === '遮' ? [box[0] - h * 0.1, box[1] - h * 0.95, box[2] - box[0] + h * 0.2, h * 0.9, h * 0.15] : [box[0] - h * 0.25, box[1] - h * 0.2, box[2] - box[0] + h * 0.5, h * 1.4, h * 0.2];
      return el('rect', { x: String(r[0]), y: String(r[1]), width: String(r[2]), height: String(r[3]), rx: String(r[4]), fill: '#f1e6c8', stroke: '#d9c9a3', 'stroke-width': '1', 'vector-effect': 'non-scaling-stroke', class: 'bk-cover', 'data-cover': text });
    };
    p.teacher.marks.forEach(({ k, text, box: raw }, i) => {
      const box = paperBox(geo.current?.hw?.space ?? null, raw);
      if ((k === '遮' || k === '盖') && opened.has(text)) return;
      const key = `${k}|${text}|${box.join(',')}`;
      let e = have.get(key);
      if (e) have.delete(key);
      else { e = make(k, text, box); e.setAttribute('data-key', key); layer.append(e); }
      if (e.classList.contains('bk-mark')) e.classList.toggle('bk-old', !fresh[i]);
    });
    // 状态里没了的:圈、划、加点淡出;揭开的、擦掉的盖住的直接拿掉
    for (const e of have.values()) {
      if (!e.classList.contains('bk-mark')) { e.remove(); continue; }
      e.classList.add('bk-gone');
      window.setTimeout(() => e.remove(), MARK_GONE_MS);
    }
  }, []);

  /** 作业本:照片上以前的记号(只看;照片在这一页上的哪儿就挪到哪儿) */
  const pastRef = useRef(past);
  pastRef.current = past;
  const paintPast = useCallback(() => {
    const layer = svg.current?.querySelector('.bk-past');
    if (!layer) return;
    const p = lessonPage(latest.current);
    const out: SVGElement[] = [];
    if (p?.kind === 'photo' && p.day) {
      p.photos.forEach((ph, i) => {
        const got = pastRef.current?.[ph.src];
        if (!got) return;
        const top = geo.current!.sheets[i].top;
        const g = el('g', { transform: `translate(0 ${top})` });
        const line = { fill: 'none', stroke: TEACHER_INK, 'stroke-width': '3', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke' };
        for (const m of got.marks) {
          const cls = `bk-mark${m.old ? ' bk-old' : ''}`;
          if (m.k === '圈') g.append(el('path', { d: pathD(ringPath(m.box, seedOf(m.text))), ...line, class: cls }));
          else if (m.k === '划') g.append(el('path', { d: pathD(underPath(m.box)), ...line, class: cls }));
          else if (m.k === '加点') {
            const d = el('g', { class: `${cls} bk-dots` });
            for (const s2 of dotSpots(m.box, m.text)) d.append(el('circle', { cx: String(s2.cx), cy: String(s2.cy), r: String(s2.r), fill: TEACHER_INK }));
            g.append(d);
          }
        }
        for (const st of got.ink) g.append(el('path', { d: pathD(st), fill: 'none', stroke: KID_INK, 'stroke-width': String(KID_INK_WIDTH * 0.7), 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke', opacity: '0.9', class: 'bk-past-ink' }));
        out.push(g);
      });
    }
    layer.replaceChildren(...out);
  }, []);

  /** 孩子画的几笔 */
  const paintInk = useCallback(() => {
    const layer = svg.current?.querySelector('.bk-ink');
    if (!layer) return;
    const common = { fill: 'none', stroke: KID_INK, 'stroke-width': String(KID_INK_WIDTH * 0.7), 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke', opacity: '0.9' };
    const out = ink.current.map(st => el('path', { d: pathD(st), transform: `translate(0 ${paperOffset(geo.current?.hw?.space ?? null, st[0][1])})`, ...common }));
    layer.replaceChildren(...out);
    setMarks(ink.current.length + sInk.current.length);
  }, []);

  /** 白纸条:紧贴题的下沿盖一条白纸,上面照 stripLayout 摆图形、写字;孩子在上面画的跟着它;能转的图形旁边一颗转的钮 */
  const stripKeyRef = useRef('');
  const paintStrip = useCallback(() => {
    const layer = svg.current?.querySelector('.bk-strip');
    if (!layer) return;
    const st = latestStrip.current;
    const p = lessonPage(latest.current);
    if (!st || !p) { layer.replaceChildren(); return; }
    const [x1, y1, x2, y2] = st.lay.rect;
    const out: SVGElement[] = [
      el('rect', { x: String(x1), y: String(y1), width: String(x2 - x1), height: String(y2 - y1), fill: STRIP_FILL, class: 'bk-strip-bg' }),
      el('path', { d: `M${x1} ${y1}H${x2}`, stroke: STRIP_EDGE, 'stroke-width': '2', 'stroke-dasharray': '10 8', 'vector-effect': 'non-scaling-stroke', fill: 'none' }),
    ];
    for (const slot of st.lay.slots) {
      if (slot.item.kind === 'write') {
        const type = stripType(slot);
        const t = el('text', { x: String(type.x), y: String(type.y), 'text-anchor': type.align === 'center' ? 'middle' : 'start', 'dominant-baseline': 'central', 'font-size': String(slot.font), fill: type.color, class: 'bk-strip-text', 'data-width': String(type.width) });
        t.textContent = slot.item.text;
        out.push(t);
        continue;
      }
      const deg = p.kid.turns[`${st.key}#${slot.n}`] ?? 0;
      const g = el('g', { transform: `translate(${slot.ox} ${slot.oy}) scale(${slot.scale})`, class: 'bk-shape' });
      for (const k of slotSkeletons(slot, deg)) { const e = skeletonEl(k); if (e) g.append(e); }
      out.push(g);
      // 方向盘:右边一颗转的钮(请了转才有)
      if (slot.scene?.turns.length && canTurnRef.current) {
        const r = 34, cx = Math.min(BOOK_W - r - 8, slot.box[2] + r + 12), cy = slot.box[1] + r + 8;
        const b = el('g', { class: 'bk-turn', 'data-item': `${st.key}#${slot.n}`, 'data-deg': String(deg), 'data-x': String(cx), 'data-y': String(cy), 'data-r': String(r) });
        b.append(el('circle', { cx: String(cx), cy: String(cy), r: String(r), fill: '#fff4d6', stroke: '#e0a800', 'stroke-width': '2', 'vector-effect': 'non-scaling-stroke' }));
        b.append(el('path', { d: `M${cx + 14} ${cy - 6}A16 16 0 1 0 ${cx + 6} ${cy + 14}M${cx + 14} ${cy - 6}l2 -12M${cx + 14} ${cy - 6}l-12 -2`, fill: 'none', stroke: '#b07d00', 'stroke-width': '3', 'stroke-linecap': 'round', 'vector-effect': 'non-scaling-stroke' }));
        out.push(b);
      }
    }
    const common = { fill: 'none', stroke: KID_INK, 'stroke-width': String(KID_INK_WIDTH * 0.7), 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke', opacity: '0.9' };
    for (const stroke of sInk.current) out.push(el('path', { d: pathD(stroke), ...common }));
    layer.replaceChildren(...out);
    fitTeacherText(layer);
    setMarks(ink.current.length + sInk.current.length);
  }, []);
  const canTurnRef = useRef(canTurn);
  canTurnRef.current = canTurn;

  return { ink, sInk, marks, teacherKey, stripKeyRef, paintInk, paintTeacher, paintPast, paintStrip, pastRef };
}

export type BookLayers = ReturnType<typeof useBookLayers>;
