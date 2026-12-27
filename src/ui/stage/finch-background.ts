/**
 * 《珍珠鸟》按文中相处的先后重看。从垂蔓后探头，落到桌角、杯沿和笔旁，天黑归笼。
 * 第二天才落肩、停笔、合眼。视点跟着书桌的纵深走，横滑不会改变小鸟对人的反应。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { softEdge } from './scene-edge.ts';
import { brush, dot, grain, mix, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { cage, cup, curtain, shoulder, study, write } from './finch-window.ts';

type Art = Extract<LandscapeDesign,{renderer:'finch'}>['art'];
const {sin,cos,PI}=Math;

function chick(p:Pen,t:number,fly:number,turn:number,dip:number,sleep:number) {
  const blink=sin(2.3*t)>.986;
  p.save();
  if(sleep<.94&&fly<.8){
    for(const side of [-1,1]){
      p.save();p.translate(side*6,0);
      stroke(p,'M-3 -14L0 0L7 1M0 0L-4 2M0 0L4 3','#bd4b2f',2.5);p.restore();
    }
  }
  p.translate(0,-29+6*sleep);p.rotate(.82*dip);
  p.scale(1,1+.018*sin(t*5.6));
  shape(p,'M-12 -5L-56 -17L-52 -6L-22 6Z','#455967');
  dot(p,-2,0,34,26,wash(p,-23,19,'#5c7588','#9dabb3','#e8dfc8'),.16);
  dot(p,9,7,21,16,'#eee2ca',-.16);
  p.save();p.translate(-4,-2);
  p.rotate(fly*(.47+1.25*cos(t*24)));
  shape(p,'M11 -3Q0 -19 -17 -13Q-27 -12 -39 -5Q-23 10 -3 10Q7 10 11 -3Z','#687f92','#506874',1.6);
  for(let i=0;i<4;i++)stroke(p,'M'+(-31+i*6)+' -6q5 9 18 10','#8da4b1',1.4);
  p.restore();
  p.save();p.translate(17-5*sleep,-14+6*sleep);
  p.rotate(.86*sleep+.04*cos(t*2)*turn);
  dot(p,2,0,21,21,'#758fa0');dot(p,4,5,17,14,'#bccdd4');dot(p,3,8,12,11,'#eee4d1');
  p.scale(1-1.93*turn,1);
  shape(p,'M16 -5L35 2L16 9L13 4Z','#df4925','#b8412b',.83);
  stroke(p,'M16 4L32 2','#8f2d20',1);
  if(sleep<.63&&!blink) {
    dot(p,8,-4,4.7,4.8,'#18212c');dot(p,9.4,-5.6,1.4,1.4,'#fff');
  } else stroke(p,'M3 -3Q7 3 13 -3','#212d39',1.9);
  p.restore();p.restore();
}

function perch(a:Art,d:number) {
  // 只有换落点才起跳，落脚后的停顿、俯身和回头各占一小段。
  const steps:[number,number,number,number,number][]=[
    [0,84,93,.72,0],[a.peek-.041,84,93,.72,0],[a.peek,131,94,.74,4],
    [a.out,145,114,.83,6],[.372,156,116,.84,0],[a.fly,216,68,.75,28],
    [.427,345,41,.68,9],[.438,404,64,.61,8],[.447,440,64,.62,9],
    [.461,103,91,.65,36],[.476,173,134,.75,27],[a.desk,187,195,.89,36],
    [.519,187,195,.9,0],[.546,228,192,.91,10],[a.cup,274,143,.97,45],
    [.645,274,143,.97,0],[a.paper,337,203,1.01,36],[.688,406,217,1,20],
    [.712,368,215,.97,13],[a.nib,365,211,1,2],[.758,401,174,.99,19],
    [.775,392,198,.9,0],[a.home,102,95,.68,76],[.837,102,95,.68,0],
    [.85,156,110,.79,9],[a.shoulder,601,91,1.04,64],[1,601,91,1.04,0],
  ];
  const i=Math.max(1,steps.findIndex(k=>k[0]>=d));
  const [lo,x,y,k]=steps[i-1],[hi,X,Y,K,arc]=steps[i];
  const u=ease(lo,hi,d),lift=sin(PI*u);
  return {x:mix(x,X,u),y:mix(y,Y,u)-lift*arc,k:mix(k,K,u),flight:lift*ease(10,37,arc)};
}

export function createFinchPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,page:number) {
  const c=brush(canvas),room=study(ink),stage=layer(794,291);
  const window=softEdge(794,291,[[0,.74],[.16,1],[.78,1],[1,0]],[[0,0],[.126,1],[.85,1],[1,0]]);
  const v=window.pen,grainy=grain(stage);
  stage.translate(37,34);stage.lineCap=stage.lineJoin='round';
  // 页首和页脚不是两间屋。读到下半页时，原稿纸旁的空地接过同一只小鸟。
  const leaves=softEdge(266,811,[[0,1],[.45,.81],[1,0]],[[0,1],[.45,.66],[.7,.14],[1,0]]);
  const b=leaves.pen;
  for(let j=0;j<7;j++) {
    b.save();b.translate(9,183*seed(j+6)-114);b.scale(1.48,2.12+seed(j));curtain(b,28+21*j,0,.96);b.restore();
  }
  const sprig=leaves.finish();
  const side=softEdge(140,228,[[0,0],[.26,1],[.79,1],[1,0]],[[0,0],[.24,1],[1,1]]);
  // 小图印在最后两行右边。上下各收一笔，留给页码、脚注、文末问句和识字线。
  const panel=page ? softEdge(1000,171,[[0,0],[.168,.08],[.279,1],[.854,1],[1,0]],[[0,0],[.51,0],[.56,1],[1,1]]) :
    softEdge(1000,193,[[0,1],[.876,1],[1,0]],[[0,1],[.344,1],[.435,0],[1,0]]);
  const end=page ? softEdge(1000,275,[[0,1],[.29,1],[.36,.124],[1,0]],[[0,0],[.44,0],[.62,1],[1,1]]) :
    softEdge(1000,158,[[0,0],[.17,1],[.88,1],[1,0]],[[0,0],[.476,0],[.54,1],[.81,1],[.884,0],[1,0]]);
  return (_time:number,t:number,d:number,_manual:boolean,presence=1,foot=page,top=0)=>{
    const e=(x:number,y:number)=>ease(x,y,d);
    const pose=perch(a,d),close=e(.358,.689),settle=e(.851,a.shoulder);
    const night=e(.763,a.home)*(1-e(a.home,.834));
    const sleep=e(a.still+.025,a.sleep),see=e(a.sip,.639)*(1-e(.639,a.paper));
    const sip=e(a.cup,a.sip)*(1-e(a.sip,.633));
    const peck=e(.72,a.nib)*(1-e(a.nib,.747));
    const pen=(e(.465,.51)*(1-e(.76,.781))+e(.828,.85)*(1-e(a.shoulder,a.still))+e(.973,a.write)*(1-e(.989,1)));
    const fly=pose.flight;
    const p=stage;
    p.fillStyle=wash(p,-40,259,'#c3dbcb','#efe9c9','#dfb983');p.fillRect(-37,-34,794,291);
    p.drawImage(room.pane,-38-45*close,-26,822,258);
    p.drawImage(room.shelf,-31*close,-8);
    // 笼中一对成鸟只偶尔露头。雏鸟在最初的画面中尚未出现。
    const cover=e(.066,a.cover);
    for(let j=0;j<2;j++){
      p.save();p.translate(41+j*56,88+6*cos(.86*t+j));
      p.scale(j?-.6:.59,.58);chick(p,t+j,0,0,0,0);
      for(let i=0;i<5;i++)dot(p,-18+6*i,-24+3*sin(i*2),1.7,1.7,'#eee9db');
      p.restore();
    }
    cage(p);
    p.drawImage(room.desk,-15*close,136);
    cup(p,room.mug);
    write(p,pen,t);
    shoulder(p);
    const active=e(.229,a.peek)*(1-e(.792,a.home)+e(.84,.852));
    if(active>0){
      p.save();p.globalAlpha=active;
      if(d>=a.desk&&d<.764)dot(p,pose.x,pose.y+3,30,4,'#68492b40');
      p.translate(pose.x,pose.y);
      const left=d>.85;
      p.scale(left?-pose.k:pose.k,pose.k);
      const nod=1.06*sip+.95*peck+.13*(1-sleep)*sin(2.07*t)*sin(1.8*t);
      chick(p,t,fly,see,nod,sleep);p.restore();
    }
    for(let j=0;j<5;j++){
      p.save();p.translate(-37*(1-cover)-15*close,0);
      curtain(p,27+j*24,t,.54+cover*.57);p.restore();
    }
    // 题名时先让视线停在叶间。傍晚归笼后换一天，桌面恢复明亮才落肩。
    p.fillStyle='rgba(153,77,28,'+night*.47+')';p.fillRect(-37,-34,794,291);
    p.fillStyle=grainy;p.fillRect(-37,-34,794,291);
    v.clearRect(0,0,794,291);v.drawImage(p.canvas,0,0);
    const scene=window.finish();
    c.fillStyle=wash(c,0,1193,'#f6f8e8','#fffef9','#fff','#fdfaf2');c.fillRect(0,0,1000,1415);
    c.save();c.globalAlpha=.35;
    if(page){c.translate(1000,0);c.scale(-1,1);}
    c.drawImage(sprig,-25-13*close+5*sin(t*.79),-53,205,754);c.restore();
    // 随视点扫描书桌。柔边只减淡场景外沿，词句仍由书页透明字层印一次。
    const focus=mix(144,pose.x,.43+.57*close), rise=settle*23;
    function show(mask:typeof panel,X:number,Y:number,k:number,amount:number,maxWidth:number,dy:number) {
      if(amount<=0)return;
      const g=mask.pen;
      g.clearRect(0,0,1000,g.canvas.height);
      const x=Math.min(Math.max(X-(focus+37)*k,X+maxWidth*.5-794*k),X-maxWidth*.5);
      g.drawImage(scene,x,dy,k*794,k*291);
      c.save();c.globalAlpha=amount*presence;c.drawImage(mask.finish(),0,Y);c.restore();
    }
    if(page) {
      // 横屏读到书桌时，若页眉已经滚出，再把小鸟移到右侧净边。
      const edge=ease(15,106,top);
      show(panel,753,1034,.574,foot,431,3+rise*.6);
      show(end,793,0,.389,(1-foot)*(1-edge),303,-11);
      if(edge>0 && foot<1) {
        c.save();c.globalAlpha=presence*edge*(1-foot);
        side.pen.clearRect(0,0,140,228);
        side.pen.drawImage(scene,78-(pose.x+37)*.65,119-(pose.y+34)*.65,516,189);
        c.drawImage(side.finish(),860,top+118);c.restore();
      }
    } else {
      show(panel,148,0,.695,1-foot,342,-11);
      show(end,696,1224,.602,foot,317,-12);
    }
  };
}
