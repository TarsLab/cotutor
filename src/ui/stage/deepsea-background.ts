/**
 * 《海底世界》。在课本的海面和海床之间下潜。海面的波峰、斜射的阳光各走一层，
 * 离开透光带后只剩鱼身上的光。深色集中在原画四周，正文和点读框保留在明亮的纸上。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { brush, dot, grain, mix, seed, shape, wash, type Pen } from './scene-watercolor.ts';
import { lantern, swimmer, travel } from './deepsea-life.ts';

type Art = Extract<LandscapeDesign, { renderer:'deepsea' }>['art'];
const { sin, cos, PI } = Math;

function water(page: number) {
  const p = layer(1000, page ? 457 : 1414);
  const bottom = p.canvas.height;
  const blue = p.createLinearGradient(0, 0, 1000, 0);
  for (const [d, color] of [[0,'#0b3757'],[.04,'#456987'],[.104,'#accbd8'],[.23,'#d8e4ed'],
    [.66,'#d3e2ef'],[.9,'#a8c4dc'],[.966,'#407196'],[1,'#142d51']] as const) blue.addColorStop(d,color);
  p.fillStyle = blue; p.fillRect(0, 0, 1000, bottom);
  if (!page) {
    p.fillStyle = wash(p, 1128, 1362, '#0c2a4500', '#0b36512b', '#0e384db0', '#051834', '#030d28');
    p.fillRect(0, 1128, 1000, 290);
    // 题名的右边、书页脚下可以看到一整片暗水。页底注释只在左侧一行。
    const ink = p.createRadialGradient(909, 48, 81, 909, 48, 258);
    ink.addColorStop(0, '#061833'); ink.addColorStop(.36, '#092243'); ink.addColorStop(1,'#18406400');
    p.fillStyle = ink; p.fillRect(510, 0, 490, 393);
    p.fillStyle = wash(p, 0, 211, '#071f4255', '#0e527144', '#0c456600');
    p.fillRect(0, 0, 1000, 211);
    p.save();
    p.translate(237, 1260); p.scale(1, .22);
    const light = p.createRadialGradient(0,0,90,0,0,368);
    light.addColorStop(0, '#c9e0e6'); light.addColorStop(1, '#c9e0e600');
    p.fillStyle = light; p.fillRect(-370,-370,740,740); p.restore();
  } else {
    p.fillStyle = wash(p, 0, 97, '#255075ae', '#45779296', '#24556c00');
    p.fillRect(0, 0, 1000, 131);
    p.globalCompositeOperation = 'destination-in';
    p.fillStyle = wash(p, 310, 455, '#fff', '#fff0');
    p.fillRect(0, 0, 1000, 457);
  }
  return p.canvas;
}

function waves(c: Pen, y: number, t: number, d: number) {
  const crest = (base: number, speed: number, scale: number) => {
    const path = new Path2D();
    path.moveTo(-6, 330);
    for (let x = -6; x <= 1011; x += 4) {
      const v = x / 56 + speed * t;
      const w = scale * (sin(v) + .56 * sin(v * 2 + 1.05) + .28 * cos(v * 3.86) + .2 * sin(v * .49 + t));
      path.lineTo(x, base + w);
    }
    path.lineTo(1010, 330); path.closePath();
    return path;
  };
  c.fillStyle = wash(c, 0, 144, '#8cd9ec', '#f6f8e1'); c.fillRect(0, 0, 1000, Math.max(0,y + 42));
  dot(c, 824, y - 76, 35, 35, '#fff8c9');
  shape(c, crest(y - 25, .97, 10), wash(c,y - 32,297,'#69c6ce','#bcecf0','#edffff00'), '#fffee4', 2);
  shape(c, crest(y - 15, -1.1, 14), wash(c,y - 30,297,'#81d5df','#b8ebed','#efffff00'), '#f6ffea', 3);
  const edge = crest(y, 1.71, 18);
  shape(c, edge, wash(c, y, 283,'#349eb5','#82ced8','#9ee0df8c','#e3faf000'), '#f8ffef',3.7);
  c.save(); c.clip(edge);
  for (let j = 0; j < 9; j++) {
    const x = j * 131 + sin(t * .76 + j) * 24 + 79 - d * 146;
    c.save(); c.translate(x, y - 11);
    shape(c, 'M0 0H25L-53 368H-214Z', wash(c, 5, Math.min(322,265-y), '#f7ffeac4','#e6fff633','#eefff700'));
    c.restore();
  }
  for (let i = 0; i < 89; i++) {
    const x = seed(i) * 1060 + 23 * sin(t * 2 + i) - 30, gap = seed(i + 38) * 63;
    dot(c, x, y + gap, 1.2 + seed(i + 35) * 12, .94, '#eaffef9a');
  }
  c.restore();
}

function algae(c: Pen, t: number, hue: number) {
  const colors = [['#b88c4e','#644428'], ['#b787c8','#593d83'], ['#f8887a','#9e444c'], ['#9ccc7b','#306350']];
  for (let i = 0; i < 7; i++) {
    const height = 61 + seed(i + hue) * 99;
    const drift = sin(t * 1.16 + i * 2.57) * 13;
    c.save(); c.translate(i * 9 - 34, 0); c.rotate((i - 3) * .178);
    c.beginPath(); c.moveTo(0, 0);
    c.bezierCurveTo(-16, -height * .41, drift + 12, -height * .68, drift, -height);
    c.bezierCurveTo(drift + 29, -height * .64, -3, -height * .37, 7, 0);
    c.fillStyle = wash(c, -height, 0, ...colors[hue]); c.fill(); c.restore();
  }
}

function bed() {
  const p = layer(1010, 173);
  shape(p, 'M0 55Q137 138 330 84Q538 34 619 100Q852 137 1010 21V190H0Z',
    wash(p, 54, 173, '#80a3a3','#5c7979','#365573'));
  for (let j = 0; j < 205; j++) {
    const x = seed(j) * 1000, y = 91 + seed(124 + j) * 82;
    const r = j < 30 ? 28 * seed(78 + j) + 11 : 4 + 13 * seed(j + 815);
    p.save(); p.translate(x,y); p.rotate(.29 * sin(j)); p.scale(r / 23, r / 23);
    shape(p, 'M-22 -1L-4 -13L14 -8L23 6L0 12L-22 5Z', ['#49647c','#32505e','#986155','#444658'][j % 4]);
    shape(p, 'M-22 0L-3 -13L15 -8L5 -3Z', '#f2e5bf75');
    p.restore();
  }
  return p.canvas;
}

export function createDeepSeaPainter(canvas: HTMLCanvasElement, ink: HTMLImageElement, a: Art, page: number, bottom: number) {
  const c = brush(canvas), darkSea = water(page), glow = lantern(), paper = grain(c);
  const rocks = page ? null : bed();
  return (time: number, t: number, d: number, manual: boolean, _presence = 1, foot = 0) => {
    const depth = ease(a.surface, 1, d), night = ease(a.dark, 1, d);
    const afloat = 1 - ease(a.surface, .59, d), rise = ease(0,a.surface,d);
    const visit = (span: [number, number]) => manual ? 0 :
      ease(span[0], span[0] + .27, time) * (1 - ease(span[1] - .24, span[1], time));
    const kelp = visit(a.kelp), stone = visit(a.bed);
    c.fillStyle = '#fff';
    c.fillRect(0,0,1000,1414);
    c.drawImage(ink, page * 717, 0, 717, 1016, page ? -2.08 : -18.56, -16.32, 1020.64, 1445.73);
    c.save();
    if (!page && afloat > 0) {
      c.globalAlpha = afloat;
      waves(c, 186 - rise * 207 - 251 * d, t, d);
    }
    c.globalAlpha = depth;
    c.drawImage(darkSea, 0, 0);
    c.globalAlpha = .79 * (1 - night);
    for (let j = 0; j < (page ? 4 : 12); j++) {
      const x = (t * 28 + j * 34 + seed(j+9) * 112 + 1400 - d * 76) % 1340 - 90;
      if (page && x > 315 && x < 685) continue;
      const h = page ? 52 : 242 - rise * 37;
      const y = h - 46 * seed(j+48) + 10 * sin(j*.47 + 2*t);
      c.save(); c.translate(x, y); c.rotate(.1 * cos(t + j)); c.scale(.28, .26);
      swimmer(c, t + j); c.restore();
    }
    // 水下的悬浮物上移得比远处的水层快；字行中间只留下纸纹。
    for (let i = 0; i < (page ? 45 : 165); i++) {
      const x = seed(184 + i) * 1000, h = page ? 425 : 1414;
      const y = ((seed(i) + 2 - (d * .47 + t * .012) * (.7 + seed(i + 189))) % 1 + 1) % 1 * h;
      if (x > 70 && x < 930 && y > (page ? 86 : 248) && y < 1190) continue;
      c.globalAlpha = .16 + .51 * seed(i + 221);
      dot(c, x, y, 1.93, 1.88, '#efede4');
    }
    if (page) {
      c.globalAlpha = (manual ? ease(.29,.47,d) : kelp) * (1 - night);
      for (const side of [-1,1]) {
        c.save(); c.translate(500 + side * 493, 415); c.scale(.55, 1.53);
        dot(c, 0, -2, 84, 8, '#7f857d9a');
        algae(c, t, side < 0 ? 0 : 1); c.translate(side * 14, 12); algae(c,t + 1.6,side < 0 ? 2 : 3); c.restore();
      }
    } else {
      const scenes = [a.crawl, a.dart, a.jet, a.ride];
      const action = scenes.findIndex(s => !!visit(s));
      const cue = action < 0 ? 0 : visit(scenes[action]);
      const algaeView = Math.max(kelp, manual ? .64 * ease(a.surface,.5,d) * (1 - ease(.59,.79,d)) : 0);
      if (rocks && algaeView + stone > 0) {
        c.globalAlpha = stone + .5 * algaeView;
        c.drawImage(rocks,-3,bottom - 171);
        c.globalAlpha = algaeView;
        for (let i = 0; i < 3; i++) {
          c.save(); c.translate(525 + i * 184, bottom - 10); c.scale(1.02, .74 + seed(i) * .27);
          algae(c, t + i, i); c.restore();
        }
      }
      c.globalAlpha = (1 - night) * (1 - Math.max(cue, algaeView, stone)) * ease(.18, .39, d);
      if (c.globalAlpha > 0) {
        for (let j = 0; j < 4; j++) {
          const x = (t * 33 + j * 182 + 823) % 1210 - 73;
          c.save(); c.translate(x, mix(1284, bottom - 15, .5 + .47 * sin(t + j))); c.scale(.67, .68);
          swimmer(c, t - j); c.restore();
        }
      }
      if (action >= 0) {
        const [start, end] = scenes[action];
        c.globalAlpha = cue;
        travel(c, action, (time - start) / (end - start), t, bottom);
      }
    }
    if (night > 0) {
      c.globalAlpha = night;
      for (let i = 0; i < (page ? 2 : 8); i++) {
        const above = page || i < 2, side = i % 2 ? 1 : -1;
        const turn = t * .38 + i * PI, speed = cos(turn);
        const lane = (t * (19 + i * 4) + 191 * i - 144 * d) % 1210 - 91;
        const x = above ? (page ? (i ? 819 : 165) : 849) + sin(turn) * 86 : side > 0 ? lane : 1000 - lane;
        const clearance = ease(480, 660, x);
        const y = above ? (page ? 35 : 82 + 74 * i) + 9 * sin(t * 1.67) :
          mix(1298 - clearance * 69, bottom - 26, .5 + .49 * sin(t * .7 + 5 * i));
        const scale = (page ? .59 : .77 + .79 * seed(i+25)) * (above ? .92 : .78 + .27 * clearance + .072 * foot);
        c.save(); c.translate(x,y); c.rotate(.12 * sin(t + i));
        c.scale((above ? Math.tanh(speed * 6) : side) * scale, scale);
        swimmer(c, t * .74 + i, glow); c.restore();
      }
    }
    c.globalAlpha = 1;
    c.fillStyle = paper; c.fillRect(0, 0, 1000, page ? 450 : 1414);
    c.restore();
  };
}
