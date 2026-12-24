/**
 * 分类与整理的独立答卷。读图题仍看原书插图，填表逐行留空，印好的表头不作为答格。
 * 画圈和点涂随题保存，只有手写位置交给识图。
 */
import { byAge, counts } from '../../schema/book-sorting-material.ts';
import type { SortingData } from '../../schema/book-sorting-source.ts';
import type { ChoiceProps } from './book-sharing-choice.tsx';
import { ButtonBox, Leaves, Pairs, Vehicles } from './book-sorting-choice.tsx';
import './book-sorting-paper.css';

export type SortingProps = ChoiceProps & {
  plan: SortingData; groups: string[][];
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

function Records({ plan, groups, field }: SortingProps) {
  const { task, material: m } = plan;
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
      {totals('颜色', m.colors.map(c => c + '色'))}
    </>;
    case 'vegetables': return <>
      {totals('种类', m.names, '数量')}
      <div>哪种蔬菜最多？哪种最少？</div>
    </>;
    case 'people': return <>
      <div>按{m.ages.join('和')}分，书上这样记录。</div>
      <Table upper={['类别', ...m.ages]} lower={['人数', ...counts(m.ages, byAge(m))]}/>
      <div>按性别分，填一填。</div>
      {totals('性别', m.genders, '人数')}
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
        {m.items.map(([name, n]) => <div key={name}>
          <svg viewBox={'0 0 24 ' + m.capacity * 25} aria-label={name}>
            {Array.from({ length: m.capacity }, (_, i) => <rect key={i} x="2" y={2 + (m.capacity - i - 1) * 25} width="20" height="20"
              rx="10" fill={i < n ? '#f9c9a8' : '#ffffff'} stroke="#866252"/>)}
          </svg>
          {name}
        </div>)}
      </div>
      {totals('动物', m.items.map(([name]) => name), '人数')}
      <div>最喜欢哪种动物的人数最多？你还能提出什么数学问题？</div>
    </>;
    case 'signs': return <>
      <div>先按形状分。</div>
      {totals('形状', m.shapes)}
      <div>还可以怎样分？再填一张表。</div>
      {blank(1)}
      <div>你还能提出什么数学问题？</div>
    </>;
    case 'differences': return <>
      <div className="bk-sort-expressions">
        {m.items.map(([a, b], i) => <span key={i} data-piece="">{a} − {b}</span>)}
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
  const { plan: { task, material }, illustrate } = props;
  return <div className="bk-sort-paper">
    {task === 'buttons' ? <ButtonBox material={material} {...props}/> : task === 'pairs' ? <Pairs material={material} {...props}/>
      : task === 'vehicles' ? <Vehicles material={material} {...props}/> : task === 'leaves' ? <Leaves material={material} {...props}/> : <>
        {illustrate(0)}
        <Records {...props}/>
      </>}
  </div>;
}
