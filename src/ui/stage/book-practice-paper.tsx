/**
 * 复习页沿用原题顺序、图片与答格。生活题的口述与手写、相配的口诀与得数
 * 分别保存，一次提交时让老师看到完整答卷。连线可以从任一端开始。
 */
import type { PracticePlan } from '../../schema/book-activity.ts';
import type { OpenAnswers } from '../../schema/book-squares.ts';
import { decodeMatch, encodeMatch, lengthScenes, matchExpressions, matchRhymes, mixedExpressions, practiceExpressions, symbolPairs } from '../../schema/book-practice.ts';
import { MeasurePaper } from './book-measure-paper.tsx';
import { type LotusLayout, type LotusProps, PaperCrop, usePaperPairs } from './lesson-paper-tools.tsx';
import { Pose } from './book-reasoning-paper.tsx';
import './book-practice-paper.css';

type Field = (group: number, i: number) => React.ReactNode;
type Props = LotusProps & {
  plan: PracticePlan;
  groups: string[][];
  field: Field;
  illustrate(): React.ReactNode;
  change: LotusProps['onSave'];
  openAnswer?: OpenAnswers[string];
  correction?: string;
};

// 左右算式各占全宽的四分之一。口诀两侧各留出一段空白，交叉线也能单独擦掉。
const layout: Pick<LotusLayout, 'hit' | 'point'> = {
  hit(x, y) {
    const row = Math.min(4, Math.max(0, Math.floor(y * 5)));
    if (x < .31) return row;
    if (x > .69) return row + 5;
    if (x >= .35 && x <= .65) return row + 10;
  },
  point(i, other) {
    const y = (i % 5 + .5) * 200;
    if (i < 10) return [i < 5 ? 250 : 750, y];
    if (other === undefined) return [500, y];
    return [other < 5 ? 390 : 610, y + (other % 5 - 2) * 9];
  },
};

function MatchFacts({ field, groups, at, onSave, pencil, blocked, edit, correction }: Props) {
  const ids = groups.map(row => row[1]);
  const pairs = usePaperPairs({ layout, ids, pencil, blocked, edit,
    target(i) {
      const n = decodeMatch(at(ids[i]));
      if (n >= 0) return n;
    },
    save: (i, n) => onSave(ids[i], n === undefined ? [] : encodeMatch(n)),
  });
  return <div className="bk-match-facts" role="group" aria-label="把算式和口诀连起来" {...pairs.handlers}>
    {matchExpressions.map((expression, i) => <div key={ids[i]} className="bk-match-expression"
      style={{ gridRow: i % 5 + 1, gridColumn: i < 5 ? 1 : 5 }} data-focus={ids[i] === correction}>
      <button type="button" disabled={blocked} data-cell={ids[i]} data-expression={i}
        aria-label={'连接算式' + expression} {...pairs.button(i)}>{expression}＝</button>
      {field(i, 0)}
    </div>)}
    {matchRhymes.map((text, i) => <button type="button" key={text} className="bk-match-rhyme" disabled={blocked}
      data-rhyme={i} style={{ gridRow: i + 1 }} {...pairs.button(i + 10)}>{text}</button>)}
    {pairs.lines}
  </div>;
}

const tasks = [
  '计算乘法。选一题说说它的含义，再说说怎样想出积。',
  '计算除法。选一题说说它的含义，再说说怎样想出商。',
  '计算乘加和乘减，说一说先算什么。',
];
const sachets = [
  ['每行有 8 个香包，有 3 行，一共有', '个'],
  ['24 个香包，平均穿成 6 串，每串', '个'],
  ['24 个香包，每 4 个穿一串，可以穿成', '串'],
];

// 房屋画在原页裁图里。两列共用同一间房的编号，换住户后依然可以对照着说方向。
const rooms = [[50, 23.9], [50, 87.2], [19.2, 55.8], [80.6, 55.8]];
const roomNumbers = ['①', '②', '③', '④'];
const carIcons = [[373, 458], [465, 548], [556, 642], [653, 735], [744, 824]];

