/**
 * 四边方向牌按上、右、下、左画。题目的作答顺序由各张牌决定，不随设备转屏变化。
 * 比较四张牌直接点边，自己做牌时先点边再选字。
 */
import { directions, sides } from '../../schema/book-campus-material.ts';
import { decodeMatch, encodeMatch } from '../../schema/book-practice.ts';
import type { CampusProps } from './book-campus-paper.tsx';

function South({ props }: { props: CampusProps }) {
  const { groups, at, edit, select, save, disabled, pencil, correction } = props;
  return <>
    <div>每张牌都标了东。点一条边，把南字放上去。</div>
    <div className="bk-campus-examples">
      {groups[0].map((id, i) => {
        const east = (4 - i) % 4, answer = decodeMatch(at(id), sides.length);
        return <div className="bk-campus-card" key={id} data-cell={id} data-focus={id === correction}
          role="group" aria-label={'第' + (i + 1) + '张牌'}>
          {sides.map((name, n) => east === n ? <span key={name} data-side={n}>东</span> :
            <button type="button" key={name} data-side={n} disabled={disabled}
              aria-pressed={answer === n} aria-label={'南在' + name + '边'} onClick={() => {
                edit();
                save(id, pencil.erasing || answer === n ? [] : encodeMatch(n, sides.length));
                select(id);
              }}>{answer === n ? '南' : ''}</button>)}
        </div>;
      })}
    </div>
  </>;
}

export function CampusCards(props: CampusProps) {
  const { task, groups, active, at, correction, disabled, edit, pencil, save, select } = props;
  const rotate = task === 'rotate', make = task === 'makeCard';
  const ids = groups[rotate ? 1 : 0];
  const order = rotate ? [3, 0, 2] : make ? [0, 1, 2, 3] : [2, 3, 1];
  const answers = ids.map(id => decodeMatch(at(id), directions.length));
  const index = ids.includes(active) ? ids.indexOf(active) : 0;
  const put = (i: number, n: number) => {
    edit();
    const empty = n < 0 || pencil.erasing;
    save(ids[i], empty ? [] : encodeMatch(n, directions.length));
    const next = answers.findIndex((value, j) => j !== i && value < 0);
    select(ids[!empty && next >= 0 ? next : i]);
  };
  return <>
    {rotate && <South props={props}/>}
    <div>{make ? '你面朝东，远边在上，近边在下。做一张方向牌。'
      : rotate ? '把北放在右边，补完这张牌。' : '这张地图上面是北，其他三边是什么方向？'}</div>
    <div className="bk-campus-build">
      <div className="bk-campus-card">
        {sides.map((name, n) => {
          const i = order.indexOf(n), id = ids[i];
          return i < 0 ? <span key={name} data-side={n}>北</span> :
            <button type="button" key={id} data-side={n} data-cell={id} disabled={disabled}
              data-focus={id === correction} aria-pressed={index === i}
              aria-label={name + '边' + (directions[answers[i]] ?? '未填')}
              onClick={() => pencil.erasing ? put(i, -1) : select(id)}>{directions[answers[i]]}</button>;
        })}
      </div>
      <div>
        <p>点一条边，再选方向。</p>
        <div className="bk-campus-options">
          {directions.map((word, n) => <button type="button" key={word} data-option={n}
            disabled={disabled || pencil.erasing} aria-pressed={answers[index] === n}
            onClick={() => put(index, n)}>{word}</button>)}
        </div>
      </div>
    </div>
  </>;
}
