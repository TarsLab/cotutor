/**
 * 价签题的独立答卷。按题稿顺序出题，依格位连接原笔，只显示已知条件。
 * 同名商品用单价区分。自编问题的示范商品和购买量不印在纸上。
 */
import { Fragment } from 'react';
import { mappedQuestions } from '../../schema/book-question-rows.ts';
import { exchangeCost, shopNumber } from '../../schema/book-shop.ts';
import type { ShopSheet, FixedPurchase } from '../../schema/book-shop-source.ts';
import type { BookInk } from '../../schema/index.ts';
import type { OpenAnswers } from '../../schema/book-squares.ts';
import { Pose } from './book-reasoning-paper.tsx';

type Props = {
  shop: ShopSheet; plan: { fields: number[][] }; groups: string[][]; disabled: boolean;
  field(group: number, i: number): React.ReactNode;
  at(id: string): BookInk['ink']; change(id: string, ink: BookInk['ink']): void;
  openAnswer?: OpenAnswers[string];
};

function wording(m: ShopSheet, q: FixedPurchase) {
  const [money] = m.money;
  const item = (i: number) => {
    const { name, price } = m.items[i];
    return m.items.some((t, j) => j !== i && t.name === name) ? price + ' ' + money + '的' + name : name;
  };
  if (q.kind === 'mix') {
    const mix = q.items.map(i => '1 ' + m.items[i].units[0] + item(i)).join('和 ');
    return ['买 ' + mix + '，一共要花多少钱？', '要', money];
  }
  if (q.kind === 'equivalent') {
    const other = exchangeCost(m)!.equivalent!;
    return ['', '一' + other.units[0] + other.name, money];
  }
  const { name, price, units: [unit] } = m.items[q.item];
  if (q.kind === 'quantity') return ['用 ' + q.budget + ' ' + money + '可以买几' + unit + item(q.item) + '？', '可以买', unit];
  const what = q.count + ' ' + unit + item(q.item);
  if (q.equivalent) return ['买 ' + what + '的钱，刚好可以买一' + q.equivalent.units[0] + q.equivalent.name + '。', what, money];
  if (q.family) return [q.family + '家 ' + q.count + ' 个人各要 1 ' + unit + item(q.item) + '，一共要花多少钱？', '要', money];
  if (q.buyer) return [q.buyer + '要买 ' + price + ' ' + money + '一' + unit + '的' + name + '，买 ' + q.count + ' ' + unit + '一共要多少钱？', '要', money];
  return ['买 ' + what + '需要多少钱？', '要', money];
}

export function ShopPaper({ shop, plan, groups, field, at, change, disabled, openAnswer }: Props) {
  const other = exchangeCost(shop)?.equivalent;
  return <>
    <div className="bk-relation-tags">
      {shop.items.map(({ name, price }) => <span key={name + price}>{name} {price} {shop.money[0]}</span>)}
      {other && <span>{other.name} ？{shop.money[0]}</span>}
    </div>
    {mappedQuestions({ groups, fields: plan.fields }, shop.questions).map(({ question: q, index, cells }) => {
      const { group } = cells[0];
      const number = shop.questions.length === 1 ? '' : '（' + shopNumber(shop, index) + '）';
      if (q.kind === 'pose') return <Pose key={group} long {...{ group, at, change, disabled, openAnswer }}
        units={[...shop.money, ...shop.items.flatMap(t => t.units)]}
        label={number + q.prompt} ids={groups[group]} field={i => field(group, i)}/>;
      const [prompt, prefix, unit] = wording(shop, q);
      return <Fragment key={group}>
        {prompt && <div>{number}{prompt}</div>}
        <div className="bk-relation-work">
          {q.form === 'equation' && <div className="bk-relation-expr">{field(group, cells[0].column)}</div>}
          <div className="bk-reason-line"><span>{prefix}</span>{field(group, cells.at(-1)!.column)}<span>{unit}。</span></div>
        </div>
      </Fragment>;
    })}
  </>;
}