export function PracticePaper(props: Props) {
  const { plan, field, groups, blocked, illustrate, change, openAnswer, at, image, pencil } = props;
  const gap = (g: number, i = 0) => <span className="bk-lesson-gap">（{field(g, i)}）</span>;
  const length = (index: number) => <span className="bk-length-unit">{lengthScenes[index][1]}{gap(Math.max(0, index - 1), Number(index === 1))}</span>;
  switch (plan.task) {
    case 'homes': return <>
      <div>每间房住一只小动物。在房里写名字，再按房号填方向。</div>
      <div className="bk-room-task">
        <div className="bk-room-map">
          <PaperCrop {...image} box={[524, 57, 894, 227]} label="小鸡家和四间空房"/>
          {rooms.map(([x, y], i) => <div key={i} style={{ left: x + '%', top: y + '%' }}>
            <span>{roomNumbers[i]}</span>{field(0, i)}
          </div>)}
        </div>
        <div className="bk-room-sentences">
          {roomNumbers.map((label, i) => <div key={label}>
            <span>{label}</span>号房在小鸡家的{gap(1, i)}面。
          </div>)}
        </div>
      </div>
    </>;
    case 'cars': return <div className="bk-car-task">
      {illustrate()}
      <div>（1）按不同的车型分一分，填写下表。</div>
      <div className="bk-practice-chart bk-car-types">
        <div>汽车种类</div>
        {carIcons.map(([l, r], i) => <div key={l}>
          <PaperCrop {...image} box={[l, 485, r, 522]} label={'第 ' + (i + 1) + ' 种车'}/>
        </div>)}
        <div>辆数</div>
        {groups[0].map((id, i) => <div key={id}>{field(0, i)}</div>)}
      </div>
      <div>（2）如果分成两类，可以怎样分？</div>
      <div className="bk-practice-chart">
        <div>{field(1, 0)}</div><div>{field(1, 1)}</div><div>{field(1, 2)}</div>
        <div>辆数</div><div>{field(1, 3)}</div><div>{field(1, 4)}</div>
      </div>
    </div>;
    case 'poultry': return <>
      <div className="bk-flock-given">刘奶奶家养了两种不同的鸡，一种有 3 只，另一种有 6 只。还养了 3 种不同的鸭，每种有 6 只。</div>
      {['鸡', '鸭'].map((animal, g) => <div className="bk-flock-question bk-paper-row" key={animal}>
        <div>（{g + 1}）刘奶奶家养了多少只{animal}？</div>
        <div>{field(g, 0)}<span>答：刘奶奶家养了{field(g, 1)}只{animal}。</span></div>
      </div>)}
      <div className="bk-practice-life bk-paper-row">
        <div>（3）请提出其他数学问题并解答。</div>
        <Pose long ids={groups[2]} group={2} disabled={blocked} field={i => field(2, i)}
          at={at} change={change} openAnswer={openAnswer}/>
      </div>
    </>;
    case 'factsLife': return <>
      {tasks.map((text, g) => <div className="bk-practice-facts bk-paper-row" key={g}>
        <div>（{g + 1}）{text}</div>
        <div>{groups[g].map((cell, i) => <div key={cell}>
          <span>{practiceExpressions[[0, 4, 7][g] + i].replace('-', '−')} ＝</span>{field(g, i)}
        </div>)}</div>
      </div>)}
      <div className="bk-practice-life bk-paper-row">
        <div>（4）写一个生活中用乘法或除法解决的问题，并解答。</div>
        <Pose long ids={groups[3]} group={3} disabled={blocked} field={i => field(3, i)}
          at={at} change={change} openAnswer={openAnswer}/>
      </div>
    </>;
    case 'classify': return <>
      <div>（1）自己定一个标准，把下面的卡片分成两类。</div>
      {illustrate()}
      <div className="bk-practice-chart">{groups[0].map((id, i) => <div key={id}>{field(0, i)}</div>)}</div>
      <div>（2）上面的分类结果还可以继续分吗？和同学交流一下。</div>
    </>;
    case 'sachets': return <>
      <div className="bk-practice-sachets">
        {illustrate()}<PaperCrop {...image} box={[815, 139, 892, 376]} label="一串香包"/>
      </div>
      {sachets.map(([text, unit], g) => <div key={g} className="bk-practice-sum bk-paper-row">
        <div>（{g + 1}）{text}<span className="bk-lesson-gap">（{field(g, 0)}）{unit}。</span></div>
        <div className="bk-lesson-equation">{field(g, 1)}{field(g, 2)}{field(g, 3)}＝{field(g, 4)}</div>
      </div>)}
    </>;
    case 'matchFacts': return <MatchFacts key={String(pencil.erasing)} {...props}/>;
    case 'symbols': return <div className="bk-lesson-facts bk-practice-symbols">
      {symbolPairs.map(([left, right], i) => <div key={i}>
        <span>{left}</span>{field(Math.floor(i / 4), i % 4)}<span>{right}</span>
      </div>)}
    </div>;
    case 'mixed': return <div className="bk-lesson-facts bk-practice-mixed">
      {mixedExpressions.map((expr, i) => <div key={expr}>
        <span>{expr.replace('-', '−')} ＝</span>{field(Math.floor(i / 3), i % 3)}
      </div>)}
    </div>;
    case 'compareLengths': return <div className="bk-compare-lengths">
      {illustrate()}
      <div>
        <div>（1）小刀比铅笔短{gap(0)}厘米。</div>
        <div>（2）铅笔比小刀长{gap(1)}厘米。</div>
      </div>
    </div>;
    case 'measure': return <MeasurePaper blocked={blocked} field={field}/>;
    case 'lengthUnits': return <div className="bk-length-story">
      <div>亮亮上二年级，身高 {length(0)}{length(1)}，手掌宽 {length(2)}。</div>
      <div>他跨出一步大约 {length(3)}。今天他是光荣的升旗手，</div>
      <div>他将站在高 {length(4)} 的旗杆旁升起五星红旗。</div>
    </div>;
  }
}
