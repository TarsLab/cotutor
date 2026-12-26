/**
 * 园地七《分不清是鸭还是霞》。抬眼和俯看共用原画里的一片天，天上的霞始终连在一起。
 * 水里的霞是它的倒影。岸边三只鸭靠近时分层游动，振翅处的波纹沿水面向外传播。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';

type Art = Extract<LandscapeDesign, { renderer:'ducks' }>['art'];
type Pen = CanvasRenderingContext2D;
const { sin, cos, PI } = Math;

// 原画中羽毛、白水花、淡色晚霞连在一起。按羽缘取轮廓，尤其保住伸进另一只鸭身前的飞羽。
function flock(ink: HTMLImageElement) {
  function cut(x: number, y: number, w: number, h: number, edge: string, fill?: (part: Pen)=>void) {
    const part = layer(w,h);
    part.translate(-x,-y);
    part.clip(new Path2D(edge));
    part.drawImage(ink,0,0);
    fill?.(part);
    return (c: Pen) => c.drawImage(part.canvas,x,y);
  }
  const near = cut(343,664,258,207,
    'M346 814L355 813L350 806L355 808L354 796L360 804Q358 791 364 783L367 801L367 776L373 791L375 773Q377 787 390 795' +
    'Q379 782 400 786Q396 780 418 782Q450 788 469 775C538 753 500 650 566 672Q578 677 577 691L597 702Q591 708 569 697' +
    'Q545 695 542 707C515 777 595 797 524 848Q465 880 398 857L346 814Z');
  const right = cut(580,616,118,221,
    'M584 620L596 630Q604 625 623 642Q629 648 631 664Q636 689 665 727C719 751 688 844 636 830Q608 829 607 817L605 818' +
    'C582 811 590 740 622 726Q627 687 604 661Q594 653 591 640Q583 633 584 620Z');
  const body = cut(417,552,100,214,
    'M422 725L425 738Q423 720 430 704L432 721L435 712L442 723Q465 689 474 668Q478 639 475 600Q475 566 491 570' +
    'Q495 548 500 569Q510 569 499 578Q487 598 502 657Q517 684 505 720Q498 743 480 751L478 745Q423 781 422 725Z');
  const backWing = cut(434,542,49,173,
    'M458 703C460 673 433 675 441 632Q453 563 449 546Q461 559 459 579Q469 560 463 586Q488 554 460 615' +
    'Q476 593 472 620Q477 619 471 636Q476 637 471 648Q480 661 470 696Z');
  const wing = cut(473,562,113,162,
    'M479 702Q493 630 525 617Q547 603 578 568Q584 575 571 594Q581 590 575 602Q590 594 577 618Q586 613 576 627' +
    'Q583 633 568 647Q578 648 564 660Q575 661 564 669Q525 667 519 691L512 714L502 705Z');
  const middle = cut(523,424,190,182,
    'M529 576Q521 551 568 522Q593 507 577 455Q580 435 595 441Q604 443 593 460L606 530Q616 577 588 595Q535 604 529 576Z' +
    'M644 453L652 447Q649 426 666 426Q686 424 686 459Q680 502 690 511C742 544 678 625 630 590Q599 566 627 517' +
    'Q666 505 665 455Q651 458 644 453Z', part=>{
      // 那只白鸭的背被前面的翅尖遮了一角。用它自己的白羽补齐，翅膀拍下时不留重影。
      part.clip(new Path2D('M544 599Q562 576 581 563Q584 579 574 600Z'));
      part.drawImage(ink,538,555,25,31,543,562,45,40);
    });
  const chicks = cut(588,574,124,81,
    'M610 574Q624 578 614 606Q580 599 610 574ZM694 601Q705 597 699 617Q719 646 691 645Q672 641 694 601Z');
  const far = cut(547,371,120,86,
    'M551 445Q551 431 566 429L572 400Q560 398 559 378L570 389L574 377L580 397Q581 373 585 378L588 389L593 375L601 391' +
    'L608 373L616 398L621 381Q633 374 635 404L658 386L656 391L662 389L657 396L663 393L659 401L653 404L658 405L644 413' +
    'Q633 441 609 413L602 425L581 408L580 433Q562 468 551 445Z');
  return { near, right, body, backWing, wing, middle, chicks, far };
}

// 在原画的鸭群前截出天空。留出水平采样余量，水面晃动到最远处也不会露出空边。
function reflection(ink: HTMLImageElement, w: number) {
  const mirror = layer(w+180,620);
  mirror.translate(90,620);
  mirror.scale(1,-1);
  mirror.drawImage(ink,0,126,w,248,0,0,w,620);
  mirror.resetTransform();
  for (const x of [90,90+w]) {
    mirror.save();
    mirror.translate(x,0); mirror.scale(-1,1);
    const start = x===90 ? 0 : -90;
    mirror.drawImage(mirror.canvas,x+start,0,90,620,start,0,90,620);
    mirror.restore();
  }
  return mirror.canvas;
}

function water(c: Pen, mirror: HTMLCanvasElement, h: number, drift: number, time: number, force: number, x0:number, y0:number) {
  const depth = 1414-h;
  // 离水线越远，映出的云越舒展。波峰把相邻的色带错开，冲击集中在振翅的地方。
  c.fillStyle='#ffcf93';
  c.fillRect(0,h,1000,depth);
  for (let i=0; i<168; i++) {
    const d=i/168, y=h+d*depth;
    const spread = force * Math.max(0,1-Math.abs(y-y0)/400);
    const wave = sin(i*.94+time*3.8) + .62*cos(i*2.31-time*5.6);
    const dx = d*(8*sin(time*2+i*.7)+8*cos(i*.37-time))+15*spread*wave;
    const dy = d*7*sin(i*.52+time*2.1)+18*spread*sin(i*.95-time*2.8);
    const sy = 435*d*(.85*d+.15)+dy;
    c.drawImage(mirror,90+drift+dx,sy,680,1+4*d,0,y,1000,depth/168+.7);
  }
  const tint=c.createLinearGradient(0,h,0,1413);
  tint.addColorStop(0,'#fffae0b8'); tint.addColorStop(.16,'#ffcf9940'); tint.addColorStop(.8,'#f7936c55');
  tint.addColorStop(1,'#f8ac9eaa');
  c.fillStyle=tint; c.fillRect(0,h,1000,depth);
  c.fillStyle='#fffae5'; c.fillRect(0,h-2,1000,4);
  c.lineCap='round';
  // 每拍一次翅，水面上就多一个向远处变薄的椭圆波圈。波峰映出明亮的天光。
  if (force>0) {
    c.save();
    c.translate(x0,y0);
    c.scale(1,.35);
    for(let i=0;i<6;i++) {
      const d=(time*.159+i/6)%1, r=35+810*d;
      for(let j=0;j<14;j++) {
        const a=j*.45+.11*sin(i*3+j);
        c.globalAlpha=force*(1-d)*(.7+.26*cos(time*3+j));
        c.strokeStyle=j%3?'#ffe9b6':'#f3845c';
        c.lineWidth=(14+7*sin(j))*(1-d);
        c.beginPath(); c.arc(0,0,r+7*sin(j+i),a,a+.06+.32*Math.abs(cos(i+j))); c.stroke();
      }
    }
    c.restore();
  }
  for (let i=0;i<37;i++) {
    const d=i/37, x=(140-drift)*1000/680+32*sin(79*i+time*.54), y=h+2+depth*d*.42;
    c.strokeStyle='#fffbdbb0'; c.lineWidth=2+2*d;
    c.beginPath(); c.moveTo(x-22,y); c.lineTo(x+18*cos(i),y+2*sin(i)); c.stroke();
  }
  for (let i=0; i<156; i++) {
    const d=((i*73)%157)/157;
    const x=(i*349)%1030+sin(i+time)*12, y=h+d*d*depth;
    const b=1+d*(4+force*2), length=6+d*(8+i%48);
    c.strokeStyle=i%4?'#fff9de93':'#ed956a75';
    c.lineWidth=b*(.65+.35*cos(time*2+i));
    c.beginPath(); c.moveTo(x,y); c.quadraticCurveTo(x+length*.48,y-b,x+length,y-3*d); c.stroke();
  }
}

function wake(c: Pen, x: number, y: number, r: number, t: number) {
  c.save();
  c.translate(x,y); c.scale(r,.27*r);
  const shadow=c.createRadialGradient(0,0,.21,0,0,1.2);
  shadow.addColorStop(0,'#803315a8'); shadow.addColorStop(1,'#ad481900');
  c.fillStyle=shadow; c.fillRect(-1.2,-1.2,2.4,2.4);
  for (let i=0;i<3;i++) {
    const phase=(t*.41+i/3)%1, size=.77+phase*1.08;
    c.lineWidth=.021+.047*(1-phase);
    c.strokeStyle='#fff9df'; c.globalAlpha=.86*(1-phase);
    c.beginPath(); c.arc(0,0,size,-.3,2.91); c.stroke();
    c.beginPath(); c.arc(0,0,size,3.21,5.63); c.stroke();
  }
  c.restore();
}

export function createDucksPainter(canvas: HTMLCanvasElement, ink: HTMLImageElement, art: Art) {
  canvas.width=1250; canvas.height=1766;
  const c=canvas.getContext('2d')!;
  c.scale(1.25,1.25);
  const ducks=flock(ink), mirror=reflection(ink,art.width);
  return (_time: number, t: number, z: number) => {
    const approach = ease(0,.93,z);
    const h = 684-336*approach, drift=12+36*z+5*sin(t*.17);
    const force = ease(art.shatter,1,z);
    const x=791-139*approach+8*cos(t*.75), y=h+128+435*approach;
    // 俯视时只收掉天空上缘，让落日和云层随视线一起上移。
    const skyHeight=Math.min(374,h*.68);
    c.drawImage(ink,drift,374-skyHeight,680,skyHeight,0,0,1000,h);
    water(c,mirror,h,drift,t,force,x,y);

    function bird(draw: (ctx:Pen)=>void, px:number, py:number, u:number, v:number, k:number, width:number) {
      c.save();
      c.translate(px,py+3*k*sin(t*1.9+u));
      c.scale(k,k);
      if(width) wake(c,0,-12,width,t+v);
      c.rotate(.015*cos(t*1.47+v));
      c.translate(-u,-v);
      draw(c);
      c.restore();
    }
    const scale=.37+.94*approach;
    bird(ducks.far,749+79*z+14*sin(t*.42),h+42+82*z,606,451,.5+.56*z,0);
    const mx=834+14*cos(t*.51), my=h+90+249*approach, ms=.36+.78*approach;
    wake(c,mx-52*ms,my-6*ms,46*ms,t+1);
    wake(c,mx+44*ms,my-10*ms,52*ms,t+2);
    bird(ducks.middle,mx,my,618,597,ms,0);
    const cx=mx+9*sin(t*.78), cy=my+5+27*z;
    wake(c,cx-10*ms,cy+7*ms,11*ms,t);
    wake(c,cx+74*ms,cy+45*ms,14*ms,t+.5);
    bird(ducks.chicks,cx,cy,618,597,ms,0);
    bird(ctx=>{
      const beat=.5-.5*cos(t*6);
      const angle=.045*sin(t*2.7)+force*beat*.36;
      function flap(draw:(c:Pen)=>void, px:number, py:number, a:number) {
        ctx.save(); ctx.translate(px,py); ctx.rotate(a); ctx.translate(-px,-py); draw(ctx); ctx.restore();
      }
      flap(ducks.backWing,469,685,-angle);
      ducks.body(ctx);
      flap(ducks.wing,493,676,angle);
      if (force>0) {
        ctx.fillStyle='#fff8dc';
        for(let i=0;i<29;i++) {
          const phase=(t*.955+i*.13)%1, side=i%2?1:-1;
          ctx.globalAlpha=force*(1-phase);
          const u=466+side*(32+phase*(73+i*3));
          const v=741-(102+i*7)*phase*(1-phase);
          ctx.beginPath(); ctx.ellipse(u,v,1+i%3,3+i%5,side*.8,0,2*PI); ctx.fill();
        }
      }
    },x,y,475,755,scale,67);
    bird(ducks.right,891+11*approach+9*sin(t*.4),y+45+103*approach,643,826,scale*.94,56);
    bird(ducks.near,774-185*approach+12*sin(t*.54),y+93+153*approach,460,859,scale*1.11,123);
  };
}
