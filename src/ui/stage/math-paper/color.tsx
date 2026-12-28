/** 涂色、定位和面积操作，按当前格收取图形笔迹。 */
import type { Row } from './types.ts';
import { DecimalTrackLab } from '../book-math-decimal-track.tsx';
import { DecimalPaintLab } from '../book-math-decimal-paint.tsx';
import { AreaRulerLab, TrapPicker } from '../book-math-area-ruler.tsx';
import { AreaPaintLab } from '../book-math-area-paint.tsx';
import { ChancePaintLab } from '../book-math-chance-paint.tsx';
import { mathSelections, toggleChoice } from '../../../schema/book-math-options.ts';

export function before({ part, id, write, input }: Row) {
  const { at, change, disabled } = input;
  return <>
    {part.tool.kind === 'decimalTrack' && <DecimalTrackLab tool={part.tool} disabled={disabled}
      id={id} ink={at(id)} onChange={write}/>}
    {part.tool.kind === 'decimalPaint' && <DecimalPaintLab tool={part.tool} disabled={disabled}
      id={id} ink={at(id)} onChange={write}/>}
    {part.tool.kind === 'areaRuler' && part.tool.identify && part.blanks[0]?.kind==='choice' &&
      <TrapPicker tool={part.tool} selected={mathSelections(at(id),part.blanks[0].choices,true)}
        pick={disabled?undefined:i=>{
          const b=part.blanks[0],cell=id;
          if(b.kind==='choice')change(cell,toggleChoice(b,at(cell),i));
        }}/>}
    {part.tool.kind === 'areaRuler' && !part.tool.identify && <AreaRulerLab tool={part.tool} {...{ disabled, id }}
      ink={at(id)} onChange={write}/>}
    {part.tool.kind === 'areaPaint' && <AreaPaintLab tool={part.tool} {...{ disabled, id }}
      ink={at(id)} onChange={write}/>}
    {part.tool.kind === 'chancePaint' && <ChancePaintLab tool={part.tool} {...{ id, disabled }}
      ink={at(id)} onChange={write}/>}
  </>;
}
