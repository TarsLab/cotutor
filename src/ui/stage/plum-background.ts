/**
 * 园地一《梅花》。把书上的一幅水墨分成瓦墙和花枝。走近时雪从眼前掠过，枝上白点
 * 留在原处，最后能分辨花瓣和花蕊。画面止于「日积月累」，上一题保留原纸。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';

type Art = Extract<LandscapeDesign, { renderer:'plum' }>['art'];
type Pen = CanvasRenderingContext2D;
const { sin, cos, PI } = Math;

// 只分离原画中最深的墨和它相邻的白花，窗棂上部和瓦当留在后景。
// 白花的纸白和雪一样，不能单靠颜色抠图。用附近不带墨的墙色补出枝后原本缺失的部分。
function separate(img: HTMLImageElement, art: Art) {
  const {width:w, height:h} = art, wall = layer(w,h), twig = layer(w,h);
  wall.drawImage(img,0,0);
  const paper = wall.getImageData(0,0,w,h), branch = twig.createImageData(w,h);
  const p = paper.data, b = branch.data;
  for (let y=72; y<h; y++) {
    // 横向寻找同一高度的水墨底色，边界处向纸白渐隐。
    const left = 4 * (y*w + 39), right = 4 * (y*w + 298);
    for (let x=42; x<290; x++) {
      if (y < 146 && Math.abs(x-209) > 43 || x < 75 && y < 294) continue;
      const k = 4 * (y*w+x), tone = p[k]*.35 + p[k+1]*.65;
      const white = y < 262 && x > 81 && x < 280 ? ease(225,250,tone) : 0;
      const alpha = y >= 279 ? ease(250,208,tone) : Math.max(ease(163,116,tone),white);
      if (!alpha) continue;
      const f = (x-42)/248;
      for (let i=0; i<3; i++) {
        b[k+i] = p[k+i];
        const glaze = (p[left+i]*(1-f) + p[right+i]*f);
        const light = ease(232,298,y);
        p[k+i] += alpha * ((1-light)*glaze + 255*light - p[k+i]);
      }
      b[k+3] = 255*alpha;
    }
  }
  twig.putImageData(branch,0,0);
  wall.putImageData(paper,0,0);
  return [wall.canvas,twig.canvas];
}

function flower(c: Pen, x: number, y: number, r: number, angle: number) {
  c.save();
  c.translate(x,y);
  c.rotate(angle);
  for (let i=0; i<5; i++) {
    c.rotate(PI*2/5);
    c.beginPath();
    c.moveTo(0,0);
    c.bezierCurveTo(-.91*r,-.30*r,-.45*r,-1.22*r,.09*r,-.98*r);
    c.bezierCurveTo(.55*r,-1.06*r,.62*r,-.25*r,0,0);
    c.fillStyle = i % 2 ? '#fffdfa' : '#f8fcff';
    c.fill();
    c.strokeStyle = '#35445eaf';
    c.lineWidth = r*.051;
    c.stroke();
  }
  for (let j=0; j<10; j++) {
    const a = j*2.4, h = (j%3+2)*r*.087, X = h*cos(a), Y = h*sin(a);
    c.strokeStyle = '#58382d';
    c.lineWidth = .66;
    c.beginPath(); c.moveTo(0,0); c.lineTo(X,Y); c.stroke();
    c.fillStyle = '#b47132';
    c.beginPath(); c.arc(X,Y,1.05,0,2*PI); c.fill();
  }
  c.restore();
}

export function createPlumPainter(canvas: HTMLCanvasElement, ink: HTMLImageElement, art: Art) {
  canvas.width = 1250;
  canvas.height = 1766;
  const c = canvas.getContext('2d')!;
  c.scale(1.25,1.25);
  const [wall,twig] = separate(ink,art);
  let seed = 8287;
  const random = () => (seed = seed*16807%2147483647)/2147483647;
  const snow = Array.from({length:art.flakes},()=>[random(),random(),random(),random()]);
  function flakes(t:number, z:number, near:boolean) {
    for (const [x,y,size,p] of snow) {
      if (near !== (size > .68)) continue;
      const X = x*730 - 60 + sin(t*.53+p*21)*19 - z*(near?134:27);
      const Y = 777 + ((y*601 + t*(15+40*size))%601);
      const fade = ease(786,876,Y)*ease(1350,1290,Y)*ease(561,470,X);
      c.globalAlpha = fade * (.7+.22*sin(t*1.5+p*25)) * (1-.67*z);
      c.beginPath(); c.arc(X,Y,.93+3.7*size*size,0,PI*2);
      c.fillStyle = '#ffffff'; c.fill();
      c.strokeStyle='#9fb3c23b'; c.lineWidth=.9; c.stroke();
    }
    c.globalAlpha=1;
  }
  const sky = c.createLinearGradient(0,788,0,1344);
  sky.addColorStop(0,'#fff'); sky.addColorStop(.25,'#e0edf3'); sky.addColorStop(1,'#fff');
  return (_time:number,t:number,z:number) => {
    c.fillStyle='#fff'; c.fillRect(0,0,1000,1414);
    c.fillStyle=sky; c.fillRect(0,788,1000,600);
    c.save();
    c.globalCompositeOperation='multiply';
    const scale = 1.22 + z*.16;
    c.drawImage(wall,8+z*13,783-z*24,421*scale,413*scale);
    c.restore();
    flakes(t,z,false);
    c.save();
    // 视线落在窗前那簇花上，近枝比院墙移得快。
    c.translate(253-z*8,1055-z*12);
    c.rotate(.005*sin(t*.85));
    const push = 1.22 + art.approach*z;
    c.scale(push,push);
    c.translate(-201,-223);
    c.drawImage(twig,0,0);
    c.globalAlpha = ease(.44,.95,z);
    for (const [x,y,r,a] of [[175,207,12,.35],[193,217,13,2],[205,117,10,1.2],[242,199,14,0],[141,239,10,1.2],[124,214,9,.43]])
      flower(c,x,y,r,a);
    c.restore();
    flakes(t,z,true);
  };
}
