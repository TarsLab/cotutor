/**
 * 1～6 的表内乘法独立答卷。实物按原图裁出，题面和交卷图共用同一组格位。
 * 连加、乘法、口诀和答数各自落笔，保留书上已经印好的数字与运算符。
 */
import type { TimesTask } from '../../schema/book-times-tasks.ts';
import { chainExpressions, familyExpressions, mixedExpressions, priceTags, signRows } from '../../schema/book-times-material.ts';
import type { BookInk } from '../../schema/index.ts';
import type { OpenAnswers } from '../../schema/book-squares.ts';
import { Pose } from './book-reasoning-paper.tsx';
import { FactRows, ProductTable, RhymeTable } from './book-times-tables.tsx';
import './book-times-paper.css';

type Crop = [string, number, number, number, number];
const pictures: Partial<Record<TimesTask, Crop[]>> = {
  rides: [['小火车的车厢', 189, 401, 830, 484], ['过山车的座位', 210, 556, 631, 668]],
  cherries: [['樱桃', 227, 760, 754, 818]],
  cake: [['蛋糕', 156, 567, 371, 665]],
  purple: [['紫色的圆点', 147, 794, 378, 898]],
  triangles: [['四行小三角形', 159, 247, 320, 394]],
  change: [['圈里的绿珠和旁边的小珠', 174, 561, 443, 637], ['西瓜', 638, 526, 763, 646]],
  fives: [['小熊', 195, 213, 782, 321]],
  bananas: [['香蕉', 149, 797, 584, 855]],
  fours: [['汤圆', 342, 137, 650, 239]],
  objects: [['袋里的盒子', 150, 254, 425, 329], ['吊灯', 476, 254, 898, 331]],
  apples: [['第一组苹果', 225, 430, 276, 466], ['第二组苹果', 598, 427, 703, 500], ['第三组苹果', 221, 620, 374, 731], ['第四组苹果', 596, 620, 802, 766]],
  pencils: [['左边的铅笔', 224, 724, 387, 827], ['右边的铅笔', 578, 724, 742, 874]],
  peaches: [['盘里的桃子', 158, 596, 890, 664]],
  columns: [['圈好的点阵', 158, 739, 410, 916]],
  sixes: [['糖葫芦', 192, 124, 752, 222]],
  trays: [['盒里的笔', 159, 327, 417, 393], ['三摞书', 497, 324, 896, 395], ['盘中的杯子', 156, 469, 865, 532]],
  compare: [['左边的方格图', 159, 798, 330, 923], ['右边的方格图', 465, 799, 670, 899]],
  stationery: [['文具和价签', 180, 65, 437, 269]],
  paint: [['水彩笔和价签', 174, 141, 796, 212]],
  sticks: [['小棒摆的三角形', 610, 790, 908, 912]],
};
export const timesPicture = (task: TimesTask, group: number) => pictures[task]?.[group];

type Props = {
  task: TimesTask; groups: string[][]; disabled: boolean;
  field(group: number, i: number): React.ReactNode;
  illustrate(group: number): React.ReactNode;
  scratch(group: number): React.ReactNode;
  at(id: string): BookInk['ink']; change(id: string, ink: BookInk['ink']): void;
  openAnswer?: OpenAnswers[string];
};

