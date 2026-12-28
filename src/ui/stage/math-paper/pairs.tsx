/** 同一个分数的上下两格共同显示一条分数线，落笔仍取各自的格号。 */
import type { Row } from './types.ts';
import { fractionPair } from '../legacy-math/paper-mode.ts';

export function cell({ part, field }: Row, index: number) {
  if (fractionPair(part, index - 1)) return null;
  if (!fractionPair(part, index)) return;
  const name = part.blanks[index].label.replace(/分子$/, '');
  return <div className="bk-math-field">
    {name && <span>{name}</span>}
    <div className="bk-math-pair">
      {field(index)}
      <svg viewBox="0 0 100 3"><path d="M0 1.5H100" stroke="#193f50" strokeWidth="2"/></svg>
      {field(index+1)}
    </div>
  </div>;
}
