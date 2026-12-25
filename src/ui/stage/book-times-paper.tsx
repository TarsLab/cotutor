/**
 * 1～6 的表内乘法独立答卷。实物按原图裁出，题面和交卷图共用同一组格位。
 * 连加、乘法、口诀和答数各自落笔，保留书上已经印好的数字与运算符。
 */
import { itemRows } from '../../schema/book-exercise-slots.ts';
import type { TimesLessonPlan } from '../../schema/book-activity.ts';
import type { TimesMaterial } from '../../schema/book-times-source.ts';
import { addition, familyExpressions, sequence } from '../../schema/book-times-material.ts';
import { multiplicationFact } from '../../schema/book-lesson-story.ts';
import type { BookInk } from '../../schema/index.ts';
import type { OpenAnswers } from '../../schema/book-squares.ts';
import { Pose } from './book-reasoning-paper.tsx';
import { FactRows, ProductTable, RhymeTable } from './book-times-tables.tsx';
import './book-times-paper.css';

export const timesPicture = ({ material }: TimesLessonPlan, group: number) =>
  'pictures' in material ? material.pictures?.[group] : undefined;

type Props = {
  plan: TimesLessonPlan; groups: string[][]; disabled: boolean;
  field(group: number, i: number): React.ReactNode;
  illustrate(group: number): React.ReactNode;
  scratch(group: number): React.ReactNode;
  at(id: string): BookInk['ink']; change(id: string, ink: BookInk['ink']): void;
  openAnswer?: OpenAnswers[string];
};

// 小棒题的前两行每个加数各占一格，最后一行写完整算式。
function Rods({ field, rows }: Pick<Props, 'field'> & TimesMaterial['rods']) {
  return <>{rows.map(([size, n], g) => <div className="bk-times-example-row" key={g}>
    <div className="bk-times-prompt">{n} 个 {size}
      {!g && <svg viewBox="0 0 160 36" aria-label="小棒">
        {sequence(n).map(i => <g key={i} transform={'translate(' + ((i - 1) * 40 + 10) + ' 1) rotate(16)'}>
          {sequence(size).map(j => <rect key={j} x={24 * (j - 1) / size} width="4" height="32" rx="2" fill="#a4dfb0" stroke="#296d60"/>)}
        </g>)}
      </svg>}
    </div>
    <div className="bk-times-stack">
      {g === 2 ? <div className="bk-relation-expr">{field(g, 0)}</div> : <div className="bk-lesson-equation">
        {Array.from({ length: n }, (_, i) => <span className="bk-times-pair" key={i}>
          {i > 0 && '+'}{field(g, i)}
        </span>)}＝{field(g, n)}
      </div>}
      {g === 0 ? <div className="bk-lesson-equation">{field(0, 5)}×{field(0, 6)}＝{field(0, 7)}</div>
        : <div className="bk-relation-expr">{field(g, g === 1 ? 4 : 1)}</div>}
    </div>
  </div>)}</>;
}

