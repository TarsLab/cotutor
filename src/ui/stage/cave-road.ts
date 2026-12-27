/**
 * 《记金华的双龙洞》山路一段。山脊、洞口和近枝各在一层，走近时移速不同。
 * 溪线从洞口一直画到人脚下，水逆着行进方向来，不能把整张画放大当作溪流。
 */
import { ease, layer } from './garden-art.ts';
import { crown, dot, leaf, mix, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { light } from './scene-margin.ts';

const { sin, cos, PI } = Math;

function mountain(index: number) {
  const c = layer(1460,545);
  const top = [139,184,242][index];
  const ridge = (x: number) => top + 62*sin(x*.007+index*1.3)+31*cos(.021*x-index)+7*cos(.091*x);
  const p = new Path2D();
  p.moveTo(-20,555);
  for (let x=-10;x<1480;x+=5) p.lineTo(x,ridge(x)+8*seed(7*x+index));
  p.lineTo(1480,555);
  shape(c,p,wash(c,55,400,['#8aa7a2','#517f71','#345f59'][index],'#ced2aa'));
  const tree=crown(114,[['#b9cdac','#8aab98','#809e92'],['#a5ba76','#668e67','#44705c'],['#93ae53','#527847','#315c48']][index]);
  for (let j=0;j<194;j++) {
    const x=j*7.65, y=ridge(x)+69*seed(j+193), w=(34+46*seed(j+2))*(1+index*.17);
    c.globalAlpha=.43+.56*seed(j+30);
    c.drawImage(tree,x-w/2,y-w*.6,w,w);
  }
  return c.canvas;
}

// 一簇油桐、一簇映山红。花蕊分散在迎光的花瓣上，近枝从两侧掠过。
function branch(white: boolean) {
  const c=layer(458,404);
  const petals=white ? ['#fffbed','#fff2de','#fff7e2'] : ['#cf3f4f','#ef6b67','#ea4d51'];
  stroke(c,'M8 441Q88 185 407 130M105 290Q74 79 18 56M156 246Q239 71 354 32','#5a583c',8);
  for(let i=0;i<148;i++) {
    const x=16+367*seed(3*i), y=199-x*.29+(seed(3*i+1)-.35)*209;
    if(i%2 && x+y>439) continue;
    leaf(c,x,y,25+48*seed(i+50),19+21*seed(i+100),6.28*seed(i+80),
      ['#264d40','#456435','#64853c','#8b9e3f','#628657'][i%5]);
  }
  for(let i=0;i<32;i++) {
    const x=61+312*seed(i),y=214-.27*x+152*(seed(i+1)-.48);
    c.save(); c.translate(x,y); c.rotate(i); c.scale(.59+.44*seed(i+67),.48+.57*seed(i+48));
    for(let j=0;j<5;j++) {
      c.rotate(2*PI/5);
      shape(c,'M0 0C8 -5 17 -32 3 -34C0 -32 -14 -41 -14 -22Q-12 -8 0 0',petals[(i+j)%3],'#fff1ca5a',1.3);
      dot(c,-2,-6,3,6,white?'#e29c53':'#922738');
    }
    for(let j=0;j<7;j++) {
      const a=j*2.3, r=6+j*1.8;
      stroke(c,'M0 0L'+r*cos(a)+' '+r*sin(a),'#ffeaa3af',.9);
      dot(c,r*cos(a),r*sin(a),1.9,1.7,'#ffefa5');
    }
    c.restore();
  }
  return c.canvas;
}

function entrance() {
  const c=layer(1000,410);
  const moss=crown(167,['#69894a','#34583b','#203c31']);
  const p='M-10 418L-9 141L182 55L348 73L437 19L663 42L850 98L981 83L1010 400Z';
  shape(c,p,wash(c,20,405,'#7f765b','#ba987b','#594c3d'));
  for(let j=0;j<340;j++) {
    const x=seed(j)*1020, y=126+242*seed(23*j), w=15+67*seed(j+72);
    shape(c,'M'+x+' '+y+'l'+(-.62*w)+' '+(w*.59)+'l'+(w*.9)+' '+(w*.37)+'l'+w+' -27Z',
      ['#63443570','#f5ce8c39','#52392f55','#96776177'][j%4]);
  }
  for(let i=0;i<45;i++) {
    const x=i*24-19, y=73-63*sin(x*.0031)+98*seed(i);
    c.drawImage(moss,x-130,y-119,226,202);
  }
  shape(c,'M212 405Q225 218 377 188L486 169L584 177Q763 210 789 405Z','#513e32');
  shape(c,'M235 408L263 308L316 251Q380 211 425 211L539 192L645 224L722 276L772 398Z',wash(c,220,430,'#161f23','#3d4e46'));
  for(let i=0;i<38;i++) {
    const x=i*28-34;
    if (x>256 && x<711) continue;
    c.drawImage(moss,x-70,290-115*seed(i+3),190,200);
  }
  c.globalCompositeOperation='destination-in';
  const edge=c.createLinearGradient(0,0,1000,0);
  edge.addColorStop(0,'#0000'); edge.addColorStop(.16,'#000');
  edge.addColorStop(.83,'#000'); edge.addColorStop(1,'#0000');
  c.fillStyle=edge; c.fillRect(0,0,1000,410);
  c.fillStyle=wash(c,0,97,'#0000','#000a','#000'); c.fillRect(0,0,1000,410);
  return c.canvas;
}

export function caveRoad() {
  const mountains=[0,1,2].map(mountain), red=branch(false), white=branch(true), arch=entrance();
  const draw = (c:Pen,t:number,walk:number) => {
    c.fillStyle=wash(c,0,486,'#99c3ce','#faebbc','#f2c291'); c.fillRect(0,0,1080,520);
    light(c,715,54,232,'#fff3bc','#fff9ce00');
    for (const [i,m] of mountains.entries()) {
      const z=1+walk*(.067+i*.096);
      c.drawImage(m,540-730*z+(i+1)*walk*29,-35*walk*i,1460*z,545*z);
    }
    const approach=ease(.32,1,walk), high=1-ease(.66,1,walk);
    const bank=316-27*approach, cx=604-64*approach;
    const scale=.13+.96*approach;
    c.save(); c.globalAlpha=ease(.26,.62,walk);
    c.drawImage(arch,cx-500*scale,bank-382*scale,1000*scale,410*scale);
    c.restore();
    c.fillStyle=wash(c,bank-2,520,'#7d8b58','#bb8268','#f1af8f'); c.fillRect(0,bank,1080,520-bank);
    for(let i=0;i<96;i++) {
      const x=1080*seed(i*13), u=36*seed(i+23);
      if(Math.abs(x-cx)>74+225*approach+u) dot(c,x,bank+u-11,13+31*seed(i),13+29*seed(i+2),i%3?'#537441ac':'#799f42ab');
    }
    const xAt=(v:number)=>cx+v*(99*high*sin(6.1*v-4*walk)-36);
    const width=(v:number)=>(9+61*approach)+(197+192*approach+76*sin(walk*22))*v**1.4;
    const stream=new Path2D();
    for(const s of [-1,1]) for(let j=0;j<=38;j++){
      const v=s>0?1-j/38:j/38;
      stream.lineTo(xAt(v)+s*width(v)+7*seed(j+4),mix(bank,525,v));
    }
    shape(c,stream,wash(c,bank,518,'#588e81','#8ac6ab','#9ccfb4','#7da998'),'#f3d399',3);
    if(high>.01) {
      c.save(); c.globalAlpha=high;
      shape(c,'M-24 299Q396 292 335 337C216 389 70 389 184 538L-53 537Q-18 418 144 378C369 321 285 313 -24 305Z','#f2cc9e');
      c.restore();
    }
    for(let i=0;i<110;i++) {
      const v=seed(i+20), x=xAt(v)+(i%2?-1:1)*(width(v)+399*seed(i+327)), y=mix(bank,520,v);
      const r=4+27*v*seed(i);
      dot(c,x,y,r,r*.51,i%3?'#83594077':'#637448');
      dot(c,x,y-3,r*.9,r*.39,i%3?'#bc9269':'#82954c');
    }
    for(let j=0;j<128;j++){
      const v=(seed(j)+.22*t)%1, q=v*v, r=width(q), x=xAt(q)+r*(seed(j+783)-.5)*1.91;
      dot(c,x,mix(bank,529,q),2+21*q,.58+1.52*q,j%3?'#f4ffe9af':'#5088808e');
    }
    const near=ease(.025,.92,walk);
    c.drawImage(red,-27-451*near+2*sin(1.5*t),193+144*near,487+221*near,434+140*near);
    c.save(); c.translate(1112+420*near,154+130*near); c.scale(-1,1);
    c.drawImage(white,0,0,415+106*near,401+117*near); c.restore();
  };
  return {draw, red, white};
}
