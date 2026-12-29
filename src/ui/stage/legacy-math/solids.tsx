/**
 * 从相机方向投影教学用物体。纸盒只画朝向观察者的面，圆柱的侧面和底椭圆共用轴线，
 * 玩具的耳朵、蝴蝶结及壶嘴、壶把各有固定位置。转动时按深度更新遮挡关系。
 */
import { useId, type ReactNode } from 'react';
import { houseFaces } from '../../../schema/legacy-math/house.ts';
import { dieValue, type Solid, type Place } from '../../../schema/legacy-math/observe.ts';
import { dot, projection, shift, type Vec, type View } from '../../../schema/legacy-math/space.ts';

type Camera=ReturnType<typeof projection>;
type Color=[string,string,string,string];
const paint:Record<Extract<Solid,{shape:'方块'}>['paint'],Color>={
  木:['#ed986c','#ffca9a','#cc744a','#964b32'],
  蓝:['#418ccb','#87c3eb','#2967a1','#164c83'],
  红:['#d74749','#f77c71','#b72d37','#8a2930'],
  绿:['#70ba47','#a9dc6f','#4c972e','#306e21'],
  米:['#fae2ce','#ffeedc','#f5c5ae','#99654e'],
  薄荷:['#a1dfb9','#d1f2df','#7ac69c','#3d795a'],
};
const line=(points:Vec[])=>'M'+points.map(([x,y])=>x+' '+y).join('L');
function bounds(p:Solid):Vec[]{
  const [x,y,z]=p.at;
  const [w,h,d]=p.shape==='方块' ? p.size : p.shape==='数字块' ? [2,2,2] : p.shape==='熊猫' ? [3.2,4,3.4] :
    p.shape==='房子' ? [3.18,4.06,3.22] : p.shape==='茶壶' ? [5.5,2.9,3] : p.shape==='圆柱' ? [p.radius*2,p.height,p.radius*2] :
    p.shape==='球' ? [p.radius*2,p.radius*2,p.radius*2] : [2.1,1.6,2.1];
  return [x-w/2,x+w/2].flatMap(a=>[y-h/2,y+h/2].flatMap(b=>[z-d/2,z+d/2].map(c=>[a,b,c] as Vec)));
}

function House({at,c}:{at:Vec;c:Camera}){
  return <g stroke="#594a34" strokeWidth="2.7" strokeLinejoin="round">
    {houseFaces(c.z).map(({name,fill,path},i)=><path key={i} data-house-part={name}
      d={line(path.map(v=>c.project(shift(at,v,1))))+'Z'} fill={fill}/>)}
  </g>;
}

function Block({p,c}:{p:Extract<Solid,{shape:'方块'|'数字块'}>; c:Camera}) {
  const [w,h,d]=p.shape==='方块' ? p.size : [2,2,2];
  const color:Color=p.shape==='方块'?paint[p.paint]:['#f3f6ff','#ffffff','#c5dced','#29516b'];
  const axes:[Place,Vec,Vec,Vec,number][]=[
    ['前',[0,0,d],[w,0,0],[0,h,0],0],['后',[0,0,-d],[-w,0,0],[0,h,0],0],
    ['右',[w,0,0],[0,0,-d],[0,h,0],2],['左',[-w,0,0],[0,0,d],[0,h,0],2],
    ['上',[0,-h,0],[w,0,0],[0,0,d],1],['下',[0,h,0],[w,0,0],[0,0,-d],1],
  ];
  return <g strokeLinejoin="round">{axes.map(([name,n,u,v,i])=>{
    if(dot(n,c.z)<1e-5) return null;
    const center=shift(p.at,n,.5);
    const points=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]].map(([a,b])=>c.project(shift(shift(center,u,a),v,b)));
    const [x,y]=c.project(center);
    const matrix=[dot(c.x,u),dot(c.y,u),dot(c.x,v),dot(c.y,v)].map(a=>a*c.scale/100).concat([x,y]);
    return <g key={name} data-solid-face={name}>
      <path d={line(points)+'Z'} stroke={color[3]} strokeWidth="2.2" fill={color[i]}/>
      {p.shape==='数字块' && <text transform={'matrix('+matrix.join(' ')+')'} x="0" y="23"
        textAnchor="middle" fontSize="64" fill="#1f3b56">{dieValue(p.known,name)}</text>}
    </g>;
  })}</g>;
}

/** 圆台的前半圈随相机仰角变成半椭圆，轴线在纸面内旋转时整体跟着转。 */
function round(at:Vec,r1:number,r2:number,height:number,color:Color,c:Camera,view:View) {
  const [x,y]=c.project(at), a=c.scale*r1, b=c.scale*r2;
  const sin=Math.sin(view.elevation), h=height*c.scale*Math.cos(view.elevation)/2;
  const arc=(r:number,y:number,dir:number)=>Array.from({length:25},(_,j):Vec=>{
    const angle=dir*(j/24-.5)*Math.PI;
    return [r*Math.sin(angle),y+r*Math.cos(angle)*sin,0];
  });
  const above=sin>=0, r=above?a:b;
  return <g transform={'translate('+x+' '+y+') rotate('+((view.roll??0)*180/Math.PI)+')'}>
    {h>.01 && <path d={line([...arc(a,-h,1),...arc(b,h,-1)])+'Z'} fill={color[0]} stroke={color[3]} strokeWidth="2"/>}
    {Math.abs(sin)>.001 && <ellipse cx="0" cy={above?-h:h} rx={r} ry={r*Math.abs(sin)}
      fill={above?color[1]:color[2]} stroke={color[3]} strokeWidth="2"/>}
  </g>;
}

