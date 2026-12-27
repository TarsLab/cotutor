/**
 * 《鲁滨逊漂流记》的山坡和木桩。梗概看麦苗结穗、篱笆围拢。
 * 节选要能数清一般的日子、第七日和月初的长短刻痕，栅栏另用分步落下的尖桩。
 */
import { ease } from './garden-art.ts';
import { dot, leaf, mix, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

const { sin,cos,PI }=Math;

export function fence(p:Pen,t:number,n:number,amount:number) {
  for(let j=0;j<n;j++){
    const u=ease(j/n,(j+.95)/n,amount);
    if(u<=0)continue;
    p.save();p.globalAlpha*=u;
    const x=23+j*49,y=521+45*sin(j*.29)-109*(1-u);
    p.translate(x,y);p.rotate(.082*cos(j*6.6));
    const h=145+49*seed(j);
    shape(p,'M-18 0L-21 '+(35-h)+'l16 -31 24 33 1 '+(h-33)+'Z',
      wash(p,-h,0,'#d1b784','#956a47','#564736'),'#564122',1.6);
    shape(p,'M-19 '+(34-h)+'l14 -31 23 32 -21 -9Z','#efd9a0');
    for(let k=0;k<4;k++){
      const b=k*9-16;
      stroke(p,'M'+b+' '+(37-h)+'q6 58 1 '+(h-48),'#533b2697',1.4);
    }
    stroke(p,'M-16 -52l38 -4M-15 -47l35 -5','#dcb360',2.6);
    p.restore();
    for(let k=0;k<5;k++)leaf(p,x+sin(k)*17,y-1,18+21*seed(k+j*3),6,k*.48-2.1+.15*sin(t+2*k),'#536b32');
  }
}

function wheat(p:Pen,t:number,sprout:number,ear:number,area:number) {
  for(let j=0;j<67;j++) {
    const x=93+seed(j)*243-170*area+area*seed(j+3)*286,y=474+131*seed(j+52);
    const h=16+143*ear*seed(j+2)+76*sprout;
    p.save();p.translate(x,y);p.rotate(.11*sin(t*1.27+x*.011)-.05+.11*cos(j));p.scale(sprout,sprout);
    const color=ear>.57?'#996822':'#598145';
    stroke(p,'M0 0Q12 '+(-h*.69)+' 0 '+(-h),color,3);
    for(let i=0;i<4;i++){
      leaf(p,4,-h*(i+1)*.15,41+13*seed(j),7,i%2?-2.52:-.81,ear>.57?'#a28637':'#79a040');
      if(ear>0)for(const dir of [-1,1]) {
        const a=dir*.55-PI*.5;
        dot(p,dir*5,6-h+i*11,4*ear,12*ear,i%2?'#edc052':'#e0a535',a+PI*.5);
        stroke(p,'M'+dir*6+' '+(7-h+i*11)+'l'+(dir*11)+' -19','#f0ca71ac',1.25*ear);
      }
    }
    p.restore();
  }
}

export function shelter(p:Pen,t:number,built:number,sprout:number,ear:number,area:number){
  p.save();p.globalAlpha*=built;
  shape(p,'M-227 484Q-171 299 21 171Q64 62 215 99T492 268L738 426 1071 506V876H-350Z',
    wash(p,20,590,'#425c48','#80934f','#a29c56','#d9ba80'));
  for(let j=0;j<99;j++){
    const x=seed(j)*359,y=113+272*seed(j+9);
    dot(p,x,y,24+33*seed(j+1),13+19*seed(j+11),j%3?'#87914f':'#557749',-.41);
  }
  shape(p,'M350 426L548 373 864 407 671 488 383 466Z','#695335a9');
  shape(p,'M358 404L558 108 819 371 722 418 536 443Z',wash(p,100,426,'#93633b','#5a422e','#442c22'));
  for(let j=0;j<3;j++){
    stroke(p,'M'+(553+83*j)+' '+(66+j*39)+'L'+(544+82*j)+' '+(438-38*j),'#553621',9);
  }
  shape(p,'M358 422L550 101 744 180Q785 288 866 386L684 441Q589 363 550 111Q498 319 358 422Z',
    wash(p,103,426,'#fff3d5','#f1dca7','#c69d61'),'#6e512d',2);
  shape(p,'M550 101Q586 322 723 430L676 440Q590 363 550 101Z','#8154348a');
  for(let k=0;k<5;k++){
    const x=559+k*44;
    stroke(p,'M'+x+' '+(113+k*16)+'q31 156 '+(132-7*k)+' '+(307-k*24),'#8c714680',2);
  }
  stroke(p,'M223 518L551 83 941 438M740 167L915 356','#715935',2.7);
  for(const x of [224,941])stroke(p,'M'+x+' '+(x>400?397:473)+'l-5 48','#473f27',7);
  for(let j=0;j<3;j++){
    const x=443+j*66,y=401+23*sin(j);
    shape(p,'M'+x+' '+y+'l-4 -44 67 -5 2 48Z','#95724c','#654125',2);
    stroke(p,'M'+x+' '+(y-7)+'l50 -37M'+(x+3)+' '+(y-41)+'l55 37','#d9b374',4);
  }
  if(sprout>0)wheat(p,t,sprout,ear,area);
  p.restore();
}

export function calendarPost(p:Pen,s:number,days:number,week:number,month:number) {
  p.save();p.translate(713,575);p.scale(s,s);
  dot(p,24,1,179,28,'#5638134d');
  shape(p,'M-73 -484L59 -483 69 -2 -67 7Z',wash(p,-487,0,'#c7985f','#b58357','#926840'),'#624531',2.4);
  shape(p,'M59 -483L118 -516 113 -41 69 -2Z','#715037');
  shape(p,'M-73 -484L-24 -515 118 -516 59 -483Z','#e0b880','#694930',2);
  for(let j=0;j<21;j++){
    const x=-68+seed(j)*124;
    stroke(p,'M'+x+' -473q'+(-14+seed(j+18)*32)+' 147 5 457',j%2?'#48342841':'#fff6b74e',1+seed(j)*3);
  }
  for(let j=0;j<3;j++){
    const x=-17+j*22;
    stroke(p,'M'+x+' -483q-5 -16 24 -28M'+(x+4)+' -483q6 -18 34 -31','#88583160',1.7);
  }
  // 以登岸后的第一个完整月份为例，第一天、下月第一天各一条长痕，每七天一条中痕。
  for(let j=1;j<=32;j++){
    const u=ease(j-1,j,days);
    if(!u)break;
    const y=-452+(j-1)*13.1;
    const len=23*(1+(j%7===0?week:0)+(j===1||j===32?3*month:0))*u;
    const xx=-52+seed(j)*2;
    stroke(p,'M'+xx+' '+y+'l'+len+' -2.5','#674128',4.6);
    stroke(p,'M'+xx+' '+(y+2.7)+'l'+len+' -2.6','#ffdc99',2);
  }
  p.restore();
}

export function journal(p:Pen,t:number,ink:number) {
  p.save();p.translate(472,452);p.rotate(-.138);
  shape(p,'M-196 -81L174 -92 211 84 -205 87Z','#eee0b9','#9c8158',2);
  stroke(p,'M0 -83L6 89','#78563479',2);
  for(let j=0;j<18;j++){
    const y=-65+Math.floor(j/2)*15;
    stroke(p,'M'+(j%2?22:-175)+' '+y+'h'+(31+121*seed(j)),j%2?'#5766597c':'#6943377a',3);
  }
  dot(p,-152,-61,29,15,'#342f2b');
  dot(p,-153,-65,19,10,'#a69273');
  dot(p,-153,-66,17*ink+1,7*ink+.5,'#19161a');
  p.translate(mix(-157,22,1-ink),mix(-62,19,1-ink));p.rotate(.11+.06*cos(t*1.42));
  shape(p,'M0 0Q122 -68 107 -206Q4 -152 0 0Z','#fff9dc','#af875b',1.1);
  stroke(p,'M-8 15Q22 -64 95 -185','#5f4a33',2.3);p.restore();
}
