/**
 * 《三衢道中》只画诗和注释所在的上半页。溪流抵达石阶时变窄，岸上的路继续向画里伸。
 * 摇橹、梅枝和黄鹂用自然时间，是否上岸和入阴随孩子的视点走。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { brush, crown, cut, dot, grain, leaf, liftPaper, mix, seed, shape, songbird, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign,{renderer:'sanqu'}>['art'];
const { sin, cos } = Math;

function plum(c: Pen, t: number) {
  stroke(c,'M-10 5Q25 112 83 130T175 188M69 123L88 79L119 58M99 137Q140 133 171 98','#595339',6);
  for (let i=0;i<32;i++) {
    const x=8+seed(i)*170, y=45+.62*x+98*(seed(i+14)-.5);
    const a=.36+3.12*seed(i+34)+.074*sin(1.68*t+i);
    leaf(c,x,y,29+20*seed(i+9),9+6*seed(i+53),a,['#567d42e8','#91a849cc','#355d47e0'][i%3]);
  }
  for (const [x,y,r] of [[55,103,18],[127,133,20],[145,114,15],[68,56,13],[37,146,16]]) {
    const g=c.createRadialGradient(x-5,y-6,1,x,y,r);
    g.addColorStop(0,'#fff099'); g.addColorStop(.52,'#efc253'); g.addColorStop(1,'#bd8024');
    dot(c,x,y,r,r*1.05,g);
    stroke(c,`M${x-1} ${y-r+2}l-3 -10`,'#635720',2);
    dot(c,x+4,y+r-4,2.2,1.3,'#8b552d');
  }
}

function skiff(c: Pen,t: number) {
  c.save();
  c.rotate(.027*sin(t*1.63));
  const hull='M-90 -16Q-43 2 94 -18L72 6Q11 19 -71 6Z';
  shape(c,hull,'#8b5732','#574738',2);
  shape(c,'M-90 -16Q-36 -33 94 -18Q-6 4 -90 -16Z','#5b4733','#ca995a',3);
  shape(c,'M-51 -15Q-53 -60 -23 -55L19 -52Q35 -50 36 -19Z','#c49c69','#6b4b34',2);
  shape(c,'M3 -16Q0 -51 18 -51Q32 -48 33 -18Z','#4d453a');
  for(let x=-44;x<-2;x+=12)stroke(c,`M${x} -15q0 -34 16 -38`,'#7b5939',2);
  dot(c,54,-42,6,8,'#69503d');
  shape(c,'M40 -45L56 -56L71 -45Z','#cf9f51','#66452f');
  shape(c,'M45 -17Q42 -41 56 -37L69 -16Z','#345861');
  stroke(c,`M52 -34L${85+14*sin(t)} 24`,'#795737',3);
  c.restore();
}

export function createSanquPainter(canvas: HTMLCanvasElement, ink: HTMLImageElement, a: Art) {
  const c=brush(canvas), paper=grain(c);
  const ridge=liftPaper(cut(ink,0,0,727,190),206,252), bank=liftPaper(cut(ink,0,190,483,216),191,249);
  // 山脚随靠岸向前展开，溪岸左边保留淡墨。用原图的透明度收边，不在字后垫底。
  const edge=bank.getContext('2d')!, fade=edge.createLinearGradient(0,0,bank.width*.42,0);
  fade.addColorStop(0,'#0000'); fade.addColorStop(.48,'#0002'); fade.addColorStop(1,'#000');
  edge.globalCompositeOperation='destination-in'; edge.fillStyle=fade; edge.fillRect(0,0,bank.width,bank.height);
  const foliage=crown(246,['#92b452','#457f55','#275447']);
  return (_time:number,t:number,d:number) => {
    const approach=ease(0,a.landing,d), walk=ease(a.landing-.06,a.shade,d), deep=ease(a.shade,1,d);
    c.fillStyle=wash(c,0,550,'#e2f4fa','#fffef2','#f2f5e5','#d7e6cf'); c.fillRect(0,0,1000,552);
    c.drawImage(ridge,-100-d*52,-20,1330,277);
    const sun=c.createRadialGradient(276,86,7,276,86,172);
    sun.addColorStop(0,'#ffe7a5a8');sun.addColorStop(1,'#ffebbf00');
    c.fillStyle=sun;c.fillRect(60,0,420,305);
    const y=356-62*walk-21*deep;
    const w=584+91*walk+75*deep;
    c.drawImage(bank,366-18*walk-20*deep,y-60,w,w*.448);
    const bend=668+29*walk-39*deep, width=132*walk+77*deep;
    // 弯道的近端到达脚下，石阶缩向远处的小径。
    const center=(z:number)=>bend+157*z+46*sin(z*4.95);
    const path=new Path2D();
    for(const side of [-1,1]) for(let j=0;j<=28;j++) {
      const z=side===1?1-j/28:j/28;
      path.lineTo(center(z)+side*(5+width*z*z),y+66+(519-y)*z);
    }
    c.save();
    c.globalAlpha=walk;
    c.fillStyle=wash(c,y+75,550,'#beaf83','#f1d592','#c3ae77');c.fill(path);
    for(let j=1;j<14;j++){
      const z=((j+deep*.8)/14)**1.61,px=center(z),py=y+65+(519-y)*z;
      const spread=width*z*z;
      dot(c,px+spread*(seed(j)-.5),py,4+spread*seed(j+35)*.48,1+2*z,'#776a4559',.03*cos(j));
      for(const sign of [-1,1]){
        const side=px+sign*(4+spread+6*seed(j));
        dot(c,side,py,6+24*z,2+6*z,'#72955470');
        leaf(c,side,py,8+24*z,4+5*z,-1.5+sign*seed(j+2),'#658049b0');
      }
    }
    c.restore();
    const upstream=mix(440,541,walk), channel=new Path2D();
    channel.moveTo(690,upstream);channel.bezierCurveTo(773,upstream+14,978,475,1076,564);
    channel.lineTo(-30,569);channel.lineTo(-30,430);
    channel.bezierCurveTo(81,440,200,568,580,upstream+32);channel.closePath();
    c.save(); c.globalAlpha=1-walk; c.clip(channel);
    c.fillStyle=wash(c,432,550,'#85b5ac','#c0e2cf','#78b4af'); c.fillRect(0,418,1000,140);
    for(let j=0;j<141;j++){
      const z=(seed(j)+.066*t)%1;
      dot(c,seed(j+83)*1030+8*sin(j+2*t),437+120*z,4+25*z,.7+seed(j+21),
        j%4?'#f3f9dd92':'#5b8b8073',.038*sin(t+j));
    }
    c.restore();
    c.save(); c.globalAlpha=1-ease(.34,.96,walk);
    c.translate(832-121*approach+64*walk,510-45*approach+61*walk+sin(2*t)*2);
    const z=1.25-.56*approach; c.scale(z,z);
    dot(c,0,13,81,5,'#54766059'); skiff(c,t); c.restore();
    c.save();c.translate(-189*approach,-52*approach);plum(c,t);c.restore();
    // 右边给注释留白，山路左右的近树比远山移动得快。
    for(const side of [-1,1]) {
      const x=side===1?1153-96*walk: -188+197*walk;
      c.save();c.translate(x,0);c.scale(side,1);
      stroke(c,'M49 563Q-25 331 12 140L-54 -30','#686848',23);
      stroke(c,'M15 291Q51 157 128 75M35 212L120 181M17 393Q56 307 154 315M10 439Q36 467 99 461','#645c40',6);
      if(side<0)for(let i=0;i<8;i++){
        const z=111+37*seed(i)+36*deep;
        c.drawImage(foliage,-z*.51+39,-80+65*i,z,z);
      }
      for(let i=0;i<15;i++) {
        const z=(132+82*seed(i+side)+59*deep)*(1-.38*ease(6,11,i));
        const inset=side>0 ? (i<3?8:114-67*ease(7,12,i)) : i>10?-13:0;
        const x=-z*.51-32+53*cos(i*2.48+side)+3*sin(t+i)+inset;
        const y=-136+i*38+36*seed(i+13);
        c.drawImage(foliage,x,y,z,z*.85);
        for(let j=0;j<3;j++)leaf(c,x+z*.83,y+z*.47+21*j,24*seed(j+2)+13,9,-1+.83*j+.08*sin(t+i),'#548447ab');
      }
      c.restore();
    }
    const appear=ease(a.bird-.084,a.bird,d);
    if(appear>0){
      c.save();c.globalAlpha=appear; c.translate(989-131*appear,335+71*appear+3*sin(t));
      stroke(c,'M-35 5Q57 -9 156 -75','#58654a',5);
      leaf(c,58,-22,54,15,-2.55,'#719443');
      c.scale(1.08,1.08);songbird(c,'warbler',t,1-appear);c.restore();
    }
    c.fillStyle=paper;c.fillRect(0,0,1000,551);
    c.fillStyle=wash(c,521,550,'#ffffff00','#fff');c.fillRect(0,521,1000,30);
  };
}