function layered(layers:{distance:number; item:ReactNode}[]) {
  return layers.sort((a,b)=>a.distance-b.distance).map(({item},i)=><g key={i}>{item}</g>);
}

function Toy({p,c}:{p:Solid; c:Camera}) {
  const black='#26313f', white='#fffefa', pink='#eb6d9d';
  const layers:{distance:number;item:ReactNode}[]=[];
  function bead(a:number,b:number,d:number,r:number,fill:string,weight=0) {
    const [x,y,z]=c.project(shift(p.at,[a,b,d],1));
    layers.push({distance:z+weight,item:<circle cx={x} cy={y} r={r*c.scale} fill={fill} stroke={fill===white?'#82929d':fill} strokeWidth="1.4"/>});
  }
  for(const s of [-1,1]) {
    bead(s*.75,-1.5,-.04,.385,black,-.05);
    bead(s*.99,.37,.28,.4,black,-.07);
    bead(s*1.14,.62,.27,.3,black,-.09);
    bead(s*.56,1.42,.84,.48,black);
  }
  bead(0,.8,0,1,white);
  bead(0,.16,0,.9,black,.02);
  bead(0,.23,.87,.26,'#dc4551');
  bead(0,-.76,0,1.04,white,.1);
  for (const s of [-1,1]) {
    bead(s*.43,-.79,.855,.26,black);
    bead(s*.385,-.84,1.08,.068,white);
  }
  bead(0,-.49,.98,.29,white);
  bead(0,-.59,1.22,.107,black);
  bead(-.93,-1.51,.45,.17,pink);
  bead(-.57,-1.39,.55,.17,pink);
  bead(-.75,-1.44,.56,.12,'#c63b74');
  return <g>{layered(layers)}</g>;
}

function Pot({p,c,view}:{p:Solid; c:Camera; view:View}) {
  const color:Color=['#974c3c','#c78160','#773a31','#552b28'];
  const local=(a:number,b:number,d=0)=>shift(p.at,[a,b,d],1);
  if(p.shape==='杯子') return round(p.at,1,.69,1.36,[color[0],'#fff7ec',color[2],color[3]],c,view);
  const layers:{distance:number;item:ReactNode}[]=[];
  const path=(vertices:Vec[],w:number,fill:string) => <path d={line(vertices.map(c.project))}
    fill="none" stroke={fill} strokeWidth={c.scale*w} strokeLinecap="round" strokeLinejoin="round"/>;
  const handle=Array.from({length:29},(_,j)=>{
    const a=Math.PI*(-.72+1.44*j/28);
    return local(1.82+.68*Math.cos(a),.04+.8*Math.sin(a));
  });
  const spout=[local(-1,.36),local(-1.62,.06),local(-2.04,-.57),local(-2.55,-.74)];
  layers.push({distance:dot(local(1.82,0),c.z),item:path(handle,.28,color[3])});
  layers.push({distance:dot(local(-1.8,0),c.z),item:path(spout,.39,color[2])});
  layers.push({distance:dot(p.at,c.z),item:<>
    {round(local(0,.21),1.61,1.16,1.62,color,c,view)}
    {round(local(0,-.73),1.14,1.64,.35,[color[2],color[0],color[2],color[3]],c,view)}
    {round(local(0,-1),.33,.34,.31,color,c,view)}
  </>});
  return <g>{layered(layers)}</g>;
}

function Ball({x,y,r,color}:{x:number; y:number; r:number; color:Color}) {
  const id='ball-'+useId().replace(/\W/g,'');
  return <>
    <defs><radialGradient id={id} cx="33%" cy="24%" r="78%">
      <stop stopColor="#fff4dc"/>
      <stop offset=".33" stopColor={color[1]}/>
      <stop offset=".76" stopColor={color[0]}/>
      <stop offset="1" stopColor={color[2]}/>
    </radialGradient></defs>
    <circle cx={x} cy={y} r={r} fill={'url(#'+id+')'} stroke={color[3]} strokeWidth="2"/>
  </>;
}

export function Solids({objects,view,wide=false}:{objects:Solid[]; view:View; wide?:boolean}) {
  const c=projection(objects.flatMap(bounds),view,wide ? [400,171,696,290] : [236,167,415,283]);
  return <g>{layered(objects.map((p,i)=>{
    const [x,y,z]=c.project(p.at);
    const item=p.shape==='方块'||p.shape==='数字块' ? <Block p={p} c={c}/> :
      p.shape==='圆柱'?round(p.at,p.radius,p.radius,p.height,paint[p.paint],c,view):
      p.shape==='球'?<Ball x={x} y={y} r={c.scale*p.radius} color={paint[p.paint]}/>:
      p.shape==='房子'?<House at={p.at} c={c}/>:
      p.shape==='熊猫'? <Toy p={p} c={c}/> : <Pot p={p} c={c} view={view}/>;
    return {distance:z+i*.00001,item};
  }))}</g>;
}