// 连加里的各个加数和结果都留空。只给第一题印出四对小棒，另两题由孩子自己摆。
function Rods({ field }: Props) {
  return <>{['4 个 2', '3 个 4', '5 个 3'].map((label, g) => <div className="bk-times-example-row" key={label}>
    <div className="bk-times-prompt">{label}
      {!g && <svg viewBox="0 0 160 36" aria-label="小棒">
        {[0, 1, 2, 3].map(i => <g key={i} transform={'translate(' + (i * 40 + 16) + ' 1) rotate(24)'}>
          {[0, 10].map(x => <rect key={x} x={x} width="5" height="32" rx="2" fill="#a4dfb0" stroke="#296d60"/>)}
        </g>)}
      </svg>}
    </div>
    <div className="bk-times-stack">
      {g === 2 ? <div className="bk-relation-expr">{field(g, 0)}</div> : <div className="bk-lesson-equation">
        {Array.from({ length: 4 - g }, (_, i) => <span className="bk-times-pair" key={i}>
          {i > 0 && '+'}{field(g, i)}
        </span>)}＝{field(g, 4 - g)}
      </div>}
      {g === 0 ? <div className="bk-lesson-equation">{field(0, 5)}×{field(0, 6)}＝{field(0, 7)}</div>
        : <div className="bk-relation-expr">{field(g, g === 1 ? 4 : 1)}</div>}
    </div>
  </div>)}</>;
}

function Problems({ task, groups, field, illustrate, at, change, disabled, openAnswer }: Props) {
  const calculation = (g: number, prefix: string, unit: string) => <div className="bk-relation-work">
    <div className="bk-relation-expr">{field(g, 0)}</div>
    <div className="bk-reason-line">{prefix}{field(g, 1)}{unit}。</div>
  </div>;
  switch (task) {
    case 'stationery': case 'paint': case 'food': {
      const g = groups.length - 1;
      const label = task === 'food' ? '再提一个数学问题并解答。' : '再提一个用乘法解决的问题并解答。';
      return <>
        {illustrate(0)}
        <div className="bk-relation-tags">
          {priceTags[task].map(([item, price]) => <span key={price}>{item} {price} 元</span>)}
        </div>
        {task === 'paint' && <>
          <div>小丽要买 5 元一盒的水彩笔，买 4 盒一共要多少钱？</div>
          {calculation(0, '要', '元')}
        </>}
        {task === 'food' && <>
          <div>买 1 根煮玉米和 1 杯小米粥，一共要花多少钱？</div>
          {calculation(0, '要', '元')}
          <div>小明家 3 个人各要 1 杯小米粥，一共要花多少钱？</div>
          {calculation(1, '要', '元')}
        </>}
        <Pose long {...{ at, change, disabled, openAnswer, label }} group={g} ids={groups[g]} field={i => field(g, i)}/>
      </>;
    }
    case 'tiles': return <><div>小林家阳台上的地砖，每行有 6 块，每列有 4 块。</div>{calculation(0, '一共铺了', '块地砖')}</>;
    case 'forest': return <><div>“木”字的笔画是 4 画。</div>{calculation(0, '“森”字要写', '画')}{calculation(1, '“森林”两字要写', '画')}</>;
    case 'bouquets': return <><div>妈妈用了 3 束玫瑰和 4 束百合花，每束百合花有 6 朵。</div>{calculation(0, '一共用了', '束花')}{calculation(1, '用了', '朵百合花')}</>;
    case 'sticks': return <>
      {illustrate(0)}
      {calculation(0, '第 4 个图形用', '根小棒')}{calculation(1, '第 6 个图形用', '根小棒')}
    </>;
    case 'cars': return <><div>一套玩具小汽车有 5 辆，每辆 5 元。</div>{calculation(0, '1 套要', '元')}{calculation(1, '2 套要', '元')}</>;
    case 'batteries': return <>
      <div>七号电池有两种包装，一种每板 4 节，另一种每板 6 节。</div>
      <div>两种包装的电池各买 1 板，一共是多少节电池？</div>
      {calculation(0, '一共', '节')}
      <div>买 4 板 6 节装的，一共是多少节电池？</div>
      {calculation(1, '一共', '节')}
    </>;
    default: return null;
  }
}

