/** 边长按比例绘制，格线跟着正方形旋转。换拼只平移四片中的三片，空出的区域在摆稳后才着色。 */
import {useState} from 'react';
import type {Point} from '../../schema/book-lesson-story.ts';
import {fourPieces,threeSquares,type LegSquares} from '../../schema/book-math-leg-squares.ts';
const ink='#153f5e',colors=['#a9dfb9','#a1dbe9','#ffdf78'],paper='#ffc396';
const between=([x,y]:Point,[u,v]:Point,p:number):Point=>[x+(u-x)*p,y+(v-y)*p];
function Grid({points:[a,b,c,d],n}:{points:Point[];n:number}){
  return <g strokeWidth=".025" stroke={ink} opacity=".46">
    {Array.from({length:n-1},(_,i)=>{
      const p=(i+1)/n;
      return <path key={i} d={'M'+between(a,b,p)+'L'+between(d,c,p)+'M'+between(a,d,p)+'L'+between(b,c,p)}/>;
    })}
  </g>;
}
function Shapes({t,grid=false,p=5}:{t:LegSquares;grid?:boolean;p?:number}){
  const {a,b,c,triangle,shapes}=threeSquares(t),sides=[a,b,c];
  const xs=shapes.flat().map(v=>v[0]),ys=shapes.flat().map(v=>v[1]),bottom=Math.max(...ys),top=Math.min(...ys);
  const scale=Math.min(344/(Math.max(...xs)-Math.min(...xs)),296/(bottom-top));
  const [l,r,h]=triangle,u=between(r,l,c*.08/b),v=between(r,h,c*.08/a);
  return <g transform={'translate(195 170) scale('+scale+') translate('+(-(Math.min(...xs)+Math.max(...xs))/2)+' '+(-(bottom+top)/2)+')'}
    strokeWidth={2/scale} stroke={ink} strokeLinejoin="round">
    {shapes.map((ps,i)=>{
      const [x,y]=between(ps[0],ps[2],.5);
      return <g key={i}>
        <polygon points={ps.join(' ')} fill={p>=i+1?colors[i]:'#f6fafb'}/>
        {grid&&<Grid points={ps} n={sides[i]}/>}
        <text x={x} y={y+9/scale} fontSize={27/scale} stroke="white" strokeWidth={4/scale}
          paintOrder="stroke" fill={ink} fontWeight="bold" textAnchor="middle">{sides[i]}</text>
      </g>;
    })}
    <polygon points={triangle.join(' ')} fill={paper}/>
    <path d={'M'+u+'L'+[u[0]+v[0]-r[0],u[1]+v[1]-r[1]]+'L'+v} fill="none"/>
  </g>;
}
function Rearrange({t,progress}:{t:LegSquares;progress:number}){
  const {n,triangles,yellow,green,blue}=fourPieces(t,progress);
  const s=268/n;
  return <g transform={'translate(61 16) scale('+s+')'} strokeWidth={2.1/s} strokeLinejoin="round" stroke={ink}>
    <rect width={n} height={n} fill="#fffdf3"/>
    {progress===0&&<polygon points={yellow.join(' ')} fill={colors[2]}/>}
    {progress===1&&<><polygon points={green.join(' ')} fill={colors[0]}/><polygon points={blue.join(' ')} fill={colors[1]}/></>}
    {triangles.map((ps,i)=><polygon key={i} points={ps.join(' ')} fill={i===2?'#f6ac77':paper}/>)}
  </g>;
}
export function LegSquaresPicture({tool:t,step,fraction}:{tool:LegSquares;step:number;fraction:number}){
  const p=step+fraction,{a,b,c,values}=threeSquares(t);
  if(t.compare)return <g>
    <Shapes t={t}/>
    <g transform="translate(390 0)">
      <Rearrange t={t} progress={Math.min(1,Math.max(0,(p-1)/2))}/>
      <text x="195" y="324" fontSize="25" fill={ink} textAnchor="middle">
        {p<=1?'中间留出黄色正方形':p<=2?'先平移右下这一片':p<3?'沿外框移动另外两片':'外框和四片都没变'}
      </text>
    </g>
  </g>;
  return <g>
    <Shapes t={t} p={p}/>
    <g textAnchor="middle" fill={ink}>
      <text x="577" y="49" fontSize="25">边长（厘米）→ 面积（平方厘米）</text>
      {[a,b,c].map((n,i)=><g key={i} transform={'translate(0 '+(82+i*64)+')'}>
        <rect x="423" y="-14" width="307" height="52" rx="12" fill={p>=i+1?colors[i]:'#f2f5f8'}/>
        <text x="577" y="23" fontSize="31">{p>=i+1?n+' × '+n+' ＝ '+(p>=i+2?values[i]:'?'):'边长 '+n}</text>
      </g>)}
      <text x="577" y="303" fontSize="28">{p>=5?values[0]+' ＋ '+values[1]+' ＝ '+values[2]:'找找三个面积的关系'}</text>
    </g>
  </g>;
}
export function LegSquaresLab({tool:t}:{tool:LegSquares}){
  const [grid,setGrid]=useState(false),[move,setMove]=useState(0);
  return <div data-paper-nav style={{width:'min(100%,460px)',margin:'auto',textAlign:'center'}}>
    <svg role="img" aria-label={t.compare?'同样四片三角形换拼':'边长分别为'+t.sides+'厘米的正方形'}
      viewBox="0 0 390 340" style={{display:'block',width:'100%',maxHeight:'40dvh'}}>
      {t.compare?<><Rearrange t={t} progress={move/100}/>
        <text x="195" y="324" fontSize="25" fill={ink} textAnchor="middle">同样四片，空处有多大？</text>
      </>:<Shapes t={t} grid={grid}/>}
    </svg>
    {t.compare?<><input type="range" min="0" max="100" value={move} onChange={e=>setMove(+e.currentTarget.value)}
      aria-label="移动四片中的三片" style={{width:'96%',minHeight:40}}/>
      <div className="bk-math-options">
        <button type="button" onClick={()=>setMove(0)}>原来摆法</button>
        <button type="button" onClick={()=>setMove(50)}>移一块</button>
        <button type="button" onClick={()=>setMove(100)}>再移两块</button>
      </div>
    </>:<div className="bk-math-options">
      <button type="button" onClick={()=>setGrid(!grid)}>{grid?'收起方格':'铺上方格'}</button>
    </div>}
  </div>;
}
