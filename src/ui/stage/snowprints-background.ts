/**
 * 《雪地里的小画家》沿原书的雪线摆四条短雪道。脚抬起来后露出对应的足迹，
 * 最后把观察点带到下方的洞口。小动物来自跨页的右半幅，四行印子分别重画。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { brush, cut, dot, grain, leaf, liftPaper, paperWash, seed, shape, stroke, type Pen } from './scene-watercolor.ts';
import { bloom } from './first-nature.ts';

type Art=Extract<LandscapeDesign,{renderer:'snowprints'}>['art'];
const { sin, cos, PI }=Math;

export function animalPath(a:Art,d:number,j:number){
  const marks=[a.arrive,a.chick,a.pup,a.duck,a.foal];
  const f=ease(marks[j],marks[j+1],d),stride=4*f;
  const count=Math.min(4,Math.floor(stride));
  return {f,count,lift:sin(PI*stride)**2,high:ease(marks[j]-.01,marks[j]+.039,d)*(1-ease(marks[j+1],marks[j+1]+.044,d))};
}

function pad(p:Pen,j:number,ink:string){
  if(j===0){
    for(const angle of [-.65,0,.65])leaf(p,1,1,21,3.9,PI+angle,ink);
    stroke(p,'M-4 1L8 0',ink,2);
  }else if(j===1){
    dot(p,3,0,7.4,8.4,ink);
    for(let q=0;q<4;q++){
      const a=(q-1.5)*.68;
      dot(p,2-13*cos(a),14*sin(a),4.6,3.9,ink,-a);
    }
  }else if(j===2){
    shape(p,'M8 0L-6 -15Q-5 -5 -19 0Q-6 3 -7 14Z',ink);
    stroke(p,'M6 0L-7 -14M5 0L-20 0M6 0L-8 14',ink,1.7);
  }else shape(p,'M7 -13C-18 -19 -18 18 8 13Q-6 0 7 -13Z',ink);
}

export function createSnowprintsPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,_i:number){
  const p=brush(canvas),surface=grain(p),paper=paperWash(1414,'#d6ecf6','#fafeff','#fff','#e4f4fc');
  const woods=cut(ink,0,0,746,199,'M0 0H746V183Q638 146 517 174T236 159L0 182Z');
  const sleeper=liftPaper(cut(ink,456,872,226,172),186,246);
  const crop=(path:string)=>cut(ink,0,1060,745,403,path);
  const pets=[
    crop('M110 265L122 261Q142 234 162 269L178 256L176 275L187 276L175 300L165 310L172 316L162 322L157 309L141 310L129 327L124 317L137 309Q121 307 123 281L112 283L120 275Z'),
    crop('M390 250Q401 242 416 245Q433 219 475 219L505 202L508 223L499 240L523 257L550 250Q594 256 622 209Q631 235 607 262L644 282L663 334L643 348L625 328L619 357L546 329L473 333L429 398L394 398L408 382L383 372L442 303L438 287L405 310L405 297L423 284Q392 294 390 250Z'),
    crop('M186 348Q174 332 182 313L193 312L191 304L206 299Q231 276 241 307L249 302L245 328L240 340L256 351L236 360L223 353L198 357L189 375L178 374L177 360Z'),
    crop('M253 151Q246 122 267 72L252 58L274 61L274 37L301 56L290 28L326 44Q374 13 411 81L388 75Q434 105 442 135Q535 82 557 178Q602 221 629 162Q608 241 548 224L545 266L512 249L493 213L424 223L398 246L367 353L357 381L317 382L330 360L362 279L365 235L329 221L300 226L307 276L329 280L330 311L285 282L280 214Q292 192 337 186L322 128Q288 132 283 156Z'),
  ];
  const offset=[[148,320,1.05],[515,362,.46],[212,371,1.02],[433,374,.278]];
  return (_time:number,t:number,d:number,_manual:boolean,_presence=1,fold=0)=>{
    p.drawImage(paper,0,0,1000,1414);
    const near=ease(a.flakes,a.white,d),rest=ease(a.trail,a.sleep,d);
    p.save();p.globalAlpha=.8;p.drawImage(woods,-14-24*d,-35-18*near,1059,219);p.restore();
    p.save();p.translate(0,6*fold);
    for(let j=0;j<4;j++){
      const {f,count,lift,high}=animalPath(a,d,j);
      const x=122+249*j;
      const y=392+5*sin(j*2);
      bloom(p,x,y,164,63,'#e3f4fb');
      p.save();p.globalAlpha=high;bloom(p,x,y,153,84,'#afd7ec');p.restore();
      if(high>0&&count){
        p.save();p.translate(132,580+47*j);p.scale(2.85,2.85);p.rotate(-1.01);
        p.globalAlpha=high*ease(.24,.35,f);bloom(p,0,0,53,49,'#c5e4f1');
        pad(p,j,'#fff');p.translate(1.8,-1.3);pad(p,j,'#6199c0');p.translate(-.5,.7);pad(p,j,'#a6d3ea');p.restore();
      }
      for(let q=0;q<count;q++){
        p.save();p.translate(x+85-q*39,y+7+(q%2?10:-9));p.rotate(.08*sin(2*q+j));
        const s=.78+.24*high;p.scale(s,s);pad(p,j,'#fefefd');p.translate(-1,-2.5);pad(p,j,'#75aecf');p.translate(2,1.6);pad(p,j,'#b2dbef');p.restore();
      }
      const enter=ease(a.flakes+.008*j,a.arrive,d);
      const [cx,cy,scale]=offset[j],size=scale*(.76+.22*high);
      const px=x+60-112*f,py=y-16-12*lift-8*(1-enter);
      p.save();p.globalAlpha=enter;
      dot(p,px,y-11,51*(1-.36*lift),10,'#6ba4c436');
      p.translate(px,py);p.rotate(-.088*sin(f*PI*8));p.scale(size,size);p.translate(-cx,-cy);
      if(j===3){
        shape(p,'M508 199Q564 240 525 273L492 343L460 345L500 248L468 213Z','#b95f42');
        shape(p,'M462 337L492 341L487 354L447 353Z','#463932');
        shape(p,'M546 183L576 303L548 327L554 284L513 207Z','#c77553');
        shape(p,'M548 316L576 303L573 326L539 343Z','#3b3d44');
      }
      p.drawImage(pets[j],0,0);p.restore();
    }
    p.restore();
    for(let i=0;i<24;i++){
      const j=i%4,x=i<12?855+82*sin(.75*i):102+79*cos(.61*i);
      p.save();p.globalAlpha=.3*ease(a.foal+.002*i,a.trail+.003*i,d);p.translate(x,654+(i%12)*40);
      p.scale(.88,.88);p.rotate(-1.68+.45*sin(i));pad(p,j,'#4693be');p.restore();
    }
    bloom(p,712,1260,295,148,'#b2dbf2',-.19);
    p.save();p.translate(768-44*rest,1251-8*rest);p.scale(1.26+.39*rest,1.26+.39*rest);
    p.drawImage(sleeper,-113,-86);
    const breath=.5+.5*sin(t*2.5);
    for(let k=0;k<2;k++)dot(p,-56-11*k,-2-k*8-6*breath,(3+breath)*(k+1),2.2+breath*2,'#fffefa94');
    p.restore();
    p.fillStyle=surface;p.globalAlpha=.54;p.fillRect(0,0,1000,1414);p.globalAlpha=1;
    for(let j=0;j<80;j++){
      const size=1+seed(j+51)*3,fall=(seed(j+17)*1330+t*(16+9*size))%1330;
      const x=1000*seed(j+31)+18*sin(t*.54+j);
      if(x>204&&x<825&&fall>430)continue;
      dot(p,x,fall,size,size,'#8bbfd846');dot(p,x,fall-1.6,size,size,'#fffefff0');
    }
  };
}
