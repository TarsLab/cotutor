/** 量尺和量角器在作图时写入线段或射线，读取数字时保留原来的刻度操作。 */
import type { Row } from './types.ts';
import { ProtractorLab } from '../book-math-protractor.tsx';
import { RulerPaper } from '../book-math-ruler.tsx';
import { PerimeterLab } from '../book-math-perimeter.tsx';

export function before({ part, id, write, input }: Row) {
  const { at, disabled } = input;
  return <>
    {part.tool.kind === 'protractor' && <ProtractorLab tool={part.tool}
      id={part.blanks[0]?.kind==='ray'?id:undefined}
      disabled={disabled} ink={part.blanks[0]?.kind==='ray'?at(id):[]}
      onChange={write}/>}
    {part.tool.kind === 'perimeter' && <PerimeterLab tool={part.tool} {...{ id, disabled }}
      ink={at(id)} onChange={write}/>}
    {part.tool.kind === 'ruler' && <RulerPaper tool={part.tool} id={id}
      ink={at(id)} disabled={disabled} onChange={write}/>}
  </>;
}
