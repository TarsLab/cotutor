/**
 * 《故宫博物院》五页共用的取景表。页边小图固定朝北，点亮的位置与主画面共用纵坐标。
 * 材料二回到太和门，材料三以后的时间表、示意图和题目保留原版。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { softEdge } from './scene-edge.ts';
import { brush, dot, grain, mix, shape, stroke, wash } from './scene-watercolor.ts';
import { palaceCourt } from './palace-court.ts';

type Art = Extract<LandscapeDesign,{renderer:'palace'}>['art'];
const { PI, sin } = Math;

// 镜位、俯角、视线和前进方向共用一条路径，回拖时可在任意两座建筑之间停住。
function route(a:Art){
  const guide=[
    [0,887,.217,.95,-.24],[a.city,911,.24,1.15,0],[a.corner,241,.374,1.03,.34],
    [a.gate,9,1.473,.447,.019],[a.bridge,213,1.54,.86,-.013],
    [a.arch,339,1.78,.513,-.091],[a.trio,731,.618,1.055,.013],
    [a.terrace,566,1.53,.854,-.33],[a.throne,567,1.76,.59,.019],
    [a.detail,540,2.17,.309,.081],[a.axis,820,.295,1.34,.012],
    [a.court,555,1.216,.512,-.215],[a.central,749,1.672,.826,.045],
    [a.last,893,1.555,.75,.027],[a.split,1029,.53,1.31,0],
    [a.inner,1394,1.11,.62,-.137],[a.kin,1472,.744,1.154,.025],
    [a.garden,1854,1.41,.562,.47],[a.north,2081,1.374,.53,.049],
    [a.reverse,2136,.463,1.25,1.659],[a.view,1316,.328,.614,PI],
    [a.history,326,1.149,.53,.047],[a.shed,309,1.795,.445,0],[1,308,1.639,.41,0],
  ];
  return (d:number)=>{
    const j=Math.max(1,guide.findIndex(row=>row[0]>=d)),from=guide[j-1],to=guide[j];
    if(from[0]===a.view)return to;
    const f=ease(from[0],to[0],d);
    return from.map((x,k)=>mix(x,to[k],f));
  };
}
function trace(){
  const p=layer(138,1100);
  p.fillStyle=wash(p,0,1100,'#efe1c900','#f6ead2','#f9f4dc','#ead0a400');
  p.fillRect(7,0,124,1100);
  stroke(p,'M24 1055V47H114V1055Z','#ac5c4391',3);
  stroke(p,'M10 934Q68 977 129 934','#7caba6',6);
  stroke(p,'M69 22V1079','#ad6837',2);
  for(let j=0;j<22;j++){
    const x=j%2?37:101;
    p.fillStyle='#d6a575';p.fillRect(x-6,96+39*j,14,24);
    p.fillStyle='#8e513d';p.fillRect(x-5,117+39*j,12,4);
  }
  for(const [z,w] of [[0,41],[315,34],[570,39],[754,15],[909,33],[1120,29],[1336,31],[1479,16],[1611,30],[1960,23],[2077,34]]){
    p.save();p.translate(69,1056-.483*z);
    p.fillStyle='#bc5241';p.fillRect(-w,-14,2*w,29);
    shape(p,'M'+(-w-2)+' 9l8 -19h'+(2*w-12)+'l8 19Z','#daa34d','#a46d27');
    p.restore();
  }
  for(let j=-2;j<=2;j++){
    p.fillStyle='#fffdf8';p.fillRect(66+16*j,947-.63*j*j,6,18);
  }
  for(let j=0;j<8;j++)dot(p,40+8*j,172+11*sin(j*3.53),10,10,'#6d9e79');
  return p.canvas;
}

export function createPalacePainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,i:number){
  const c=brush(canvas),paper=grain(c),draw=palaceCourt(),camera=route(a);
  const court=layer(1000,450),routeMap=i>0&&i<4?trace():null;
  const edge=softEdge(1000,450,i===0?[[0,0],[.1,1],[.975,1],[1,0]]:
    [[0,0],[.41,.08],[.709,.23],[.778,.96],[.938,1],[1,0]]);
  const head=softEdge(1000,260,i===0?[[0,.65],[.41,.13],[.61,0],[1,0]]:
    [[0,.94],[.342,.99],[.455,.19],[.503,0],[1,0]]);
  if(i===0)head.reserve(521,133,311,145,.26);
  const cap=softEdge(1000,332,[[0,1],[.251,.72],[.359,.16],[.745,.12],[.914,.44],[1,0]]);
  return (_read:number,t:number,d:number,_manual:boolean,presence=1,foot=0)=>{
    c.fillStyle='#fff';c.fillRect(0,0,1000,1414);
    const [,z,lens,pitch,yaw]=camera(d);
    const axis=ease(a.detail,a.axis,d)*(1-ease(a.axis,a.court,d))+.59*ease(a.last,a.split,d)*(1-ease(a.split,a.inner,d));
    const history=ease(a.view,a.history,d),shed=ease(a.history,a.shed,d);
    const source=1-ease(.002,a.corner,d)+ease(a.reverse,a.view,d)*(1-history);
    draw(court,t,z,lens,pitch,yaw,axis,shed);
    if(source>0){
      court.save();court.globalAlpha=source;
      const zoom=1.04+.22*ease(0,a.city,d)-.25*ease(a.reverse,a.view,d);
      const x=500-zoom*(518-25*ease(0,a.city,d));
      court.drawImage(ink,x,-16-97*source,1000*zoom,545*zoom);court.restore();
    }
    if(i<4){
      const p=edge.pen,q=head.pen;p.clearRect(0,0,1000,450);q.clearRect(0,0,1000,260);
      if(i===0){
        p.drawImage(court.canvas,0,0);c.drawImage(edge.finish(),0,819);
        q.drawImage(court.canvas,0,104,1000,289,0,-11,1000,193);
      }else{
        p.drawImage(court.canvas,0,43,1000,393,0,231,1000,205);
        c.save();c.globalAlpha=.71+.29*presence;c.drawImage(edge.finish(),0,962);c.restore();
        q.drawImage(court.canvas,0,134,1000,313,0,6,1000,122);
      }
      c.save();c.globalAlpha=.37+.63*foot;c.drawImage(head.finish(),0,0);c.restore();
    }else{
      cap.pen.clearRect(0,0,1000,332);
      cap.pen.drawImage(court.canvas,0,0,1000,332);
      c.drawImage(cap.finish(),0,0);
    }
    if(routeMap){
      const left=i===2?874:5;
      c.save();c.translate(left,112);c.scale(.88,1);
      c.drawImage(routeMap,0,0);const y=1056-z*.483;
      dot(c,69,y,27,24,'#ffffd6ab');dot(c,69,y,17,15,'#88331e');
      dot(c,69,y,12,10,'#f78c42');dot(c,68,y-1,6,5,'#fff8d4');c.restore();
    }
    c.fillStyle=paper;c.fillRect(0,0,1000,i===4?329:1366);
  };
}
