/** 数的操作和指令记录。每步由原卷保存，可用于整行核对。 */
import type { Row } from './types.ts';
import { CageLab } from '../book-math-cage.tsx';
import { SumGridLab } from '../book-math-sum-grid.tsx';
import { MakeFormulaLab } from '../book-math-make-formula.tsx';
import { SplitProductLab } from '../book-math-split-product.tsx';
import { RideRoutesLab } from '../book-math-ride-routes.tsx';
import { MeanPileLab } from '../book-math-mean-pile.tsx';
import { PatternBenchLab } from '../book-math-pattern-bench.tsx';
import { HundredWindowLab } from '../book-math-hundred-window.tsx';
import { QuantityLab } from '../book-math-quantity.tsx';
import { BasketLab } from '../book-math-basket.tsx';
import { ProductCardsLab } from '../book-math-product-cards.tsx';
import { DigitGameLab } from '../book-math-digit-game.tsx';
import { CourierLab } from '../book-math-courier.tsx';

export function before({ part, id, ids, write, input }: Row) {
  const { at, change, disabled } = input;
  return <>
    {part.tool.kind === 'cage' && <CageLab tool={part.tool} id={id} ink={at(id)}
      disabled={disabled} onChange={write}/>}
    {part.tool.kind === 'sumGrid' && <SumGridLab tool={part.tool} disabled={disabled}
      id={id} ink={at(id)} onChange={write}/>}
    {part.tool.kind === 'makeFormula' && <MakeFormulaLab tool={part.tool} disabled={disabled}
      id={id} ink={at(id)} onChange={write}/>}
    {part.tool.kind === 'splitProduct' && <SplitProductLab tool={part.tool} disabled={disabled}
      id={id} ink={at(id)} onChange={write}/>}
    {part.tool.kind === 'rideRoutes' && <RideRoutesLab tool={part.tool} disabled={disabled}
      ids={ids} at={at} change={change}/>}
    {part.tool.kind === 'meanPile' && part.tool.mode==='分一分' && <MeanPileLab tool={part.tool} disabled={disabled}
      id={id} ink={at(id)} onChange={write}/>}
    {part.tool.kind === 'patternBench' && <PatternBenchLab tool={part.tool} disabled={disabled}
      id={id} ink={at(id)} onChange={write}/>}
    {part.tool.kind === 'hundredWindow' && <HundredWindowLab id={id} tool={part.tool} disabled={disabled}
      ink={at(id)} onChange={write}/>}
    {part.tool.kind === 'quantity' && <QuantityLab tool={part.tool} id={id}
      disabled={disabled} ink={at(id)} onChange={write}/>}
    {part.tool.kind === 'basket' && <BasketLab tool={part.tool} id={id}
      disabled={disabled} ink={at(id)} onChange={write}/>}
    {part.tool.kind === 'productCards' && <ProductCardsLab tool={part.tool} id={id}
      disabled={disabled} ink={at(id)} onChange={write}/>}
    {part.tool.kind === 'digitGame' && <DigitGameLab id={id}
      disabled={disabled} ink={at(id)} onChange={write}/> }
    {part.tool.kind === 'courier' && <CourierLab tool={part.tool} id={id}
      disabled={disabled} ink={at(id)} onChange={write}/> }
  </>;
}
