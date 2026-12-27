/**
 * 《匆匆》的原页画笔。燕子、柳色和花可以回到原处，窗光却只朝一个方向走。
 * 物件在同一张桌上，在画里来回观察时也能依着光的位置找到对应的句子。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { softEdge } from './scene-edge.ts';
import { brush, cut, dot, grain, leaf, liftPaper, mix, ring, seed, shape, stroke, wash, willow, type Pen } from './scene-watercolor.ts';
import { ripples } from './upper-river.ts';

type Art = Extract<LandscapeDesign,{renderer:'dayflow'}>['art'];
const { cos, sin, PI } = Math;

function porcelain(){
  const p=layer(1000,351);
  p.translate(126,220);
  dot(p,12,75,143,13,'#714b3829');
  shape(p,'M-117 -2Q-116 69 -81 72Q0 79 81 72Q116 69 117 -2Z',
    wash(p,0,77,'#91a1a2','#fffef1','#c3d8ce','#8b9d9e'),'#5a8189',1.6);
  dot(p,0,-3,119,35,'#66878a');dot(p,0,-4,116,32,'#f8f7de');
  dot(p,0,-4,110,28,wash(p,-34,23,'#7e9a9a','#d8e6d9','#a0c6c3'));
  stroke(p,'M-114 21C-98 64 105 64 114 21M-111 28C-95 68 94 68 111 28','#477987',1.8);
  p.translate(194,17);
  dot(p,10,53,73,8,'#5948382d');
  shape(p,'M-62 0Q-53 35 -22 44L-22 51Q0 57 22 51V44Q55 34 62 0Z',
    wash(p,0,53,'#eeefdf','#fdfbed','#b5cfc7','#61839c'),'#668893',1.6);
  for(let j=-2;j<=2;j++){
    const y=24-j*j*2;
    leaf(p,18*j,y,9,7,-2,'#4382a5');leaf(p,18*j,y,8,7,-.41,'#5c99b2');
  }
  dot(p,0,0,62,15,'#4d7d94');dot(p,0,0,59,12,'#e9efe4');
  dot(p,0,-7,49,14,'#fffff5');
  for(let j=0;j<81;j++){
    const x=(seed(j)-.5)*92,y=-9+seed(j+2)*13-9*cos(x*.034);
    dot(p,x,y,3.1,1.8,j%3?'#fffef3':'#e5e9db',j);
  }
  stroke(p,'M30 -8L93 -76M45 -8L104 -72','#785643',5);
  p.translate(501,0);
  dot(p,0,26,139,20,'#4434332c');
  shape(p,'M-95 -41Q0 -14 126 -44Q106 -8 125 29Q-1 56 -111 24Q-89 -10 -95 -41Z',
    wash(p,-35,35,'#bfd3c9','#f6f4e0','#87ada9'),'#789898',1.4);
  stroke(p,'M-76 -30Q-39 2 -79 29M-70 -30Q-30 2 -73 29','#689495',2.5);
  return p.canvas;
}

// 手从右下方伸过来。四指依次合拢，留在指缝的光从拇指外沿漏走。
function holdLight(p:Pen,x:number,y:number,reach:number){
  p.save();p.translate(x,y);p.rotate(-.07*reach);
  const skin=wash(p,-102,53,'#edbe94','#f1c9a0','#c0805c');
  const edge='#a86747ad';
  for(let j=0;j<4;j++){
    const l=[62,83,89,79][j];
    p.save();p.translate(-13+11*j,-1-j*12);
    p.rotate(.13+.09*j-(1-reach)*.17*j);
    shape(p,'M3 14L-'+l+' 12Q-'+(l+21)+' 2 -'+(l+3)+' -4L-35 -7Q-14 -11 7 -7Z',skin,edge,1.4);
    stroke(p,'M-42 1l0 5','#ba8159',.9);p.restore();
  }
  shape(p,'M-20 -41Q39 -69 71 -34L194 13L162 90L70 39Q16 49 -13 15L-24 10Q-5 -4 -20 -41Z',skin,edge,1.3);
  shape(p,'M42 8Q14 -17 -34 -13Q-60 -8 -65 6Q-59 15 -40 11Q-19 13 -9 21Q24 54 71 39',skin,edge,1.5);
  stroke(p,'M-56 3Q-45 -6 -38 0L-40 7Q-54 11 -56 3','#cd9973',1.4);
  shape(p,'M126 -17L261 18L266 163L97 71Z',wash(p,-8,93,'#799997','#385868'),'#314e56',1.4);
  stroke(p,'M135 -12L107 73M142 -9L115 76','#afc7bd',2.3);
  p.restore();
}

function windowLight(p:Pen,x:number,alpha:number){
  p.save();p.globalAlpha*=alpha;
  p.translate(x,209);p.transform(1,.075,-.54,1,0,0);
  for(let j=0;j<3;j++){
    p.fillStyle=wash(p,-172,161,'#fff9db26','#fff4b0a8','#fff2b384','#fff8dec7');
    p.fillRect(-93+j*66,-229,56,191);p.fillRect(-93+j*66,-28,56,156);
  }
  p.restore();
}

function blossom(p:Pen,x:number,y:number,r:number){
  for(let j=0;j<5;j++){
    const a=j*2*PI/5;
    dot(p,x+r*.54*cos(a),y+r*.54*sin(a),r*.59,r*.43,j%2?'#efaaa2':'#f6bbb4',a);
  }
  dot(p,x,y,r*.23,r*.23,'#be6650');dot(p,x-1,y-1,r*.12,r*.13,'#ffdf87');
}

export function createDayflowPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,i:number){
  const c=brush(canvas),paper=grain(c),view=layer(1000,390),things=porcelain();
  const high=softEdge(1000,392,[[0,.86],[.15,1],[.74,.99],[.91,.6],[1,0]]);
  const low=i?null:softEdge(1000,406,[[0,0],[.31,.19],[.49,.56],[.68,.98],[.89,1],[1,0]],
    [[0,.14],[.37,.16],[.52,.64],[.59,1],[1,1]]);
  const big=liftPaper(cut(ink,1001,92,119,85,'M3 79L35 61L23 40L26 2L41 27L52 40L69 41L74 48L115 57L84 70L55 69L53 57L19 84L33 66Z'));
  const small=liftPaper(cut(ink,1142,59,76,77,'M2 38L49 40L69 2L71 47L59 55L29 71L34 56L0 40Z'));
  const curtain=liftPaper(cut(ink,0,0,716,241),158,247);
  const glide=(p:Pen,t:number,d:number)=>{
    const leave=ease(0,a.gone,d),home=ease(a.gone,a.return,d);
    const late=ease(a.mist,a.again,d);
    const x=(d<a.gone?mix(290,1208,leave):mix(-159,271,home))+207*late;
    p.save();p.globalAlpha=(1-ease(.029,a.gone,d))+ease(a.gone,a.return,d)*(1-ease(a.return,a.willow,d))+late;
    p.translate(x,138-77*leave+64*home+9*sin(t*.79));
    p.rotate(-.04+.064*sin(t*.97));p.drawImage(big,-69,-49,155,111);
    p.translate(105,-42+7*sin(t*1.3));p.rotate(-.05*sin(1.34*t));p.drawImage(small,-32,-54,84,87);p.restore();
  };
  return (_read:number,t:number,d:number,manual:boolean,presence=1,foot=0)=>{
    c.fillStyle='#fff';c.fillRect(0,0,1000,1414);
    const sky=high.pen;sky.fillStyle=wash(sky,0,364,'#ebecda','#fdfbf2','#fff');sky.fillRect(0,0,1000,392);
    const bare=ease(a.return,a.bare,d)*(1-ease(a.bare,a.willow,d));
    const fall=ease(a.willow,a.petals,d),bud=ease(a.petals,a.pink,d);
    const fade=ease(a.pink,a.ask,d),end=ease(a.shadow,a.mist,d);
    sky.save();sky.globalAlpha=(1-.92*bare)*(1-.89*fade+.89*end);
    sky.drawImage(curtain,-41+15*sin(t*.6)-93*d,-24,1161,335);sky.restore();
    for(let j=0;j<6;j++){
      const x=217*j+27,y=116+56*sin(j)+7*sin(t+j);
      stroke(sky,'M'+x+' -36q-84 '+y*.88+' -196 '+y,bare>.4?'#9e8459ab':'#7679473e',1.7);
    }
    for(let j=0;j<4;j++){
      sky.save();sky.globalAlpha=(1-bare)*(1-fade+end);
      willow(sky,1024-j*43,-36,172+32*j,-98-12*sin(t+j),.59,j+t);sky.restore();
    }
    const blooms=ease(a.bare,a.willow,d)*(1-fade);
    if(blooms>0){
      sky.save();sky.globalAlpha=blooms;
      stroke(sky,'M-15 257Q143 201 328 50M161 168Q221 111 234 42M202 129Q305 121 394 81','#85624e',4);
      for(let j=0;j<23;j++){
        const f=seed(4*j+37),r=seed(j*12+835);
        const x=42+281*f,y=236-66*f-124*f*f+47*r-26;
        const v=fall*(1.21+.61*r);
        if(fall<1)blossom(sky,x+81*v+14*v*sin(t+j),y+217*v*v,10+10*r);
        if(bud>0)blossom(sky,x+4*r,y-5,bud*(10+10*r));
      }
      sky.restore();
    }
    glide(sky,t,d);
    const sea=ease(a.pink,a.palm,d)*(1-ease(a.goneDrop,a.light,d));
    const room=ease(a.goneDrop,a.light,d)*(1-ease(a.shadow,a.smoke,d));
    const drawer=view,night=ease(a.hand,a.night,d)*(1-ease(a.foot,a.morning,d));
    drawer.clearRect(0,0,1000,390);
    if(sea>0){
      drawer.fillStyle=wash(drawer,0,361,'#f8edd9','#e8f1ed','#b0d6dc','#558ea5');
      drawer.fillRect(0,0,1000,392);
      ripples(drawer,t,1000,216,179,118,'#f7fff9aa','#49759061');
      const down=ease(a.palm,a.bead,d),diffuse=ease(a.bead,a.goneDrop,d);
      drawer.save();drawer.translate(253,56-203*down);drawer.scale(-1.19,1.19);
      holdLight(drawer,0,0,.87);drawer.restore();
      const y=96+166*down*down;
      if(!diffuse){
        shape(drawer,'M266 '+(y-30)+'q-33 45 0 45q29 -3 0 -45Z','#7bb1c9db','#599bad',1.5);
        dot(drawer,260,y,3,7,'#e8ffff',.39);
      }else if(diffuse<1){
        ring(drawer,266,265,138,21,diffuse,'#fdffff');ring(drawer,266,265,95,16,diffuse,'#507f98');
      }
    }
    if(room>0){
      const reach=ease(a.gaze,a.hand,d)*(1-ease(a.hand,a.night,d));
      const x=-166+176*ease(a.goneDrop,a.slant,d)+116*ease(a.slant,a.basin,d)
        +194*ease(a.basin,a.rice,d)+224*ease(a.rice,a.gaze,d)+129*ease(a.gaze,a.hand,d)
        +196*ease(a.hand,a.night,d)+209*ease(a.night,a.foot,d)+192*ease(a.foot,a.morning,d);
      const after=ease(a.foot,a.morning,d),toBed=ease(a.hand,a.night,d)*(1-ease(a.morning,a.shadow,d));
      drawer.save();drawer.globalAlpha=room;
      drawer.fillStyle=wash(drawer,0,390,'#e4e6d5','#eee6ce','#e1dbc4','#dfbf98');
      drawer.fillRect(0,0,1000,390);
      drawer.fillStyle='#a37d5128';drawer.fillRect(0,178,1000,217);
      for(let j=0;j<18;j++){
        const y=177+8*j;
        stroke(drawer,'M0 '+y+'q187 '+3*sin(j)+' 1020 1','#7e50251c',1.35);
      }
      // 页底原有一行出处，横屏跟读时把同一束光和桌上物件一起放到右边。
      const tuck=manual?0:foot;
      drawer.save();drawer.translate(464*tuck,67*tuck);
      drawer.scale(1-.464*tuck,1-.354*tuck);
      drawer.save();drawer.globalAlpha*=1-toBed;
      drawer.drawImage(things,0,0,603,351,0,0,603,351);
      ring(drawer,126,214,81,23,t*.59,'#dff9f9');drawer.restore();
      if(toBed>0){
        drawer.save();drawer.globalAlpha*=toBed;
        shape(drawer,'M-67 345Q116 237 291 274L411 263Q551 286 786 239L971 255L1019 413H-58Z',
          wash(drawer,209,382,'#97b5c2','#759595','#688089'));
        stroke(drawer,'M249 358Q336 271 412 277Q624 284 764 278','#d0dcca',7);
        stroke(drawer,'M244 374Q347 284 398 295Q623 298 758 288','#ccded5',3);
        drawer.drawImage(things,604,0,396,351,604,0,396,351);drawer.restore();
      }
      if(reach>0)holdLight(drawer,1187-459*reach,246-55*reach,reach);
      drawer.restore();
      drawer.save();drawer.globalAlpha*=night*(manual && !i ? .29 : .62);
      drawer.fillStyle=wash(drawer,0,329,'#254054','#374663','#1c3048');
      drawer.fillRect(0,0,1000,390);drawer.restore();
      drawer.save();drawer.translate(464*tuck,0);drawer.scale(1-.464*tuck,1);
      windowLight(drawer,x,1-.4*night);
      if(after>0)windowLight(drawer,-144+795*ease(a.foot,a.shadow,d),after);
      drawer.restore();drawer.restore();
    }
    const haze=ease(a.shadow,a.smoke,d)*(1-ease(a.smoke,a.mist,d));
    if(haze>0){
      for(let j=0;j<23;j++){
        const x=154+659*end+63*sin(j+.53*t);
        stroke(sky,'M'+x+' 314q-182 -119 8 -171t-22 -160','rgba(142,143,146,'+haze*.043+')',6+11*seed(j));
      }
    }
    const alpha=Math.min(1,room+sea);
    if(alpha>0){
      sky.save();sky.globalAlpha=alpha*(manual||i?1:1-foot);sky.drawImage(drawer.canvas,0,0);sky.restore();
    }
    c.drawImage(high.finish(),0,0);
    if(low){
      const q=low.pen;q.clearRect(0,0,1000,406);
      const carry=manual?0:foot;
      q.save();q.globalAlpha=.27*(1-carry)*presence;
      q.drawImage(curtain,170,-3,1192,343);q.restore();
      if(carry>0){
        q.save();q.globalAlpha=carry*.98;
        q.fillStyle=wash(q,0,398,'#fff','#f5edd7','#e5e5cf');q.fillRect(0,0,1000,406);
        q.drawImage(curtain,-84,0,1151,322);
        if(alpha>0){
          q.globalAlpha=alpha*carry;q.drawImage(drawer.canvas,0,0,1000,390,-16,53,1032,351);
        }
        q.restore();
      }
      c.drawImage(low.finish(),0,992);
    }
    c.fillStyle=paper;c.fillRect(0,0,1000,i?736:1366);
  };
}
