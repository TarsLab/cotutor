/**
 * 《火烧云》。西边的暖光先掠过原画里的院子，再铺满天空；云形从颜色里慢慢聚起。
 * 两页的云由同一条时间轴控制。跨页接力，横屏时把看不见的云带接到页脚，文字不动。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { brush, grain, mix, seed, wash } from './scene-watercolor.ts';
import { clouds } from './sunset-clouds.ts';

type Art = Extract<LandscapeDesign, { renderer:'sunset' }>['art'];
type RGB = [number, number, number];
const { sin, cos } = Math;

function tint(a: RGB, b: RGB, q: number): RGB {
  return [mix(a[0], b[0], q), mix(a[1], b[1], q), mix(a[2], b[2], q)];
}
function color(a: RGB, alpha = 1) {
  return 'rgba(' + a.map(Math.round).join(',') + ',' + alpha + ')';
}

// 以原画明度区分墙根的阴影与迎光的衣裳、狗、鸡和小猪。光沿院墙走，砖缝、木栅和人物不跟着漂。
function courtyard(ink: HTMLImageElement) {
  const develop = (hot: boolean) => {
    const p = layer(718,475);
    p.drawImage(ink, 0,319,718,475,0,0,718,475);
    const frame = p.getImageData(0,0,718,475), b = frame.data;
    for (let i = 0; i < b.length; i += 4) {
      if (!b[i+3]) continue;
      const r = b[i], g = b[i+1], blue = b[i+2], l = .32*r+.57*g+.11*blue;
      const sun = ease(68,215,l);
      if (hot) {
        b[i] = r * .94 + 38 * sun;
        b[i+1] = g * .77 + sun * sun * 25;
        b[i+2] = blue * .76 + 16;
      } else {
        b[i] = .49*l + .36*r;
        b[i+1] = .58*l + .37*g + 9;
        b[i+2] = .73*l + .24*blue + 25;
      }
    }
    p.putImageData(frame,0,0);
    return p.canvas;
  };
  return { cool:develop(false), warm:develop(true) };
}

function ceiling(ink: HTMLImageElement, page: number) {
  const p = layer(730,319);
  p.drawImage(ink,730*page,0,730,319,0,0,730,319);
  p.globalCompositeOperation = 'destination-in';
  const edge = wash(p,81,273,'#fff','#ffe2e9cd','#f7c99866','#ffe8d600');
  p.fillStyle = edge; p.fillRect(0,0,730,319);
  return p.canvas;
}

function shades(d: number, a: Art) {
  const { red, horse, dusk } = a;
  const stops: [number,RGB,RGB,RGB][] = [
    [0,[103,149,196],[154,180,210],[249,207,149]],
    [red*.58,[148,115,177],[230,128,127],[255,186,109]],
    [red,[215,63,88],[255,88,56],[255,164,62]],
    [mix(red,horse,.16),[235,144,65],[255,197,74],[255,230,142]],
    [mix(red,horse,.30),[136,85,159],[159,94,162],[255,213,100]],
    [mix(red,horse,.44),[110,120,152],[171,159,170],[255,241,207]],
    [mix(red,horse,.54),[112,91,146],[172,148,183],[205,182,193]],
    [mix(red,horse,.625),[212,157,76],[248,218,105],[255,233,169]],
    [mix(red,horse,.72),[98,63,137],[133,78,151],[199,121,162]],
    [horse,[100,91,164],[199,135,164],[255,193,112]],
    [a.dog,[135,93,157],[243,139,123],[255,187,126]],
    [a.lion,[96,91,158],[180,125,158],[255,179,109]],
    [dusk,[94,98,161],[143,128,175],[245,152,118]],
    [1,[45,70,124],[88,110,157],[159,166,187]],
  ];
  for (let i = 1; i < stops.length; i++) {
    const [from,l,m,r] = stops[i-1], [to,u,v,w] = stops[i];
    if (d <= to) {
      const f = ease(from,to,d);
      return [tint(l,u,f),tint(m,v,f),tint(r,w,f)];
    }
  }
  return stops[0].slice(1) as RGB[];
}

export function createSunsetPainter(canvas: HTMLCanvasElement, ink: HTMLImageElement, a: Art, page: number, bottom: number) {
  const c = brush(canvas), stamp = clouds(), paper = grain(c);
  const sky = ceiling(ink,page), yard = page ? null : courtyard(ink);
  return (_time: number, t: number, d: number, _manual: boolean, presence = 1, foot = 0) => {
    const evening = ease(a.dusk, 1, d), hue = ease(0, a.red, d), heat = hue * (1 - evening);
    const [left, middle, right] = shades(d,a);
    const paperTone = tint(tint([251,246,236],[255,237,219],heat),[236,239,245],evening);
    c.fillStyle = color(paperTone); c.fillRect(0,0,1000,1414);
    // 颜色先从西边上来。题名的纸纹、拼音和课号在另一个图层。
    const plane = c.createLinearGradient(-18, 61, 1020, 133);
    plane.addColorStop(0,color(left)); plane.addColorStop(.42,color(middle)); plane.addColorStop(1,color(right));
    c.fillStyle = plane; c.fillRect(0,0,1000,359);
    const fire = ease(a.red * .60,a.red,d) * (1-ease(a.red, a.red * 1.16,d));
    if (fire > 0) {
      const x = 1450 * ease(a.red * .59, a.red, d) - 320;
      const front = c.createLinearGradient(x - 244,0,x + 206,0);
      front.addColorStop(0, '#fc664d00'); front.addColorStop(.51, '#ffbd54cf'); front.addColorStop(1,'#fff4a400');
      c.fillStyle = front; c.fillRect(0,0,1000,333);
    }
    c.globalAlpha = .19 + .25 * heat + .17 * (1 - hue);
    c.drawImage(sky,-15 - 13 * d + 9 * sin(t * .15), -18, 1060, 458);
    c.globalAlpha = 1;
    const gradient = c.createLinearGradient(0,0,0,360);
    gradient.addColorStop(0, color(paperTone,.13));
    gradient.addColorStop(.48, color(paperTone,.22));
    gradient.addColorStop(.84, color(paperTone,.87));
    gradient.addColorStop(1, color(paperTone));
    c.fillStyle = gradient; c.fillRect(0,0,1000,360);
    if (yard) {
      c.drawImage(yard.cool,-19,753,1021,676);
      c.globalAlpha = ease(.008, a.red * .63, d) * (1 - evening);
      c.drawImage(ink,0,319,718,475,-19,753,1021,676);
      c.globalAlpha = .87 * heat;
      c.drawImage(yard.warm,-19,753,1021,676);
      c.globalAlpha = 1;
      const x = 90 + 722 * ease(.014,a.red,d);
      const gold = c.createRadialGradient(x,1194,22,x,1194,289);
      gold.addColorStop(0,'#ffcb5564'); gold.addColorStop(1,'#ffe69900');
      c.fillStyle = gold; c.globalAlpha = heat; c.fillRect(0,897,1000,519); c.globalAlpha = 1;
    }
    // 碎云和远处薄云的速度不同；形状退去之后仍有微弱的余色。
    for (let i = 0; i < 9; i++) {
      const x = (seed(i+74)*1660 + t*(2+i*.28) + 208*d + 220*page) % 1660 - 330;
      const y = 39 + 212 * seed(i + 62);
      stamp(c, 'wisp', x, y, .48 + seed(i+96) * .66, 0, (.125 + seed(i) * .36) * (1 - .91 * evening), -.024, 1.58);
    }
    const lower = (1131 + bottom) / 2;
    if (foot > 0 && d > a.red * .74) {
      c.globalAlpha = foot;
      const pos = page ? lower : 1006;
      const glow = c.createRadialGradient(494, pos, 8, 494, pos, 541);
      glow.addColorStop(0, color(middle,.51)); glow.addColorStop(1,color(left,0));
      c.save(); c.translate(0,pos); c.scale(1,.31); c.translate(0,-pos);
      c.fillStyle = glow; c.fillRect(-50,pos - 554,1100,1100); c.restore();
      for (let i = 0; i < 3; i++) stamp(c, 'wisp', 140 + i*354 + 28*sin(i+t*.25), pos + 12 * sin(i*4),
        .68 + .12*i, 0, .53 * (1-evening), -.11, 1.75);
      c.globalAlpha = 1;
    }
    const { horse:h, rise:r, dog:g, lion:l, dusk:s } = a;
    const rise = ease(mix(h,r,.32), r, d) + .25 * ease(r,mix(r,g,.2),d);
    const blur = ease(mix(r,g,.23),mix(r,g,.58),d);
    const horse = ease(mix(a.red,h,.83),h,d) * (1 - blur);
    const run = ease(mix(r,g,.56),mix(g,l,.61),d);
    const dog = ease(mix(r,g,.55),mix(r,g,.76),d) * (1-ease(mix(g,l,.43),mix(g,l,.63),d));
    const pups = ease(mix(r,g,.91),mix(g,l,.14),d) * (1-ease(mix(g,l,.29),mix(g,l,.44),d));
    const vanish = ease(mix(l,s,.24),mix(l,s,.68),d);
    const lion = ease(mix(g,l,.62),mix(g,l,.9),d) * (1-vanish);
    function figures(x: number, y: number, z: number, visible: number) {
      if (visible < .002) return;
      c.save(); c.translate(x + 8 * sin(t*.51), y + 4*cos(t*.67)); c.scale(z,z);
      c.globalAlpha = visible;
      stamp(c,'horse',-13 + 41 * rise,12 - 9 * rise,1.1 + .18 * rise,rise,horse,0,1 + blur * .84);
      const head = -48 + run * 166;
      stamp(c,'dog',head,-6,1.48,run,dog,-.135);
      stamp(c,'dog',head-143,19,.72,run,pups,-.08);
      stamp(c,'dog',head-234,1,.59,run,pups,-.24);
      stamp(c,'lion',4,18,1.45,0,lion,0,1 + vanish * 1.18);
      c.restore();
    }
    // 第一张纸的题名在左，第二张纸是完整天空。页首离开视口后只让脚下的那一朵接着变。
    figures(page ? 500 : 783, page ? 184 : 164, page ? 1.21 : .82, presence * (1 - foot));
    figures(503, page ? lower : 1044, page ? Math.min(1.06, (bottom - 1131) / 228) : .72, presence * foot);
    c.fillStyle = paper; c.fillRect(0,0,1000,1414);
  };
}
