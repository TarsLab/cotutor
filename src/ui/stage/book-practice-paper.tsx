/**
 * 复习页沿用原题顺序、图片与答格。生活题的口述与手写、相配的口诀与得数
 * 分别保存，一次提交时让老师看到完整答卷。连线可以从任一端开始。
 */
import type { PracticePlan } from '../../schema/book-activity.ts';
import type { OpenAnswers } from '../../schema/book-squares.ts';
import { itemRows } from '../../schema/book-exercise-slots.ts';
import { matchGroup, matchPaper } from '../../schema/book-practice-lines.ts';
import { practiceOrder } from '../../schema/book-practice-tables.ts';
import { num } from '../../schema/book-lesson-story.ts';
import { comparisonLabel, decodeMatch, encodeMatch, poultryStem } from '../../schema/book-practice.ts';
import type { PracticeMaterial } from '../../schema/book-practice-source.ts';
import { MeasurePaper } from './book-measure-paper.tsx';
import { type LotusProps, PaperCrop, usePaperPairs } from './lesson-paper-tools.tsx';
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

function MatchFacts({ plan, field, groups, at, onSave, pencil, blocked, edit, correction }:
  Props & { plan: Extract<PracticePlan, { task: 'matchFacts' }> }) {
  const { material } = plan, layout = matchPaper(material);
  const { expressions, rhymes } = material;
  const ids = expressions.map((_, i) => groups[matchGroup(plan, i)][1]);
  const pairs = usePaperPairs({ layout, ids, pencil, blocked, edit,
    target(i) {
      const n = decodeMatch(at(ids[i]), rhymes.length);
      if (n >= 0) return n;
    },
    save: (i, n) => onSave(ids[i], n === undefined ? [] : encodeMatch(n, rhymes.length)),
  });
  return <div className="bk-match-facts" role="group" aria-label="把算式和口诀连起来" {...pairs.handlers}
    style={{ minHeight: layout.rows * 62 }}>
    {expressions.map((expression, i) => <div key={ids[i]} className="bk-match-expression"
      style={layout.style(i)} data-focus={ids[i] === correction}>
      <button type="button" disabled={blocked} data-cell={ids[i]} data-expression={i}
        aria-label={'连接算式' + expression} {...pairs.button(i)}>{expression}＝</button>
      {field(matchGroup(plan, i), 0)}
    </div>)}
    {rhymes.map((text, i) => <button type="button" key={text} className="bk-match-rhyme" disabled={blocked}
      data-rhyme={i} style={layout.style(i + ids.length)} {...pairs.button(i + ids.length)}>{text}</button>)}
    {pairs.lines}
  </div>;
}

function sachets({ rows, cols, strings, perString, words }: PracticeMaterial['sachets']) {
  const total = rows * cols, { item, unit, group, action } = words;
  const all = total + ' ' + unit + item;
  return [
    ['每行有 ' + cols + ' ' + unit + item + '，有 ' + rows + ' 行，一共有', unit],
    [all + '，平均' + action + '成 ' + strings + ' ' + group + '，每' + group, unit],
    [all + '，每 ' + perString + ' ' + unit + action + '一' + group + '，可以' + action + '成', group],
  ];
}

// 两列共用原图的房号，换住户后依然可以对照着说方向。
const roomNumber = (i: number) => String.fromCodePoint(0x2460 + i);
const columns = (n: number) => ({ gridTemplateColumns: '22% repeat(' + n + ',minmax(0,1fr))' });

