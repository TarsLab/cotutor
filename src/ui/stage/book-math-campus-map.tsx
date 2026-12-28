/** 按题目切换校园、建筑物局部和楼层。作答时只标孩子选的位置，编号只在带标记的那张图出现。 */
import {campusData,pins,type CampusMap} from '../../schema/book-math-campus-map.ts';
import {mathChoice,type MathBlank} from '../../schema/book-math-options.ts';
import type {BookInk} from '../../schema/index.ts';
import type {Point} from '../../schema/book-lesson-story.ts';
const ink='#174950',green='#087568',hot='#a9421c';
function label([x,y]:Point,s:string,size=29,fill=ink){
  return <text x={x} y={y+size*.35} fontSize={size} textAnchor="middle" fontWeight={600} fill={fill}>{s}</text>;
}
export function NorthArrow(){
  return <g>{label([704,26],'北',26,hot)}
    <path d="M704 44l-13 28 13-7 13 7Z" fill={hot}/>
    <path d="M704 45v45" stroke={hot} strokeWidth="4"/>
  </g>;
}
function Campus({tool,level,selected,pick}:{tool:CampusMap;level:number;selected?:number;pick?(n:number):void}){
  const {points,names,base}=campusData(tool);
  const rooms=tool.mode==='教室',local=tool.mode==='角落',number=tool.mode==='读图标';
  return <g>
    <rect x="72" y="10" width="659" height="318" rx="17" fill="#f5f9f0" stroke="#88a89c" strokeWidth="3"/>
    <NorthArrow/>
    {rooms&&<>
      {label([395,59],'教学楼二层',34)}
      {label([101,177],'西')}{label([682,177],'东')}
      {label([395,288],'走廊',27)}
    </>}
    {local&&<>
      <rect x="210" y="74" width="380" height="192" fill="#cbebdf" stroke={green} strokeWidth="4"/>
      {label([400,170],tool.site!,40)}
    </>}
    {points.map((p,i)=>{
      const [x,y]=p;
      const [w,h]=local?[92,72]:rooms?[121,137]:i===8?[144,148]:i===6||i===2?[123,110]:i===9?[106,69]:[142,57];
      const active=selected===i;
      return <g key={i} style={{cursor:pick?'pointer':undefined}} onClick={()=>pick?.(i)}>
        {local?<circle cx={x} cy={y} r="24" stroke={green} strokeWidth="3" fill={active?green:'#fff'}/>:
          <rect x={x-w/2} y={y-h/2} width={w} height={h} rx={i===8?58:8} stroke={active?green:ink}
            strokeWidth={active?5:2.3} fill={active?'#94e6cf':i===8?'#facabb':i===9?'#ffe5a5':'#d6eade'}/>}
        {i===8&&<rect x={x-54} y={y-56} rx="41" width="108" height="112" fill={active?'#79dac7':'#f6f8e7'} stroke="#d67b61" strokeWidth="3"/>}
        {!local&&label(p,rooms?'教室':names[i],i===9?26:29)}
        {active&&local&&<circle cx={x} cy={y} r="10" fill={hot} stroke="white" strokeWidth="3"/>}
        <rect x={x-w/2} y={y-h/2} width={w} height={h} fill="transparent"/>
      </g>;
    })}
    {number&&pins.map(({p:[x,y]},i)=><g key={i} pointerEvents="none">
      <circle cx={x} cy={y} r="20" fill="#ffde73" stroke="#835417" strokeWidth="2"/>
      {label([x,y],String(i+1),27,'#573609')}
    </g>)}
    {level>=2&&level<4&&<circle cx={base[0]} cy={base[1]} r="24" fill="none" stroke={hot} strokeWidth="4"/>}
  </g>;
}
export function CampusMapPicture({tool,step,fraction}:{tool:CampusMap;step:number;fraction:number}){
  const u=step+fraction;
  return <Campus tool={tool} level={u} selected={u>=3?campusData(tool).i:undefined}/>;
}
export function CampusMapLab({tool,blank,ink,disabled,choose}:{
  tool:CampusMap;blank:Extract<MathBlank,{kind:'choice'}>;ink:BookInk['ink'];disabled:boolean;choose(i:number):void
}){
  const v=mathChoice(ink,blank.choices);
  return <div data-paper-nav="" style={{width:'min(100%,650px)',margin:'0 auto',textAlign:'center'}}>
    <svg viewBox="61 0 682 340" aria-label="校园寻宝图" style={{display:'block',width:'100%',touchAction:'manipulation'}}>
      <Campus tool={tool} level={0} selected={v?blank.choices.indexOf(v):undefined} pick={disabled?undefined:choose}/>
    </svg>
    <small>点图中的位置，或在下面选。</small>
  </div>;
}
