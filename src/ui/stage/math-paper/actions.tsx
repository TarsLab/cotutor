/**
 * 新旧答卷按本卷的操作题加载控件。大多写首格原笔，选路线与下方两个选项共用记录，
 * 百数表也可只供试圈。操作旁的手写、选择和键盘留给宿主按原格顺序排。
 */
import type { Row } from './types.ts';
import type { MathBlank } from '../../../schema/book-math-part.ts';
import type { ActionLayout } from '../../../schema/book-math-actions.ts';
import { actionNames, paperFeatures } from '../book-paper-features.ts';

const modules = {
  cage: () => import('../book-math-cage.tsx'),
  sumGrid: () => import('../book-math-sum-grid.tsx'),
  makeFormula: () => import('../book-math-make-formula.tsx'),
  splitProduct: () => import('../book-math-split-product.tsx'),
  rideRoutes: () => import('../book-math-ride-routes.tsx'),
  meanPile: () => import('../book-math-mean-pile.tsx'),
  patternBench: () => import('../book-math-pattern-bench.tsx'),
  hundredWindow: () => import('../book-math-hundred-window.tsx'),
  quantity: () => import('../book-math-quantity.tsx'),
  basket: () => import('../book-math-basket.tsx'),
  productCards: () => import('../book-math-product-cards.tsx'),
  digitGame: () => import('../book-math-digit-game.tsx'),
  courier: () => import('../book-math-courier.tsx'),
};
type Board<K extends ActionLayout> = Awaited<ReturnType<(typeof modules)[K]>>;
const boards = paperFeatures<ActionLayout, Board<ActionLayout>>(modules, actionNames);
export const { ready, preload } = boards;

function loaded<K extends ActionLayout>(kind: K) {
  return boards.loaded.get(kind) as Board<K>;
}

export function before({ part, id, ids, write, input }: Row) {
  const { tool, answer } = part;
  const [layout] = actionNames(part);
  if (layout !== tool.kind || answer && answer.views[0].bind.length !== ids.length)
    throw Error('操作布局与原格不符');
  const { at, change, disabled } = input;
  if (tool.kind === 'rideRoutes') {
    const { RideRoutesLab } = loaded(tool.kind);
    return <RideRoutesLab {...{ tool, ids, at, change, disabled }}/>;
  }
  const props = { id, ink: at(id), disabled, onChange: write };
  switch (tool.kind) {
    case 'cage': {
      const { CageLab } = loaded(tool.kind);
      return <CageLab tool={tool} {...props}/>;
    }
    case 'sumGrid': {
      const { SumGridLab } = loaded(tool.kind);
      return <SumGridLab tool={tool} {...props}/>;
    }
    case 'makeFormula': {
      const { MakeFormulaLab } = loaded(tool.kind);
      return <MakeFormulaLab tool={tool} {...props}/>;
    }
    case 'splitProduct': {
      const { SplitProductLab } = loaded(tool.kind);
      return <SplitProductLab tool={tool} {...props}/>;
    }
    case 'meanPile': {
      const { MeanPileLab } = loaded(tool.kind);
      return <MeanPileLab tool={tool} {...props}/>;
    }
    case 'patternBench': {
      const { PatternBenchLab } = loaded(tool.kind);
      return <PatternBenchLab tool={tool} {...props}/>;
    }
    case 'hundredWindow': {
      const { HundredWindowLab } = loaded(tool.kind);
      return <HundredWindowLab tool={tool} {...props}/>;
    }
    case 'quantity': {
      const { QuantityLab } = loaded(tool.kind);
      return <QuantityLab tool={tool} {...props}/>;
    }
    case 'basket': {
      const { BasketLab } = loaded(tool.kind);
      return <BasketLab tool={tool} {...props}/>;
    }
    case 'productCards': {
      const { ProductCardsLab } = loaded(tool.kind);
      return <ProductCardsLab tool={tool} {...props}/>;
    }
    case 'digitGame': {
      const { DigitGameLab } = loaded(tool.kind);
      return <DigitGameLab {...props}/>;
    }
    case 'courier': {
      const { CourierLab } = loaded(tool.kind);
      return <CourierLab tool={tool} {...props}/>;
    }
  }
}

export function cell(_row: Row, _index: number, blank: MathBlank) {
  switch (blank.kind) {
    case 'legPairs': case 'sumGroups': case 'formulaKeys': case 'factorCut': case 'pourMoves':
    case 'patternTiles': case 'windowNumbers': case 'terms': case 'baskets': case 'cardMaximum':
    case 'deal': case 'commands': return null;
  }
}
