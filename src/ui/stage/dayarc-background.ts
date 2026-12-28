/**
 * 《金木水火土》保留原图的两位行人和山坡。五层山的轮廓固定，向前时近山掠过，远山只略移。
 * 太阳和月亮分别从山后升起，天色随它们的高度改变，保持正文的墨色清楚。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { brush, cut, dot, grain, paperWash, seed, shape, stroke, wash } from './scene-watercolor.ts';
import { bloom } from './first-nature.ts';

type Art=Extract<LandscapeDesign,{renderer:'dayarc'}>['art'];
const { sin, cos }=Math;

export function skySteps(a:Art,d:number){
  const dusk=ease(a.sun,a.moon,d),rise=ease(a.earth,a.sun,d);
  return { terrain:Array.from({length:5},(_,i)=>ease(a.sky*.7+i*.035,a.count-.128+i*.035,d)),
    sun:rise*(1-ease(.02,.52,dusk)),moon:ease(.52,1,dusk),dusk };
}

// 固定种子的干笔，山脊只建一次。每层的留白与山坡交叠处连在一起。
function ridge(k:number){
  const p=layer(1440,434);
  const brush=new Path2D();
  const top=(x:number)=>85+39*sin(x/167+.9*k)+27*cos(x/79-k)+9*sin(x/35+1.8*k)+4*sin(x/13+.7*k);
  brush.moveTo(0,top(0));
  for(let i=0;i<=1440;i+=4)brush.lineTo(i,top(i)+6*seed(i+k));
  brush.lineTo(1440,434);brush.lineTo(0,434);brush.closePath();
  shape(p,brush,wash(p,37,376,['#aab9b6','#9fb2b1','#849797','#7f8c80','#6b755d'][k],'#e2dfcd','#faf6ee'));
  p.clip(brush);
  for(let j=0;j<760;j++){
    const u=seed(j+72)*1440,v=top(u);
    const to=u+36*sin(u*.02);
    stroke(p,'M'+u+' '+v+'L'+to+' '+(v+3+seed(k*91+j)*75),j%4?'#e7e1d118':'#4256521a',1+2*seed(j+5));
    dot(p,u,v+143*seed(22+j),3+seed(j)*19,2+seed(j+69)*9,'#4959430c');
  }
  return p.canvas;
}

export function createDayarcPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,_i:number){
  const p=brush(canvas),base=paperWash(1414,'#f4efe4','#fbf9ee','#fffdf6'),texture=grain(p);
  const hill=cut(ink,0,686,746,374,'M0 140L101 132L109 75L128 64L143 77L155 61L169 64L199 129Q318 122 449 134L746 241V374H0Z');
  const mountains=Array.from({length:5},(_,i)=>ridge(i));
  // 到了日月交替，山都已到位。只在转屏改变取景时重画这一组山。
  const ridges=layer(1000,611);
  let elevation=-1;
  return (_time:number,t:number,d:number,_manual:boolean,_presence=1,fold=0)=>{
    const q=skySteps(a,d);
    p.drawImage(base,0,0,1000,1414);
    p.save();p.globalAlpha=q.dusk;p.fillStyle=wash(p,0,935,'#a9c3d4','#e9f0ed','#c5d6df');
    p.fillRect(0,0,1000,1414);p.restore();
    const near=ease(a.sky,a.earth,d),horizon=962-31*near-316*fold;
    for(let j=0;j<32;j++){
      const x=1000*seed(j+33),y=103+694*seed(j+73);
      if(x>225&&x<779)continue;
      p.globalAlpha=q.dusk*.77;dot(p,x,y,2,3+sin(2*t+j),'#fffff1');
    }
    p.globalAlpha=1;
    // 正文左右各留一段天空，天体沿弧线升落，始终在五重山之后。
    const sunX=91+82*q.sun,sunY=horizon+87-388*q.sun;
    p.globalAlpha=ease(0,.28,q.sun);
    bloom(p,sunX,sunY,195,182,'#f3c486');dot(p,sunX,sunY,52,52,'#cd5a39');
    const moonX=859+27*q.moon,moonY=horizon+106-407*q.moon;
    p.globalAlpha=ease(0,.25,q.moon);bloom(p,moonX,moonY,175,168,'#e6eff1');dot(p,moonX,moonY,61,61,'#fffdeb');p.globalAlpha=1;
    if(near<1||fold!==elevation){
      ridges.clearRect(0,0,1000,611);
      for(let j=0;j<5;j++){
        ridges.globalAlpha=q.terrain[j]*(.61+.07*j)*(1-.74*fold);
        const x=-28-near*(26+69*j),y=j*45+92*(1-q.terrain[j]);
        ridges.drawImage(mountains[j],x,y);
      }
      elevation=near===1?fold:-1;
    }
    p.drawImage(ridges.canvas,0,horizon-94);
    p.save();p.globalAlpha=1-q.terrain[0];p.fillStyle=wash(p,horizon,1153,'#fff9ef00','#f5f0e4');
    p.fillRect(0,horizon-28,1000,486);p.restore();
    p.drawImage(hill,0,912,1000,502);
    p.fillStyle=texture;p.globalAlpha=.92;p.fillRect(0,0,1000,1414);p.globalAlpha=1;
  };
}
