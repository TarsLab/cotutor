/** 原图等份逐格着色。演示与独立设计分开，试转指针指向实际抽到的等份；每次改色清掉旧方案的试验次数。 */
import {useState} from 'react';
import type {Point} from '../../schema/book-lesson-story.ts';
import {byColor,colorSummary,paintChoices,pointAngle,readScheme,schemeExample,schemeInk,startSize,
  type ChancePaint} from '../../schema/book-math-chance-paint.ts';
import {ballColors} from '../../schema/book-math-chance-draw.ts';

const ink='#16364f',paints:Record<string,string>={...ballColors,青:'#86ced2',空:'#fffefa',重:'#ccd6dd'};
const colorName=(c:string)=>c==='重'?'重转':c==='空'?'未涂':c+'色';
const polar=(r:number,degrees:number):Point=>[160+r*Math.cos(degrees*Math.PI/180),160+r*Math.sin(degrees*Math.PI/180)];
const disk=(t:ChancePaint)=>!['方块','球','棱锥','方体面'].includes(t.mode);
const cubeNet=[[1,0],[0,1],[1,1],[2,1],[3,1],[1,2]];
const sectorName=(t:ChancePaint,i:number)=>'第'+(i+1)+(disk(t)?'份':t.mode==='方体面'?'面':'个');
function Shape({t,s,angle,aim,write,spin}:{t:ChancePaint;s:string;angle?:number;spin?:boolean;aim?:number;write?:(i:number)=>void}){
  // 答卷默认让笔迹路径穿透。只有可涂的区域接收点按，棱线和指针不挡手指。
  const touch=write?{pointerEvents:'all' as const}:undefined;
  const disc=disk(t),net=t.mode==='方体面';
  return <svg width="100%" viewBox={disc?'0 0 320 320':net?'0 0 320 250':'0 0 320 205'} style={{display:'block'}}
    role={write?'group':'img'} aria-label={disc?'等分转盘':net?'正方体展开图':'盒里的物品'}>
    {!disc&&!net&&<rect x="3" y="5" width="314" height="195" rx="17" fill="#eef8fa" stroke="#7ba1b2" strokeWidth="2"/>}
    {[...s].map((c,i)=>{
      const a=i*360/s.length,b=(i+1)*360/s.length;
      const [x,y]=disc?polar(106,(a+b)/2):net?[46+76*cubeNet[i][0],49+76*cubeNet[i][1]]:
        [60+100*(i%3)+(i>2?50:0),50+Math.floor(i/3)*96];
      const active=!disc&&i===aim;
      return <g key={i} fill={paints[c]} stroke={active?'#182d93':ink} strokeWidth={active?5:1.8}
        style={write?{cursor:'pointer',touchAction:'manipulation'}:undefined}
        {...write?{role:'button',tabIndex:0,'aria-label':sectorName(t,i)+'，'+colorName(c),onClick:()=>write(i),
          onKeyDown:(e:React.KeyboardEvent)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();write(i)}}}:{}}>
        {disc?<path style={touch} d={`M160 160 L${polar(153,a)} A153 153 0 0 1 ${polar(153,b)} Z`}/>:<g transform={`translate(${x},${y})`}>
          {net?<rect x="-38" y="-38" width="76" height="76"/>:t.mode==='球'?<circle r="35"/>:t.mode==='棱锥'?<>
            <path style={touch} d="M-39 23L1 -38L38 22L9 37Z"/>
            <path d="M1 -38L9 37L38 22Z" fill="#132a45" fillOpacity=".12"/>
          </>:<>
            <path style={touch} d="M-37 37V-21L-20 -37H36V21L20 37Z"/>
            <path d="M20 37V-21L36 -37V21Z" fill="#132a45" fillOpacity=".13"/>
            <path d="M-37 -21H20L36 -37H-20Z" fill="white" fillOpacity=".24"/>
          </>}
        </g>}
        <text x={x-(t.mode==='方块'||t.mode==='棱锥'?8:0)} y={y+(disc||net?8:13)} fill={ink} stroke="none"
          fontSize={disc&&s.length>=10?19:23} textAnchor="middle" style={{pointerEvents:'none'}}>
          {c==='空'?i+1:c}
        </text>
      </g>;
    })}
    {disc&&angle!==undefined&&<g style={{pointerEvents:'none',transform:'rotate('+angle+'deg)',transformOrigin:'160px 160px',transition:spin?'transform .75s cubic-bezier(.2,.65,.25,1)':undefined}}>
      <path d="M157 160H222M215 153L228 160L215 167Z" stroke={ink} strokeWidth="7" strokeLinejoin="round" fill={ink}/>
      <circle cx="160" cy="160" r="10" fill={ink}/>
    </g>}
    {disc&&angle===undefined&&<circle cx="160" cy="160" r="6" fill={ink}/>}
  </svg>;
}
export function ChancePaintPicture({tool:t,step,fraction}:{tool:ChancePaint;step:number;fraction:number}){
  const p=step+fraction,read=t.mode==='读盘',s=t.mode==='读盘'?t.sectors!:schemeExample(t.mode);
  const filled=read?s.length:Math.round(s.length*Math.min(1,Math.max(0,p-1)));
  const shown=s.slice(0,filled).padEnd(s.length,'空');
  const labels=byColor(s);
  return <g textAnchor="middle" fill={ink}>
    <svg x="39" y={disk(t)?10:t.mode==='方体面'?39:61} width="310" height="316">
      <Shape t={t} s={shown} angle={disk(t)&&(read||p>=2)?(read?p:Math.max(0,p-2))*360+pointAngle(0,s.length):undefined}/>
    </svg>
    <text x="565" y="53" fontSize="29">{read?'等分的转盘':t.mode==='方体面'?'正方体的6个面':disk(t)?'一种分法':'同一个盒子'}</text>
    {p<2?<text x="565" y="164" fontSize="26">{read?'每一份一样大':'先按条件分配颜色'}</text>:
      labels.map(({c,count},i)=><g key={c} transform={`translate(420 ${96+i*38})`}>
        <text x="-8" y="8" fontSize="23" textAnchor="end">{colorName(c)}</text>
        {Array.from({length:count},(_,j)=><rect key={j} x={j*27} y="-12" width="25" height="24"
          rx="3" stroke={ink} fill={paints[c]}/>)}
        {p>=3&&<text x={18+count*27} y="8" fontSize="24">{count}</text>}
      </g>)}
    {p>=3&&<text x="559" y="302" fontSize="25">{t.mode==='公平盘'?'重转时谁也不计分':'比较各色所占的份数'}</text>}
  </g>;
}
export function ChancePaintLab({tool:t,id,ink:strokes,disabled,onChange}:{
  tool:ChancePaint;id:string;ink:Point[][];disabled:boolean;onChange:(ink:Point[][])=>void;
}){
  const [paint,select]=useState('红'),[round,turn]=useState(0),[numbers,set]=useState<number[]>([]);
  const read=t.mode==='读盘',fair=t.mode==='公平盘',disc=disk(t);
  const s=t.mode==='读盘'?t.sectors!:readScheme(t.mode,strokes)??'空'.repeat(startSize(t.mode));
  const last=numbers.at(-1),complete=!s.includes('空');
  function change(v:string){
    if(t.mode==='读盘'||disabled)return;
    set([]);
    onChange(schemeInk(t.mode,v));
  }
  function press(i:number){
    change(s.slice(0,i)+(paint===s[i]?'空':paint)+s.slice(i+1));
  }
  function tryMore(n:number){
    turn(i=>last===undefined?1:i+1);
    set(old=>[...old,...Array.from({length:n},()=>Math.floor(Math.random()*s.length))]);
  }
  const shape=<Shape t={t} s={s} aim={last} spin={!!numbers.length&&typeof matchMedia==='function'&&!matchMedia('(prefers-reduced-motion: reduce)').matches}
    angle={disc&&last!==undefined?round*720+pointAngle(last,s.length):disc&&complete?0:undefined}
    write={disabled||read?undefined:press}/>;
  return <div style={{textAlign:'center',width:'100%',maxWidth:380,color:ink}}>
    {t.mode!=='读盘'&&<div data-paper-nav>
      {fair&&<>
        <label>等分成 {s.length} 份
          <input type="range" min={2} max={12} step={1} value={s.length} disabled={disabled} style={{width:'48%',margin:8}}
            onChange={e=>change(s.slice(0,+e.target.value).padEnd(+e.target.value,'空'))}/>
        </label>
        <div style={{fontSize:'.88em'}}>选两到四种颜色，每色代表一方。灰区停下重转。</div>
      </>}
      <div className="bk-math-options">
        {[...paintChoices(t.mode)].map(c=><button type="button" key={c} aria-pressed={paint===c} disabled={disabled}
          style={{boxShadow:'inset 0 -5px '+paints[c]}} onClick={()=>select(c)}>{colorName(c)}</button>)}
      </div>
      <div style={{fontSize:'.86em',marginTop:6}}>选好颜色再点图，同色再点可擦掉</div>
    </div>}
    <div style={{margin:'5px auto',maxWidth:315}} {...read?{'data-paper-nav':''}:{'data-paper-cell':id}}>
      {shape}
      {!read&&<div style={{fontSize:'.9em'}}>{colorSummary(s)}</div>}
    </div>
    <div data-paper-nav>
      <div className="bk-math-options">
        <button type="button" disabled={!complete} onClick={()=>tryMore(1)}>{disc?'转一次':t.mode==='方体面'?'掷一次':'摸一次'}</button>
        <button type="button" disabled={!complete} onClick={()=>tryMore(10)}>连试10次</button>
        {last!==undefined&&<button type="button" onClick={()=>set([])}>重新试验</button>}
      </div>
      {last!==undefined&&<div aria-live="polite" style={{fontSize:'.91em',marginTop:7}}>
        <div>第{numbers.length}次　{sectorName(t,last)} · {colorName(s[last])}</div>
        <div>试验次数　{colorSummary(numbers.map(i=>s[i]).join(''))}</div>
      </div>}
    </div>
  </div>;
}
