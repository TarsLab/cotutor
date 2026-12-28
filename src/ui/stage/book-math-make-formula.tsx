/** 逐张取牌，算式保持孩子输入的顺序。选过的牌收起，退格时放回，演示另外显示组合过程。 */
import type {BookInk} from '../../schema/index.ts';
import {formulaInk,formulaKeysMark,formulaPalette,formulaSample,type MakeFormula} from '../../schema/book-math-make-formula.ts';
import './book-math-make-formula.css';

export const MakeFormulaPicture = { formulaSample };
type Ink=BookInk['ink'];
export function MakeFormulaLab({tool,id,ink,onChange,disabled}:{tool:MakeFormula;id:string;ink:Ink;disabled:boolean;onChange(ink:Ink):void}){
  const text=formulaKeysMark(tool,ink)??'',palette=formulaPalette(tool);
  const enter=(line:string)=>onChange(formulaInk(tool,line));
  return <div className="bk-make-formula" data-paper-cell={id}>
    {tool.ops&&<div>{'△'+tool.ops[0]+'□＝○　▲'+tool.ops[1]+'■＝●　○'+tool.ops[2]+'●＝◇'}</div>}
    <div className="bk-built-formula">{text||'　　 '}＝{tool.target??'◇'}</div>
    <div data-paper-nav>
      {[palette.slice(0,4),palette.slice(4,8),palette.slice(8)].map((row,i)=>
        <div key={i} className="bk-math-options">{[...row].map(c=>
          <button type="button" key={c} disabled={disabled||text.length>=15||!i&&text.includes(c)} onClick={()=>enter(text+c)}>{c}</button>)}
          {i===2&&<button type="button" disabled={disabled||!text} onClick={()=>enter(text.slice(0,-1))}>退一格</button>}
        </div>)}
    </div>
  </div>;
}