export function PracticePaper(props: Props) {
  const { plan, field, groups, blocked, illustrate, change, openAnswer, at, image, pencil } = props;
  const gap = (g: number, i = 0) => <span className="bk-lesson-gap">（{field(g, i)}）</span>;
  const { task, material: m } = plan;
  const pose = (instruction: string, units: string[]) => {
    const group = groups.length - 1;
    return <div className="bk-practice-life bk-paper-row">
      <div>（{group + 1}）{instruction}</div>
      <Pose long ids={groups[group]} group={group} units={units} disabled={blocked} field={i => field(group, i)}
        at={at} change={change} openAnswer={openAnswer}/>
    </div>;
  };
  switch (task) {
    case 'homes': {
      const { rooms, words: w } = m, n = rooms.length, slots = practiceOrder(plan), center = m.center + w.suffix;
      return <>
        <div>每{w.unit}{w.room}{w.action}一{w.each}{w.resident}。在{w.room}里写名字，再按{w.room}号填方向。</div>
        <div className="bk-room-task">
          <div className="bk-room-map">
            <PaperCrop {...image} box={m.box} label={center + '和' + num(n) + w.unit + '空' + w.room}/>
            {rooms.map(({ at: [x, y] }, i) => <div key={i} style={{ left: x + '%', top: y + '%' }}>
              <span>{roomNumber(i)}</span>{field(0, slots[i])}
            </div>)}
          </div>
          <div className="bk-room-sentences">
            {rooms.map((_, i) => <div key={i}>
              <span>{roomNumber(i)}</span>号{w.room}在{center}的{gap(1, slots[n + i] - n)}面。
            </div>)}
          </div>
        </div>
      </>;
    }
    case 'cars': {
      const { kinds, words: w, headings } = m, n = kinds.length, slots = practiceOrder(plan);
      const row = slots.slice(n).map(i => <div key={i}>{field(1, i - n)}</div>);
      return <div className="bk-car-task">
        {illustrate()}
        <div>（1）按不同的{w.kind}分一分，填写下表。</div>
        <div className="bk-practice-chart bk-car-types" style={columns(n)}>
          <div data-title>{w.category}</div>
          {kinds.map(({ box, label }) => <div key={label}>
            <PaperCrop {...image} box={box} label={label}/>
          </div>)}
          <div data-title>{w.quantity}</div>
          {slots.slice(0, n).map(i => <div key={i}>{field(0, i)}</div>)}
        </div>
        <div>（2）如果分成{headings.length === 3 ? '两' : num(headings.length - 1)}类，可以怎样分？</div>
        <div className="bk-practice-chart" style={columns(headings.length - 1)}>
          {row.slice(0, headings.length)}
          <div data-title>{w.quantity}</div>{row.slice(headings.length)}
        </div>
      </div>;
    }
    case 'poultry': return <>
      <div className="bk-flock-given">{poultryStem(m)}</div>
      {m.words.animals.map((animal, g) => <div className="bk-flock-question bk-paper-row" key={animal}>
        <div>（{g + 1}）{m.owner}家养了多少{m.words.unit}{animal}？</div>
        <div>{field(g, 0)}<span>答：{m.owner}家养了{field(g, 1)}{m.words.unit}{animal}。</span></div>
      </div>)}
      {pose('请提出其他数学问题并解答。', [m.words.unit, ...m.words.groups])}
    </>;
    case 'factsLife': return <>
      {itemRows(plan).slice(0, -1).map((row, g) => <div className="bk-practice-facts bk-paper-row" key={g}>
        <div>（{g + 1}）{m.instructions[g]}</div>
        <div>{row.map(({ cell, item, column }) => <div key={cell} data-wide={/[+-]/.test(m.expressions[item])}>
          <span>{m.expressions[item].replace('-', '−')} ＝</span>{field(g, column)}
        </div>)}</div>
      </div>)}
      {pose(m.instructions.at(-1)!, [m.words.unit, m.words.group])}
    </>;
    case 'classify': {
      const n = m.words.first.bins.length;
      return <>
        <div>（1）自己定一个标准，把下面的{m.words.item}分成{n === 2 ? '两' : num(n)}类。</div>
        {illustrate()}
        <div className="bk-practice-chart" style={columns(n)}>{practiceOrder(plan).map((slot, i) =>
          <div key={slot} data-title={i % (n + 1) === 0 || undefined}>{field(0, slot)}</div>)}</div>
        <div>（2）上面的分类结果还可以继续分吗？和同学交流一下。</div>
      </>;
    }
    case 'sachets': return <>
      <div className="bk-practice-sachets">
        {illustrate()}<PaperCrop {...image} box={m.strand} label={'一' + m.words.group + m.words.item}/>
      </div>
      {sachets(m).map(([text, unit], g) => <div key={g} className="bk-practice-sum bk-paper-row">
        <div>（{g + 1}）{text}<span className="bk-lesson-gap">（{field(g, 0)}）{unit}。</span></div>
        <div className="bk-lesson-equation">{field(g, 1)}{field(g, 2)}{field(g, 3)}＝{field(g, 4)}</div>
      </div>)}
    </>;
    case 'matchFacts': return <MatchFacts {...props} plan={plan} key={String(pencil.erasing)}/>;
    case 'symbols':
    case 'mixed': {
      return <>{itemRows(plan).map((row, g) => <div key={g} style={{ '--items': row.length } as React.CSSProperties}
        className={'bk-lesson-facts bk-practice-' + task}>
        {row.map(({ cell: id, column: j, item: i }) => {
          if (task === 'mixed') return <div key={id}>
            <span>{m.expressions[i].replace('-', '−')} ＝</span>{field(g, j)}
          </div>;
          const [left, right] = m.pairs[i];
          return <div key={id}><span>{left}</span>{field(g, j)}<span>{right}</span></div>;
        })}
      </div>)}</>;
    }
    case 'compareLengths': return <div className="bk-compare-lengths">
      {illustrate()}
      <div>
        <div>（1）{comparisonLabel(m, 0)}{gap(0)}厘米。</div>
        <div>（2）{comparisonLabel(m, 1)}{gap(1)}厘米。</div>
      </div>
    </div>;
    case 'measure': return <MeasurePaper material={m} blocked={blocked} field={i => field(plan.fields[i][0], 0)}/>;
    case 'lengthUnits': {
      const slots = itemRows(plan).flat();
      let item = 0;
      const length = (i: number) => {
        const { group, column } = slots[plan.fields[i][0]];
        return <span className="bk-length-unit">{m.scenes[i][1]}{gap(group, column)}</span>;
      };
      return <div className="bk-length-story">
        {m.words.lines.map((line, i) => <div key={i}>
          {!i && m.student}{line.split('_').map((part, j) => <span key={j}>
            {j > 0 && length(item++)}{part}
          </span>)}
        </div>)}
      </div>;
    }
  }
}
