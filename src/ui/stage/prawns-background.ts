/**
 * 《小虾》沿缸沿下潜。葡萄叶和墨虾来自原页，近虾分开画腹节、尾扇、复眼、长须和钳子。
 * 俯视时水面反光最强，抵近缸壁时折射变弱，近处的小虾才显出来。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { brush, cut, dot, grain, liftPaper, mix, ring, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign,{renderer:'prawns'}>['art'];
const { cos, sin, PI }=Math;

function shrimp(c:Pen,t:number,flex:number,older:boolean,eggs=false) {
  const ink=older?'#35463ec4':'#3c695caa';
  const color=older?'#546357ae':'#c2e4db73';
  c.save();c.rotate(-.08);
  // 腹部从头胸甲往后接。甩尾时后几节略快，尾鳍始终接在末节。
  c.save(); c.translate(-13,-1);
  for(let i=0;i<6;i++){
    const w=11-i*.76, h=10.7-i*1.1;
    c.rotate(.07-.081*i-.043*flex+.034*sin(4*t+i*.34));
    c.save();c.scale(w/10,h/10);
    shape(c,'M2 -10Q-5 -12 -11 -8L-10 9Q-1 12 2 7Q-4 0 2 -10Z',color,ink,.74);
    stroke(c,'M-8 -6L-3 -7','#f5ffffc7',1.7);
    if(eggs && i<4)for(let j=0;j<4;j++){
      const x=-(j%2)*5-2, y=7+Math.floor(j/2)*4;
      dot(c,x,y,2.73,2.86,'#987236');dot(c,x+1,y-1,1,1,'#fcdfa4');
    }
    stroke(c,`M0 9q-3 8 ${-8+4*cos(i+t*11)} 10`,ink,.94);
    c.restore();c.translate(-w,0);
  }
  for(let j=-1;j<=1;j++){
    c.save();c.rotate(.43*j+.06*sin(t*5));
    shape(c,'M1 -2Q-16 -11 -24 -2Q-15 4 -1 3Z',color,ink,.86);
    stroke(c,'M-4 -1L-19 -2',ink,.67);c.restore();
  }
  c.restore();
  for(let i=0;i<4;i++) {
    const x=i*6-6,y=5*sin(t*13+i*1.5);
    stroke(c,`M${x} 5l${8+y} 15l${y-5} 9`,ink,1.22);
  }
  shape(c,'M-17 -10Q1 -22 34 -9L55 -15L37 -4Q28 13 -16 10Q-23 1 -17 -10Z',color,ink,1.1);
  stroke(c,'M-12 -9Q5 -16 22 -9','#ffffffbb',2.6);
  stroke(c,'M-54 2Q-24 -3 20 -3',ink,1.2);
  for(let i=0;i<(older?25:10);i++){
    dot(c,-15+seed(i)*39,seed(i+98)*12-8,1.35,.86,older?'#424f26b8':'#588a758f');
  }
  for(const side of [-1,1]){
    const wave=sin(t*5.8+side);
    const x=31+flex*(1+wave)*2, y=-6+side*4.7;
    stroke(c,`M21 -1L${x} ${y}`,ink,2);
    dot(c,x,y,3.9,3.5,'#283b37');dot(c,x+1.24,y-1.1,1.17,1.2,'#fff');
    stroke(c,`M37 -3Q67 ${-18+wave*13} 101 ${-19+side*19}T155 ${-31+side*(42+wave*16)}`,ink,.81);
    stroke(c,`M36 -1Q68 ${-25+wave*8} 42 -29T-54 ${-38+20*sin(3*t+side)}`,ink,.64);
    c.save();c.translate(19,5);c.rotate(.26+.2*side+(.067+flex*.21)*wave);
    stroke(c,'M0 0L23 10L60 2',ink,1.63);
    c.translate(60,2);c.rotate(-.19);
    for(const s of [-1,1]){
      c.save();c.rotate(s*(.09+.18*(1+cos(8*t+side))*flex));
      shape(c,'M-1 0Q3 -4 15 -1L6 1L0 1Z',ink);c.restore();
    }
    c.restore();
  }
  c.restore();
}

function fallen(c:Pen,x:number,y:number,t:number) {
  c.save();c.translate(x,y);c.rotate(.12+.024*cos(t));c.scale(1,.57);
  shape(c,'M-75 8L-106 -27L-84 -32L-118 -51L-65 -56L-79 -88L-5 -68L22 -104L41 -66L87 -78L66 -42L124 -28L108 -13L139 3L61 26L65 45L21 36L-43 58Z',
    wash(c,-81,58,'#c49640','#e5c05b','#ab7639'),'#ae7938',1.5);
  stroke(c,'M-138 40Q-57 -9 122 -2M-62 8L-100 -44M-62 8L-60 -69M-62 8L21 -94M-62 8L77 -55M-62 8L33 30','#94702a',2);
  c.restore();
}

export function createPrawnsPainter(canvas:HTMLCanvasElement, ink:HTMLImageElement, a:Art, page:number) {
  const c=brush(canvas),paper=grain(c);
  const vine=liftPaper(cut(ink,page?716:0,0,page?355:253,page?320:262,undefined,true),157,240);
  const pair=liftPaper(cut(ink,355,0,305,281,undefined,true),149,249);
  const height=page?467:321;
  return (time:number,t:number,d:number,manual:boolean,_presence=1,foot=0) => {
    const close=ease(.06,a.rim+.17,d), down=ease(a.rim,a.rest,d), hide=ease(a.rest,a.leaf,d);
    const drop=ease(a.leaf-.02,1,d);
    const flex=manual?ease(.34,.68,d):ease(30,33,time)*(1-ease(37,39,time));
    const jump=manual?0:ease(...a.jump,time);
    const leap=sin(PI*jump);
    const eggs=manual?d>.8 && d<a.leaf:time>=a.eggs[0] && time<=a.eggs[1];
    c.fillStyle='#fff';c.fillRect(0,0,1000,1414);
    c.save(); c.beginPath();c.rect(0,0,1000,height);c.clip();
    c.fillStyle=wash(c,0,height,'#f2f8eb','#d9efdf','#9ed1c8','#fbfffc');
    c.fillRect(0,0,1000,height);
    const center=height*.54-210*close;
    c.fillStyle=wash(c,0,height,'#edf9f3','#c6e7de','#a9cbbe');
    c.beginPath();c.ellipse(497,center,419+240*close,height*.37+207*close,0,0,2*PI);
    c.fill();c.lineWidth=14;c.strokeStyle='#8b847370';c.stroke(); c.strokeStyle='#fffff5cc';c.lineWidth=4;c.stroke();
    for(let i=0;i<81;i++){
      const x=seed(73+i)*1010+9*sin(t*.81+i), y=seed(i)*height;
      dot(c,x,y,5+22*seed(112+i),.7+2.2*seed(152+i),'#ffffff7a',.07*sin(i+t));
    }
    c.save();c.globalAlpha=.42+.28*hide; c.translate(88,-34*down);
    c.drawImage(pair,505-221*d+23*cos(t),26+13*sin(t*.6),321,281);
    c.restore();
    const floor=height-65+66*(1-hide);
    for (let i=0;i<7;i++){
      const x=811+41*i-118*hide,y=floor+12*cos(i*9);
      dot(c,x,y,61,22,'#425c4b5c');
      dot(c,x,y-10,36+seed(i)*19,19+7*sin(i),wash(c,y-36,y+17,'#b5c4ac','#58786c','#416055'),.12*cos(i));
      for(let j=0;j<3;j++)stroke(c,`M${x+9*j} ${y-9}q${18*sin(t+j+i)} -30 ${-11+27*cos(t*.89+i+j)} ${-62*hide-42*seed(i+j)}`,
        ['#65844983','#50875f99','#79924777'][j],4);
    }
    const show=(x:number,y:number,s:number,turn:number,phase:number,old=false,roe=false)=>{
      c.save();c.translate(x,y);c.rotate(turn);c.scale(s,s);shrimp(c,t+phase,flex,old,roe);c.restore();
    };
    // 一只沿壁停着，一对沿着同一条椭圆轨迹追逐，另一只横过近处。
    const beat=t*.92;
    show(915-55*down,height*.46+6*sin(t),.66,1.22,3,true);
    for(let i=0;i<2;i++) {
      const f=beat-i*.75;
      show(255+121*sin(f),.61*height+37*cos(f),.55+.09*cos(f),Math.atan2(-37*sin(f),121*cos(f)),i+.4);
    }
    const target=page?479:611;
    const bigX=mix(515+101*sin(t*.74),target+25*sin(t),close)-178*leap;
    const bigY=height*.676+7*sin(t)-leap*(height*.39);
    show(bigX-246*drop,bigY,.84+.57*close+.23*down-.76*drop,-.16+.07*sin(t*2)+cos(jump*PI)*leap*.58,0,true,eggs);
    if(leap>0) ring(c,target-56,height*.63,144,34,jump,'#fffef8');
    if(drop>0){
      const x=544+16*cos(.79*t),y=height*(.13+.34*drop);
      const gather=ease(.42,1,drop);
      for(let i=0;i<11;i++){
        const dir=i*2.4,rx=(295+122*seed(i))*(1-gather)+(69+98*seed(i+43))*gather;
        show(x+cos(dir)*rx,y+sin(dir)*rx*.47+63+6*sin(t+i),.392+.06*cos(i),dir+PI,i);
      }
      ring(c,x,y,197,42,drop*.77,'#fbfff8');fallen(c,x,y,t);
    }
    const size=(page?381:287)+65*down;
    c.drawImage(vine,(page?709:-26)+(page?1:-1)*133*d,-14-68*down+5*sin(t),size,size*.95);
    for(let j=0;j<9;j++) {
      const x=153+77*j+21*sin(t+j);
      dot(c,x,75+41*sin(j+t*.5),10+11*seed(j),5.3,'#feffed91');
    }
    c.fillStyle=wash(c,height-48,height,'#ffffff00','#fff');c.fillRect(0,height-48,1000,52);
    c.restore();
    if(page && foot>0){
      c.save();c.globalAlpha=foot;
      c.fillStyle=wash(c,1108,1170,'#fff','#e0f1ea','#fff');c.fillRect(0,1108,1000,62);
      show(360+11*sin(t),1131,.82,-.09,0,true,eggs);
      if(drop>0){
        c.save();c.translate(697,1125);c.scale(.61,.49);
        fallen(c,0,0,t);c.restore();
        for(let i=0;i<7;i++)show(583+35*i,1149+6*sin(t+i),.246,cos(i)*.31,i);
      }
      c.restore();
    }
    c.fillStyle=paper;c.fillRect(0,0,1000,height);
  };
}
