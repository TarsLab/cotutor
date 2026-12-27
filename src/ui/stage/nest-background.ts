/**
 * 《枫树上的喜鹊》原页。树荫随视点上升滑到身后，窝沿分前后两层挡住雏鸟的脚。
 * 近处的小船随抬头退出下沿。母子开口跟着四组原声，横滑只观察巢、展翅和日出。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { brush, cut, dot, grain, liftPaper, mix, ring, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign, { renderer:'nest' }>['art'];
const { sin, PI } = Math;

function maple() {
  const p=layer(196,182);
  p.translate(96,143);
  shape(p,'M0 0L-29 4L-55 -12L-44 -17L-85 -35L-71 -39L-92 -64L-49 -56L-52 -69L-28 -53L-43 -102L-21 -91L0 -136L14 -89L37 -106L25 -58L57 -77L48 -55L91 -73L73 -42L83 -39L44 -21L56 -15L28 0Z',
    wash(p,-131,0,'#c4cb4e','#78a549','#376844'),'#486d39',1.9);
  stroke(p,'M5 31Q-1 -46 0 -123M-3 -34L-39 -92M0 -24L-77 -57M2 -21L75 -60M0 -53L30 -93','#edf097be',2.7);
  for(let i=0;i<40;i++) dot(p,68*seed(i)-34,-16-54*seed(71+i),4,1.6,'#3057344d',i);
  return p.canvas;
}

// 船系在岸桩上，船头随水微微起伏，倒影只在船底以下闪动。
function ferry(c: Pen,t: number) {
  const bob=1.9*sin(t*1.28), x=5*sin(t*.84);
  c.save(); c.translate(x,bob); c.rotate(.018*sin(t*1.28));
  dot(c,0,5,88,7,'#3b595a64');
  for(let j=0;j<9;j++) {
    const width=(76-j*5)*(.8+.18*sin(t*1.6+j));
    dot(c,3*sin(j+t),6+2.6*j,width,1.3,j%2?'#f3dfab85':'#56655773');
  }
  shape(c,'M-92 -19Q-34 -11 46 -14L90 -22L73 -8L55 1Q5 9 -69 0Z',
    wash(c,-18,2,'#c59053','#745334','#4d3724'),'#544028',1.6);
  stroke(c,'M-88 -18Q-4 -6 85 -20','#f6d58d',2.6);
  shape(c,'M-44 -14Q-35 -52 -21 -52L20 -52Q38 -48 39 -15Z',
    wash(c,-53,-14,'#e5c894','#c4a767','#90613d'),'#66492e',1.4);
  for(let i=0;i<5;i++)
    stroke(c,'M'+(-19+i*8)+' -51q12 2 17 35','#73533688',1.6);
  shape(c,'M-41 -14Q-22 -82 -8 -14Z','#523f2d','#eed2a0',1.9);
  stroke(c,'M18 -11L96 -66','#6f4c37',2.6);
  c.restore();
  stroke(c,'M'+(x+82)+' '+(bob-15)+'Q117 2 143 -24','#6b5c40',1.45);
  shape(c,'M137 -28L147 -29L148 11L139 11Z','#706044');
  ring(c,144,13,33,5,t*.38,'#fbf4ce');
  ring(c,x-71,6,48,6,t*.38+.4,'#ffffffcb');
}

function basket(front: boolean) {
  const p=layer(342,165);
  p.translate(171,43);
  shape(p,front?'M-136 -4Q0 64 136 -4Q122 119 -11 107Q-122 114 -136 -4Z':'M-142 0C-119 -47 111 -51 142 0Q8 102 -142 0Z',
    wash(p,-38,111,'#79533a','#513827','#805335','#59402d'),'#523f2a',2);
  for(let i=0;i<143;i++) {
    const a=seed(i+4), b=seed(i+103), e=front?1:-1;
    const x=-140+210*a, y=(1-((x+35)/160)**2)*(14+65*b)*e*(front?1:.42);
    const twig=new Path2D();
    twig.moveTo(x,y-13*e);
    twig.quadraticCurveTo(x+34,y+18*e,x+71+19*seed(i+9),y-12*e+sin(i)*19);
    stroke(p,twig,'#4d3b2bf2',3+2*b);
    stroke(p,twig,['#c09b62','#936c48','#b8986d','#89613c','#e2c99d'][i%5],1.3+b);
  }
  return p.canvas;
}

function head(c: Pen,adult: boolean,gape: number,turn=0) {
  const beak=adult?'#28303a':'#f4ac48';
  dot(c,0,0,32,31,adult?'#172535':'#4c5663');
  // 转头看日出时先露出另一只眼，喙从侧面收至正面再伸向右边。
  const side=Math.abs(1-2*turn);
  if(turn>.5) c.scale(-1,1);
  c.save(); c.scale(.78+.22*side,1); c.globalAlpha*=ease(0,.5,side);
  shape(c,'M-28 -5Q-19 -32 12 -27L26 -32L22 -23L32 -25L26 -14Q9 -6 -28 -5Z',
    adult?'#27425a':'#697782');
  shape(c,'M-26 14Q-3 28 19 4L31 20L12 37L-16 31Z',adult?'#182635':'#dfdcc7');
  c.restore();
  for(const sign of [-1,1]) {
    if(sign===1 && side>=.76) continue;
    c.save();
    c.translate(sign*16+(sign===1?17:3)*side,-5);
    if(sign===1) c.scale(1-ease(.16,.76,side),1);
    dot(c,0,0,6.8,7,adult?'#506b7d':'#f1d695');
    dot(c,-side,0,5.4,5.5,'#151518');
    dot(c,-side-1,-2,2,1.8,'#fcfded');
    c.restore();
  }
  if(side<.65) {
    shape(c,'M-10 1L0 14L10 1L0 -3Z',beak,'#112133');
  }
  if(side<.04) return;
  c.scale(side,1);
  const len=adult?62:56;
  shape(c,'M-25 3L-'+len+' '+(7-14*gape)+'L-24 11L-'+len+' '+(8+19*gape)+'L-22 16Z','#b45736');
  c.save(); c.translate(-24,8); c.rotate(.34*gape);
  shape(c,'M4 0L-'+(len-24)+' 0Q-16 -12 -2 -9Z',beak,'#353632');
  c.restore();
  c.save(); c.translate(-24,9); c.rotate(-.46*gape);
  shape(c,'M4 0L-'+(len-24)+' 0Q-13 9 1 8Z',beak,'#353632');
  c.restore();
}

function mother(c: Pen,t: number,speak: number,look: number,point: number,high: boolean) {
  c.save(); c.translate(129,-9);
  for (const j of [-1,1]) {
    c.save(); c.translate(12*j,0);
    stroke(c,'M1 -28L0 -14L6 4L-9 7M7 5L13 9','#333131',3.8); c.restore();
  }
  c.save(); c.translate(48,-43); c.rotate(.065*sin(t*1.46)-(high?.86:0));
  shape(c,'M-3 0Q46 4 151 55Q141 73 73 51L2 23Z',wash(c,0,52,'#192f47','#23657a','#102936'),'#151e28',1.8);
  stroke(c,'M14 13Q86 42 143 55M20 19L120 57','#72a7a58a',2);
  c.restore();
  dot(c,6,-63,57,43,'#152337',.52);
  shape(c,'M-45 -77Q-26 -48 -2 -75L48 -40Q-1 10 -45 -43Z',
    wash(c,-74,-18,'#fdfdf8','#f3f1e3','#b2c6ce'));
  c.save(); c.translate(-10,-91); c.rotate(-.81*point); c.scale(1+.38*point,1); c.translate(10,91);
  shape(c,'M-14 -99C36 -120 39 -62 99 -27Q-9 -41 -14 -99Z',
    wash(c,-111,-37,'#1b2537','#1a5278','#347489','#141e31'),'#263041',1.7);
  shape(c,'M-16 -93Q-4 -112 14 -100L36 -74Q18 -82 9 -63Z','#fffaf0');
  for(let i=0;i<5;i++) stroke(c,'M'+(19+4*i)+' '+(-67-i*2)+'Q48 -46 '+(72+4*i)+' '+(-31-i*1.2),'#80b6beae',1.4);
  c.restore();
  c.translate(-27+13*look,-103+3*sin(t*1.8)+3*speak-9*look);
  c.rotate(.05*sin(t*1.2)-.37+.24*look);
  head(c,true,speak,look); c.restore();
}

function chicks(c: Pen,t: number,reveal: number,answer: number,look: number) {
  for(let i=0;i<3;i++) {
    const rise=ease(.11*i,.78+.11*i,reveal);
    if(!rise) continue;
    c.save();
    c.globalAlpha=rise;
    const open=answer*(.93+.07*sin(i+t*8));
    const lift=47*rise+3*sin(t*2.35+i)+open*12+look*(6-2*i);
    c.translate(-87+i*61,20-lift-(i===1?12:0));
    c.scale(-.72,.72);
    dot(c,4,32,34,43, wash(c,0,67,'#87909b','#fff9db','#adb7bd'));
    dot(c,26,32,11,26,'#4c5b6d',-.46);
    c.rotate(.35+.39*open+.1*sin(i+t*1.5)-.28*look);
    head(c,false,open);
    c.restore();
  }
}

// 一截朗读可能含一声、两声或三声。暂停的时候定住口形，树叶和水面继续动。
function call(time: number,slot: number,interval: [number,number]) {
  if(time<interval[0] || time>=interval[1]) return 0;
  const q=time-interval[0], i=Math.floor(q);
  const beats=slot<2?1:slot===2?(i===1?3:1):1+i;
  return Math.max(0,sin(PI*Math.min(1,(q-i)*1.12)*beats)**2);
}

export function createNestPainter(canvas: HTMLCanvasElement, ink: HTMLImageElement, art: Art, index: number) {
  const c=brush(canvas),leaf=maple(),back=basket(false),rim=basket(true),paper=grain(c);
  const tree=index===0?liftPaper(cut(ink,0,0,711,369,undefined,true),193,249):undefined;
  if(tree) {
    // 用原画相邻的枫叶接回巢背后，镜头升高时只会看到一只窝。
    const p=tree.getContext('2d')!;
    p.save(); p.resetTransform();
    p.clip(new Path2D('M52 80L106 75L129 55L176 83L178 117L129 166L68 149Z'));
    p.drawImage(tree,201,3,143,123,46,48,143,123); p.restore();
  }
  const hills=cut(ink,0,1012,717,264,'M0 150Q70 121 105 137Q168 143 247 111Q291 89 335 110L409 131Q469 114 522 138Q570 155 619 143L689 159L717 146V264H0Z',true);
  const clouds=liftPaper(cut(ink,0,1012,717,109,'M0 0H717V108H402L276 89L193 108H0Z',true),172,249);
  const cloudEdge=clouds.getContext('2d')!;
  cloudEdge.globalCompositeOperation='destination-in';
  cloudEdge.fillStyle=wash(cloudEdge,72,108,'#fff','#ffffff00'); cloudEdge.fillRect(0,0,717,109);
  const sky=wash(c,0,1414,'#e5f0e3','#fffef6','#fffdf4','#fffcf0','#d9ede3');
  return (time: number,t: number,d: number,manual: boolean) => {
    const zoom=ease(.05,.67,d),show=ease(art.chicks,art.chicks+.1,d);
    const rise=ease(art.sunrise,.949,d);
    const drift=sin(t*1.53)*.6+sin(t*.94)*.38;
    c.fillStyle=sky; c.fillRect(0,0,1000,1414);
    // 只留课本山脊以下的水彩。日轮从山后面升上来，河上先见一点金光。
    c.save();
    const waterY=index?945+19*zoom:1028+179*zoom;
    c.translate(-24-27*zoom,waterY); c.scale(1.49,index?1.56:1.48);
    c.fillStyle=wash(c,0,295,'#fffaed00','#bcdce5','#77acc1','#aecfcd');
    c.fillRect(0,0,717,286);
    c.save();
    c.globalAlpha=rise;
    c.fillStyle=wash(c,0,167,'#ffffff00','#fff3bd','#f4b261'); c.fillRect(0,0,717,167);
    c.drawImage(clouds,0,0);
    const sy=177-94*rise;
    const halo=c.createRadialGradient(539,sy,20,539,sy,112);
    halo.addColorStop(0,'#fff7bfa3'); halo.addColorStop(1,'#fff7bf00');
    dot(c,539,sy,112,112,halo); dot(c,539,sy,21,21,'#f87749'); dot(c,539,sy-3,18,17,'#ff8550');
    c.restore();
    c.globalAlpha=index?1:.45;
    c.drawImage(hills,0,0);
    c.save(); c.globalAlpha=.64*(1-rise);
    c.fillStyle=wash(c,165,264,'#749cb800','#749cb8','#b7ccce00');
    c.fillRect(0,165,717,100);
    c.restore();
    for(let j=0;j<35;j++){
      const x=152+456*seed(j),y=175+78*seed(j+48);
      dot(c,x+6*sin(1.8*t+j),y,6+9*seed(j+84),.78,x>428&&rise>.2?'#fff6acbd':'#effcf9aa');
    }
    ring(c,447,213,54,6,t*.32,'#f7ffffcf');
    if(!index && zoom<.67) {
      c.save(); c.translate(504-62*zoom,189+26*zoom); c.globalAlpha=1-ease(.18,.67,zoom);
      ferry(c,t); c.restore();
    }
    c.restore();
    // 河面在插图下沿之外也继续，不随翻页切成一条白边。
    const end=waterY+(index?1.56:1.48)*263;
    if(end<1414) {
      c.fillStyle=wash(c,end-7,1415,'#89aaad00','#a0c1c3','#bfdada');
      c.fillRect(0,end-7,1000,1422-end);
    }
    const x=tree?134-11*zoom:235+110*zoom, y=tree?158+55*zoom:1260-17*zoom;
    const s=tree?mix(.55,.85,zoom):mix(.74,1.03,zoom);
    if(tree) {
      const k=1.34+.12*zoom;
      c.drawImage(tree,x-114*k,-8-21*zoom,711*k,369*k);
      shape(c,'M0 1128Q34 682 3 371L16 86L0 0H47L37 209L113 156L48 254Q74 830 0 1128Z',
        wash(c,0,1117,'#384a38','#806741','#63563877','#4f533d00'));
    }
    c.save(); c.translate(x,y); c.scale(s,s);
    shape(c,tree?'M-386 108Q-149 47 -7 71Q79 81 131 1L170 -33Q135 74 76 91L-349 171Z':
      'M-386 108Q-149 47 -7 71Q79 81 248 13L325 6Q242 28 211 49Q128 104 -38 109L-349 171Z',
      wash(c,13,135,'#705035','#8e6646','#473c35'));
    if(!tree) stroke(c,'M-252 88Q-122 71 3 93Q117 93 246 28M-283 111Q-151 103 -61 99','#d8ac6894',3);
    c.drawImage(back,-171,-43);
    dot(c,0,-1,115,26,'#382619bc');
    c.save(); c.beginPath(); c.rect(-190,-225,580,276); c.clip();
    const talk=art.calls.map((span,i)=>manual?0:call(time,i,span));
    const look=ease(.805,.93,d);
    if(d>.27) {
      c.save(); c.globalAlpha=ease(.27,.364,d);
      mother(c,t,talk[0]+talk[2],look,ease(.91,.955,d)*(manual?1:1-ease(.968,.994,d)),!!tree);
      c.restore();
    }
    if(show>0) chicks(c,t,show,talk[1]+talk[3],look);
    c.restore();
    c.drawImage(rim,-171,-43);
    c.restore();
    for(let j=0;j<12;j++) {
      const size=tree?79+seed(j+22)*57:82+seed(j+22)*116, left=j%2===0;
      const edge=tree?(-42+seed(j)*27-24*zoom):(seed(j)*108-58*zoom);
      const px=(left?0:1000)+(left?1:-1)*edge;
      const py=tree?345+seed(j+6)*491-514*zoom:1216+seed(j+17)*184;
      c.save(); c.translate(px,py); c.rotate((left?1.13:-1.26)+.33*sin(j)+.15*drift);
      c.drawImage(leaf,-size*.5,-size*.77,size,size*.94); c.restore();
    }
    c.fillStyle=paper; c.fillRect(0,0,1000,1414);
  };
}
