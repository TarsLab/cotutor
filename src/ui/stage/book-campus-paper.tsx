/**
 * 小导游的独立答卷。方向记录单只写前两行，自己学校的观察留在书页上。
 * 读图题只裁出原图，方向牌、位置和路线都按孩子实际选择的编号落笔。
 */
import { clues, floor } from '../../schema/book-campus-material.ts';
import { campusOptions, type CampusTask } from '../../schema/book-campus-tasks.ts';
import { decodeMatch, encodeMatch } from '../../schema/book-practice.ts';
import type { ChoiceProps } from './book-sharing-choice.tsx';
import { CampusMap, Observer } from './book-campus-map.tsx';
import { CampusCards } from './book-campus-cards.tsx';
import { CampusPlan } from './book-campus-plan.tsx';
import './book-campus-paper.css';

type Crop = [string, number, number, number, number];
const pictures: Partial<Record<CampusTask, Crop[]>> = {
  sunrise: [['小明面向日出', 157, 237, 630, 421], ['指南针', 674, 233, 881, 420]],
  clues: [['北极星', 182, 526, 379, 625], ['树的枝叶', 401, 526, 624, 625],
    ['雪山', 182, 701, 379, 800], ['石头上的青苔', 419, 701, 616, 800]],
  floor: [['一层安全疏散示意图', 154, 113, 840, 325]],
};
export const campusPicture = (task: CampusTask, group: number) => pictures[task]?.[group];

export type CampusProps = ChoiceProps & {
  task: CampusTask; groups: string[][];
  field(g: number, i: number): React.ReactNode;
  illustrate(g: number): React.ReactNode;
};

function RecordSheet({ field }: CampusProps) {
  const pair = (i: number) => <span>{field(1, i)}和{field(1, i + 1)}相对。</span>;
  return <div className="bk-campus-record">
    <div>面向北，{['后面', '左面', '右面'].map((side, i) =>
      <span key={side}>{side}是{field(0, i)}{i === 2 ? '。' : '，'}</span>)}</div>
    <div>{pair(0)}{pair(2)}</div>
    <p>回到书页，在第三行记下你自己校园里的景物。</p>
  </div>;
}

function Questions(props: CampusProps) {
  const { task, ids, correction, at, select, save, edit, disabled, pencil, illustrate } = props;
  const choice = (i: number, ask: string, picture?: React.ReactNode) => {
    const id = ids[i], options = campusOptions(task, i), answer = decodeMatch(at(id), options.length);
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
  switch (task) {
    case 'facing': return <>
      <svg className="bk-campus-map" viewBox="0 0 800 340" textAnchor="middle" aria-label="校园图，上方是北">
        <CampusMap/>
      </svg>
      <div>站在操场中央，想一想自己的朝向。</div>
      {['图书馆', '体育馆'].map((name, i) => choice(i, '面朝' + name + '，哪只手指着教学楼？',
        <svg viewBox="-80 -80 160 160" aria-hidden="true"><Observer angle={i ? 3 : 1}/></svg>))}
      {choice(2, '教学楼在操场的哪一面？')}
    </>;
    case 'sunrise': return <>
      <div className="bk-campus-sun">
        {illustrate(0)}
        <div>
          <p>像小明一样面朝日出方向，认一认四个方向。</p>
          {['前面', '后面', '左面', '右面'].map((ask, i) => choice(i, ask))}
        </div>
      </div>
      <div className="bk-campus-sun">
        {illustrate(1)}
        {choice(4, '红色针尖指向哪边？')}
      </div>
    </>;
    case 'clues': return <>
      <div>看看北半球的这四幅图，想一想怎样确认方向。</div>
      <div className="bk-campus-clues">
        {clues.map(({ ask }, i) => choice(i, ask, illustrate(i)))}
      </div>
    </>;
    case 'floor': return <>
      {illustrate(0)}
      {floor.map(({ ask }, i) => choice(i, ask))}
    </>;
  }
}

export function CampusPaper(props: CampusProps) {
  switch (props.task) {
    case 'record': return <RecordSheet {...props}/>;
    case 'makeCard': case 'rotate': case 'map': return <CampusCards {...props}/>;
    case 'plan': return <CampusPlan {...props}/>;
    case 'facing': case 'sunrise': case 'clues': case 'floor': return <Questions {...props}/>;
    case 'host': case 'research': return null;
  }
}
