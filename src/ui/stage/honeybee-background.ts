/**
 * 《祖父的园子》。沿两张原画从榆树走到菜畦，页三沿瓜架抬头，留出童年躺下仰望的天空。
 * 谷穗、狗尾草以穗梗为轴，扬起的水按同一次抛掷落下，朗读停住时仍有微风。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { softEdge } from './scene-edge.ts';
import { brush, dot, grain, leaf, mix, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign,{renderer:'honeybee'}>['art'];
const { sin, cos, PI } = Math;

function flower(c:Pen,x:number,y:number,s:number,open:number,yellow=false){
  c.save();c.translate(x,y);c.scale(s,s);c.rotate(-.19);
  for(let n=0;n<2;n++){
    c.save();c.scale(1,n===1?-.94:1);
    for(let j=0;j<6;j++) {
      const k=j+n*8,u=(j-2.5)*.49*open, r=(40+seed(k)*13)*(1-n*.29);
      const paint=yellow?['#e89326bb','#f9ba25ea','#f6d733cc']:['#e575639b','#fa9d79ef','#de5345c9'];
      leaf(c,0,0,r,26,-PI/2+u,paint[(j+n)%3]);
    }
    c.restore();
  }
  dot(c,0,0,12,9,'#ab5d36');
  for(let j=0;j<27;j++)dot(c,19*(seed(j)-.5),13*(seed(j+8)-.5),2.1,2.4,'#ffda64');
  c.restore();
}

function bee(c:Pen,x:number,y:number,t:number,flying:number,scale:number){
  c.save();c.translate(x,y);c.rotate(.38-.53*flying);c.scale(scale,scale);
  const wing=.16+flying*(.45+.43*sin(35*t));
  for(const dir of [-1,1]){
    c.save();c.translate(2,-4);c.rotate(-.8*dir);
    dot(c,0,-26*wing,8,31*wing,'#e5fafaac');
    stroke(c,'M0 1L-2 '+(-49*wing),'#6096ab9e',1.2);c.restore();
  }
  const dark='#3c352d';
  stroke(c,'M-8 6L-15 14L-18 16M-2 8L-4 14L-9 17M7 5Q3 14 10 15',dark,1.9);
  dot(c,-11,0,18,11,'#edb636');
  c.save();c.clip();
  stroke(c,'M-26 -13Q-22 -3 -26 11M-16 -11Q-12 -6 -16 11M-6 -11Q-2 0 -6 11',dark,5);c.restore();
  dot(c,3,-2,13,13,'#9e5a24');
  for(let j=0;j<59;j++){
    const a=j*2.4,r=Math.sqrt(seed(j+2))*15;
    dot(c,2+cos(a)*r,-3+sin(a)*r,2.6,1.1,j%3?'#e7992bbf':'#ffcf6fc9',a);
  }
  dot(c,15,0,8,8,dark);dot(c,17,-2,1.8,1.8,'#fffcdf');
  stroke(c,'M16 -7Q18 -15 23 -14M18 -5Q26 -11 29 -8',dark,1.3);c.restore();
}

function hat(c:Pen,x:number,y:number,s:number,angle:number) {
  c.save();c.translate(x,y);c.rotate(angle);c.scale(s,s);
  dot(c,0,8,91,23,'#4651294f');
  dot(c,0,0,91,24,'#be8540');
  dot(c,0,-4,91,24,'#f8d37b');
  for(let j=0;j<81;j++){
    const q=2*PI*j/81;
    stroke(c,'M0 -4L'+(cos(q)*89)+' '+(20*sin(q)-4),'#9a5b2559',1.5);
  }
  shape(c,'M-48 -5Q-46 -52 -20 -55Q12 -62 30 -49Q45 -40 48 -5Q10 18 -48 -5Z',
    wash(c,-55,2,'#f8de8b','#e6ab48','#bd793a'),'#b27436aa',2);
  for(let k=0;k<6;k++)stroke(c,'M'+(-30-3*k)+' '+(-47+7*k)+'q'+(30+3*k)+' 12 '+(60+6*k)+' 0','#fff6aa92',2.7);
  stroke(c,'M-46 -11Q0 9 46 -11','#9a5934',7);
  stroke(c,'M-45 -12Q0 7 45 -12','#d4783f',2);c.restore();
}

// 谷穗带分枝和一粒粒的谷子。狗尾草的细毛向穗轴两旁伸出。
function heads(fluffy:boolean){
  const p=layer(392,220);
  p.translate(112,212);p.scale(1.4,1.4);
  const curve=(z:number)=>[9+z*104,-76-100*z+84*z*z];
  stroke(p,'M0 16Q-4 -51 9 -76Q61 -126 113 -92','#749140',3.8);
  leaf(p,1,-23,78,21,-.63,'#799e4a');
  leaf(p,3,-43,71,17,-2.31,'#93a854');
  for(let j=0;j<44;j++){
    const u=j/44,[x,y]=curve(u),r=Math.pow(sin(PI*u),.46);
    if(fluffy){
      dot(p,x,y,7,10*r,'#8eac43');
      for(let k=0;k<14;k++){
        const x2=x+8+seed(j*14+k)*10,y2=y+(k%2?1:-1)*r*(7+seed(j*7+k)*12);
        stroke(p,'M'+x+' '+y+'L'+x2+' '+y2,k%3===0?'#709144aa':'#c5cf68',1);
      }
    }else{
      const l=(j%2?1:-1)*r*(7+12*seed(j));
      stroke(p,'M'+x+' '+y+'l6 '+l,'#ac7625',1.3);
      for(let k=0;k<4;k++)dot(p,x+6+seed(j*7+k)*6,y+k*l/4,3.1,3.8,
        ['#c4892a','#f3be47','#fbe390','#d99832'][(k+j)%4],-.41);
    }
  }
  return p.canvas;
}

function dragonfly(c:Pen,x:number,y:number,t:number){
  c.save();c.translate(x,y);c.rotate(-.12);
  stroke(c,'M-56 0L0 0','#bc4b39',5);
  for(let j=0;j<7;j++)stroke(c,'M'+(-8*j)+' -2v4','#ffb455',1);
  for(const k of [-1,1]){
    c.save();c.scale(1,k*(.75+.23*sin(t*24)));
    for(const q of [-.67,.06]){
      leaf(c,0,1,58,19,q-PI/2,'#f7fdf2b8');
      stroke(c,'M0 0L'+(54*sin(q))+' '+(-54*cos(q)),'#887052aa',1.3);
    }
    c.restore();
  }
  dot(c,0,0,9,6,'#d46d28');dot(c,10,-1,6,7,'#9f391e');dot(c,12,-3,2,2,'#412722');c.restore();
}

function splash(c:Pen,d:number){
  for(let j=0;j<98;j++){
    // 离开水瓢的时刻稍有错开，所有水珠只飞一次。
    const u=1.16*d-.14*seed(j);
    if(u<0||u>1)continue;
    const x=162+u*(217+seed(j*13)*584),vy=48+seed(35+j)*83;
    const y=1357-4*u*(1-u)*vy+22*u, s=3.6+seed(j+3)*3;
    const a=Math.atan2(4*(2*u-1)*vy,227+seed(j*13)*583);
    dot(c,x,y,s*1.38,s,'#509dbcda',a);dot(c,x-1,y-1,s*.91,s*.69,'#efffff',a);
  }
}

function vine(c:Pen,d:number,t:number){
  c.save();c.translate(1010,1003);
  c.rotate(.19*sin(t*.7)*.16);c.scale(1,-.52);
  stroke(c,'M-26 0L-75 229M-226 -23L-125 232','#a18c5c',8);
  stroke(c,'M-409 182l420 26','#84704b',6);
  const stem=new Path2D();stem.moveTo(-125,2);
  for(let j=1;j<=60;j++){
    const u=j/60;
    if(u>d)break;
    const x=-125-238*u+56*sin(u*4.74),y=8+162*(1-(u-1)**2)+12*sin(14*u);
    stem.lineTo(x,y);
    const s=ease(u,u+.2,d);
    if(j%7===2&&s>0) {
      for(let k=0;k<3;k++)leaf(c,x,y,s*(k===1?68:53),s*48,
        .42*k-2.16+(j%2?-.67:2.7),k===1?'#73a64f':'#81ae4bce');
    }
    if(j%21===12&&s>0)flower(c,x,y,.61*s,s,true);
  }
  stroke(c,stem,'#688a42',3.6);
  const s=ease(.73,.94,d);
  if(s>0){
    c.scale(1,-1);
    c.translate(-298,-167);c.rotate(.21+.04*sin(t));c.scale(s,s);
    stroke(c,'M0 0Q-10 6 -3 26','#54712b',4);
    shape(c,'M-3 14C-17 21 -28 105 -6 113C20 109 13 14 -3 14',wash(c,12,112,'#246345','#619443','#9aaf4c'));
    stroke(c,'M-6 24Q-15 69 -10 103','#ced77e',2);
    for(let k=0;k<28;k++)dot(c,-13+20*seed(k),27+71*seed(k+12),.93,1.42,'#ffea79ae');
  }
  c.restore();
}

export function createHoneybeePainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,i:number){
  const c=brush(canvas),paper=grain(c);
  const stems=i===1?[heads(false),heads(true)]:[];
  const branch=softEdge(620,337,[[0,1],[.63,.96],[1,0]],[[0,1],[.83,1],[1,0]]);
  branch.pen.drawImage(ink,0,0,573,311,0,0,620,337);
  branch.reserve(502,72,256,180,.11);
  branch.reserve(320,333,309,171,.13);
  const leaves=branch.finish();
  const ground=softEdge(1000,256,[[0,0],[.48,.72],[.77,.98],[1,.9]]);
  if(!i)ground.reserve(210,58,733,151,.11,.72);
  const p=ground.pen;
  return (_time:number,t:number,d:number,_manual:boolean,presence=1,foot=0)=>{
    c.fillStyle='#fff';c.fillRect(0,0,1000,1414);
    const sky=i===2?990:1372;
    const wind=ease(a.tree,a.breeze,d)*(1-ease(a.breeze,a.light,d));
    const light=ease(a.breeze,a.light,d),sleep=ease(a.cloud,a.nap,d);
    const move=i*.255+d*.44,px=21+move*671;
    c.drawImage(ink,746+102*d,48,593,709,0,0,1000,sky);
    c.fillStyle='rgba(65,135,159,'+(.085*wind+.094*sleep)+')';c.fillRect(0,0,1000,sky);
    c.save();c.fillStyle=wash(c,0,138,'#ffffffac','#ffffff00');c.fillRect(0,0,1000,138);c.globalAlpha=presence;
    if(i===0||foot>0){
      c.save();if(i)c.globalAlpha*=foot;
      const fly=1-ease(a.hover,a.rest,d)+ease(a.rest+.011,a.tree-.017,d);
      const exit=ease(a.rest+.032,a.tree+.015,d);
      const sx=812+5*sin(t),sy=204+44*exit;
      c.save();c.translate(-212*d-(i?153:0),-47*d);
      c.rotate((.012+.05*wind)*sin(t*1.32));c.scale(1+.27*d,1+.28*d);
      c.drawImage(leaves,-4,-14);
      for(let j=0;j<42;j++){
        const x=380*seed(j+3),y=(1-x/530)*192*seed(j+85);
        const g=sin(t*1.41+j*13);
        if(j<15||light>0)leaf(c,x,y,21+17*seed(j),11,.65+.32*g,
          light>0&&g>.16?'#e7ed80ba':'#5e964081');
      }
      if(wind>0){
        c.globalAlpha*=wind;
        for(let j=0;j<63;j++){
          const y=(t*195+seed(j)*318)%318;
          stroke(c,'M'+(524*seed(j+43)-y*.16)+' '+y+'l-3 13','#65879385',1.3);
        }
      }
      c.restore();
      c.save();c.globalAlpha*=1-ease(a.tree,a.light,d);
      stroke(c,'M1010 473Q941 229 '+sx+' '+sy,'#568039',4);
      leaf(c,891,260,95,56,-.86,'#80a739');
      leaf(c,915,291,100,52,-2.5,'#92b657a1');
      flower(c,sx,sy,1.13,1);
      const x=mix(679,sx-7,ease(.01,a.rest,d))+fly*18*cos(t*.61)+exit*326;
      const y=sy-57-54*fly+fly*23*sin(t*2.21)-155*exit;
      bee(c,x,y,t,fly,1.12+.31*ease(.04,a.hover,d));c.restore();
      c.restore();
    }
    if(i!==2) {
      p.clearRect(0,0,1000,256);
      p.drawImage(ink,px,822,588,195,0,-76,1000,344);
      if(!i) {
        const h=ease(a.light,a.hats,d);
        p.save();p.globalAlpha=h;
        hat(p,989-204*h,157+4*sin(t),.97,-.13);
        hat(p,1041-123*h,191+6*sin(t+.6),.63,.18);p.restore();
      }
      c.drawImage(ground.finish(),0,1116);
    }
    if(i===1){
      const inspect=ease(a.weeds,a.ears,d)*(1-ease(a.ears,a.dragonfly,d));
      const scale=.71+.33*inspect;
      for(let k=0;k<2;k++){
        c.save();c.globalAlpha*=1-foot;c.translate(184+326*k-52*inspect,1366);c.scale(scale,scale);
        c.rotate(.036*sin(t*1.6+k*2));
        c.drawImage(stems[k],-80,-157,280,157);c.restore();
      }
      if(foot>0&&inspect>0){
        // 这一句在纸的中腰。矮窗还没有看到菜畦时，借页边的空地看清两穗。
        c.save();c.globalAlpha*=foot*inspect;
        for(let k=0;k<2;k++){
          c.save();c.translate(k?988:19,619+k*31);
          c.scale(k?-.4:.54,.81);c.rotate(.04*sin(t*1.7+k));
          c.drawImage(stems[k],-80,-83,280,157);c.restore();
        }
        c.restore();
      }
      const u=ease(a.ears+.007,a.water-.012,d);
      dragonfly(c,-83+1234*u+28*cos(t),1267+28*sin(9*u)+12*sin(2.2*t),t);
      splash(c,ease(a.water,a.drops,d));
    }
    if(i===2){
      const climb=ease(a.drops,a.growth+.021,d);
      c.save();c.globalAlpha*=1-.81*sleep;
      vine(c,climb,t);c.restore();
      const skyward=ease(a.growth,a.cloud+.03,d);
      for(let j=0;j<3;j++){
        const x=1244+j*190-skyward*610+22*cos(j+t*.23);
        for(let k=0;k<10;k++)dot(c,x+126*seed(k+9),782+39*j+54*seed(k+2),69,40,'#ffffff76');
      }
      for(let j=0;j<3;j++){
        const u=ease(a.growth+.007*j,a.cloud+.014*j,d);
        c.save();c.translate(1031-u*564,822+j*6+14*sin(j+t+7*u));
        c.scale(1-ease(.91,.927,d),.62);
        for(const q of [-1,1])leaf(c,0,0,q*(16+10*sin(13*t+j)),22,.58,j===2?'#fff':'#f4b53f');
        c.restore();
      }
      hat(c,1167-skyward*301-102*sleep,958+11*sleep+2*cos(t*.76),1+.05*sleep,-.21+.39*sleep);
    }else if(i===0&&foot>0){
      c.globalAlpha*=foot;
      dragonfly(c,953+15*sin(t),698+83*cos(t*.87),t);
    }
    c.restore();
    c.fillStyle=paper;c.fillRect(0,0,1000,sky);
  };
}
