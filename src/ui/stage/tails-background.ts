/**
 * 《比尾巴》分两轮。问句时把三只动物放在一起，答句才逐个突出差别。尾根留在身上，
 * 长尾能摆，伞尾能翘，孔雀把羽枝绕尾根一根根展开。第二页练习区使用原书。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { brush, cut, dot, grain, liftPaper, paperWash, shape, wash, type Pen } from './scene-watercolor.ts';
import { bloom } from './first-nature.ts';

type Art=Extract<LandscapeDesign,{renderer:'tails'}>['art'];
const { sin }=Math;

export function answerTails(a:Art,d:number){
  const scales=[a.long,a.short,a.umbrella,a.curve,a.flat,a.fan];
  return scales.map((at,i)=>{
    const from=i===0?a.ask:i===3?a.choice:scales[i-1];
    const to=i===2?a.next:i===5?1:scales[i+1];
    return ease(from+.003,at-.011,d)*(i===5?1:1-ease(at+.013,to-.01,d));
  });
}

function pivot(p:Pen,pic:HTMLCanvasElement,x:number,y:number,angle:number){
  p.save();p.translate(x,y);p.rotate(angle);p.drawImage(pic,-x,-y);p.restore();
}

export function createTailsPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,i:number){
  const p=brush(canvas),paper=paperWash(1414,'#fffefb','#fffdfb','#fffbf6'),texture=grain(p);
  const animal=(path:string)=>liftPaper(cut(ink,0,0,390,568,path),225,251);
  const bird=(path:string)=>liftPaper(cut(ink,390,0,261,282,path),211,248);
  const monkey=animal('M174 210L217 163L214 129L238 103L310 122L302 98L363 89L384 146L319 174L365 240L321 237L227 225Z');
  const arm=animal('M232 129L214 132L170 74L199 17L265 19L318 58L312 96L291 95L246 47L208 64L210 96Z');
  const rabbit=animal('M14 393H192L200 502L228 549H14Z');
  const puff=animal('M164 463L176 455H202L194 476L180 481Z');
  const squirrel=animal('M202 403H302L302 443L356 461L356 513H211Z');
  const plume=animal('M295 453Q314 393 277 352C195 311 234 222 316 243Q354 256 346 291L335 287L345 311L327 307Q364 382 310 452Z');
  const peacock=bird('M145 132L155 128Q170 113 169 95L157 91L165 84L165 57L193 60L180 87Q174 114 193 130L217 154L190 145L181 175L197 184L177 196L166 184L167 176L160 170L153 140L148 142Z');
  const feather=cut(ink,526,24,32,38,'M16 36Q15 30 9 23Q-3 8 14 5Q31 4 22 24Z');
  const rooster=bird('M44 197L47 153Q53 120 89 122Q109 124 114 149L125 129L131 123Q124 118 122 108L132 104L143 109L143 123L151 141L154 159L149 164L163 181L164 195L134 196L158 235L94 237L84 201Z');
  const drake=bird('M212 183L240 141L258 221L237 274L143 270L155 218L187 211Z');
  return (_time:number,t:number,d:number)=>{
    const boost=answerTails(a,d),f=ease(a.umbrella+.012,a.next,d);
    p.drawImage(paper,0,0,1000,1414);
    const group=(x:number,y:number,j:number,base:number,draw:()=>void)=>{
      const high=boost[j],s=base*(1+.25*high);
      p.save();p.translate(x,y);p.scale(s,s);p.globalAlpha*=.93+.07*high;
      if(high>0){
        p.save();p.globalAlpha=high*.66;bloom(p,0,0,173,155,'#ffe9ac');p.restore();
      }
      draw();p.restore();
    };
    if(!i&&f<1){
      p.save();p.translate(f*802,-53*f);
      group(774,419,0,1.04,()=>{
        p.translate(-277,-134);
        pivot(p,arm,220,121,.15*sin(t*1.92)-.22*boost[0]);p.drawImage(monkey,0,0);
      });
      group(794,663-16*boost[1],1,1,()=>{
        p.translate(-121,-475-22*boost[1]*sin(t*3.6)**2);
        p.drawImage(rabbit,0,0);pivot(p,puff,171,472,.14*sin(4*t)*boost[1]);
      });
      group(784,980,2,1.07,()=>{
        p.translate(-282,-394);
        pivot(p,plume,305,449,.057*sin(2.17*t)+.102*boost[2]);p.drawImage(squirrel,0,0);
      });
      p.restore();
    }
    if(i||f>0){
      p.save();p.translate(i?757:754+510*(1-f),i?214:920);p.scale(i?1.14:1.28,i?1.14:1.28);
      const spread=ease(a.flat+.013,a.fan,d);
      group(30,-47,5,1.15,()=>{
        p.translate(-173,-107);
        // 每根翎羽单独绕尾根转动，眼状斑来自原画，收拢时后面的羽毛会被遮住。
        p.save();p.translate(173,137);
        const tint=wash(p,-119,0,'#72ba64','#59aa5d','#fae493');
        for(let k=5;k>=0;k--)for(const j of k?[k,-k]:[0]){
          p.save();p.rotate(j*(.062+.228*spread)+.009*sin(t+j*.39));
          p.scale(1,1-.055*k);
          shape(p,'M0 0Q-17 -70 -21 -101Q-19 -124 0 -124Q21 -124 21 -102Q14 -50 0 0Z','#efbf4b','#866539',1.2);
          shape(p,'M0 2Q-17 -32 -19 -92Q-18 -115 1 -117Q17 -115 19 -99Q14 -46 0 2Z',tint,'#4f8e48',1.3);
          p.drawImage(feather,-16,-111);p.restore();
        }
        p.restore();
        dot(p,174,82,15,24,'#86b954');p.drawImage(peacock,0,0);
        shape(p,'M166 163L166 182L172 187L162 184L158 185L162 179L163 163Z','#bb673b','#824731',.85);
      });
      group(-84-6*spread,43,3,1.22,()=>{
        p.translate(-107,-174);pivot(p,rooster,118,227,.04*sin(2*t));
      });
      group(94,83+8*spread,4,1.08,()=>{
        p.translate(-197,-212);pivot(p,drake,200,260,.038*sin(3*t));
      });
      p.restore();
    }
    p.fillStyle=texture;p.globalAlpha=.4;p.fillRect(0,0,1000,1414);p.globalAlpha=1;
  };
}
