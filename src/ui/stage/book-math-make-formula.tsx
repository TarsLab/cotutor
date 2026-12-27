/** 逐张取牌，算式保持孩子输入的顺序。选过的牌收起，退格时放回，演示另外显示组合过程。 */
import type {BookInk} from '../../schema/index.ts';
import {formulaInk,formulaKeysMark,formulaPalette,formulaSample,type MakeFormula} from '../../schema/book-math-make-formula.ts';
import './book-math-make-formula.css';

export function MakeFormulaPicture({tool,step,fraction}:{tool:MakeFormula;step:number;fraction:number}){
  const sample=formulaSample(tool)!,n=step+Number(fraction>=.5);
  return <g fontSize="47" fill="#21394c" textAnchor="middle">
    {[sample.left,sample.right].map((s,i)=>{
      const x=i?598:202;
      return <g key={i}>
        <rect x={x-144} y="38" width="288" height="116" rx="20" fill={i?'#e3f4ef':'#ebf0ff'}/>
        <text x={x} y="113">{i<n?s:tool.ops?i?'●':'○':s[0]+'　'+s[2]}</text>
        {n>=2&&<path d={'M'+x+' 157L'+(i?508:292)+' 202'} stroke="#6e979a" strokeWidth="4"/>}
      </g>;
    })}
    <text x="400" y="263" fill="#076b60">{n>=3?sample.line+'＝'+(tool.target??'◇'):tool.target?'凑成 '+tool.target:'○'+tool.ops![2]+'●＝◇'}</text>
  </g>;
}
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
