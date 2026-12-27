/**
 * 《海上日出》水彩底和海面。用原书右页空出的海天接回左页日轮和光路，
 * 保留岛、船、帆和倒影的原始位置。水面只在越过“发亮”之后接到金光。
 */
import { ease, layer } from './garden-art.ts';
import { cut, dot, mix, seed, wash, type Pen } from './scene-watercolor.ts';

const { sin, cos }=Math;
export const seaLine = 869;

/** 纸张宽 727。日轮中心 x=461，岛影和船影止于 x=364。只在打开时调两套纸色。 */
export function morning(ink:HTMLImageElement,page:number) {
  const warm=cut(ink,727*page,0,727,1017), cool=layer(727,1017);
  const p=warm.getContext('2d')!, original=p.getImageData(0,0,727,1017);
  const all=original.data, cold=cool.createImageData(727,1017);
  const other=cut(ink,727,0,727,1017).getContext('2d')!.getImageData(0,0,727,1017).data;
  for(let y=0;y<1017;y++) for(let x=0;x<727;x++) {
    const i=4*(727*y+x);
    if(page===0 && x>350 && y>703) {
      const r=ease(350,407,x)*(1-ease(541,676,x))*ease(703,781,y);
      // 上下均用同一版水彩纸；水面交线按原朝向相接。
      const j=i-4*296;
      for(let k=0;k<3;k++) all[i+k]=mix(all[i+k],other[j+k],r);
    }
    const luma=(all[i]*.35+all[i+1]*.53+all[i+2]*.12);
    const sea=ease(863,875,y), depth=(y-seaLine)/150;
    const hull=(1-ease(103,156,luma))*(1-ease(356,385,x))*ease(756,777,y)*(1-ease(868,886,y));
    const haze=ease(39,863,y)*.68;
    const pigment=(luma-195)*.41;
    cold.data[i]=mix(138+75*haze+pigment,93-32*depth+pigment,sea)*(1-.55*hull);
    cold.data[i+1]=mix(188+41*haze+pigment,143-39*depth+pigment,sea)*(1-.6*hull);
    cold.data[i+2]=mix(213+17*haze+pigment,168-37*depth+pigment,sea)*(1-.47*hull);
    cold.data[i+3]=255;
  }
  p.putImageData(original,0,0); cool.putImageData(cold,0,0);
  return {warm,cool:cool.canvas};
}

export function swells(c:Pen,t:number,x:number,line:number,glare:number,shade:number) {
  c.save();
  if(glare>0) {
    c.save(); c.translate(x,line);
    c.scale(1,2.3);
    const g=c.createRadialGradient(0,16,1,0,16,127);
    g.addColorStop(0,'#fff4ab'); g.addColorStop(.52,'#ffce61af'); g.addColorStop(1,'#ffac5600');
    c.globalAlpha*=.78*glare; c.fillStyle=g; c.fillRect(-135,0,273,106); c.restore();
  }
  for(let k=0;k<249;k++) {
    const u=seed(13*k), v=seed(k+220), y=u*u*157;
    const glint=k<104, off=(v-.5)*2;
    const pos=(glint ? x+off*(35+103*u) : v*729) + (2+3*u)*cos(t*1.7+k);
    const strength=(.6+.38*sin(2.8*t+k*3.78));
    c.save();
    c.globalAlpha*=(glint?glare:1)*strength;
    dot(c,pos,line+y+1.2+u*sin(k+1.4*t),(.75+seed(5*k+4)*18)*(.42+u),.34+u*.63,
      glint ? '#fffac2' : k%3 ? '#ffe7d580' : '#40737c73',.036*sin(k+t));
    c.restore();
  }
  if(shade>0) {
    c.fillStyle=wash(c,line,line+148,'#4c42668d','#493c6946');
    c.globalAlpha*=shade; c.fillRect(0,line,727,157);
  }
  c.restore();
}

/** 窄窗看不到原页下方时，借用同一只船和海平线，连同倒影移到题名之下。 */
export function shortView(warm: HTMLCanvasElement, cool: HTMLCanvasElement) {
  const p=layer(727,210);
  return (c:Pen,amount:number,sun:number) => {
    p.drawImage(cool,0,690,727,327,0,0,727,210);
    p.globalAlpha=sun; p.drawImage(warm,0,690,727,327,0,0,727,210); p.globalAlpha=1;
    p.save(); p.globalCompositeOperation='destination-in';
    const g=p.createLinearGradient(0,0,0,210);
    g.addColorStop(0,'#0000');g.addColorStop(.38,'#0007');g.addColorStop(.56,'#000');g.addColorStop(.74,'#000');g.addColorStop(1,'#0000');
    p.fillStyle=g; p.fillRect(0,0,727,210); p.restore();
    c.save(); c.globalAlpha=amount; c.drawImage(p.canvas,0,62,727,170); c.restore();
  };
}
