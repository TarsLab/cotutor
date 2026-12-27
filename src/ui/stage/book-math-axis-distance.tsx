/** 树图的两段距离分开显现。试做允许改选观察点，画横线帮助数格，保留学生自己填的数字。 */
import {useState} from 'react';
import {treeWork,treeSpot,treePair,twigs,halfTree,type AxisDistance} from '../../schema/book-math-axis-distance.ts';
import {along} from '../../schema/book-math-straight.ts';
const blue='#175486',green='#007363',gold='#a9450b';
function Tree({tool,p}:{tool:AxisDistance;p:number}){
  const {a,b,mid,distance}=treeWork(tool),l=treeSpot(a),r=treeSpot(b),o=treeSpot(mid);
  const first=along(l,o,Math.max(0,Math.min(1,p-1))),second=along(o,r,Math.max(0,Math.min(1,p-2)));
  return <>
    <g stroke="#9ac8d8" strokeWidth="1.25">
      {Array.from({length:13},(_,i)=><path key={i} d={'M'+treeSpot([i,0])+'v270'}/>)}
      {Array.from({length:10},(_,i)=><path key={i} d={'M'+treeSpot([0,i])+'h360'}/>)}
    </g>
    <polygon points={[...halfTree,...halfTree.slice(1,-1).reverse().map(treePair)].map(treeSpot).join(' ')}
      stroke={blue} strokeWidth="3.4" fill="#74cdb3" fillOpacity=".18"/>
    <path d="M235 35V305" stroke="#b82f4d" strokeWidth="3.3" strokeDasharray="8 5"/>
    {distance>0&&p>1&&<path d={'M'+l+'L'+first} stroke={gold} strokeWidth="4"/>}
    {distance>0&&p>=2&&<>
      <path d={'M'+o+'L'+second} stroke={green} strokeWidth="4"/>
      <path d={'M'+o+'v12h-12v-12'} stroke="#b12b42" strokeWidth="2.6" fill="none"/>
    </>}
    {[l,r].map(([x,y],i)=><circle key={i} cx={x} cy={y} r="6.4" fill={i?green:gold}/>)}
    {tool.site==='下层枝尖'&&<g fontSize="24" fill={blue} textAnchor="middle">
      <text x="124" y={l[1]+8}>A</text><text x="347" y={l[1]+8}>A′</text>
    </g>}
  </>;
}
export function AxisDistancePicture({tool,step,fraction}:{tool:AxisDistance;step:number;fraction:number}){
  const {distance}=treeWork(tool),p=step+fraction;
  return <>
    <Tree tool={tool} p={p}/>
    <g fill={blue} textAnchor="middle" fontSize="28">
      <text x="597" y="91">{tool.site}</text>
      {distance>0&&p>=2&&<text x="597" y="151" fill={gold}>左边到轴 {distance} 格</text>}
      {distance>0&&p>=3&&<text x="597" y="200" fill={green}>右边到轴 {distance} 格</text>}
      {p>=(distance?4:2)&&<text x="597" y={distance?267:172}>{distance?'两点相距 '+distance*2+' 格':'到轴 0 格'}</text>}
    </g>
  </>;
}
export function AxisDistanceLab({tool}:{tool:AxisDistance}){
  const [site,choose]=useState(tool.site);
  const [line,show]=useState(false);
  return <div data-paper-nav style={{width:'100%',maxWidth:470}}>
    <svg role="img" aria-label={'树形图中的'+site} viewBox="32 14 406 312">
      <Tree tool={{...tool,site}} p={line?3:1}/>
    </svg>
    <div className="bk-math-options">
      {twigs.map(v=><button key={v} type="button" aria-pressed={v===site} onClick={()=>choose(v)}>{v}</button>)}
      <button type="button" disabled={site==='树顶'} aria-pressed={line&&site!=='树顶'} onClick={()=>show(!line)}>连接对应点</button>
    </div>
  </div>;
}
