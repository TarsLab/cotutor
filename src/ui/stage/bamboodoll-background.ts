/**
 * 《竹节人》。把纸上看到的两端鞋线接到桌子下面，在桌缝边看一松一紧。
 * 九截竹管各自转动，脚底贴桌，膝盖和胳膊肘按两段竹管的长度求位置。卡线时只停住一边。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { softEdge } from './scene-edge.ts';
import { brush, cut, dot, grain, liftPaper, mix, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign,{renderer:'bamboodoll'}>['art'];
const { sin, cos, PI, hypot, atan2 } = Math;

type Point = [number, number];

function tube(c:Pen,u:Point,v:Point,r:number,dark:boolean,face=false){
  const dx=v[0]-u[0],dy=v[1]-u[1],h=Math.max(1,hypot(dx,dy)-3);
  c.save();c.translate(u[0],u[1]);c.rotate(atan2(-dx,dy));c.translate(0,1.5);
  const tint=c.createLinearGradient(-r,0,r,0);
  const colors=dark?['#563221','#bd7856','#e2af76','#874d30','#512c20']:['#695134','#ceb376','#fee29c','#b99c5f','#786044'];
  colors.forEach((h,j)=>tint.addColorStop(j/4,h));
  c.fillStyle=tint;c.fillRect(-r,0,r*2,h);
  for(let j=0;j<7;j++){
    const x=r*(seed(j*2)-.5)*1.6;
    stroke(c,'M'+x+' 1L'+(x+.45)+' '+h,'#5c3f2857',.67);
  }
  dot(c,0,0,r,3.8,colors[2]);dot(c,0,0,r*.62,1.87,colors[0]);
  dot(c,0,h,r,3.7,colors[0]);dot(c,0,h,r*.68,1.8,'#382e20');
  if(face){
    for(const s of [-1,1]){
      dot(c,6*s,16,1.9,2.8,'#282820');
      stroke(c,'M'+(s*3)+' 11l'+(s*6)+' -3','#492b19',1.7);
      dot(c,s*(r-2),35,2.3,3.3,'#38281b');
    }
    stroke(c,dark?'M-5 24Q0 28 5 24':'M-5 24L4 22','#413321',2);
  }
  c.restore();
}

// 两端都受线牵住时，关节在两只等半径圆的交点。用同一侧的交点，避免摆过中线时翻肘。
function bend(a:Point,b:Point,len:number,sign:number):Point{
  const dx=b[0]-a[0],dy=b[1]-a[1],n=Math.max(.1,hypot(dx,dy));
  const h=Math.sqrt(Math.max(0,len*len-n*n*.25))/n*sign;
  return [(a[0]+b[0])*.5-dy*h,(a[1]+b[1])*.5+dx*h];
}

function puppet(c:Pen,t:number,dark:boolean,tension:number,energy:number,spread:number,shaft:number,thread:number,
    stick:number,helmet:number,fly:number,open:number){
  const sign=dark?-1:1,u=t*9+sign;
  const sway=sin(u)*energy;
  const lift=.68*tension+.32*tension*(1-energy*.5+.49*sway);
  const hip:Point=[sway*7,-29-39*lift+spread*27];
  const angle=sway*.24+sign*(1-tension)*.28;
  const along=(h:number,w=0):Point=>[hip[0]+h*sin(angle)+w*cos(angle),hip[1]-h*cos(angle)+w*sin(angle)];
  const crown=along(99,0),hands:Point[]=[];
  const limbs=[] as {heel:Point,knee:Point,hip:Point,arm:Point,elbow:Point,palm:Point}[];
  for(const s of [-1,1]){
    const heel:Point=[s*(38+8*(1-tension)+21*spread),0];
    const hipEnd=along(0,s*8),knee=bend(hipEnd,heel,39,-s);
    const arm=along(64,s*13);
    const palm:Point=[arm[0]+s*(22+39*tension+3*energy*sin(u+1)),arm[1]+43-51*tension+s*sway*34];
    const elbow=bend(arm,palm,37,s);
    hands.push(palm);
    limbs.push({heel,knee,hip:hipEnd,arm,elbow,palm});
    c.save();c.globalAlpha*=thread;
    stroke(c,'M'+[palm,elbow,arm,hipEnd,knee,heel].map(q=>q.join(' ')).join('L'),'#625440',3);
    const end=heel[0]*.49+9*sway,len=33+67*tension+open*19;
    stroke(c,'M'+heel.join(' ')+'Q'+(heel[0]+s*43*(1-tension))+' 29 '+end+' '+len,'#7d5b34',2.9);
    dot(c,end,len,5.7,4,'#816546');c.restore();
  }
  if(shaft>0){
    c.save();c.globalAlpha*=shaft;
    tube(c,crown,hip,14,dark,true);
    c.restore();
  }
  const shift=(v:Point,s:number,delta:number):Point=>[v[0]+s*spread*delta,v[1]-spread*(27+delta*.53)];
  if(spread<1){
    c.save();c.globalAlpha*=ease(0,.23,1-spread);
    for(const [j,l] of limbs.entries()){
      const s=j?1:-1;
      for(const [a,b,w] of [[l.hip,l.knee,21],[l.knee,l.heel,39],[l.arm,l.elbow,26],[l.elbow,l.palm,46]] as const)
        tube(c,shift(a,s,w),shift(b,s,w),10,dark);
    }
    c.restore();
  }
  if(stick>0){
    c.save();c.globalAlpha*=stick;
    const [x,y]=hands[dark?0:1];
    c.translate(x,y);c.rotate(sign*(.51+sway*.65));
    stroke(c,'M-1 -74V56','#8b502b',7);
    if(dark)shape(c,'M0 -65Q-22 -77 0 -86Q0 -69 15 -73Q15 -67 0 -65Z','#797377','#584b3e',2.5);
    else stroke(c,'M0 -65v8M0 42v8','#e2ba54',7);
    stroke(c,'M0 -51q24 '+(-6+sway*7)+' 42 -3','#bd3527',5);c.restore();
  }
  if(helmet>0&&fly<1){
    c.save();c.globalAlpha*=helmet*(1-ease(.57,1,fly));
    c.translate(crown[0]-133*fly,crown[1]-28-125*Math.sin(PI*.92*fly));
    c.rotate(fly*7);
    shape(c,'M-28 29L-24 3L0 -13L25 3L27 29Q2 13 -28 29Z','#486f7b','#285058',2);
    shape(c,'M-10 -8L-3 -38L11 -36L7 -8Z','#bd4734');c.restore();
  }
}

function table(){
  const c=layer(592,406);
  c.fillStyle=wash(c,0,406,'#faf6ed','#f7f1e5','#dbad76','#a77148');c.fillRect(0,0,592,406);
  shape(c,'M0 195L590 168V302L0 321Z',wash(c,171,316,'#eee1bd','#dec293','#c99971'),'#95563a',2);
  for(let j=0;j<51;j++){
    const y=205+seed(j+3)*107,x=seed(j)*657-54;
    stroke(c,'M'+x+' '+y+'q20 2 56 -1t66 -4',j%2?'#8c603747':'#fff5d555',.8+seed(48+j));
  }
  stroke(c,'M-4 269L135 268L193 265L334 268L433 266L601 266','#623d28',11);
  stroke(c,'M0 273L192 271L292 275L590 273','#fff5d7',2);
  shape(c,'M0 321L592 302V404H0Z','#9b6943');
  shape(c,'M49 333L545 317V409H49Z','#5e4936');
  for(let j=0;j<4;j++){
    const x=41+129*j;
    dot(c,x,309-x*.033,3,2,'#593722');
  }
  return c.canvas;
}

function view(c:Pen,t:number,d:number,a:Art,desk:HTMLCanvasElement){
  const body=ease(a.poles,a.torso,d), free=1-ease(a.torso,a.arms,d),thread=ease(a.arms,a.string,d);
  const contact=ease(a.string,a.desk,d), taut=ease(a.slit,a.pull,d);
  const play=ease(a.pose,a.swing,d)*(1-ease(a.down,a.empty,d))+ease(a.glass,a.teacher,d);
  const duo=ease(a.swing,a.pair,d),stuck=ease(a.pair+.02,a.jam,d)*(1-ease(a.jam+.014,a.gear-.01,d));
  const armed=ease(a.jam+.014,a.gear,d),helmet=ease(a.gear+.02,a.shell,d),fly=ease(a.loose-.014,a.loose,d);
  const book=ease(a.ring,a.screen,d),collapse=ease(a.screen+.032,a.down,d),take=ease(a.down,a.empty,d);
  const watch=ease(a.empty,a.glass,d),come=ease(a.glass,a.teacher,d),bye=ease(a.teacher,a.quiet,d);
  c.fillStyle='#fffaf1';c.fillRect(0,0,592,406);
  c.save();c.globalAlpha=contact;c.drawImage(desk,0,0);c.restore();
  if(body<1){
    c.save();c.globalAlpha=1-body;
    tube(c,[184,253],[410,184],14,false);
    c.restore();
  }
  if(watch>0){
    c.save();c.globalAlpha=watch;
    shape(c,'M0 239L0 0H592V224L575 213V11H31V220Z','#547a6e');
    shape(c,'M0 160H592V186H0Z','#bbceb6');c.restore();
  }
  const awake=1-take+come;
  for(const j of [0,1]){
    if(j&&duo===0)continue;
    const k=j?duo:1, x=j?732-311*duo:287-102*duo;
    const tension=j?1:taut;
    const s=.84+.27*contact-.117*duo-.13*watch;
    c.save();c.globalAlpha*=k*awake;
    c.translate(x,266-126*take*(1-watch));c.scale(s,s);
    puppet(c,t+.27*j,!!j,tension,play*(1-(j?0:stuck)),free,body,thread,armed,j?0:helmet,fly,watch);
    c.restore();
  }
  if(book>0&&collapse<1){
    c.save();c.translate(77,337);
    c.scale(1,Math.max(.018,book-collapse));c.globalAlpha=book;
    shape(c,'M0 0L15 -221L221 -249L436 -212L450 0L210 -15Z','#779a91','#46665d',3);
    stroke(c,'M221 -249L210 -16M13 -211L210 -238L435 -201','#f7ebd6',5);
    shape(c,'M84 -171H183V-131H84Z','#dfcba6');c.restore();
  }
  if(watch>0){
    c.save();c.globalAlpha=watch;
    const v=42+69*bye;
    shape(c,'M0 0H'+v+'V406H0ZM592 0H'+(591-v)+'V406H592Z','#416f65');
    stroke(c,'M44 387L551 387','#558c80',32);
    for(let j=0;j<45;j++)dot(c,seed(j*4)*643,377+52*seed(j+28)-77*bye,33,13,j%2?'#6e994f':'#53794b',sin(j)+.08*sin(2*t+j));
    c.restore();
  }
}

export function createBamboodollPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,i:number){
  const c=brush(canvas),paper=grain(c),desk=table();
  const doll=liftPaper(cut(ink,0,0,288,292));
  const two=liftPaper(cut(ink,288,0,498,342));
  const edge=softEdge(592,406,[[0,0],[.14,1],[.89,1],[1,0]],[[0,0],[.133,1],[.91,1],[1,0]]);
  const close=softEdge(351,388,[[0,0],[.11,1],[.89,1],[1,0]],[[0,.1],[.125,1],[.91,1],[1,0]]);
  const p=edge.pen;
  return (_time:number,t:number,d:number,_manual:boolean,presence=1,foot=0,viewport=0)=>{
    const bottom=i===3?430:1366;
    c.fillStyle='#fff';c.fillRect(0,0,1000,1414);
    c.fillStyle=wash(c,0,bottom,'#fffaf2','#fff','#fff','#faf6ee');c.fillRect(0,0,1000,bottom);
    const original=1-ease(0,a.poles,d),duo=ease(a.swing,a.pair,d);
    view(p,t,d,a,desk);
    if(original>0){
      p.save();p.globalAlpha=original;
      p.fillStyle='#fffaf3';p.fillRect(0,0,592,406);
      if(i===1)p.drawImage(two,43,56,493,337);
      else p.drawImage(doll,94,10,349,355);
      p.restore();
    }
    const scene=edge.finish();
    c.save();c.globalAlpha=presence;
    if(!i){
      close.pen.clearRect(0,0,351,388);
      const w=mix(334,592,duo);
      close.pen.drawImage(scene,(592-w)*.5,0,w,406,0,10+74*duo,351,369-138*duo);
      c.drawImage(close.finish(),7,846);
      if(foot>0){
        c.save();c.globalAlpha*=foot;c.drawImage(scene,669,0,296,204);c.restore();
      }
    }else if(i===1){
      c.drawImage(scene,413,73,587,411);
      if(foot>0){
        c.save();c.globalAlpha*=foot;
        c.drawImage(scene,399,1275,153,91);c.restore();
      }
    }else if(i===2){
      // 这整页是连续正文，窄页边只放一个身位。翻到页脚再接回桌缝的全景。
      c.save();c.globalAlpha*=.079;
      c.drawImage(scene,31,302,918,675);c.restore();
      c.save();c.globalAlpha*=foot;
      c.drawImage(scene,0,13,592,378,876,239+Math.max(0,Math.min(851,viewport)),124,82);
      c.restore();
      c.save();c.globalAlpha*=1-foot;c.drawImage(scene,444,1274,150,91);c.restore();
    }else{
      c.save();c.globalAlpha*=.10;c.drawImage(scene,0,14,1000,409);c.restore();
      c.drawImage(scene,691,323,180,108);
    }
    c.restore();c.fillStyle=paper;c.fillRect(0,0,1000,bottom);
  };
}
