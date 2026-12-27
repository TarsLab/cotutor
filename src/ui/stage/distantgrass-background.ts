/**
 * 给《早春呈水部张十八员外》的朗读页。草的位置从始至终不动，远处叶片叠在一起，
 * 近处看见泥地间分离的芽。缩短观察距离时也降低眼睛的高度，不能直接把草擦掉。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { cut, dot, liftPaper, mix, ring, seed, shape, stroke, wash, willow } from './scene-watercolor.ts';
import { drizzle, verseWindow } from './verse-window.ts';

type Art = Extract<LandscapeDesign,{renderer:'distantgrass'}>['art'];
const { sin } = Math;

// 近看能分出叶脉、根边水印和亮点。每丛先画成小幅透明水彩，远处复用相同笔触。
function tufts(j:number){
  const p=layer(146,121);
  dot(p,73,99,63,11,'#84674713',-.07);dot(p,70,99,28,4,'#6950374d');
  for(let i=0;i<9;i++){
    const n=35*j+i;
    dot(p,30+87*seed(n),95+13*seed(n+5),.6+seed(n+8)*4,1+seed(n+17)*1.7,'#7c634477');
  }
  for(let i=0;i<5+j%4;i++){
    const n=j*91+9*i, x=68+seed(n)*13, y=100-4*seed(n+1);
    const h=27+seed(n+2)*63, b=(seed(n+3)-.5)*103, w=2.6+seed(n+4)*4;
    p.save();p.translate(x,y);
    const l='M0 0Q'+(-w+b*.22)+' '+(-h*.64)+' '+b+' '+(-h)+'Q'+(w+b*.23)+' '+(-h*.61)+' 1 0Z';
    shape(p,l,wash(p,-h,1,i%3?'#a6b440':'#bed174',i%2?'#8ba23e':'#749243','#47663d'));
    stroke(p,'M0 -3Q'+(.22*b)+' '+(-h*.59)+' '+(b*.84)+' '+(-h*.899),'#dbe586af',.84);
    if(i===1||i===4){
      dot(p,b,-h,2.6,3.2,'#82877798');dot(p,b-.81,-h-1,1.34,1.28,'#fff');
    }
    p.restore();
  }
  return p.canvas;
}

export function createDistantgrassPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,_page:number){
  const frame=verseWindow(canvas),p=frame.p;
  // 房檐以下的伞和行人留在原街道。前排的屋瓦另取，作为走过街口的参照。
  const town=liftPaper(cut(ink,0,74,631,427,'M0 0H631V420H411L396 405L383 398H348L344 392H285L277 394H0Z'),199,252);
  const roof=liftPaper(cut(ink,182,461,449,84,'M0 23L47 10L84 12L106 4L202 6L225 31L379 37L449 59V84H0Z'));
  const sprouts=Array.from({length:9},(_,j)=>tufts(j));
  // 田垄沿深度分开缓存，每一行按与视点的距离投影。中间留出近看时几株芽之间的空隙。
  const rows=Array.from({length:42},(_,j)=>{
    const z=11.6-j*.207,strip=layer(1536,54);
    for(let i=0;i<186;i++){
      const n=j*839+i,x=11*(seed(n)-.5),w=21+seed(n+420)*36;
      if(z<6.72&&Math.abs(x-.063-.17*sin(2.27*(z-4.97)))<.436+.29*(z-5.4)+.085*sin(6*z))continue;
      if(z<5.28&&Math.abs(x-.13*sin(4*z))<.4+.43*(5.28-z))continue;
      if(sin(2.38*x+z)*sin(.97*z-1.34*x)<-.43&&i<119)continue;
      const y=46-9*seed(n+832),l=768+x*139;
      dot(strip,l,y-5,w*.63,6,i%2?'#7697473e':'#94af492b');
      strip.drawImage(sprouts[i%9],l-w*.5,y-w*.68,w,w*.829);
    }
    return {z,sheet:strip.canvas};
  });
  const roots=[{x:-.039,z:5.361,s:.118,n:12},{x:.175,z:5.49,s:.107,n:3},{x:.318,z:5.71,s:.133,n:62}];
  const field=layer(1000,944);let prior=-1,lastHeight=-1;
  const earth=layer(1000,550);
  earth.fillStyle=wash(earth,0,550,'#fff0','#cbd6b538','#d4c4a47a','#b8a07854');
  earth.fillRect(0,0,1000,550);
  for(let i=0;i<1650;i++){
    const y=seed(i)*550;
    dot(earth,1000*seed(i+3700),y,1+.11*y*seed(i+99),.55+seed(i+81)*.009*y,
      ['#84654610','#7160390c','#f5efda5e','#99afa617'][i%4],.065*sin(i));
  }
  return (_read:number,t:number,d:number,_manual:boolean,_presence=1,foot=0)=>{
    const h=frame.start(foot),scale=h/866;
    const rain=ease(a.roof,a.drops,d),wake=ease(0,a.green,d);
    const walk=ease(a.green,a.stems,d),retreat=ease(a.stems,a.spring,d);
    const near=walk-retreat,step=ease(a.lane,a.close,d)*(1-retreat);
    const pan=ease(a.back,a.willow,d);
    const street=371*scale+81*foot;
    const f=759+91*near,eye=mix(1.66,.233,near),sx=.063*step-.08*pan,sz=-.72+1.13*wake+4.629*near;
    const horizon=mix(street-72*scale,-46*scale+25*foot,near);
    const curb=horizon+eye*f/(11.6-sz)*scale;
    const ground=curb-119;
    // 停下滑杆时只有雨圈、柳条和近草的叶尖在动。横屏翻转会使观察高度失效。
    if(d!==prior||h!==lastHeight){
      const p=field;
      p.fillStyle=wash(p,0,street+112,'#d0dfdf','#e1eeea','#f8f7ee');p.fillRect(0,0,1000,944);
      p.save();p.globalAlpha=1-ease(.49,.95,near);
      const w=(1052+108*wake+293*walk-310*retreat)*(1-.175*foot);
      const x=16-wake*23-76*step-87*pan;
      p.drawImage(town,x+(1000-w)*.5,curb-w*.647-3,w,w*.659);
      if(pan<.7){
        p.save();p.globalAlpha*=(1-ease(0,.7,pan))*(1-ease(0,.81,wake));
        p.drawImage(roof,619+496*wake+249*walk,731+65*wake,924,173);p.restore();
      }
      p.restore();
      p.drawImage(earth.canvas,-47-51*near-21*pan,ground,1111+125*near,Math.max(281,952-ground));
      // 投影时先画远处。离开视锥的草才略过，同一丛的投影高度与深度成反比。
      p.save();p.globalAlpha=.716;
      for(const b of rows){
        if(b.z<=sz)continue;
        const z=f/(b.z-sz),y=horizon+eye*z*scale;
        if(y<3||y>.284*z+943)continue;
        const s=.00719*z;
        // 零星嫩芽在正前方，贴近后远处的草退出上边界，身边的草退出左右边界。
        const x=500-sx*z-768*s;
        const left=Math.max(0,-x/s),right=Math.min(1536,(1000-x)/s);
        if(right>left)p.drawImage(b.sheet,left,0,right-left,54,x+left*s,y-43*s,(right-left)*s,54*s);
      }
      p.restore();
      prior=d;lastHeight=h;
    }
    p.drawImage(field.canvas,0,0);
    for(const b of roots){
      const z=f/(b.z-sz),x=500+(b.x-sx)*z,y=horizon+eye*z*scale;
      const w=z*b.s*(.84+.16*scale);
      if(x< -w||x>1000+w||y<ground+7||y>960+w)continue;
      const sw=w*.006*sin(1.9*t+b.n*.42);
      p.drawImage(sprouts[b.n%9],x-w*.5+sw,y-w*.679,w,.829*w);
    }
    const nw=ease(a.lane,a.stems,d)*(1-ease(a.stems,a.spring,d));
    p.save();p.globalAlpha=.28+.72*nw;
    for(let i=0;i<33;i++){
      const x=seed(i)*1195-97+172*nw*(seed(i)-.5),y=h*(.75-.3*nw+seed(i+46)*(.24+.3*nw));
      const size=2+(7+11*nw)*seed(i+77);
      dot(p,x+4,y+4,size*1.3,size*.24,'#67483136');
      dot(p,x,y,size,size*.51,wash(p,y-size*.5,y+size*.5,'#d4c9b4','#8e8370'),sin(i)*.2);
    }
    p.restore();
    for(let j=0;j<19;j++){
      const x=seed(j)*1000,y=h*(.68+seed(j+13)*.29);
      ring(p,x,y,11+13*near,2.5+4*near,t*.79+seed(j+16),'#73989e56');
    }
    if(pan>0)for(let j=0;j<11;j++){
      const x=1159+26*j-327*pan;
      willow(p,x,63,131+103*seed(j)+146*pan,-89*pan+12*sin(t*1.9+j),.52+.39*pan,j+t);
    }
    drizzle(p,t,(.28+rain*.56)*(1-pan*.73),-.156+.037*sin(t*.62),'#779497');
    frame.finish();
  };
}
