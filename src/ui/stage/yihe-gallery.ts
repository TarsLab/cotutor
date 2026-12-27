/**
 * 《颐和园》长廊。每间的梁画在建景时落笔，朗读和孩子用手走都按同一个透视点穿过柱列。
 * 远端用薄色，最近一根绿柱逐渐走出页边。左侧始终留出昆明湖。
 */
import { layer } from './garden-art.ts';
import { dot, leaf, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

const {sin}=Math;

function lintel(n:number) {
  const p=layer(1110,97);
  p.scale(1.5,1.5); p.lineJoin='round'; p.lineCap='round';
  p.fillStyle=wash(p,0,64,'#d47747','#8f3427','#673426','#ad4931');
  p.fillRect(0,0,740,64);
  p.fillStyle=wash(p,8,54,'#277868','#21526a','#2c6254'); p.fillRect(1,6,738,49);
  for (const y of [6,11,51,57]) stroke(p,`M0 ${y} H740`,y===11?'#7db693':'#edbe6c',1.45);
  for (let i=0;i<7;i++) {
    const theme=(n+i)%3;
    const x=70+i*100;
    p.save(); p.translate(x,31);
    const frame=new Path2D('M-45 0 Q-34 -3 -35 -11 L-20 -12 C-15 -19 15 -19 20 -12 L35 -11 Q34 -4 45 0 Q34 4 35 11 L20 12 C15 19 -15 19 -20 12 L-35 10 Q-32 5 -45 0');
    shape(p,frame,wash(p,-16,16,'#85bfb1','#f7e8bd','#86b9a3'),'#f6c963',2.16);
    p.clip(frame);
    if (theme===0) {
      dot(p,13,-6,4,4,'#dc5c38');
      shape(p,'M-46 11 Q-28 -8 -20 -7 L-10 1 L-6 -10 L6 0 L18 6 L28 0 L45 -8 V23 H-46Z','#7f9f8a');
      shape(p,'M-43 -1 L-20 3 L-3 -3 L12 5 L30 -5 L45 -1 L45 26 H-46Z','#397369');
      stroke(p,'M-26 6 L-6 6 Q5 10 26 7 M-8 9 H14','#e8d890',1.46);
    } else {
      stroke(p,'M-42 8 Q-14 8 -4 -4 Q1 -9 14 -8 M-17 5 Q-24 0 -19 -9 M4 -6 L8 3','#503e30',1.8);
      for (let j=0;j<9;j++) {
        const u=seed(n*101+19*i+j)*37-24,v=seed(39*j+i+12*n)*16-8;
        leaf(p,u,v,9,5,(j%2?1:-1)*.6,'#467855');
        dot(p,u-2,v,2.6,2.2,j%2?'#bb4024':'#e7784a');
      }
      if (theme===1) {
        dot(p,16,4,6,3.41,'#1d4742',-.4); dot(p,21,0,3,3,'#4d443e');
        stroke(p,'M14 5 L5 8 M22 0 L26 -1','#273e36',1.7);
      }
    }
    p.restore();
    for (const j of [-1,1]) dot(p,x+42*j,18,4,2,'#d7ae48',-.5*j);
  }
  return p.canvas;
}

function pillar() {
  const c=layer(172,494);
  c.scale(1.45,1.45);
  c.fillStyle='#497164'; c.fillRect(3,0,40,323);
  const lacquer=c.createLinearGradient(2,0,42,0);
  for (const [i,col] of ['#072e2b','#397e61','#4b9872','#236e55','#185345','#0d3936'].entries()) lacquer.addColorStop(i/5,col);
  c.fillStyle=lacquer; c.fillRect(2,0,40,316);
  c.fillStyle=wash(c,297,340,'#847e68','#d4c4a0','#a39a83','#786d5f'); c.fillRect(0,310,47,30);
  c.fillStyle='#fff0c7'; c.fillRect(0,309,47,4);
  shape(c,'M4 0 H117 Q112 26 78 37 Q51 42 42 78 L9 78Z','#934028','#e5a448',2.5);
  shape(c,'M38 3 H100 Q94 17 72 20 L43 48Z','#39715f','#e9c674',1.9);
  for (let j=0;j<3;j++) {
    const x=101-j*26,y=7+j*19;
    stroke(c,`M21 ${y} L${x} ${y}`,'#f2b349',5.7);
    dot(c,x,y,4,4,'#ffe798');
  }
  c.fillStyle='#aa432d'; c.fillRect(1,71,42,11);
  c.fillStyle='#f9c45b'; c.fillRect(1,73,42,3);
  return c.canvas;
}

export function createGallery() {
  const beams=[lintel(0),lintel(1),lintel(2)],post=pillar();
  return (c:Pen,progress:number)=>{
    const x0=693-109*progress, y0=221+1.2*sin(14.4*progress);
    const step=progress*3.29;
    const x=(u:number,z:number)=>x0+(u-x0)*z;
    const y=(v:number,z:number)=>y0+(v-y0)*z;
    function ray(u:number,v:number,u2:number,v2:number,color:string) {
      const path=new Path2D(); path.moveTo(x0,y0); path.lineTo(x(u,3),y(v,3)); path.lineTo(x(u2,3),y(v2,3));
      path.closePath(); shape(c,path,color);
    }
    ray(-161,393,1262,393,'#d6c4a9');
    for (let u=-141;u<1261;u+=95) ray(u,393,u+2,393,'#9d947f80');
    ray(-134,-3,1332,-3,'#184e42');
    for (let u=-122;u<1400;u+=68) ray(u,-3,u+23,-3,'#33705c');
    for (const u of [205,875]) {
      ray(u-26,48,u+26,51,'#143b31');
      ray(u-22,41,u+19,40,'#d19347');
      ray(u-24,352,u+22,354,'#92412d');
      ray(u-21,366,u+21,366,'#6d382c');
      ray(u-30,392,u+29,392,'#907656');
    }
    for (let i=28;i>=0;i--) {
      const dist=.76+(i-step)*.54;
      if (dist<.16) continue;
      const k=1/dist;
      c.fillStyle='#866a55a1'; c.fillRect(0,y(394,k),1000,1.7*k);
      for (const u of [205,875]) {
        const dir=u===205?1:-1;
        for (let j=0;j<6;j++) {
          const f=1/(dist+j*.09), left=x(u,f);
          if (left < -50 || left > 1062) continue;
          c.fillStyle='#9e3022'; c.fillRect(left-6*f,y(289,f),12*f,70*f);
          c.fillStyle='#e38451'; c.fillRect(left-4*f,y(289,f),2.4*f,69*f);
        }
        c.save(); c.translate(x(u,k),y(54,k)); c.scale(dir*k,k);
        c.drawImage(post,-23,0,118.6,340); c.restore();
      }
      c.drawImage(beams[i%3],x(170,k),y(-7,k),740*k,64*k);
    }
    for (const u of [205,875]) {
      ray(u-23,277,u+21,294,'#822d22');
      ray(u-23,277,u+21,282,'#df6842');
      ray(u-27,276,u+21,277,'#faa66d');
    }
    const haze=c.createRadialGradient(x0,y0,0,x0,y0,114);
    haze.addColorStop(0,'#fff5d6dd'); haze.addColorStop(1,'#fcf0d600');
    dot(c,x0,y0,114,114,haze);
  };
}
