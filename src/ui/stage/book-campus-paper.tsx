/**
 * 小导游的独立答卷。方向记录单只写前两行，自己学校的观察留在书页上。
 * 读图题只裁出原图，方向牌、位置和路线都按孩子实际选择的编号落笔。
 */
import { bodyLabels, facingTurns } from '../../schema/book-campus-material.ts';
import type { CampusData } from '../../schema/book-campus-source.ts';
import { campusOptions } from '../../schema/book-campus-tasks.ts';
import { decodeMatch, encodeMatch } from '../../schema/book-practice.ts';
import type { ChoiceProps } from './book-sharing-choice.tsx';
import { CampusMap, Observer } from './book-campus-map.tsx';
import { CampusCards } from './book-campus-cards.tsx';
import { CampusPlan } from './book-campus-plan.tsx';
import './book-campus-paper.css';

export type CampusProps = ChoiceProps & {
  plan: CampusData; groups: string[][];
  field(g: number, i: number): React.ReactNode;
  illustrate(g: number): React.ReactNode;
};

function RecordSheet({ field, facing }: CampusProps & { facing: string }) {
  const pair = (i: number) => <span>{field(1, i)}和{field(1, i + 1)}相对。</span>;
  return <div className="bk-campus-record">
    <div>面向{facing}，{bodyLabels.slice(1).map((side, i) =>
      <span key={side}>{side}是{field(0, i)}{i === 2 ? '。' : '，'}</span>)}</div>
    <div>{pair(0)}{pair(2)}</div>
    <p>回到书页，在第三行记下你自己校园里的景物。</p>
  </div>;
}

function Questions(props: CampusProps) {
  const { plan, ids, correction, at, select, save, edit, disabled, pencil, illustrate } = props;
  const choice = (i: number, ask: string, picture?: React.ReactNode) => {
    const id = ids[i], options = campusOptions(plan, i), answer = decodeMatch(at(id), options.length);
    return <div className="bk-campus-question" role="group" aria-label={ask} key={id}
      data-cell={id} data-focus={correction === id}>
      {picture}<span>{ask}</span>
      <div className="bk-campus-options">
        {options.map((name, n) => <button type="button" data-option={n} key={name} aria-pressed={answer === n}
          disabled={disabled} onClick={() => {
            edit();
            save(id, pencil.erasing || answer === n ? [] : encodeMatch(n, options.length));
            select(id);
          }}>{name}</button>)}
      </div>
    </div>;
  };
  const { task, material: m } = plan;
  switch (task) {
    case 'facing': return <>
      <svg className="bk-campus-map" viewBox="0 0 800 340" textAnchor="middle" aria-label="校园图，上方是北">
        <CampusMap sites={m.sites}/>
      </svg>
      <div>站在{m.at}，想一想自己的朝向。</div>
      {facingTurns(m).map(({ face }, i) => choice(i, '面朝' + m.toward[i] + '，哪只手指着' + m.aim + '？',
        <svg viewBox="-80 -80 160 160" aria-hidden="true"><Observer angle={face}/></svg>))}
      {choice(2, m.aim + '在' + m.at + '的哪一面？')}
    </>;
    case 'sunrise': return <>
      <div className="bk-campus-sun">
        {illustrate(0)}
        <div>
          <p>像{m.name}一样面朝{m.event}方向，认一认四个方向。</p>
          {bodyLabels.map((ask, i) => choice(i, ask))}
        </div>
      </div>
      <div className="bk-campus-sun">
        {illustrate(1)}
        {choice(4, m.needle + '色针尖指向哪边？')}
      </div>
    </>;
    case 'clues': return <>
      <div>{m.intro}</div>
      <div className="bk-campus-clues">
        {m.items.map(({ ask }, i) => choice(i, ask, illustrate(i)))}
      </div>
    </>;
    case 'floor': return <>
      {illustrate(0)}
      {m.items.map(({ ask }, i) => choice(i, ask))}
    </>;
  }
}

export function CampusPaper(props: CampusProps) {
  const { plan } = props;
  switch (plan.task) {
    case 'record': return <RecordSheet {...props} facing={plan.material.facing}/>;
    case 'makeCard': case 'rotate': case 'map': return <CampusCards {...props} plan={plan}/>;
    case 'plan': return <CampusPlan {...props} material={plan.material}/>;
    case 'facing': case 'sunrise': case 'clues': case 'floor': return <Questions {...props}/>;
    case 'host': case 'research': return null;
  }
}
