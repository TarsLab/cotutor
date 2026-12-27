/**
 * 《颐和园》两页共用一条游线。先穿廊，在山脚仰望原照中的佛香阁。
 * 翻页时仍站在山上。下山后桥从湖中走近，最后才到桥栏的石柱旁。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { layer, ease } from './garden-art.ts';
import { brush, dot, mix, paperWash, seed, shape, stroke, wash, willow, type Pen } from './scene-watercolor.ts';
import { createGallery } from './yihe-gallery.ts';
import { guardian, palace, park, pleasureBoat } from './yihe-park.ts';

type Art = Extract<LandscapeDesign,{renderer:'yihe'}>['art'];
const { sin, min } = Math;

// 上沿随山线消隐，保留桥洞、石栏、岸边的树和真实的倒影。
function bridge(ink:HTMLImageElement) {
  const p=layer(745,232);
  p.drawImage(ink,746,803,745,232,0,0,745,232);
  p.globalCompositeOperation='destination-in';
  p.fillStyle=wash(p,0,232,'#0000','#000','#000','#000','#000b','#0000');
  p.fillRect(0,0,745,232);
  const f=p.createLinearGradient(0,0,745,0);
  f.addColorStop(0,'#0000'); f.addColorStop(.073,'#000'); f.addColorStop(.925,'#000'); f.addColorStop(1,'#0000');
  p.fillStyle=f; p.fillRect(0,0,745,232);
  return p.canvas;
}

function skyline(c:Pen,x:number,y:number) {
  c.save(); c.translate(x,y);
  palace(c,-117,4,67); palace(c,-68,7,36,true);
  c.fillStyle='#eae7c8'; c.fillRect(-18,-11,36,22);
  shape(c,'M-14 -10 Q-24 -28 -8 -31 L-5 -54 H5 L8 -31 Q24 -28 14 -10Z',
    wash(c,-54,-7,'#fffbe2','#fef8da','#c4c9b2'),'#9fafa1',1.3);
  for (let i=0;i<6;i++) {
    c.fillStyle='#d1d2b4'; c.fillRect(-6-i*.4,-55+4*i,12+i*.8,1.7);
  }
  stroke(c,'M0 -55 V-67 M-9 -56 H9','#cab16e',2.9); c.restore();
}

function boat(c:Pen,boat:HTMLCanvasElement,x:number,y:number,size:number,flip=false) {
  c.save(); c.translate(x,y); c.scale(flip?-size:size,size);
  c.drawImage(boat,-91,-68,182,79);
  c.scale(1,-.74); c.globalAlpha*=.22; c.drawImage(boat,-91,-90,182,79); c.restore();
}

function water(c:Pen,top:number,t:number) {
  c.fillStyle=wash(c,top,490,'#b6d2c4','#7ab7ad','#519b98','#477f7d');
  c.fillRect(0,top,1000,490-top);
  for (let j=0;j<124;j++) {
    const f=seed(7*j);
    dot(c,seed(j+16)*1040+sin(.53*t+j)*8-22,mix(top,490,f),3+18*seed(j+39),.33+.66*f,
      j%3?'#fbfcdf5a':'#285a5a44');
  }
}

function curtain(c:Pen,t:number,amount:number,x:number) {
  if (amount<.03) return;
  c.save(); c.globalAlpha*=amount;
  for (let i=0;i<9;i++) {
    const sign=i%2?1:-1, a=sign*(7+seed(i)*x);
    willow(c,sign===1?1005-a:-a-9,-17,115+184*seed(97+i),16*sin(i+t*.97)-a*.28,1.36,i+t);
  }
  c.restore();
}

export function createYihePainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,art:Art,page:number) {
  const c=brush(canvas), light=paperWash(1414,'#f0f5f2','#fffef6','#f6f3e7','#b4dbd4');
  const background=light.getContext('2d')!;
  background.globalAlpha=.164;
  background.drawImage(ink,758,113,709,686,0,-45,1000,977);
  const { boughs,island,trees }=park(), gallery=createGallery();
  const vessel=pleasureBoat(), spans=bridge(ink), lions=[0,1,2].map(guardian);
  const view=layer(1250,600), next=layer(1250,600);
  for (const p of [view,next]) { p.scale(1.25,1.25); p.lineJoin=p.lineCap='round'; }
  // 第 77 页末尾只占左半行，阁身和白塔从右半行露出来。页脚小字留在岸边的倒光上。
  const shoreLight=layer(500,434);
  shoreLight.scale(.5,.5); shoreLight.translate(0,-474);
  const pale=shoreLight.createRadialGradient(310,911,129,310,911,406);
  pale.addColorStop(0,'#f2f8f3db'); pale.addColorStop(1,'#eff7ef00');
  shoreLight.fillStyle=pale; shoreLight.fillRect(0,474,780,854);
  shoreLight.fillStyle=wash(shoreLight,1195,1342,'#fffdea00','#eeefddcf','#e8f3e398');
  shoreLight.fillRect(0,1195,1000,148);
  function mask(start:number,end:number,colors:string[],edge=false) {
    const p=layer(edge?226:3,480);
    p.fillStyle=wash(p,start,end,...colors);
    p.fillRect(0,0,p.canvas.width,480);
    if (edge) {
      p.globalCompositeOperation='destination-in';
      const g=p.createLinearGradient(0,0,29,0);
      g.addColorStop(0,'#0000'); g.addColorStop(1,'#000');
      p.fillStyle=g; p.fillRect(0,0,p.canvas.width,480);
    }
    return p.canvas;
  }
  const lower=page?mask(0,478,['#0000','#0003','#0003','#0000']):mask(0,136,['#0000','#000a','#000']);
  const upper=page?mask(71,228,['#0000','#0003','#000'],true):mask(212,443,['#000','#0008','#0000']);
  // 原页只换取景位置，近处的树始终和远处的桥在同一份画面里。
  function soften(y:number,w:number,h:number,tone:HTMLCanvasElement,x=0) {
    next.save(); next.globalCompositeOperation='copy';
    next.drawImage(view.canvas,0,0,1000,480);
    next.globalCompositeOperation='destination-in';
    next.drawImage(tone,0,0,1000,480);
    next.restore(); c.drawImage(next.canvas,x,y,w,h);
  }
  function sky(p:Pen,h:number,d:number) {
    p.fillStyle=wash(p,0,h+51,'#aad7e6','#deeee4','#fff2ce');
    p.fillRect(0,0,1000,h+58);
    p.save(); p.globalAlpha*=.44;
    p.drawImage(ink,784+58*d,422,642,388,0,-205,1000,h+205); p.restore();
    for (let j=0;j<2;j++) {
      const path=new Path2D(); path.moveTo(-10,h+20);
      for (let i=-1;i<=103;i++) {
        const x=i*10,m=x+113*d+152*j;
        path.lineTo(x,h-26+19*j-17*sin(.009*m)+6*sin(.023*m)+2*sin(.16*m));
      }
      path.lineTo(1031,h+29); path.closePath();
      shape(p,path,j?'#8ab4a8':'#9dbfc0');
    }
    for (let i=0;i<31;i++) {
      const r=32+seed(i+3)*40;
      p.save(); p.globalAlpha*=.56;
      p.drawImage(trees[i%3],i*36-60-31*d,h-r*.71,r*1.7,r); p.restore();
    }
  }
  function isle(p:Pen,x:number,y:number,w:number,h:number) {
    p.drawImage(island,x-w*80/425,y-h*64/181,w*585/425,h*258/181);
  }
  function walk(p:Pen,t:number,d:number) {
    const along=ease(0,art.gallery+.113,d);
    sky(p,211,along); water(p,210,t);
    isle(p,-23-165*along,120,293,106);
    boat(p,vessel,254-178*along-9*sin(.15*t),240,.38);
    p.drawImage(boughs,780-along*64,98,704,294);
    gallery(p,along);
    p.drawImage(trees[1],-209-90*along,345,383,283);
    p.drawImage(trees[0],-72-106*along,424,394,153);
    curtain(p,t,1,105);
  }
  function tower(p:Pen,t:number,d:number) {
    const rise=ease(art.gallery+.03,art.hill+.009,d), up=ease(art.hill+.039,art.overlook,d);
    const scale=1.36+.25*rise+.75*up;
    const x=719-69*rise+64*up, y=17+67*rise-172*up;
    p.drawImage(ink,0,0,746,623,min(0,x-535*scale),y-195*scale,746*scale,623*scale);
    // 山脚近树遮住一角，拾级而上时前景下降，远山仍看得见。
    p.drawImage(trees[1],-234-185*rise,192+132*up,560,472);
    p.drawImage(trees[0],875+66*rise,243+128*up,330,306);
    curtain(p,t,.85-.71*rise,121);
  }
  function lake(p:Pen,t:number,d:number) {
    const pan=ease(art.overlook-.045,art.shore,d),step=ease(art.overlook+.073,art.shore+.076,d);
    const close=ease(art.shore,art.arches,d), detail=ease(art.arches+.017,art.lion+.006,d);
    const horizon=mix(98,221,step), bank=mix(173,293,step);
    sky(p,horizon,pan);
    p.save(); p.globalAlpha*=.93-.73*step;
    skyline(p,849-116*pan,horizon-14); p.restore();
    water(p,horizon,t);
    const w=329+595*step+168*close+361*detail, x=516-108*pan+64*step-52*detail;
    p.drawImage(spans,x-.5*w,bank-110*w/745,w,232*w/745);
    const shore=x-.399*w;
    isle(p,shore-189-160*step,bank-87-83*step,197+166*step,95+87*step);
    // 从山上走近时，桥右端最后一个小洞也要露全，不能让岸边树冠盖住。
    const east=x+.414*w+53*step;
    isle(p,east+12,bank-56-64*step,269+72*step,64+72*step);
    const travel=sin(t*.053)*52;
    boat(p,vessel,754-67*pan-travel,bank+31,.32+.15*step);
    boat(p,vessel,593-108*pan+travel,bank+77+64*step,.61+.21*step,true);
    boat(p,vessel,197-177*pan-.67*travel,bank+62,.4+.2*step);
    p.drawImage(boughs,-43-138*pan,231+222*step,1278,393);
    p.drawImage(trees[1],-172-147*step,133+128*step,361,367);
    p.drawImage(trees[0],785+126*step,137+151*step,390,365);
    curtain(p,t,ease(.35,.91,step),185-105*close);
    if (detail>0) {
      p.save();
      p.translate(0,341*(1-detail)); p.globalAlpha*=ease(0,.31,detail);
      shape(p,'M-20 385 Q377 349 1010 259 V489 H-20Z',wash(p,269,448,'#eee7d0','#aea891','#cdc9b1'),'#948872',3);
      stroke(p,'M-20 391 Q377 355 1010 265','#fff6d7',5);
      for (let i=2;i>=0;i--) {
        const k=(1-.19*i)*(.72+.28*detail), x=332+i*249-137*ease(art.lion-.019,1,d);
        p.drawImage(lions[i],x-100*k,162+9*i,200*k,330*k);
      }
      p.restore();
    }
  }

  return (_time:number,t:number,d:number,_manual:boolean,_presence=1,foot=0) => {
    // 出廊时从绿柱后面看到山阁。登山时先看近树移开，再看到湖。
    const leave=ease(art.gallery,art.hill-.044,d), turn=ease(art.hill+.044,art.overlook,d);
    if (leave<1) walk(view,t,d);
    if (leave>0 && turn<1) {
      if (leave===1) tower(view,t,d);
      else {
        tower(next,t,d);
        const x=1000*(1-leave);
        view.drawImage(next.canvas,x*1.25,0,(1000-x)*1.25,600,x,0,1000-x,480);
        const g=view.createLinearGradient(x-15,0,x+14,0);
        g.addColorStop(0,'#0e4637'); g.addColorStop(.56,'#35825d'); g.addColorStop(1,'#113f3b');
        view.fillStyle=g; view.fillRect(x-15,0,30,480);
      }
    }
    if (turn===1) lake(view,t,d);
    else if (turn>0) {
      lake(next,t,d);
      view.save(); view.globalAlpha=turn;
      view.drawImage(next.canvas,0,0,1000,480); view.restore();
    }

    c.drawImage(light,0,0,1000,1414);
    if (!page) {
      soften(863,1000,480,lower);
      c.drawImage(shoreLight.canvas,0,474,1000,868);
      if (foot>0) {
        // 横屏第一段还看不到页底，把上方留白作为长廊的另一个取景口。
        c.save(); c.globalAlpha=foot;
        soften(-52,1000,369,upper);
        const title=c.createRadialGradient(512,118,52,512,118,201);
        title.addColorStop(0,'#fff9e0b0'); title.addColorStop(1,'#fff9e000');
        c.fillStyle=title; c.fillRect(284,0,441,336); c.restore();
      }
    } else {
      soften(174,1000,528,lower);
      c.drawImage(view.canvas,0,1012,1000,480);
      if (foot>0) {
        c.save(); c.globalAlpha=foot;
        soften(720,708,271,upper,299);
        c.restore();
      }
    }
    curtain(c,t,.43,81);
  };
}
