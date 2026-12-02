/**
 * 作业本字卡的服务端分格。课状态带着已经量好的格子，也带末尾格组遇到照片时的封法。
 * 孩子拍照后可以立即铺图，舞台和录像只取对应的框。
 */
import { panelSheet, type PanelGroup, type PanelRect } from '../shared/panels.ts';
import type { Box, CardGroup, CardRun, HomeworkCard } from '../schema/lesson.ts';

const CARD_PAPER = { width: 1000, margin: 16, gap: 8 };
function cardGroup(group: PanelGroup, dy: number): CardGroup {
  const box = (r: PanelRect): Box => [r.x, r.y + dy, r.x + r.w, r.y + dy + r.h];
  return { state: group.state, box: box(group.rect), cells: group.cells.map(c => ({ box: box(c.rect), content: box(c.content) })) };
}

export function appendHomeworkCard(previous: CardRun | undefined, after: string | null, card: HomeworkCard): CardRun {
  const old = previous?.groups ?? [];
  const open = old.at(-1)?.state === 'open' ? old.at(-1) : undefined;
  const fixed = open ? old.slice(0, -1) : old;
  const count = (open?.cells.length ?? 0) + 1;
  const last = fixed.at(-1);
  const dy = last ? last.box[3] + CARD_PAPER.gap - CARD_PAPER.margin : 0;
  const sheet = panelSheet(Array.from({ length: count }, (_, i) => ({ id: String(i), shape: '常竖', tier: '小' })), CARD_PAPER);
  const groups = [...fixed, ...sheet.groups.map(g => cardGroup(g, dy))];
  const closed = groups.at(-1)?.state === 'open'
    ? cardGroup(panelSheet([{ id: '照片', shape: '通栏', tier: '中' }], sheet).groups.at(-2)!, dy) : undefined;
  return { day: card.day, after, cards: [...(previous?.cards ?? []), card], groups, ...(closed ? { closed } : {}) };
}

/** 同一轮流式讲稿和定稿共用追加的结果。之前的格组相同，才复用这一张的坐标。 */
export function turnCardLayout(): typeof appendHomeworkCard {
  const placed: { previous?: CardRun; card: HomeworkCard; result: CardRun }[] = [];
  return (previous, after, card) => {
    const hit = placed.find(p => p.previous === previous && p.result.after === after && p.card.day === card.day
      && p.card.char === card.char && p.card.word === card.word && p.card.reading === card.reading);
    if (hit) return hit.result;
    const result = appendHomeworkCard(previous, after, card);
    placed.push({ previous, card, result });
    return result;
  };
}