function Problems({ plan, groups, field, illustrate, at, change, disabled, openAnswer }: Props) {
  const { task, material: m } = plan;
  const calculation = (g: number, prefix: string, unit: string) => <div className="bk-relation-work">
    <div className="bk-relation-expr">{field(g, 0)}</div>
    <div className="bk-reason-line">{prefix}{field(g, 1)}{unit}。</div>
  </div>;
  switch (task) {
    case 'stationery': case 'paint': case 'food': {
      const g = groups.length - 1, [index, n] = m.buy;
      const [name, price, unit] = m.items[index];
      const label = task === 'food' ? '再提一个数学问题并解答。' : '再提一个用乘法解决的问题并解答。';
      return <>
        {illustrate(0)}
        <div className="bk-relation-tags">
          {m.items.map(([item, price]) => <span key={price}>{item} {price} 元</span>)}
        </div>
        {task === 'paint' && <>
          <div>{m.student}要买 {price} 元一{unit}的{name}，买 {n} {unit}一共要多少钱？</div>
          {calculation(0, '要', '元')}
        </>}
        {task === 'food' && <>
          <div>买 {m.mix.map(i => '1 ' + m.items[i][2] + m.items[i][0]).join('和 ')}，一共要花多少钱？</div>
          {calculation(0, '要', '元')}
          <div>{m.student}家 {n} 个人各要 1 {unit}{name}，一共要花多少钱？</div>
          {calculation(1, '要', '元')}
        </>}
        <Pose long {...{ at, change, disabled, openAnswer, label }} group={g} ids={groups[g]} field={i => field(g, i)}/>
      </>;
    }
    case 'tiles': return <><div>{m.student}家阳台上的地砖，每行有 {m.pair[0]} 块，每列有 {m.pair[1]} 块。</div>{calculation(0, '一共铺了', '块地砖')}</>;
    case 'forest': return <><div>“{m.base}”字的笔画是 {m.strokes} 画。</div>
      {calculation(0, '“' + m.words[0][0] + '”字要写', '画')}{calculation(1, '“' + m.words.map(w => w[0]).join('') + '”两字要写', '画')}</>;
    case 'bouquets': {
      const [[a, first], [b, second]] = m.flowers;
      return <><div>妈妈用了 {first} 束{a}和 {second} 束{b}，每束{b}有 {m.each} 朵。</div>
        {calculation(0, '一共用了', '束花')}{calculation(1, '用了', '朵' + b)}</>;
    }
    case 'sticks': return <>
      {illustrate(0)}
      {calculation(0, '第 ' + m.first + ' 个图形用', '根小棒')}{calculation(1, '第 ' + m.last + ' 个图形用', '根小棒')}
    </>;
    case 'cars': return <><div>一套玩具小汽车有 {m.perSet} 辆，每辆 {m.price} 元。</div>{calculation(0, '1 套要', '元')}{calculation(1, m.sets + ' 套要', '元')}</>;
    case 'batteries': return <>
      <div>七号电池有两种包装，一种每板 {m.packs[0]} 节，另一种每板 {m.packs[1]} 节。</div>
      <div>两种包装的电池各买 1 板，一共是多少节电池？</div>
      {calculation(0, '一共', '节')}
      <div>买 {m.boards} 板 {m.packs[1]} 节装的，一共是多少节电池？</div>
      {calculation(1, '一共', '节')}
    </>;
    default: return null;
  }
}

