/** 用原卷的数字、编码或集合成员控件填写单格。只传本格原笔和写入回调。 */
import type { Row } from './types.ts';
import type { MathBlank } from '../../../schema/book-math-part.ts';
import { MembersPaper } from '../book-math-venn.tsx';
import { optionsIn, readRing, toggleInteger, type Integers } from '../../../schema/book-math-integer-rings.ts';
import type { Point } from '../../../schema/book-lesson-story.ts';
import { Circle } from '../book-math-integer-circle.tsx';
import { StridePaper } from '../book-math-transfer.tsx';
import { FleetPaper } from '../book-math-rental.tsx';
import { TripPaper } from '../book-math-meeting.tsx';
import { CodePaper } from '../book-math-code.tsx';

function IntegersPaper({blank,id,ink,disabled,onChange}:{blank:Integers;id:string;ink:Point[][];
  disabled:boolean;onChange(p:Point[][]):void}){
  const ns=readRing(blank,ink)??[];
  return <div className="bk-integer-rings">
    <div className="bk-math-options" role="group" aria-label={blank.label} data-paper-nav="">
      {optionsIn(blank).map(n=><button key={n} type="button" aria-pressed={ns.includes(n)}
        disabled={disabled} onClick={()=>onChange(toggleInteger(blank,ink,n))}>{n}</button>)}
    </div>
    <svg role="img" aria-label={blank.label+'已填'+ns.join('、')} data-paper-cell={id} viewBox="0 40 800 268">
      <Circle ns={ns}/>
    </svg>
    <div className="bk-math-options" data-paper-nav="">
      <button type="button" disabled={disabled||!ink.length} onClick={()=>onChange([])}>清空这一圈</button>
    </div>
  </div>;
}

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
