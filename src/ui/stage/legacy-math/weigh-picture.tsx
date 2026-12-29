/**
 * 读盘时先找单位，再从标数读到针尖。等量替换只展示吃水的变化。
 * 石堆和盐包是示意物，不用画出的件数推断真实质量。
 */
import { dialCentre, dialPoint, dialValue, replacement, type Boat, type Dial } from '../../../schema/legacy-math/weigh.ts';
import { piece } from '../../../schema/book-distance-board.ts';
import { ArticleDrawing } from '../book-distance-articles.tsx';

const ink = '#204656', red = '#b73636', green = '#076d63', blue = '#146791';
type Motion = { step:number; fraction:number };
const progress = ({step,fraction}:Motion,n:number) => step > n ? 1 : step === n ? fraction : 0;

function Reading({ tool:t, ...motion }: Motion & {tool:Dial}) {
  const [x,y] = dialCentre(t), r = t.arc ? 187 : 145;
  const pos = (k:number,d:number) => dialPoint(t,k,d);
  const [x1,y1] = pos(t.tick,r-10);
  const {step} = motion, move = progress(motion,2);
  const name = t.unit === '克' ? 'g' : 'kg';
  const marks = Array.from({length:t.divisions+Number(!!t.arc)},(_,i)=>i);
  const scale = dialValue(t,t.major);
  const start = pos(0,r+9), finish = pos(t.divisions,r+9);
  return <g fill={ink}>
    {t.arc ? <path d={'M'+x+' '+y+'L'+start.join(' ')+' A196 196 0 0 1 '+finish.join(' ')+'Z'}
      fill="#f1f9f6" stroke="#92bdb4" strokeWidth="4"/> : <>
      <circle cx={x} cy={y} r={r+12} fill="#d1ebe4" stroke={green} strokeWidth="3"/>
      <circle cx={x} cy={y} r={r+2} fill="#fffef7" stroke="#6a8e8c" strokeWidth="2"/>
    </>}
    {marks.map(i=>{
      const major = i%t.major === 0, a = pos(i,r), b = pos(i,r-(major?16:8)), [nx,ny] = pos(i,r-38);
      const lit = step >= 1 && i <= t.major;
      const label = String(t.grams&&i===0?t.capacity:dialValue(t,i));
      return <g key={i} fill={lit ? green : ink}>
        <path d={'M'+a.join(' ')+'L'+b.join(' ')} stroke={lit?green:ink} strokeWidth={major ? 3.4:1.6}/>
        {major && <text x={nx} y={ny+8} fontSize={Math.min(25,56/label.length*1.3)}>{label}</text>}
      </g>;
    })}
    <path d={'M'+(x+.14*(x-x1))+' '+(y+.14*(y-y1))+'L'+x1+' '+y1} stroke={red} strokeWidth="4" strokeLinecap="round"/>
    <circle cx={x} cy={y} r="10" fill={red}/>
    <circle cx={x} cy={y} r="4" fill="white"/>
    {move > 0 && <circle cx={x+(x1-x)*move} cy={y+(y1-y)*move} r="9" fill="#ee9934" stroke="#8b4c00" strokeWidth="2"/>}
    <rect x="478" y="39" width="258" height="64" fill={step>0?'#dbf2e9':'#fff2d5'} rx="16"/>
    <text x="607" y="82" fontSize="31" fill={green}>{step > 0 ? name + ' 读作' + t.unit : '单位　'+name}</text>
    {step > 1 && <>
      <text x="607" y="156" fontSize="27">相邻标数相差</text>
      <text x="607" y="205" fontSize="38" fill={blue}>{scale} {t.unit}</text>
    </>}
    {step > 2 && <text x="607" y={t.grams?255:283} fontSize={t.grams?30:39} fill={green}>读作 {dialValue(t)} {t.unit}</text>}
    {step > 3 && t.grams&&<text x="607" y="303" fill={blue} fontSize="30">{t.tick*50} 克</text>}
  </g>;
}

function Flower() {
  return <g strokeLinejoin="round" strokeWidth="3">
    <path d="M-47-56H47L36 0H-36Z" fill="#df9262" stroke="#965132"/>
    <path d="M0 -53V-115M0 -60Q-49-54-50-99Q-4-101 0-60M0-70Q54-62 53-110Q13-111 0-70"
      fill="#81b975" stroke="#306f4e"/>
    <circle cy="-114" r="20" fill="#dc7f83"/><circle cy="-114" r="8" fill="#fce295"/>
  </g>;
}

