/** 分界按真实比例画，小段的标注移到下方。自己做时数值可用按钮微调，移动分界不会替孩子算出积。 */
import {splitWork,factorInk,factorCutMark,type SplitProduct} from '../../schema/book-math-split-product.ts';
import type {Point} from '../../schema/book-lesson-story.ts';

function Strip({ratio}:{ratio:number}){
  return <g>
    <rect x="90" y="66" width="620" height="55" rx="8" fill="#f1c478"/>
    <rect x="90" y="66" width={620*ratio} height="55" rx="4" fill="#93d4c5"/>
    <path d={'M'+(90+620*ratio)+' 55v76'} stroke="#174159" strokeWidth="4"/>
  </g>;
}
export function SplitProductPicture({tool,step,fraction}:{tool:SplitProduct;step:number;fraction:number}){
  const n=step+fraction,{factor,cut,rest,first,second}=splitWork(tool);
  return <g textAnchor="middle" fill="#203b54" fontSize="34">
    <text x="400" y="45">{factor(n<1.5?tool.whole:'('+cut+'+'+rest+')')}</text>
    {n<1.5?<rect x="90" y="66" width="620" height="55" rx="8" fill="#c2e1eb"/>:<Strip ratio={cut/tool.whole}/>}
    {n>=1.5&&[cut,rest].map((value,i)=>{
      const x=214+372*i,origin=90+620*(i?(cut+tool.whole)/2:cut/2)/tool.whole;
      return <g key={i} fill={i?'#894506':'#03625a'}>
        <path d={'M'+origin+' 122L'+x+' 169'} fill="none" stroke="currentColor" color={i?'#ab6111':'#087567'} strokeWidth="3"/>
        <text x={x} y="210">{n<2.5+i?value:factor(value)}</text>
      </g>;
    })}
    {n>=3.5&&<text x="400" y="208">＋</text>}
    {n>=4&&<text x="400" y="296">{first} ＋ {second}</text>}
  </g>;
}
export function SplitProductLab({tool,ink,id,onChange,disabled}:{
  tool:SplitProduct;ink:Point[][];id:string;onChange(ink:Point[][]):void;disabled:boolean
}){
  const {whole}=tool,selected=factorCutMark(tool,ink);
  const value=selected?Number(selected):Math.floor(whole/2);
  const {factor,rest}=splitWork(tool,value);
  const set=(k:number)=>{if(!disabled&&k>0&&k<whole&&String(k)!==selected)onChange(factorInk(k));};
  return <div style={{width:'min(100%,580px)',textAlign:'center'}} data-paper-cell={id}>
    <div aria-live="polite">{whole} ＝ {value} ＋ {rest}</div>
    <svg viewBox="82 45 636 96" width="100%" aria-hidden="true"><Strip ratio={value/whole}/></svg>
    <div data-paper-nav>
      <input type="range" aria-label="左段的数" min="1" max={whole-1} value={value} disabled={disabled}
        style={{width:'95%',height:44,accentColor:'#147569',touchAction:'pan-y'}}
        onChange={e=>set(e.currentTarget.valueAsNumber)}/>
      <div className="bk-math-options">
        <button type="button" aria-label="左段少一" disabled={disabled||value<=1} onClick={()=>set(value-1)}>−1</button>
        <button type="button" aria-label="左段多一" disabled={disabled||value>=whole-1} onClick={()=>set(value+1)}>＋1</button>
        {selected?<button type="button" disabled={disabled} onClick={()=>onChange([])}>重来</button>:
          <button type="button" disabled={disabled} onClick={()=>set(value)}>用这组数</button>}
      </div>
    </div>
    {selected?<div style={{overflowWrap:'anywhere'}}>{factor(value)} ＋ {factor(rest)}</div>:<small>拖动分界，或用这组数</small>}
  </div>;
}
