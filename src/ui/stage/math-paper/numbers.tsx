/** 用原卷的数字、编码或集合成员控件填写单格。只传本格原笔和写入回调。 */
import type { Row } from './types.ts';
import type { MathBlank } from '../../../schema/book-math-part.ts';
import { MembersPaper } from '../book-math-venn.tsx';
import { IntegersPaper } from '../book-math-integer-rings.tsx';
import { StridePaper } from '../book-math-transfer.tsx';
import { FleetPaper } from '../book-math-rental.tsx';
import { TripPaper } from '../book-math-meeting.tsx';
import { CodePaper } from '../book-math-code.tsx';

export function control({ part: { tool }, input: { at, change, disabled } }: Row, id: string, blank: MathBlank) {
  const props = { id, disabled, ink: at(id), onChange: (ink: ReturnType<typeof at>) => change(id, ink) };
  switch (blank.kind) {
    case 'fleet': if (tool.kind === 'rental') return <FleetPaper {...props} tool={tool} field={blank}/>; break;
    case 'trip': if (tool.kind === 'meeting') return <TripPaper {...props} tool={tool} field={blank}/>; break;
    case 'members': if (tool.kind === 'venn') return <MembersPaper {...props} tool={tool} blank={blank}/>; break;
    case 'integers': return <IntegersPaper {...props} blank={blank}/>;
    case 'strides': if (tool.kind === 'transfer') return <StridePaper {...props} tool={tool}/>; break;
    case 'serial': return <CodePaper {...props} field={blank}/>;
  }
}