function Cargo({ flower, i }: { flower:boolean; i:number }) {
  const color = ['#7d969d','#879fae','#94a5a1'][i%3];
  return flower ? <g>
    <path d="M-24-38Q0-43 24-38L28 0H-28Z" fill="#fff" stroke={blue} strokeWidth="2.5"/>
    <text y="-11" fontSize="21" fill={blue}>盐</text>
  </g> : <path d="M-29-9L-18-32L8-39L29-26L33-3Q7 2-25-1Z" fill={color} stroke="#415e67" strokeWidth="2.5"/>;
}

function Displacement({tool:t, ...motion}: Motion & {tool:Boat}) {
  const mark = progress(motion,0), remove = progress(motion,1), fill = progress(motion,2);
  const flower = t.load === '盆花', sub = replacement(t);
  const offset = (fill-remove)*36, y = 190+offset;
  const loadX = 334+332*remove, loadY = 190 - 11*remove - 36*remove*(1-remove);
  return <g fill={ink}>
    <path d="M18 246H781V324H18Z" fill="#c8e9f5"/>
    <path d="M18 246H781" stroke={blue} strokeWidth="3"/>
    <g transform={'translate(0 '+offset+')'}>
      {flower ? <>
        <path d="M128 190H544L530 294H142Z" fill="#efcea2" stroke="#95502c" strokeWidth="4"/>
        <rect x="119" y="185" width="434" height="15" fill="#c97944" rx="4"/>
      </> : <>
      <path d="M111 190H561Q544 267 475 293H199Q130 262 111 190Z" fill="#dfab69" stroke="#744627" strokeWidth="4"/>
      <path d="M122 217H550M153 266H515" stroke="#a9743e" strokeWidth="3" fill="none"/>
      <path d="M109 190H563" stroke="#7a432b" strokeWidth="11" strokeLinecap="round"/>
      </>}
      <path d={'M163 246h'+(357*mark)} stroke={red} strokeWidth="6" strokeLinecap="round"/>
      {mark >= 1 && <text x="233" y="232" fill="#7e291a" fontSize="22">记号</text>}
    </g>
    <path d="M18 246H781V323H18Z" fill="#9bd7ec" opacity=".34"/>
    <path d="M19 246H781" stroke={blue} strokeWidth="2.5" strokeDasharray="9 6"/>
    <text x="69" y="229" fill={blue} fontSize="24">水面</text>
    {motion.step < 2 && <g transform={'translate('+loadX+' '+loadY+')'}>
      {flower ? <Flower/> : <ArticleDrawing item={piece('大象',-91,-139,182,134)}/>}
    </g>}
    {motion.step >= 2 && Array.from({length:5},(_,i)=>{
      const u = Math.min(1,Math.max(0,fill*5-i)), dx = (i%3-1+(i>=3?.5:0))*65, dy = i>=3?-41:0;
      const cx = 672+dx+(332-672)*u, cy = 175+dy+(y-180)*u-130*u*(1-u);
      return <g key={i} transform={'translate('+cx+' '+cy+')'}><Cargo flower={flower} i={i}/></g>;
    })}
    <path d="M565 179H785V193H565Z" fill="#b6865c" stroke="#774229" strokeWidth="2"/>
    <path d="M592 193V289M760 193V289" stroke="#805238" strokeWidth="11"/>
    {flower && <path d="M17 213V324H782V213" fill="none" stroke="#6891a2" strokeWidth="6"/>}
    <text x="671" y="29" fontSize="25" fill={green}>
      {motion.step===0 ? '沿水面做记号' : motion.step===1 ? (flower ? '盒子会怎样' : '船会怎样') : motion.step===2 ? '换上'+sub : '水面齐记号'}
    </text>
    {motion.step > 2 && <text x="341" y="51" fontSize="27" fill={green}>{t.load}与这批{sub}一样重</text>}
  </g>;
}
export function WeighPicture(props:Motion & {tool:Boat|Dial}) {
  const {tool,step,fraction} = props;
  return tool.kind === 'boat' ? <Displacement {...{tool,step,fraction}}/> : <Reading {...{tool,step,fraction}}/>;
}
