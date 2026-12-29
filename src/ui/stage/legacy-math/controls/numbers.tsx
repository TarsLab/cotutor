/** 每行只加载实际用到的编码、分组或路程控件。历史答卷也从原格取得同一套原笔。 */
import type { Row } from './types.ts';
import type { MathBlank } from '../../../../schema/book-lesson-part.ts';
import { paperFeatures } from '../features.ts';

const modules = {
  members: () => import('../members.tsx'),
  integers: () => import('../integers.tsx'),
  strides: () => import('../transfer.tsx'),
  fleet: () => import('../rental.tsx'),
  trip: () => import('../meeting.tsx'),
  serial: () => import('../code.tsx'),
};
type Entry = keyof typeof modules;
type Board<K extends Entry> = Awaited<ReturnType<(typeof modules)[K]>>;
const boards = paperFeatures<Entry, Board<Entry>>(modules, ({ blanks }) =>
  blanks.map(b => b.kind).filter((k): k is Entry => Object.hasOwn(modules, k)));
export const { ready, preload } = boards;
function board<K extends Entry>(kind: K) {
  return boards.loaded.get(kind) as Board<K>;
}

export function control({ part: { tool }, input: { at, change, disabled } }: Row, id: string, blank: MathBlank) {
  const props = { id, disabled, ink: at(id), onChange: (ink: ReturnType<typeof at>) => change(id, ink) };
  switch (blank.kind) {
    case 'fleet': {
      const { FleetPaper } = board(blank.kind);
      if (tool.kind === 'rental') return <FleetPaper {...props} tool={tool} field={blank}/>;
      break;
    }
    case 'trip': {
      const { TripPaper } = board(blank.kind);
      if (tool.kind === 'meeting') return <TripPaper {...props} tool={tool} field={blank}/>;
      break;
    }
    case 'members': {
      const { MembersPaper } = board(blank.kind);
      if (tool.kind === 'venn') return <MembersPaper {...props} tool={tool} blank={blank}/>;
      break;
    }
    case 'integers': {
      const { IntegersPaper } = board(blank.kind);
      return <IntegersPaper {...props} blank={blank}/>;
    }
    case 'strides': {
      const { StridePaper } = board(blank.kind);
      if (tool.kind === 'transfer') return <StridePaper {...props} tool={tool}/>;
      break;
    }
    case 'serial': {
      const { CodePaper } = board(blank.kind);
      return <CodePaper {...props} field={blank}/>;
    }
  }
}