export function TimesPaper(props: Props) {
  const { plan, field, illustrate, scratch } = props;
  const { task, material: m } = plan;
  const gap = (g: number, i = 0) => <span className="bk-lesson-gap">（{field(g, i)}）</span>;
  const sign = (g: number, i: number) => <span className="bk-times-op">{field(g, i)}</span>;
  const formula = (g: number, i = 0, label?: string) => <div className="bk-times-line">
    {label}<span className="bk-relation-expr">{field(g, i)}</span>
  </div>;
  const multiply = (g: number) => <div className="bk-lesson-equation">{field(g, 0)}×{field(g, 1)}＝{field(g, 2)}</div>;
  const number = (g: number) => <div className="bk-lesson-statement">{gap(g)}个{gap(g, 1)}相加</div>;
  const rhyme = (g: number, i: number) => <div className="bk-times-line">口诀<span className="bk-times-rhyme">{field(g, i)}</span></div>;
  switch (task) {
    case 'rides': return <>
      <div>{m.names[0]}上有 {m.rows[0][1]} 个 {m.rows[0][0]} 相加，{addition(...m.rows[0])}。</div>
      {illustrate(0)}
      <div className="bk-times-line">{m.names[1]}上有{gap(0)}个 {m.rows[1][0]} 相加。<span>{addition(...m.rows[1])}</span></div>
      {illustrate(1)}
      <div className="bk-times-line">{m.names[2]}上有{number(1)}。<span>{addition(...m.rows[2])}</span></div>
      <div>再写一道加数相同的加法算式。</div>{formula(2)}
    </>;
    case 'twenty': return <><div>{m.pair[1]} 个 {m.pair[0]} 相加，写成乘法算式。</div>{formula(0, 0, '乘法算式')}<div>说一说各部分分别表示什么。</div></>;
    case 'rods': return <Rods rows={m.rows} field={field}/>;
    case 'cherries': return <>{illustrate(0)}{number(0)}{formula(1, 0, '乘法算式')}</>;
    case 'cake': return <>{illustrate(0)}{number(0)}{formula(0, 2, '加法算式')}{formula(0, 3, '乘法算式')}</>;
    case 'circles': return <>{m.rows.map(([a, b], g) =>
      <div key={g} className="bk-times-stack">每组画 {a} 个，画 {b} 组。{scratch(g)}
        {formula(g, 0, '加法算式')}{formula(g, 1, '乘法算式')}
      </div>)}</>;
    case 'sumProduct': return <>
      <div className="bk-times-line">{m.pair[1]} 个 {m.pair[0]} 相加，和是{gap(0)}。</div>
      <div className="bk-times-line">一个乘数是 {m.pair[0]}，另一个乘数是 {m.pair[1]}，积是{gap(1)}。</div>
    </>;
    case 'purple': return <>{illustrate(0)}
      {[0, 2].map(i => <div className="bk-lesson-equation" key={i}>{field(0, i)}×{field(0, i + 1)}</div>)}
    </>;
    case 'split20': return <>
      {m.sizes.slice(0, 2).map((factor, g) => <div className="bk-times-line" key={factor}>
        <div className="bk-lesson-equation">{m.total} ＝ {factor} × {field(g, 0)} ＝</div>
        <div className="bk-relation-expr">{field(g, 1)}</div>
      </div>)}
      <div>还能写出其他算式吗？</div>{formula(2)}
    </>;
    case 'triangles': return <>{illustrate(0)}{formula(0, 0, '乘法算式')}</>;
    case 'change': return <div className="bk-times-columns">
      {m.rows.map(([a, b], g) => <div key={g}>{illustrate(g)}
        <div className="bk-lesson-equation">{a}×{b}{g ? '−' : '＋'}{a}＝{a}×{field(g, 0)}</div></div>)}
    </div>;
    case 'one': return <div className="bk-times-line">{m.factor} × {m.factor} ＝ {field(0, 0)}　
      {multiplicationFact(m.factor, m.factor).slice(0, 3)}{field(1, 0)}</div>;
    case 'twos': case 'threes': case 'fours': case 'fives': case 'sixes':
      return <FactRows task={task} material={m} field={field} illustrate={illustrate}/>;
    case 'bananas': return <>{illustrate(0)}{multiply(0)}{rhyme(1, 0)}</>;
    case 'facts': return <div className="bk-times-columns">
      {m.rows.map((p, g) => <div className="bk-times-stack" key={g}>
        <div className="bk-lesson-equation">{p.join(' × ')} ＝ {field(g, 0)}</div>
        {rhyme(g, 1)}
      </div>)}
    </div>;
    case 'objects': case 'pencils': return <div className="bk-times-columns">
      {[0, 1].map(g => <div key={g} className="bk-times-stack">
        {illustrate(g)}{task === 'objects' ? multiply(g) : formula(g)}
      </div>)}
    </div>;
    case 'apples': return <div className="bk-times-columns">
      {[0, 1, 2, 3].map(g => <div key={g} className="bk-times-stack">
        <div className="bk-times-apples" style={{ '--picture-size': m.sides[g] * 1.6 + 'em' } as React.CSSProperties}>{illustrate(g)}</div>
        <div className="bk-times-stack">
          <div className="bk-lesson-equation">
            {g ? <>{field(g, 0)}{sign(g, 1)}{field(g, 2)}＝{field(g, 3)}</> : <>{m.sides[g]} × {m.sides[g]} ＝ {field(0, 0)}</>}
          </div>
          {rhyme(g, g ? 4 : 1)}
        </div>
      </div>)}
    </div>;
    case 'reverse': case 'sixFacts': return <>
      {m.rows.map((p, g) =>
        <div key={g} className="bk-times-example-row">
          <div className="bk-times-pair">{multiplicationFact(...p).slice(0, task === 'sixFacts' ? (p[0] * p[1] < 10 ? 3 : 2) : undefined)}{task === 'sixFacts' && <span className="bk-times-tail">{field(g, 0)}</span>}</div>
          <div className="bk-times-stack">
            {formula(g, task === 'reverse' ? 0 : 1)}{formula(g, task === 'reverse' ? 1 : 2)}
          </div>
        </div>)}
    </>;
    case 'shapes': return <>
      <div>（1）{Array(m.addends).fill('△').join(' ＋ ')} ＝ {m.sum}，△ × □ ＝ {m.product}。</div>
      <div className="bk-times-line">△ ＝ {gap(0)}，□ ＝ {gap(1)}</div>
      <div>（2）○ ＝ {Array(m.squares).fill('□').join(' ＋ ')}，□ ＝ {Array(m.triangles).fill('△').join(' ＋ ')}。</div>
      <div className="bk-times-line">○ ＝ {gap(2)}个 △</div>
    </>;
    case 'peaches': return <>{illustrate(0)}
      <div className="bk-lesson-equation">{field(0, 0)}×{field(0, 1)}{sign(0, 2)}{field(0, 3)}＝{field(0, 4)}</div>
    </>;
    case 'columns': return <>{illustrate(0)}
      <div className="bk-lesson-equation">{m.pair[0]} × {m.pair[1]} ＋ {m.pair[0]} ＝ {field(0, 0)}＝{field(0, 1)}×{field(0, 2)}</div>
    </>;
    case 'ants': return <>
      <div>1 只蚂蚁有 {m.legs} 条腿。</div>
      {m.counts.map((n, g) => <div key={g} className="bk-times-line">{n} 只蚂蚁有{gap(g)}条腿。</div>)}
    </>;
    case 'repeated': case 'mixed': case 'chains': case 'signs': {
      const rows = itemRows(plan);
      // 原书每式独立成组时连续排。多格一组的练习按稿另起一行。
      const lines = rows.every(row => row.length === 1) ? [rows.flat()] : rows;
      return <>{lines.map(row => <div key={row[0].cell} className="bk-times-arithmetic">
        {row.map(({ cell, item, group, column }) => {
          if (task === 'signs') {
            const [a, b, c] = m.rows[item];
            return <div key={cell} className="bk-times-pair">{a}{sign(group, column)}{b} ＝ {c}</div>;
          }
          const text = task === 'repeated' ? m.rows[item].join('×') : m.expressions[item];
          return <div key={cell} className="bk-times-pair">{text}＝{field(group, column)}</div>;
        })}
      </div>)}</>;
    }
    case 'families': return <div className="bk-times-arithmetic" data-family="true">
      {familyExpressions(m).map((s, g) => <div key={g} className="bk-times-pair">{s}＝{field(g, 0)}</div>)}
    </div>;
    case 'trays': case 'cats': return <>
      {(task === 'cats' ? [0] : [0, 1, 2]).map(g => <div key={g} className="bk-times-stack">
        {task === 'cats' ? <div>每只小猫钓 {m.each} 条鱼，{m.count} 只小猫钓多少条鱼？</div> : illustrate(g)}
        <div className="bk-lesson-equation bk-times-unit">
          {field(g, 0)}{sign(g, 1)}{field(g, 2)}{g === 2 && <>{sign(g, 3)}{field(g, 4)}</>}
          ＝{field(g, g === 2 ? 5 : 3)}{gap(g, g === 2 ? 6 : 4)}
        </div>
      </div>)}
      {task === 'cats' && <div>{m.more} 只小猫钓的鱼，比 {m.compare} 条多还是少？</div>}
    </>;
    case 'compare': return <div className="bk-times-columns bk-times-compare">
      {['左图', '右图'].map((label, g) => <div key={label}>
        {illustrate(g)}<div className="bk-times-line">{label}有{gap(g)}个浅黄色方格。</div>
      </div>)}
    </div>;
    case 'table': return <ProductTable field={field} {...m}/>;
    case 'frogs': return <>
      <div>1 只青蛙 {m.parts.map(([label, each]) => each + ' ' + label).join('，')}。</div>
      {m.counts.map((n, g) => <div key={g} className="bk-times-line">
        {n} 只青蛙{m.parts.map(([label], i) => <span key={label} className="bk-times-pair">
          {gap(g, i)}{label}{i === m.parts.length - 1 ? '。' : '，'}
        </span>)}
      </div>)}
      <div>照这样说，一直说到 {m.end} 只青蛙。</div>
    </>;
    case 'rhymes': return <RhymeTable field={field} {...m}/>;
    default: return <Problems {...props}/>;
  }
}
