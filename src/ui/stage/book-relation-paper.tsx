/**
 * 数量关系的独立答卷。只印原题给的条件，孩子写的算式和答句分开保存。
 * 根据算式提问只写问句，商店自拟题还要写答数，两种任务共用手写和口述入口。
 */
import type { RelationPlan } from '../../schema/book-activity.ts';
import type { BookInk } from '../../schema/index.ts';
import type { OpenAnswers } from '../../schema/book-squares.ts';
import { Pose } from './book-reasoning-paper.tsx';
import './book-relation-paper.css';

type Props = {
  plan: RelationPlan; groups: string[][]; disabled: boolean;
  field(group: number, i: number): React.ReactNode;
  illustrate(): React.ReactNode;
  at(id: string): BookInk['ink']; change(id: string, ink: BookInk['ink']): void;
  openAnswer?: OpenAnswers[string];
};

export function RelationPaper({ plan, field, illustrate, groups, at, change, disabled, openAnswer }: Props) {
  const m = plan.model;
  const pose = (group: number, label: string, units?: string[]) => <Pose {...{ group, at, change, disabled, openAnswer, label, units }}
    long ids={groups[group]} field={i => field(group, i)}/>;
  const calculation = (group: number, prefix: string, unit: string, i = 0) =>
    <div className="bk-relation-work">
      <div className="bk-relation-expr">{field(group, i)}</div>
      <div className="bk-reason-line"><span>{prefix}</span>{field(group, i + 1)}<span>{unit}。</span></div>
    </div>;
  switch (m.kind) {
    case 'compare': return <>
      {m.packs.map(([size, price], i) => <div className="bk-relation-price" key={size}>
        <span>每包 {size} {m.units[0]}{m.item}，{price} 元</span>
        <div className="bk-reason-line">{m.buy ? '买 ' + m.buy + ' ' + m.units[0] + '要' : '每' + m.units[0]}{field(0, i)}元</div>
      </div>)}
      <div className="bk-reason-line">我选每包 {field(1, 0)} {m.units[0]}的。</div>
    </>;
    case 'ask': {
      const price = m.total / m.count;
      return <>
        <div>{m.buyer}带了 {m.total} 元，正好买 {m.count} {m.unit}同样的{m.item}。</div>
        {pose(0, '（1）我的问题')}
        <div>{m.total} ÷ {m.count} = {price}（元）</div>
        {pose(1, '（2）我的问题')}
        <div>{price} × {m.more} = {price * m.more}（元）</div>
      </>;
    }
    case 'shop': {
      const [[a], [b]] = m.items;
      const units = m.items.map(([item]) => m.units[item]);
      const one = m.equivalent && '一' + m.units[m.equivalent][0] + m.equivalent;
      return <>
        <div className="bk-relation-tags">
          {m.items.map(([item, price]) => <span key={item}>{item} {price} 元</span>)}
          {m.equivalent && <span>{m.equivalent} ？元</span>}
        </div>
        <div>（1）买 {m.first} {units[0][0]}{a}需要多少钱？</div>
        {calculation(0, '要', '元')}
        {m.equivalent ? <>
          <div>（2）买 {m.second} {units[1][0]}{b}的钱，刚好可以买{one}。</div>
          {calculation(1, m.second + ' ' + units[1][0] + b, '元')}
          <div className="bk-reason-line">{one}{field(2, 0)}元。</div>
        </> : <>
          <div>（2）用 {m.second} 元可以买几{units[1][0]}{b}？</div>
          {calculation(1, '可以买', units[1][0])}
        </>}
        {pose(groups.length - 1, '（3）再提一个用' + (m.equivalent ? '乘' : '除') + '法解决的问题。', m.equivalent ? undefined : units.flat())}
      </>;
    }
    case 'divide': {
      const { item, parts, total, units: [unit] } = m, each = total / parts;
      if (m.mode === 'share') return <>
        <div>（1）一共 {total} {unit}{item}，每{m.group}分 {parts} {unit}，可以分给几{m.groupUnits[0]}？</div>
        {calculation(0, '可以分给', m.groupUnits[0])}
        <div>（2）平均分给 {each} {m.groupUnits[0]}，每{m.group}分几{unit}？</div>
        {calculation(1, '每' + m.group + '分', unit)}
      </>;
      return <>
        <div>（1）用 {total} 元买了 {parts} {unit}同样的{item}，每{unit}多少钱？</div>
        <div className="bk-relation-work">用 {field(0, 0)} 元买了 {field(0, 1)} {unit}{item}。</div>
        {calculation(0, '每' + unit, '元', 2)}
        <div>（2）一{unit}{item} {each} 元，用 {total} 元能买几{unit}{item}？</div>
        <div className="bk-relation-work">用 {field(1, 0)} 元买 {field(1, 1)} 元一{unit}的{item}。</div>
        {calculation(1, '能买', unit, 2)}
      </>;
    }
    case 'family': return <>
      {illustrate()}
      {['×', '÷', '÷'].map((op, i) => {
        const row = i ? 1 : 0, offset = i === 2 ? 3 : 0;
        return <div key={i} className="bk-lesson-equation">
          {field(row, offset)}{op}{field(row, offset + 1)}＝{field(row, offset + 2)}
        </div>;
      })}
    </>;
    case 'split': return <>
      {illustrate()}
      <div className="bk-lesson-equation bk-relation-split">
        {field(0, 0)}{field(0, 1)}{field(0, 2)}＝{field(0, 3)}<span className="bk-lesson-gap">（{field(0, 4)}）</span>
      </div>
    </>;
    case 'rules': return <>
      <div className="bk-relation-rules">
        {m.expressions.map((s, i) => <div key={i} className="bk-reason-line">{s} ＝ {field(Math.floor(i / 2), i % 2)}</div>)}
      </div>
      <div>照上面的样子，再写两组。</div>
      <div className="bk-relation-rules">
        {groups[3].map((id, i) => <div key={id} className="bk-relation-expr">{field(3, i)}</div>)}
      </div>
    </>;
    default: return null;
  }
}
