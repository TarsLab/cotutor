/**
 * 《望庐山瀑布》随书插画。孩子页内联，教材和声音只从家庭本地读取。
 * 朗读控制视角和意象，水、雾、松枝另走自然时间。暂停或点回上一句都不倒放水流。
 */
export const LUSHAN_PAINT_JS = String.raw`
const createLushanPainter = (canvas, sheet, ink) => {
  const c = canvas.getContext('2d', { alpha: false });
  const clamp = x => Math.max(0, Math.min(x, 1)),
    s = (a, b, x) => {
      let f = clamp((x - a) / (b - a));
      return f * f * (3 - 2 * f);
    },
    sin = Math.sin,
    cos = Math.cos;
  let seed = 311;
  function rnd() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  function haze(x, y, rx, ry, color, opacity) {
    c.save();
    c.translate(x, y);
    c.scale(rx, ry);
    let g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + '00');
    c.fillStyle = g;
    c.globalAlpha = opacity;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  }
  // 坐标沿用课本原画，山壁在纵深 1 的位置。松针和村落只在进画时画一次。
  const W = 731,
    H = 1033,
    TAU = 2 * Math.PI;
  const layer = (w, h) => {
    const b = document.createElement('canvas');
    b.width = w;
    b.height = h;
    return b;
  };
  let sprites;
  const randset = n => Array.from({ length: n }, () => [rnd(), rnd(), rnd(), rnd(), rnd()]);
  const streaks = randset(290),
    sparks = randset(860),
    foam = randset(185);
  const skyline = new Path2D(
    'M-6 798 Q17 756 55 789 Q125 754 129 808 Q81 835 183 816 Q214 814 259 824 Q222 781 285 771 Q314 739 353 762 Q403 748 409 797 Q419 810 439 794 Q465 781 505 803 L583 808 Q629 779 646 812 Q676 768 694 810 L748 842 V1070 H-6Z'
  );
  const bluff = new Path2D('M0 492 Q25 475 42 519 Q74 488 109 522 C151 528 175 625 202 691 L238 799 L251 873 H0Z');
  function pine() {
    // 每笔做成渐收的墨线，枝条分叉处和针叶留出透光的空隙。
    const b = layer(920, 920),
      q = b.getContext('2d');
    q.scale(2, 2);
    function stroke(x, y, X, Y, r, d, op, color = '#292b25') {
      let a = Math.atan2(Y - y, X - x),
        dx = sin(a),
        dy = -cos(a);
      q.fillStyle = color;
      q.globalAlpha = op;
      q.beginPath();
      q.moveTo(x + r * dx, y + r * dy);
      q.lineTo(X + d * dx, Y + d * dy);
      q.lineTo(X - d * dx, Y - d * dy);
      q.lineTo(x - r * dx, y - r * dy);
      q.closePath();
      q.fill();
    }
    function bark(arr) {
      for (let j = 1; j < arr.length; j++) {
        const [x, y, w] = arr[j - 1],
          [X, Y, W] = arr[j];
        stroke(x, y, X, Y, w, W, 0.94, '#38352c');
        q.fillStyle = '#37362f';
        q.globalAlpha = 0.94;
        q.beginPath();
        q.arc(x, y, w, 0, TAU);
        q.fill();
        let a = Math.atan2(Y - y, X - x);
        for (let k = 0; k < 60; k++) {
          let u = rnd(),
            v = (rnd() * 2 - 1) * (w * (1 - u) + W * u);
          let xx = x + u * (X - x) - sin(a) * v,
            yy = y + u * (Y - y) + cos(a) * v;
          q.fillStyle = k % 3 ? '#161a17' : '#c1a880';
          q.globalAlpha = rnd() * 0.6;
          q.beginPath();
          q.ellipse(xx, yy, 1 + 3 * rnd(), 0.7 + rnd(), a + 0.33 * sin(k), 0, TAU);
          q.fill();
        }
        for (let i = 0; i < 36; i++) {
          let n = rnd() * 2.1 - 1.05;
          stroke(
            x - sin(a) * n * w,
            y + cos(a) * n * w,
            X - sin(a) * n * W,
            Y + cos(a) * n * W + 1.3 * rnd(),
            0.1 + rnd() * 1.65,
            rnd() * 0.85,
            rnd() * 0.48,
            i % 6 ? '#22251f' : '#baa374'
          );
        }
      }
    }
    function fan(x, y, r) {
      for (let i = 0; i < 19; i++) {
        let a = TAU * rnd(),
          n = Math.sqrt(rnd()),
          X = x + n * r * cos(a),
          Y = y + n * 0.35 * r * sin(a);
        stroke(x, y + 10, X, Y, 0.9, 0.25, 0.63);
        q.fillStyle = i % 2 ? '#3d4638' : '#555749';
        q.globalAlpha = 0.16;
        q.beginPath();
        q.ellipse(X, Y - 4, 16, 9, 0, 0, TAU);
        q.fill();
        for (let k = 0; k < 33; k++) {
          let a = -1.9 + rnd() * 3.75,
            l = (5 + 14 * rnd()) * (0.7 + r / 140);
          stroke(X, Y, X + l * sin(a), Y - l * cos(a), 0.37 + rnd() * 0.58, 0.02, 0.35 + 0.51 * rnd(), k % 10 === 0 ? '#857747' : '#263029');
        }
      }
    }
    bark([
      [-16, 442, 42],
      [62, 337, 30],
      [78, 273, 25],
      [149, 229, 18],
      [180, 182, 14],
      [248, 156, 10],
      [267, 123, 6],
      [336, 98, 2]
    ]);
    bark([
      [128, 239, 12],
      [138, 157, 8],
      [107, 118, 6],
      [138, 60, 3],
      [188, 48, 1]
    ]);
    bark([
      [61, 331, 16],
      [124, 286, 10],
      [208, 280, 7],
      [232, 248, 4],
      [302, 230, 1]
    ]);
    bark([
      [173, 190, 9],
      [232, 195, 5],
      [296, 168, 4],
      [359, 174, 1]
    ]);
    bark([
      [117, 154, 6],
      [68, 132, 5],
      [9, 132, 2]
    ]);
    bark([
      [253, 153, 4],
      [232, 108, 2],
      [238, 83, 1]
    ]);
    bark([
      [128, 300, 5],
      [151, 345, 3],
      [223, 362, 0.5]
    ]);
    for (const [x, y, r] of [
      [136, 65, 51],
      [190, 48, 46],
      [240, 79, 43],
      [300, 103, 56],
      [353, 101, 39],
      [202, 149, 37],
      [352, 168, 49],
      [302, 160, 49],
      [122, 120, 42],
      [45, 117, 66],
      [265, 218, 40],
      [318, 231, 34],
      [204, 240, 38],
      [184, 257, 44],
      [115, 244, 36],
      [33, 259, 56],
      [165, 340, 31],
      [220, 364, 36],
      [253, 358, 27]
    ])
      fan(x, y, r);
    return b;
  }
  function setup() {
    const village = layer(743, 1060),
      q = village.getContext('2d');
    q.clip(skyline);
    q.drawImage(ink, 0, 0);
    const fog = layer(440, 230),
      f = fog.getContext('2d');
    for (let i = 0; i < 130; i++) {
      let a = rnd() * TAU,
        r = Math.sqrt(rnd()),
        x = 220 + 153 * r * cos(a),
        y = 115 + 59 * r * sin(a),
        R = 17 + 52 * rnd();
      const g = f.createRadialGradient(x, y, 0, x, y, R);
      g.addColorStop(0, 'rgba(255,254,246,.28)');
      g.addColorStop(1, 'rgba(255,254,246,0)');
      f.fillStyle = g;
      f.fillRect(x - R, y - R, R * 2, R * 2);
    }
    const ridge = layer(270, 900),
      k = ridge.getContext('2d');
    k.clip(bluff);
    k.drawImage(ink, 0, 0);
    sprites = { pine: pine(), village, ridge, fog };
  }
  function mist(x, y, w, h, a) {
    c.save();
    c.globalAlpha = clamp(a);
    c.drawImage(sprites.fog, x - w / 2, y - h / 2, w, h);
    c.restore();
  }
  const skin = new Path2D(
    'M601 325 Q622 305 637 327 L619 344 Q649 347 652 389 Q664 468 655 550 Q662 683 653 782 L590 791 Q603 595 595 530 Q613 418 599 359 L610 351Z'
  );
  function falling(t, near, stars) {
    c.save();
    c.save();
    c.clip(skin);
    let shade = c.createLinearGradient(592, 0, 660, 0);
    for (let [k, col] of [
      [0, '#9aa8a7'],
      [0.2, '#becfd0'],
      [0.36, '#f6fbfb'],
      [0.55, '#dae7e8'],
      [0.79, '#c1d3d6'],
      [1, '#95aaaa']
    ])
      shade.addColorStop(k, col);
    c.globalAlpha = 0.23 + 0.33 * near;
    c.fillStyle = shade;
    c.fillRect(588, 348, 80, 425);
    const edge = c.createLinearGradient(0, 348, 0, 387);
    edge.addColorStop(0, '#fffdfa');
    edge.addColorStop(1, '#fffdfa00');
    c.globalAlpha = 0.93;
    c.fillStyle = edge;
    c.fillRect(588, 348, 80, 42);
    c.lineCap = 'round';
    for (let [a, b, d, e, f] of streaks) {
      let u = (b + t * (0.46 + f * 0.17)) % 1,
        y = 340 + 453 * u * u;
      let l = (7 + 83 * d) * (0.13 + 1.3 * u);
      let x = 625 + 3 * sin(4 * u) + (a - 0.5) * (36 + 35 * s(0.05, 0.59, u)) + 1.6 * sin(22 * u + f * 9);
      c.strokeStyle = e > 0.21 ? '#ffffff' : '#80999c';
      c.globalAlpha = s(340, 368, y) * (1 - s(684, 744, y)) * (e > 0.21 ? 0.66 : 0.19) * (0.6 + 0.4 * near);
      c.lineWidth = 0.23 + d * d * 1.65;
      c.beginPath();
      c.moveTo(x, y);
      c.bezierCurveTo(x + sin(b * 5) * 2, y + l * 0.18, x + sin(8 * u + e * 14) * 2, y + l * 0.76, x + (e - 0.5) * 3, y + l);
      c.stroke();
    }
    c.restore();
    for (const [a, b, d, e, f] of foam) {
      let h = (t * (0.72 + e * 0.5) + a) % 1,
        dir = b > 0.5 ? 1 : -1;
      let x = 627 + dir * ((0.78 + 0.22 * d) * 25 + 33 * h * f),
        y = 356 + 345 * ((b * 2) % 1) + h * h * 111;
      c.globalAlpha = 0.82 * sin(Math.PI * h);
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.ellipse(x, y, 0.29 + 0.8 * e, 0.54 + 1.65 * h, 0, 0, TAU);
      c.fill();
    }
    c.restore();
    for (let j = 0; j < 13; j++)
      mist(626 + cos(j * 39 + t * 0.75) * (30 + j * 3), 761 + 19 * sin(t * 1.7 + j * 15) - j, 88 + j * 4, 41 + j * 6, 0.56);
    if (stars > 0) haze(624, 532, 45, 238, '#fff6c7', 0.54 * stars);
  }
  function heavens(t, k, head) {
    if (!k) return;
    haze(347, 74, 674, 320, '#424f77', k * 0.69);
    haze(206, 166, 477, 184, '#8e79a3', 0.29 * k);
    c.save();

    for (let i = 0; i < sparks.length; i++) {
      let [a, b, d, e, f] = sparks[i],
        u = a,
        xx = 38 + 588 * u + 22 * sin(u * 6),
        yy = 63 + 262 * u * u + 22 * sin(u * 5.8) + (b + d - 1) * (97 - 63 * u) + 4 * sin(5 * u + t);
      if (i % 8 === 0) haze(xx, yy, 44, 23, '#fff8ee', 0.12 * k);
      c.globalAlpha = k * (0.32 + 0.67 * (0.5 + 0.5 * sin(t * 3 + f * 30))) * s(u - 0.17, u + 0.035, head);
      c.fillStyle = e < 0.85 ? '#fffef7' : '#ffdd87';
      let size = 0.29 + 1.41 * e * e;
      if (i % 61 === 0) {
        c.beginPath();
        for (let j = 0; j < 8; j++) {
          let r = j % 2 === 0 ? 5.6 : 0.88;
          c.lineTo(xx + r * cos((j * Math.PI) / 4), yy + r * 1.32 * sin((j * Math.PI) / 4));
        }
        c.closePath();
        c.fill();
      } else c.fillRect(xx, yy, size, size);
    }
    c.restore();
  }
  // 把原页题名、朝代、作者和拼音留在原位。柔边随「李白」尾音淡出，正文开始前收净。
  let heading;
  function opening(opacity) {
    if (!heading) {
      heading = layer(814, 1150);
      const g = heading.getContext('2d');
      g.drawImage(sheet, 0, 0, 814, 1150);
      g.globalCompositeOperation = 'destination-in';
      g.save();
      g.translate(401, 282);
      g.scale(1, 0.68);
      const veil = g.createRadialGradient(0, 0, 137, 0, 0, 226);
      veil.addColorStop(0, '#fff');
      veil.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = veil;
      g.fillRect(-600, -900, 1200, 2600);
      g.restore();
      g.globalCompositeOperation = 'destination-in';
      const foot = g.createLinearGradient(0, 361, 0, 390);
      foot.addColorStop(0, 'white');
      foot.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = foot;
      g.fillRect(0, 0, 814, 1150);
    }

    c.save();
    c.globalAlpha = opacity;
    c.drawImage(heading, 0, 0, W, H);
    c.restore();
  }

  // 用同一台镜头走完入画、遥望、俯冲和回望。远近尺上的等距刻度对应等比变焦。
  const mix = (a, b, k) => a + (b - a) * k;
  const blend = (a, b, k) => {
    const result = {};
    for (const key of Object.keys(b)) result[key] = mix(a[key], b[key], k);
    return result;
  };
  function route(t, manual) {
    const enter = s(0.24, 3.44, t),
      up = s(1.22, 3.52, t),
      pan = s(5.63, 8.42, t);
    const back = s(12.54, 13.48, t),
      out = 1 - s(15.5, 17.12, t);
    const advance = mix(0.222 * enter + 0.088 * pan, 0.21 * out, back);
    const turn = 44 * up * (1 - pan),
      tilt = (12 * up + 10 * pan) * (1 - back);
    const x = 377.5 + mix(8 * enter + 94 * pan, 63 * out, back) - turn * (1 - advance);
    const y = 529.8 + mix(15 * enter - 113 * up + 67 * pan, -40 * out, back) - tilt * (1 - advance);
    const u = clamp((t - 10.16) / 2.72),
      fall = u * u * (2.5 - 1.5 * u);
    const dive = s(9.6, 10.82, t),
      zoom = mix(1 / 0.69, 3.04, dive) + 1.28 * s(0, 0.97, u);
    const depth = mix(dive, 0, back);
    const lens = mix(t < 9.6 ? 1 / (1 - advance) : zoom, 1 / (1 - advance), back);
    const camera = {
      x: mix(x, 625 - (145.5 / 0.69 - 26 * dive) / zoom + 40 * s(0.18, 0.88, u), 1 - back),
      y: mix(y, 483.62 - 131.62 * dive + 343 * fall, 1 - back),
      distance: Math.log(lens) / Math.log(4.45),
      gold: s(4, 4.83, t) * (1 - s(7.14, 9.43, t)),
      rise: s(5.14, 8.36, t),
      purple: s(5.16, 6.55, t) * (1 - s(8.3, 9.6, t)),
      stars: s(12.94, 13.89, t) * (1 - s(15.6, 16.94, t)),
      head: s(13, 14.44, t),
      title: 1 - s(3.19, 3.74, t),
      sheet: 1 - s(0.03, 0.63, t) * (1 - s(16.89, 17.94, t)),
      branches: 1 - s(1.6, 2.28, t),
      cliff: 1 - s(0.63, 1.85, t) + back * 0.89,
      pine: s(5.98, 8.42, t) * (1 - s(10.25, 11.31, t)) + back * out,
      fog: s(0.45, 3.55, t) * (1 - s(16.25, 17.82, t)),
      spray: s(0.48, 0.95, u) * (1 - back),
      veil: s(12.52, 12.88, t) * (1 - back),
      near: depth
    };
    if (t < 9.6) {
      camera.x = x;
      camera.y = y;
    }
    if (manual != null) {
      // 向上推近山壁，向下退回山村。手拖动时保留这一句的日光、紫烟和星河。
      const near = manual >= camera.distance;
      const f = clamp(Math.abs(manual - camera.distance) / Math.max(0.001, near ? 1 - camera.distance : camera.distance));
      // 先把瀑布引到画面中间，再贴近水柱，避免拉近时只看见山壁。
      camera.x = mix(camera.x, near ? 621 : 377.5, near ? 1 - (1 - f) ** 2.6 : f);
      camera.y = mix(camera.y, near ? 565 : 529.8, f);
      camera.distance = manual;
      camera.title = camera.sheet = camera.branches = 0;
      camera.near = s(0.25, 0.89, manual);
      camera.pine = 1 - camera.near;
      camera.fog = 1;
      camera.spray = 0.7 * s(0.55, 1, manual);
      camera.veil = 0;
    }
    return camera;
  }
  function light(p, clock) {
    if (p.gold > 0) {
      haze(160, 143, 498, 364, '#ffca64', 0.6 * p.gold);
      haze(145, 142, 130, 98, '#fff9e1', 0.76 * p.gold);
      c.save();
      const sun = c.createLinearGradient(116, 93, 297, 358);
      sun.addColorStop(0, '#fff3be00');
      sun.addColorStop(0.44, '#fff2bf');
      sun.addColorStop(1, '#ffe7ac00');
      c.fillStyle = sun;
      for (let i = 0; i < 5; i++) {
        const x = 46 + i * 29 + p.gold * 15;
        c.globalAlpha = (0.063 + 0.041 * cos(i * 3)) * p.gold;
        c.beginPath();
        c.moveTo(x, 82);
        c.lineTo(x + 10 + i * 3, 82);
        c.lineTo(x + 308, 412);
        c.lineTo(x + 224, 412);
        c.fill();
      }
      c.restore();
    }
    if (p.purple > 0)
      for (let j = 0; j < 13; j++) {
        haze(
          110 + 31 * j + p.rise * 49 + 10 * sin(0.49 * clock + j),
          325 - 135 * p.rise + 23 * sin(j * 0.66 + p.rise * 3 + clock * 0.3),
          96,
          32 + 14 * (j % 3),
          '#966bae',
          0.159 * p.purple
        );
      }
  }
  function splash(clock, f) {
    if (!f) return;
    for (let i = 0; i < 18; i++)
      mist(410 + 350 * sin(i * 7.2 + clock * 0.45), 1280 - 390 * f + 109 * cos(i * 0.84 + clock * 1.6), 400 + i * 6, 195 + 100 * f, 0.52 * f);
    c.save();
    c.fillStyle = '#ffffff';
    for (const [a, b, d, e, h] of sparks) {
      const age = (a + clock * (1.36 + h * 0.55)) % 1;
      const x = 390 + (b - 0.5) * (320 + 820 * age),
        y = 1180 - 318 * f - age * e * 1420 + 1020 * age * age;
      c.globalAlpha = 0.88 * f * sin(age * Math.PI);
      c.beginPath();
      c.ellipse(x, y, 1.5 * d + 0.6, 1 + d * 2.5, 0.4 - b, 0, TAU);
      c.fill();
    }
    c.restore();
  }
  setup();
  let eye, origin, changeAt;
  return (t, clock, manual, jump) => {
    const target = route(t, manual);
    if (jump && eye) {
      origin = eye;
      changeAt = clock;
    }
    if (manual != null || clock - changeAt >= 0.69) origin = null;
    eye = origin ? blend(origin, target, s(0, 0.69, clock - changeAt)) : target;
    const p = eye,
      z = 4.45 ** p.distance,
      d = Math.min(0.31, 1 - 1 / z);
    // 山壁、云层、断崖和山脚分别投影。限制视线中心，让手动运镜始终落在原画内。
    const X = Math.max(W / 2 / z, Math.min(743 - W / 2 / z, p.x));
    const Y = Math.max(H / 2 / z, Math.min(1060 - H / 2 / z, p.y));
    function project(depth) {
      const scale = (depth / (depth - d)) * (1 - d) * z;
      c.save();
      c.translate(W / 2, H / 2);
      c.scale(scale, scale);
      c.translate(-377.5 - (X - 377.5) / depth, -529.8 - (Y - 529.8) / depth);
    }
    c.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    c.fillStyle = '#f5f0e4';
    c.fillRect(0, 0, W, H);
    project(1);
    c.drawImage(ink, 0, 0);
    light(p, clock);
    const grad = c.createLinearGradient(0, 717, 0, 801);
    grad.addColorStop(0, '#f2eee300');
    grad.addColorStop(1, '#f2eee3');
    c.fillStyle = grad;
    c.fillRect(0, 717, 744, 370);
    falling(clock, p.near, p.stars);
    heavens(clock, p.stars, p.head);
    c.restore();
    if (p.near < 1) {
      for (let i = 0; i < 2; i++) {
        project(0.76 - i * 0.14);
        for (let j = 0; j < 8; j++)
          mist(
            j * 125 - 60 + 26 * sin(0.68 * clock + j * 2),
            782 + sin(3 * j + i + clock * 0.62) * 24 - 35 * i,
            305,
            127 + i * 42,
            p.fog * (1 - p.near) * (i ? 0.34 : 0.69)
          );
        c.restore();
      }
      if (p.cliff) {
        project(0.56);
        c.globalAlpha = 0.89 * p.cliff;
        c.drawImage(sprites.ridge, 0, 0);
        c.restore();
      }
      project(0.475);
      c.drawImage(sprites.village, 0, 0);
      c.restore();
    }
    if (p.branches) {
      const branch = (depth, x, y, size, mirror) => {
        if (d > depth - 0.012) return;
        project(depth);
        c.globalAlpha = p.branches;
        c.translate(x, y);
        c.scale(mirror ? -1 : 1, 1);
        c.rotate(0.013 * sin(1.6 * clock + depth * 6));
        c.drawImage(sprites.pine, 0, 0, size, size);
        c.restore();
      };
      branch(0.155, 869, 650, 367, true);
      branch(0.251, -80, 497, 396, false);
    }
    if (p.pine > 0) {
      c.save();
      c.translate(-107 - 320 * (1 - p.pine), 760 + (1 - p.pine) * (p.near > 0 ? -1240 : 275));
      c.rotate(-0.12 + 0.009 * sin(1.3 * clock));
      c.drawImage(sprites.pine, 0, 0, 327, 327);
      c.restore();
    }
    splash(clock, p.spray);
    if (p.veil) for (let j = 0; j < 9; j++) mist(390 + 300 * sin(j * 18 + clock), 602 + 268 * cos(j + clock), 935, 830, 0.49 * p.veil);
    if (p.title) opening((1 - p.sheet) * p.title);
    if (p.sheet) {
      c.save();
      c.globalAlpha = p.sheet;
      c.drawImage(sheet, 0, 0, W, H);
      c.restore();
    }
    return p.distance;
  };
};
`;
