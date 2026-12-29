/** 竖式正文只画给出的数字和孩子写过的方框。跟学每次点一列，同时说明这一列用了右侧的进位还是退位。 */
import {useState} from 'react';
import {puzzleSlots} from '../../../schema/legacy-math/division-puzzle.ts';
import {decimalPuzzleWork,digitX,digitY,puzzlePlace,type DecimalPuzzle} from '../../../schema/legacy-math/decimal-puzzle.ts';
import {decimalInk,decimalKeysMark} from '../../../schema/legacy-math/decimal-keys.ts';
import type {Point} from '../../../schema/book-lesson-story.ts';

export const DecimalPuzzlePicture = { decimalPuzzleWork, digitX, digitY, puzzlePlace };

export function DecimalPuzzleLab({tool,ids,at,change,disabled}:{
  tool:DecimalPuzzle;ids:string[];at(id:string):Point[][];change(id:string,ink:Point[][]):void;disabled:boolean;
}){
  const [active,set]=useState<string>();
  const slots=puzzleSlots(tool);
  return <div style={{width:'100%',maxWidth:350,textAlign:'center'}}>
    {tool.rows.map((s,row)=><div key={row} style={{display:'grid',alignItems:'center',fontSize:24,
      gridTemplateColumns:'0.62fr repeat(3,1fr) 0.24fr 1fr 1fr',padding:'5px 0',borderTop:row===2?'2px solid #26455d':''}}>
      <span>{row===1?tool.sign:''}</span>
      {[...s].map((digit,col)=>{
        const id=ids[slots.findIndex(f=>f.row===row&&f.col===col)];
        const value=id?decimalKeysMark('原样',at(id)):undefined;
        return <div key={col} style={{gridColumn:col+2+Number(col>2),gridRow:1}}>
          {digit==='□'?<button type="button" data-paper-cell={id} disabled={disabled}
            aria-label={'第'+(row+1)+'行'+puzzlePlace[col]+(value??'待填')} aria-pressed={active===id}
            style={{display:'block',width:'94%',padding:0,margin:'0 auto',minHeight:45,fontSize:24,color:'#164e7a',
              border:active===id?'2px solid #147761':'1px solid #c59f4e',background:active===id?'#dbf5ed':'#fff9e7',borderRadius:6}}
            onClick={()=>set(id===active?undefined:id)}>{value??'　'}</button>:digit==='·'?'':digit}
        </div>;
      })}
      <span style={{gridColumn:5,gridRow:1}}>.</span>
    </div>)}
    {active&&!disabled&&<div className="bk-math-options" data-paper-nav
      style={{display:'grid',gridTemplateColumns:'repeat(5,minmax(0,1fr))',gap:3,marginTop:8}}>
      {[...'1234567890'].map(k=><button key={k} type="button" style={{minWidth:0,minHeight:44,padding:0}}
        onClick={()=>{change(active,decimalInk('原样',k));set(undefined)}}>{k}</button>)}
      <button type="button" style={{gridColumn:'span 3'}} onClick={()=>{change(active,[]);set(undefined)}}>清除这一格</button>
      <button type="button" style={{gridColumn:'span 2'}} onClick={()=>set(undefined)}>收起</button>
    </div>}
  </div>;
}
