/**
 * 点开动景后才读随书图层。用本地画笔绘制校验过的图元，原字、手势和环境声仍属于书页。
 * 建景时准备路径、底图和每笔的参数槽，播放期间只更新有限数值，不创建新画布。
 */
import type { LandscapeDesign } from '../../schema/book-scene.ts';
import { checkSceneLayers, type SceneLayers, type LayerMark, type LayerStep } from '../../schema/scene-layer-data.ts';
import { layer } from './garden-art.ts';
import { bloom, softEdges, dragonfly, ripple } from './first-nature.ts';
import { cut, dot, grain, liftPaper, paperWash, wash, willow, type Pen } from './scene-watercolor.ts';

type Image = HTMLCanvasElement | HTMLImageElement;
function bounded(x:number, limit=8192, min=-limit) {
  if (!(x >= min && x <= limit)) throw new Error('动景画笔越界');
  return x;
}
function paint(p:Pen, mark:LayerMark, images:Map<string,Image>) {
  const {tool,tone,coords,colors,stops} = mark;
  const path = mark.path ? new Path2D(mark.path) : undefined;
  const image = images.get(mark.source);
  const texture = tool === 'grain' ? grain(p) : undefined;
  const v = new Float64Array(coords.length);
  function gradient(g:CanvasGradient) {
    for (const [at,c] of stops) g.addColorStop(at,c);
    p.fillStyle = g;
  }
  return () => {
    for (let i=0;i<v.length;i++) v[i] = bounded(coords[i]());
    const [x,y,a,b,c,d,e,f] = v;
    switch (tool) {
      case 'round': p.lineCap = p.lineJoin = 'round'; break;
      case 'move': p.translate(x,y); break;
      case 'rotate': p.rotate(x); break;
      case 'scale': p.scale(bounded(x,16),bounded(y,16)); break;
      case 'alpha': p.globalAlpha = bounded(x,1,0); break;
      case 'clip': p.clip(path!); break;
      case 'image':
        if (v.length === 2) p.drawImage(image!,x,y);
        else if (v.length === 4) p.drawImage(image!,x,y,a,b);
        else p.drawImage(image!,x,y,a,b,c,d,e,f);
        break;
      case 'fill': p.fillStyle = tone(); p.fill(path!); break;
      case 'stroke': p.strokeStyle = tone(); p.lineWidth = bounded(x,128,0); p.stroke(path!); break;
      case 'wash': p.fillStyle = wash(p,x,y,...colors); p.fill(path!); break;
      case 'rect': p.fillStyle = tone(); p.fillRect(x,y,a,b); break;
      case 'grain': p.fillStyle = texture!; p.fillRect(x,y,a,b); break;
      case 'dot': dot(p,x,y,a,b,tone(),c); break;
      case 'circle': p.beginPath(); p.arc(x,y,a,0,2*Math.PI); p.fillStyle = tone(); p.fill(); break;
      case 'line': case 'curve':
        p.strokeStyle = tone(); p.lineWidth = bounded(x,128,0);
        p.beginPath(); p.moveTo(y,a);
        if (tool === 'line') p.lineTo(b,c);
        else p.quadraticCurveTo(b,c,d,e);
        p.stroke();
        break;
      case 'linear':
        gradient(p.createLinearGradient(0,x,0,y));
        p.fillRect(a,b,c,d);
        break;
      case 'radial':
        gradient(p.createRadialGradient(x,y,0,x,y,a));
        p.fillRect(b,c,d,e);
        break;
      case 'light': {
        const g = p.createRadialGradient(x,y,0,x,y,a);
        g.addColorStop(0,tone()); g.addColorStop(1,tone()+'00');
        p.save(); p.globalAlpha = bounded(b,1,0); p.fillStyle = g; p.fillRect(x-a,y-a,a*2,a*2); p.restore();
        break;
      }
      case 'feather': {
        const g = p.createLinearGradient(0,x,0,y);
        g.addColorStop(0,'#fff0'); g.addColorStop(1,'#fff');
        p.save(); p.globalCompositeOperation='destination-in'; p.fillStyle=g;
        p.fillRect(0,0,p.canvas.width,p.canvas.height); p.restore();
        break;
      }
      case 'bloom': bloom(p,x,y,a,b,tone()); break;
      case 'ripple': ripple(p,x,y,a,b,c); break;
      case 'dragonfly': dragonfly(p,x,y,a); break;
      case 'willow': willow(p,x,y,bounded(a,512,0),b,bounded(c,4,1),d); break;
    }
  };
}

export function createScenePainter(canvas:HTMLCanvasElement, ink:HTMLImageElement, design:LandscapeDesign, data:SceneLayers) {
  const plan = checkSceneLayers(data,design);
  canvas.width = plan.width; canvas.height = plan.height;
  const p = canvas.getContext('2d',{alpha:!plan.sheets.some(s=>s.kind === 'paper')})!;
  const images = new Map<string,Image>([['ink',ink]]);
  function sequence(p:Pen, steps:LayerStep[]): () => void {
    const calls = steps.map(step => {
      switch (step.kind) {
        case 'paint': return paint(p,step,images);
        case 'bind': return () => { step.slot.value = bounded(step.read()); };
        case 'group': {
          const yes = sequence(p,step.shown), no = sequence(p,step.hidden);
          return () => { p.save(); if (step.test()) yes(); else no(); p.restore(); };
        }
        case 'repeat': {
          const body = sequence(p,step.steps);
          return () => { for (let j=0;j<step.n;j++) { step.slot.value = j; body(); } };
        }
        case 'scatter': {
          const body = sequence(p,step.steps);
          return () => {
            for (const point of plan.particles) {
              for (let k=0;k<4;k++) step.slots[k].value = point[k];
              body();
            }
          };
        }
      }
    });
    return () => { for (const call of calls) call(); };
  }
  for (const s of plan.sheets) {
    if (s.kind === 'paper') images.set(s.name,paperWash(s.length,...s.colors));
    else if (s.kind === 'cut') {
      const pic = liftPaper(cut(ink,s.x,s.y,s.width,s.height,s.path),s.dark,s.white);
      images.set(s.name,s.margin ? softEdges(pic,s.margin) : pic);
    } else {
      const p = layer(s.width,s.height);
      sequence(p,s.steps)();
      images.set(s.name,p.canvas);
    }
  }
  const draw = sequence(p,plan.frame);
  return (time:number,elapsed:number,distance:number,_manual:boolean,_presence=1,fold=0) => {
    plan.time.value = time; plan.t.value = elapsed; plan.distance.value = distance; plan.fold.value = fold;
    p.save(); draw(); p.restore();
  };
}
