/**
 * 《腊八粥》原页动景。在灶下只看锅外，猜想用蒸气中的轮廓表示。
 * 抱起八儿才投影锅内的原画。碗、筷和锅盖分开，分粥时仍是空碗。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { cut, dot, leaf, mix, ring, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { narrativePaper } from './narrative-paper.ts';

type Art = Extract<LandscapeDesign,{renderer:'porridge'}>['art'];
const { sin, cos, PI } = Math;

function bowl(p:Pen,x:number,y:number,s:number,meat=false) {
  p.save();p.translate(x,y);p.scale(s,s);
  dot(p,0,6,92,12,'#76462d35');
  dot(p,0,0,39,10,'#74908f');
  shape(p,'M-94 -61Q-81 5 0 4Q76 5 94 -61Z',wash(p,-74,1,'#e1f2ed','#f4f3dd','#6f8b94'),'#587382',1.6);
  for(let k=-3;k<4;k++){
    p.save();p.translate(k*21,-18-k*k*2);
    for(const a of [-2.4,-1.68,-.9])leaf(p,0,0,k%2?19:24,6,a,'#1d557da9');
    p.restore();
  }
  dot(p,0,-61,94,20,'#4c728d');dot(p,0,-61,91,17,'#f9fbeb');dot(p,0,-60,86,14,'#98b6bb');
  dot(p,-5,-58,76,10,'#eceee2');
  if(meat)for(let j=1;j<=7;j++) {
    p.save();p.translate((j-4)*15,-65+7*cos(j));p.rotate(.28*sin(j));
    shape(p,'M-17 -4L15 -14 18 3 -18 7Z','#925235','#744b36',2);
    stroke(p,'M-15 2L13 -6','#f5cf9dab',5);p.restore();
  }
  p.restore();
}

function vapor(p:Pen,x:number,y:number,t:number,amount:number) {
  for(let i=0;i<28;i++) {
    const u=(t*(.116+seed(i)*.133)+seed(i+17))%1;
    const dx=x+99*sin(i*2.65)+37*sin(t*1.12+i+u*4),dy=y-(123+76*seed(i+1))*u;
    const r=24+69*u;
    p.save();p.globalAlpha*=amount*sin(u*PI)*.27;
    const g=p.createRadialGradient(dx,dy,0,dx,dy,r);
    g.addColorStop(0,'#fffffc');g.addColorStop(1,'#fffff000');
    dot(p,dx,dy,r,r,g);p.restore();
  }
}

function food(p:Pen,j:number,x:number,y:number,s:number,guess=false){
  const k=j%6;
  p.save();p.translate(x,y);p.rotate(j*1.27);p.scale(s,s);
  const color=['#e5b347','#b96948','#8c2a19','#ae6333','#f6edc7','#b86b47'][k];
  if(k===5){
    shape(p,'M-23 2Q-25 -13 -7 -10C16 -4 17 -14 25 -2Q28 11 9 9Q-18 15 -23 2Z',guess?'#fff8de9f':color);
  }else {
    const size=[5,15,31,26,6,17][k];
    dot(p,0,0,size,size*(.62+.14*(k%2)),guess?'#ffefd2f2':color);
    dot(p,-.38*size,-.23*size,.29*size,.106*size,'#fff2c596',-.26);
    if(k===2)stroke(p,'M25 1l9 -2','#764934',3);
  }
  p.restore();
}

export function createPorridgePainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,i:number){
  const page=narrativePaper(canvas,i===1),p=page.p;
  const lid=cut(ink,15,53,259,190,'M9 150Q-9 78 134 15L149 3 161 4 162 12Q245 -8 251 49C261 102 132 187 42 183Q16 181 9 150Z');
  const supper=cut(ink,481,80,153,133,'M3 5L16 4 113 61Q153 68 146 105Q142 134 67 119Q28 107 76 68Z');
  const bottom=i===2?page.panel(944,456,[[0,0],[.24,1],[.84,1],[.978,0]],[[89,371,113,71,.14]],
    [[0,0],[.1,1],[.88,1],[1,0]]):page.panel(1108,270,[[0,0],[.34,.07],[.54,.51],[.64,1],[.83,1],[1,0]],
      [[254,101,403,97,.02]],[[0,0],[.364,0],[.511,1],[.739,1],[.829,0],[1,0]]);
  const top=i===0?page.panel(0,310,[[0,0],[.22,1],[.64,1],[.89,0]],[[524,139,196,144,.02]],
      [[0,.79],[.22,1],[.318,.9],[.442,0],[1,0]]):
    i===2?page.panel(0,291,[[0,0],[.36,0],[.62,.34],[.821,1],[1,0]],[[395,168,534,96,.045,.73]],
      [[0,0],[.604,0],[.784,1],[.92,.98],[.994,0],[1,0]]):null;

  return (_time:number,t:number,d:number,manual:boolean,presence=1,foot=0,local=0)=>{
    page.start('#fffefa');
    const inPot=ease(a.dry,a.inPot,d),hot=ease(a.inPot,a.steam,d),wait=ease(a.steam,a.shelf,d);
    const stir=ease(a.shelf,a.late,d)*(1-ease(a.late,a.sigh,d));
    const pour=ease(a.hungry+.032,a.bowl,d)*(1-ease(a.split,a.puff-.012,d));
    const share=ease(a.bowl+.032,a.split,d);
    const puff=ease(a.split,a.puff,d)*(1-ease(a.puff,a.think,d));
    const guess=ease(a.think-.014,a.think+.028,d)*(1-ease(a.bean,a.lift,d));
    const up=ease(a.lift,a.look,d),thick=ease(a.look,a.change,d),deep=ease(a.change,a.brown,d);
    const away=ease(a.brown,a.dinner,d),cross=ease(a.dinner,a.chopsticks,d);
    // 视点升高后，圆形的锅沿才逐渐显出椭圆。锅壁和粥面有相同的中心和半径。
    const x=623-279*pour-69*up-174*away,y=226-42*up+16*away;
    const radius=207-64*pour+44*up-109*away,ry=4*up+radius*(up*.348);
    p.fillStyle=wash(p,0,464,'#e5d9c4','#ae8562','#ecd6ad','#d2b791');p.fillRect(0,0,1000,448);
    for(let j=0;j<13;j++){
      const v=j*78-d*38;
      stroke(p,'M'+v+' -4l-6 269','#775c473a',2.9);
    }
    p.fillStyle=wash(p,245,444,'#be9d70','#ecdfc9','#caa172');p.fillRect(0,245,1000,202);
    for(let j=0;j<49;j++)dot(p,seed(j)*1000,251+198*seed(j+7),26+91*seed(j+31),.9,'#815c3622');
    const late=ease(a.shelf,a.hungry,d);
    p.save();p.globalAlpha=.23+.29*late;
    p.fillStyle='#614033';p.fillRect(0,0,1000,245);p.restore();
    p.save();p.translate(129-d*151,0);
    for(let j=0;j<4;j++){
      p.fillStyle=wash(p,0,194,late>.61?'#e7b782':'#fbf9de','#f3e3af');p.fillRect(j*49,38,44,86);
      p.fillRect(j*49,129,44,52);
    }
    p.restore();
    dot(p,x+17,y+125-49*away,radius*1.22,31,'#60372343');
    // 灶口承住锅底，移到晚饭桌时渐隐。
    p.save();p.globalAlpha=1-away;
    shape(p,'M'+(x-radius-15)+' 357h'+(2*radius+30)+'l17 78h'+(-2*radius-64)+'Z',
      wash(p,345,437,'#a68e73','#8f7660','#b49981'),'#805f4687',2);
    dot(p,x,355,radius+15,29,'#6e5744');
    dot(p,x,357,radius-2,24,'#543426');
    dot(p,x,358,radius*.88,12,'#d98c4a');
    for(let j=0;j<11;j++)dot(p,x+radius*.79*sin(j),352,13,6+7*seed(j),'#ffc456ae',.38*sin(4*t+j));
    p.restore();
    const depth=126-29*up-28*away;
    shape(p,'M'+(x-radius)+' '+y+'q19 '+(depth+ry*.91)+' '+radius+' '+(depth+ry*.88)+'q'+(radius-19)+' 1 '+radius+' '+(-depth-ry*.88)+'Z',
      wash(p,y,y+176,'#826f5f','#30373c','#4c4d48'),'#45352b',3);
    if(up>0){
      dot(p,x,y,radius,ry+7,'#40454a');
      p.save();p.beginPath();p.ellipse(x,y,radius-11,Math.max(.01,ry),0,0,PI*2);p.clip();
      p.drawImage(ink,248,103,245,109,x-radius,y-ry,2*radius,2*ry);
      p.fillStyle='rgba(61,21,11,'+(.08+.27*deep)+')';p.fillRect(x-radius,y-ry,radius*2,ry*2);
      for(let j=0;j<36;j++){
        const u=seed(j+41)*2-1,v=seed(j+8)*2-1;
        const xx=x+u*radius*.93,yy=y+v*ry*.77;
        if(j%4)food(p,j,xx,yy,(.28+.25*seed(j))*up*(1+.47*thick));
        else {
          const phase=(t*(.49-.23*thick)+seed(j)*4)%1;
          dot(p,xx,yy,14*phase,9*phase,'#e4c39440');
          ring(p,xx,yy,21,8,phase,'#fff5df92');
        }
      }
      p.restore();
    }
    p.beginPath();p.ellipse(x,y,radius,ry+5,0,0,PI);p.strokeStyle='#5d594e';p.lineWidth=13;p.stroke();
    p.strokeStyle='#eadfc67d';p.lineWidth=2.5;p.stroke();
    p.save();p.translate(x-radius-15+74*up+50*away,321+32*away);
    p.rotate(-.28+.21*up+.69*away);p.scale(.89+.19*away,.89+.19*away);p.drawImage(lid,-203,-126);p.restore();
    if(stir>0){
      p.save();p.translate(x+91*sin(t*1.85),y-5);p.rotate(.39+.22*cos(t*1.85));
      p.globalAlpha=stir;shape(p,'M-23 0Q-13 -16 -8 -79L-8 -159Q-6 -178 5 -163L9 -71 23 0Z','#b8834a','#714b2d',2);p.restore();
    }
    if(inPot<1)for(let j=0;j<32;j++){
      const u=ease(.042+seed(j)*.031,a.inPot,d);
      const side=j%2?1:-1;
      food(p,j,x+side*(154*seed(j+25)+39)*(1-.59*u),y-36-(1-u)*(48+104*seed(j+13)),.75*(1-u));
    }
    vapor(p,x,y,t,hot*(.89-.46*up)*(1-away));
    if(puff>0)vapor(p,x,y-70*puff,t*.75,puff*1.62);
    if(guess>0){
      p.save();p.globalAlpha=guess;
      for(let j=0;j<4;j++)food(p,[3,1,5,2][j],x-159+115*j,118+13*sin(t*1.24+j*2),1.42+.36*sin(d*32+j),true);
      p.restore();
    }
    if(wait>0&&up<1&&away<1){
      // 母子各三碗，父兄各一碗。改口时把第二组三碗中的一只滑到两组中间，两人平分。
      for(let j=0;j<8;j++){
        const x0=891+j*7,y0=354+8*j;
        const col=j%4,row=j<4?0:1,move=j===6?share:0;
        const bx=517+col*103+(col===3?75:0)+row*14+44*move;
        p.save();p.globalAlpha=wait*(1-up)*(j>=2?pour:1);
        bowl(p,mix(x0,bx,pour),mix(y0,278+116*row-58*move,pour),.67-.16*pour);p.restore();
      }
    }
    if(up>0){
      p.save();p.globalAlpha=up;
      p.drawImage(supper,777-68*away,222-74*away,188,163);
      if(away>0){
        p.globalAlpha=away;
        bowl(p,783,336,1.17,true);
        for(const j of [-1,1]){
          p.save();p.translate(541+j*8,305);p.rotate(-.19+j*(.02+.61*cross));
          shape(p,'M-144 -3L133 -6 134 5 -144 3Z','#874927','#5f371f',1);
          stroke(p,'M-140 -2l259 -1','#f8d6a594',2);p.restore();
        }
      }
      p.restore();
    }
    if(!i){
      const compact=manual?0:foot;
      top?.(.99,-82,1,.552);
      if(compact>0){
        bottom(compact*mix(.55+.45*presence,presence,ease(a.hungry,a.hungry+.028,d)),362,55,.48);
        page.margin(compact*(1-ease(571,688,local)),local,x,y-.9*ry,.387);
      }else{
        bowl(page.sheet,801,1286,.65);bowl(page.sheet,865,1301,.64);
        page.sheet.save();page.sheet.translate(627,1284);page.sheet.rotate(-.09);
        page.sheet.drawImage(supper,-93,-90,177,154);page.sheet.restore();
      }
    }else if(i===1){
      const hidden=manual?0:Math.max(foot,1-ease(595,701,local));
      bottom(presence*(1-.89*hidden),363,61,.474);
      if(hidden>0){
        page.margin(hidden*(1-pour),local,x,y+3,.457);
        if(pour>.01) {
          // 页边在老师签下方。把桌上的两排转成两列，父兄的两只另放在下方。
          const c=page.sheet;c.save();c.globalAlpha=pour*hidden;
          for(let j=0;j<8;j++){
            const move=j===6?share:0;
            bowl(c,28+68*Math.floor(j/4)-34*move,local+417+37*(j%4)+(j%4===3?37:0)+31*move,.258);
          }
          c.restore();
        }
      }
    }else{
      bottom(1,0,-4);top?.(foot,587,101,.408);
    }
    page.finish();
  };
}
