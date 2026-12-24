/**
 * 分类与整理的独立答卷。读图题仍看原书插图，填表逐行留空，印好的表头不作为答格。
 * 画圈和点涂随题保存，只有手写位置交给识图。
 */
import { differences, vegetableNames, votes } from '../../schema/book-sorting-material.ts';
import type { SortingTask } from '../../schema/book-sorting-tasks.ts';
import type { ChoiceProps } from './book-sharing-choice.tsx';
import { ButtonBox, Leaves, Pairs, Vehicles } from './book-sorting-choice.tsx';
import './book-sorting-paper.css';

type Crop = [string, number, number, number, number];
const pictures: Partial<Record<SortingTask, Crop>> = {
  balloons: ['一束气球', 307, 213, 726, 400],
  leaves: ['四种形状的树叶', 149, 345, 490, 518],
  vegetables: ['摊开的蔬菜', 233, 582, 731, 815],
  people: ['一起做游戏的人', 65, 107, 897, 321],
  clothes: ['衣柜里的衣服', 147, 159, 655, 365],
  animals: ['动物', 150, 538, 908, 704],
  cards: ['水果卡片', 211, 598, 707, 735],
  signs: ['道路交通标志', 150, 92, 681, 239],
  shapes: ['各种图形', 157, 139, 854, 378],
};

export function sortingPicture(task: SortingTask, group: number) {
  if (!group) return pictures[task];
}

export type SortingProps = ChoiceProps & {
  task: SortingTask; groups: string[][];
  field(group: number, i: number): React.ReactNode;
  illustrate(group: number): React.ReactNode;
};

type Row = React.ReactNode[];
function Table({ upper, lower }: { upper: Row; lower: Row }) {
  const size = upper.length;
  return <div className="bk-times-table bk-sort-table" style={{ gridTemplateColumns: 'repeat(' + size + ', minmax(0,1fr))' }}>
    {[...upper, ...lower].map((item, i) => <span key={i} data-title={i % size === 0}>{item}</span>)}
  </div>;
}

function Records({ task, groups, field }: SortingProps) {
  const row = (g: number) => groups[g].map((_, i) => field(g, i));
  const totals = (title: string, labels: string[], name = '个数') =>
    <Table upper={[title, ...labels]} lower={[name, ...row(0)]}/>;
  const categories = (title: string, name: string, g = 0) => {
    const cells = row(g), n = cells.length / 2;
    return <Table upper={[title, ...cells.slice(0, n)]} lower={[name, ...cells.slice(n)]}/>;
  };
  // 两行的第一列也是孩子自己写的表头。
  const blank = (g = 0) => {
    const cells = row(g), n = cells.length / 2;
    return <Table upper={cells.slice(0, n)} lower={cells.slice(n)}/>;
  };
  switch (task) {
    case 'balloons': return <>
      <div>按颜色分一分，记下每种气球的个数。</div>
      {totals('颜色', ['红色', '黄色', '蓝色'])}
    </>;
    case 'vegetables': return <>
      {totals('种类', vegetableNames, '数量')}
      <div>哪种蔬菜最多？哪种最少？</div>
    </>;
    case 'people': return <>
      <div>按大人和孩子分，书上这样记录。</div>
      <Table upper={['类别', '大人', '孩子']} lower={['人数', '8', '6']}/>
      <div>按性别分，填一填。</div>
      {totals('性别', ['男', '女'], '人数')}
      <div>还可以怎样分成两组？记下你的分法。</div>
      {categories('类别', '人数', 1)}
      <div>对比分组结果，你发现了什么？</div>
    </>;
    case 'clothes': case 'animals': return <>
      {categories('类别', '数量')}
      {task === 'animals' && <div>根据分类的结果，你能提出什么数学问题？</div>}
    </>;
    case 'cards': return <>
      <div>先按卡片形状分类。</div>
      {categories('形状', '个数')}
      <div>还可以继续分吗？怎样分？</div>
    </>;
    case 'votes': return <>
      <div>每个涂色的圈代表 1 名同学。</div>
      <div className="bk-sort-votes">
        {votes.map(([name, n]) => <div key={name}>
          <svg viewBox="0 0 24 200" aria-label={name}>
            {Array.from({ length: 8 }, (_, i) => <rect key={i} x="2" y={177 - i * 25} width="20" height="20"
              rx="10" fill={i < n ? '#f9c9a8' : '#ffffff'} stroke="#866252"/>)}
          </svg>
          {name}
        </div>)}
      </div>
      {totals('动物', votes.map(([name]) => name), '人数')}
      <div>最喜欢哪种动物的人数最多？你还能提出什么数学问题？</div>
    </>;
    case 'signs': return <>
      <div>先按形状分。</div>
      {totals('形状', ['长方形', '三角形', '圆形'])}
      <div>还可以怎样分？再填一张表。</div>
      {blank(1)}
      <div>你还能提出什么数学问题？</div>
    </>;
    case 'differences': return <>
      <div className="bk-sort-expressions">
        {differences.map(([a, b]) => <span key={a + '-' + b} data-piece="">{a} − {b}</span>)}
      </div>
      {blank()}
      <div>上面的分类结果还可以继续分吗？</div>
    </>;
    case 'shapes': return <>
      {blank()}
      <div>还可以继续分吗？根据第二次分类的结果，提出一个数学问题。</div>
    </>;
  }
}

export function SortingPaper(props: SortingProps) {
  const { task, illustrate } = props;
  return <div className="bk-sort-paper">
    {task === 'buttons' ? <ButtonBox {...props}/> : task === 'pairs' ? <Pairs {...props}/>
      : task === 'vehicles' ? <Vehicles {...props}/> : task === 'leaves' ? <Leaves {...props}/> : <>
        {illustrate(0)}
        <Records {...props}/>
      </>}
  </div>;
}