export function TimesPaper(props: Props) {
  const { task, field, illustrate, scratch } = props;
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
      <div>小飞机上有 5 个 3 相加，3＋3＋3＋3＋3＝15。</div>
      {illustrate(0)}
      <div className="bk-times-line">小火车上有{gap(0)}个 6 相加。<span>6＋6＋6＋6＝24</span></div>
      {illustrate(1)}
      <div className="bk-times-line">过山车上有{number(1)}。<span>2＋2＋2＋2＋2＋2＋2＝14</span></div>
      <div>再写一道加数相同的加法算式。</div>{formula(2)}
    </>;
    case 'twenty': return <><div>20 个 2 相加，写成乘法算式。</div>{formula(0, 0, '乘法算式')}<div>说一说各部分分别表示什么。</div></>;
    case 'rods': return <Rods {...props}/>;
    case 'cherries': return <>{illustrate(0)}{number(0)}{formula(1, 0, '乘法算式')}</>;
    case 'cake': return <>{illustrate(0)}{number(0)}{formula(0, 2, '加法算式')}{formula(0, 3, '乘法算式')}</>;
    case 'circles': return <>{['每组画 2 个，画 3 组。', '每组画 4 个，画 5 组。'].map((label, g) =>
      <div key={label} className="bk-times-stack">{label}{scratch(g)}
        {formula(g, 0, '加法算式')}{formula(g, 1, '乘法算式')}
      </div>)}</>;
    case 'sumProduct': return <>
      <div className="bk-times-line">3 个 8 相加，和是{gap(0)}。</div>
      <div className="bk-times-line">一个乘数是 8，另一个乘数是 3，积是{gap(1)}。</div>
    </>;
    case 'purple': return <>{illustrate(0)}
      {[0, 2].map(i => <div className="bk-lesson-equation" key={i}>{field(0, i)}×{field(0, i + 1)}</div>)}
    </>;
    case 'split20': return <>
      {[5, 4].map((factor, g) => <div className="bk-times-line" key={factor}>
        <div className="bk-lesson-equation">20 ＝ {factor} × {field(g, 0)} ＝</div>
        <div className="bk-relation-expr">{field(g, 1)}</div>
      </div>)}
      <div>还能写出其他算式吗？</div>{formula(2)}
    </>;
    case 'triangles': return <>{illustrate(0)}{formula(0, 0, '乘法算式')}</>;
    case 'change': return <div className="bk-times-columns">
      <div>{illustrate(0)}<div className="bk-lesson-equation">5×6＋5＝5×{field(0, 0)}</div></div>
      <div>{illustrate(1)}<div className="bk-lesson-equation">2×4−2＝2×{field(1, 0)}</div></div>
    </div>;
    case 'one': case 'twos': case 'threes': case 'fours': case 'fives': case 'sixes':
      return <FactRows task={task} field={field} illustrate={illustrate}/>;
    case 'bananas': return <>{illustrate(0)}{multiply(0)}{rhyme(1, 0)}</>;
    case 'facts': return <div className="bk-times-columns">
      {['3 × 4', '4 × 2'].map((expression, g) => <div className="bk-times-stack" key={expression}>
        <div className="bk-lesson-equation">{expression} ＝ {field(g, 0)}</div>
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
        <div className="bk-times-apples" style={{ '--picture-size': (g + 1) * 1.6 + 'em' } as React.CSSProperties}>{illustrate(g)}</div>
        <div className="bk-times-stack">
          <div className="bk-lesson-equation">
            {g ? <>{field(g, 0)}{sign(g, 1)}{field(g, 2)}＝{field(g, 3)}</> : <>1 × 1 ＝ {field(0, 0)}</>}
          </div>
          {rhyme(g, g ? 4 : 1)}
        </div>
      </div>)}
    </div>;
    case 'reverse': case 'sixFacts': return <>
      {(task === 'reverse' ? ['二三得六', '四五二十', '一二得二'] : ['三六', '五六', '四六']).map((label, g) =>
        <div key={label} className="bk-times-example-row">
          <div className="bk-times-pair">{label}{task === 'sixFacts' && <span className="bk-times-tail">{field(g, 0)}</span>}</div>
          <div className="bk-times-stack">
            {formula(g, task === 'reverse' ? 0 : 1)}{formula(g, task === 'reverse' ? 1 : 2)}
          </div>
        </div>)}
    </>;
    case 'shapes': return <>
      <div>（1）△ ＋ △ ＋ △ ＝ 6，△ × □ ＝ 6。</div>
      <div className="bk-times-line">△ ＝ {gap(0)}，□ ＝ {gap(1)}</div>
      <div>（2）○ ＝ □ ＋ □ ＋ □ ＋ □，□ ＝ △ ＋ △。</div>
      <div className="bk-times-line">○ ＝ {gap(2)}个 △</div>
    </>;
    case 'peaches': return <>{illustrate(0)}
      <div className="bk-lesson-equation">{field(0, 0)}×{field(0, 1)}{sign(0, 2)}{field(0, 3)}＝{field(0, 4)}</div>
    </>;
    case 'columns': return <>{illustrate(0)}
      <div className="bk-lesson-equation">4 × 5 ＋ 4 ＝ {field(0, 0)}＝{field(0, 1)}×{field(0, 2)}</div>
    </>;
    case 'ants': return <>
      <div>1 只蚂蚁有 6 条腿。</div>
      {[3, 6].map((n, g) => <div key={n} className="bk-times-line">{n} 只蚂蚁有{gap(g)}条腿。</div>)}
    </>;
    case 'repeated': case 'mixed': case 'families': case 'chains': {
      const rows = task === 'mixed' ? mixedExpressions : task === 'families' ? familyExpressions
        : task === 'chains' ? chainExpressions : ['8×5', '9×4', '15×3', '2×18'];
      return <div className="bk-times-arithmetic" data-family={task === 'families'}>
        {rows.map((s, g) => <div key={s} className="bk-times-pair">{s}＝{field(g, 0)}</div>)}
      </div>;
    }
    case 'trays': case 'cats': return <>
      {(task === 'cats' ? [0] : [0, 1, 2]).map(g => <div key={g} className="bk-times-stack">
        {task === 'cats' ? <div>每只小猫钓 6 条鱼，5 只小猫钓多少条鱼？</div> : illustrate(g)}
        <div className="bk-lesson-equation bk-times-unit">
          {field(g, 0)}{sign(g, 1)}{field(g, 2)}{g === 2 && <>{sign(g, 3)}{field(g, 4)}</>}
          ＝{field(g, g === 2 ? 5 : 3)}{gap(g, g === 2 ? 6 : 4)}
        </div>
      </div>)}
      {task === 'cats' && <div>7 只小猫钓的鱼，比 40 条多还是少？</div>}
    </>;
    case 'compare': return <div className="bk-times-columns bk-times-compare">
      {['左图', '右图'].map((label, g) => <div key={label}>
        {illustrate(g)}<div className="bk-times-line">{label}有{gap(g)}个浅黄色方格。</div>
      </div>)}
    </div>;
    case 'table': return <ProductTable field={field}/>;
    case 'signs': return <div className="bk-times-arithmetic">
      {signRows.map(([a, b, c], g) => <div key={g} className="bk-times-pair">{a}{sign(g, 0)}{b} ＝ {c}</div>)}
    </div>;
    case 'frogs': return <>
      <div>1 只青蛙 1 张嘴，2 只眼睛 4 条腿。</div>
      {[2, 3].map((n, g) => <div key={n} className="bk-times-line">
        {n} 只青蛙<span className="bk-times-pair">{gap(g)}张嘴，</span>
        <span className="bk-times-pair">{gap(g, 1)}只眼睛</span><span className="bk-times-pair">{gap(g, 2)}条腿。</span>
      </div>)}
      <div>照这样说，一直说到 6 只青蛙。</div>
    </>;
    case 'rhymes': return <RhymeTable field={field}/>;
    default: return <Problems {...props}/>;
  }
}
