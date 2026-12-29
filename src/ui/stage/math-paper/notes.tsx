/**
 * 按题载入试算和调查笔记。笔记跟着本问另存，只有配餐时选中的菜和记下的搭配
 * 直接写入正式格。选菜、自己测算和投票不占用下方的手写格。
 */
import type { Row } from './types.ts';
import type { MathBlank } from '../../../schema/book-math-part.ts';
import type { NoteLayout } from '../../../schema/book-math-notes.ts';
import { noteNames, paperFeatures } from '../book-paper-features.ts';

const modules = {
  pace: () => import('../book-math-pace.tsx'),
  tunnel: () => import('../book-math-tunnel.tsx'),
  areaStrip: () => import('../book-math-area-strip.tsx'),
  paperArea: () => import('../book-math-paper-area.tsx'),
  localWeek: () => import('../book-math-local-week.tsx'),
  lunchTray: () => import('../book-math-lunch-tray.tsx'),
  lunchPoll: () => import('../book-math-lunch-poll.tsx'),
  twoKinds: () => import('../book-math-two-kinds.tsx'),
  batchScale: () => import('../book-math-batch-scale.tsx'),
};
type Board<K extends NoteLayout> = Awaited<ReturnType<(typeof modules)[K]>>;
const boards = paperFeatures<NoteLayout, Board<NoteLayout>>(modules, noteNames);
export const { ready, preload } = boards;

function loaded<K extends NoteLayout>(kind: K) {
  return boards.loaded.get(kind) as Board<K>;
}

export function before({ part, id, ids, scratch, saveNote, write, input: { at, disabled } }: Row) {
  const { tool, answer } = part;
  const [layout] = noteNames(part);
  if (layout !== tool.kind || answer && answer.views[0].bind.length !== ids.length)
    throw Error('笔记布局与原格不符');
  if (tool.kind === 'lunchTray' && tool.mode === '配餐') {
    const { LunchTrayLab } = loaded(tool.kind);
    return <LunchTrayLab {...{ tool, id, disabled }} ink={at(id)} onChange={write}/>;
  }
  const props = { disabled, ink: at(scratch), onChange: saveNote };
  switch (tool.kind) {
    case 'pace': {
      const { PaceLab } = loaded(tool.kind);
      return <PaceLab tool={tool} {...props}/>;
    }
    case 'tunnel': {
      const { TunnelLab } = loaded(tool.kind);
      return <TunnelLab {...props}/>;
    }
    case 'areaStrip': {
      const { AreaStripLab } = loaded(tool.kind);
      return <AreaStripLab tool={tool} {...props}/>;
    }
    case 'paperArea': {
      const { PaperAreaLab } = loaded(tool.kind);
      return <PaperAreaLab tool={tool} id={scratch} {...props}/>;
    }
    case 'localWeek': {
      const { LocalWeekLab } = loaded(tool.kind);
      return <LocalWeekLab {...props}/>;
    }
    case 'lunchTray': {
      const { LunchTrayLab } = loaded(tool.kind);
      return <LunchTrayLab tool={tool} {...props}/>;
    }
    case 'lunchPoll': {
      const { LunchPollLab } = loaded(tool.kind);
      return <LunchPollLab tool={tool} {...props}/>;
    }
    case 'twoKinds': {
      const { TwoKindsLab } = loaded(tool.kind);
      return <TwoKindsLab tool={tool} {...props}/>;
    }
    case 'batchScale': {
      const { BatchScaleLab } = loaded(tool.kind);
      return <BatchScaleLab tool={tool} {...props}/>;
    }
  }
}

export function cell(_row: Row, _index: number, blank: MathBlank) {
  if (blank.kind === 'lunchCodes') return null;
}
