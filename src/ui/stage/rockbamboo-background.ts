/**
 * 《竹石》原页动景。竹竿自岩缝逐节向上，节间夹角随风改变，叶簇随所在的节转动。
 * 风从相反方向来时，根和石纹仍在同一处。留出右侧注释与下方练习。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { softEdge } from './scene-edge.ts';
import { brush, cut, dot, grain, leaf, liftPaper, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign,{renderer:'rockbamboo'}>['art'];
const { sin, cos } = Math;

function bunch(p:Pen,n:number,length:number,t:number,wind:number){
  p.save();p.rotate(.15*sin(n+1.1*t)-wind*.23);p.scale(length,length);
  stroke(p,'M0 0Q-19 -25 -68 -36M-24 -20Q-40 -38 -36 -62M-38 -26Q-69 -23 -84 -9','#344339d1',1.7);
  for(let j=0;j<11;j++){
    const k=99*n+j,dx=-16-55*seed(k+13),dy=-8+dx*.44;
    const lean=(j%3===0?-2.6:-3.47)+.61*cos(k*1.6)+wind*.29+.13*sin(k+t*3);
    leaf(p,dx,dy,28+32*seed(k+41),2.5+seed(k)*4.73,lean,j%4?'#23342ce6':'#52705fa9');
  }
  p.restore();
}

// 先画竿，再在同一处结节。风力沿竿积累，第一节只有很小的转角。
function cane(p:Pen,ink:HTMLCanvasElement,x:number,y:number,bend:number,scale:number,t:number,wind:number,n:number){
  p.save();p.translate(x,y);p.scale(scale,scale);
  for(let j=0;j<9;j++){
    const lever=j/8,h=84-22*lever+15*sin(j*.83);
    const tilt=bend+.094*sin(.91*j+n)+wind*lever*(.48+.08*cos(n+j))+.011*lever*sin(3*t+j);
    const w=(4.8-4.15*lever)*(.85+.15*cos(n));
    p.save();p.rotate(tilt);
    const body='M'+(-w)+' 0Q'+(-w*.45)+' '+(-h*.5)+' '+(-w)+' '+(-h)+'h'+(w*2)
      +'Q'+(w*.34)+' '+(-h*.49)+' '+w+' 0Z';
    shape(p,body,'#283b30e6');stroke(p,'M'+(w*.34)+' -3l0 '+(-h+11),'#a8b48c80',w*.42);
    stroke(p,'M'+(-w*1.24)+' '+(-h)+'q'+w+' -3 '+(w*2.45)+' 0','#151c18',Math.max(1,w*.61));
    p.restore();
    p.translate(sin(tilt)*h,-cos(tilt)*h);
    if(j<2)continue;
    p.save();p.rotate(tilt);
    const left=(j+n)%3!==1;
    p.scale(left?1:-.69,1);
    const branch=46+64*seed(j+n*36);
    const dip=24+77*seed(j+n*54);
    stroke(p,'M1 0 Q'+(-branch*.66)+' '+(-dip*.12)+' '+(-branch)+' '+(-dip),'#27332cd7',1.6);
    p.translate(-branch,-dip);
    if((j+n)%4===1){
      p.rotate(-.15+.2*wind*sin(2*t+j));
      stroke(p,'M0 0Q-12 -12 -36 -28','#314137',1.4);
      p.drawImage(ink,-71,-108,93,122);
    } else bunch(p,j+7*n,.69+seed(j*9+n)*.48,t,wind);
    p.restore();
  }
  p.restore();
}

export function createRockbambooPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,_i:number){
  const c=brush(canvas),paper=grain(c);
  const art=softEdge(1000,1164,[[0,0],[.082,.95],[.8,1],[.97,.25],[1,0]],
    [[0,0],[.59,.32],[.672,.86],[.844,1],[.994,.93],[1,0]]);
  art.reserve(406,275,249,348,.13);art.reserve(753,430,173,137,.09,.47);
  const p=art.pen;
  const granite=liftPaper(cut(ink,145,0,97,729,'M94 0H97V729L66 702 72 565 57 486 79 373 72 327 59 187 30 231 8 199 33 114 58 46Z'),142,242);
  const boulder=liftPaper(cut(ink,22,663,159,86),140,234);
  const tuft=liftPaper(cut(ink,10,471,86,131,'M0 0H58L82 22 85 78 51 98 58 112 46 115 32 120 28 131 0 124Z'));
  const mist=liftPaper(cut(ink,391,0,169,496),194,251);
  return (_time:number,t:number,d:number,_manual:boolean,_presence=1,foot=0)=>{
    c.fillStyle='#fff';c.fillRect(0,0,1000,1414);
    p.clearRect(0,0,1000,1164);
    const reach=ease(a.grip,a.root,d),rise=ease(a.ridge,a.stone,d);
    const first=ease(a.sharp,a.gust,d)*(1-ease(a.gust,a.resist,d)),second=ease(a.resist,a.other,d);
    const last=ease(a.other,a.wind,d)*(1-ease(a.wind,1,d));
    const wind=.13*sin(t*1.85)+.056*sin(3.22*t)-first*.82+.43*second-.97*last;
    // 青山挪得最慢。近处有一枝比竿先转向，岩缝不跟镜头走。
    p.globalAlpha=.75;p.drawImage(mist,263-39*rise,34+85*foot,799,807);p.globalAlpha=1;
    p.fillStyle=wash(p,2,824,'#e2efeb3c','#c7ddb643','#618a7021','#f9f8ed00');
    p.fillRect(168,0,832,839);
    for(let i=0;i<7;i++){
      const x=614+i*73-52*reach,y=290+151*sin(i*4.1)-42*rise;
      const line=new Path2D();
      for(let j=0;j<59;j++) {
        const dx=j*4.6-146,v=y+190*(1-Math.exp(-dx*dx/4134))+7*seed(j+i*37)+cos(j*.51+i)*7;
        if(!j)line.moveTo(x+dx,v);else line.lineTo(x+dx,v);
      }
      line.lineTo(x+142,y+260);line.lineTo(x-148,y+260);
      shape(p,line,wash(p,y,y+220,'#6a98884d','#72987d38','#617f7400'));
    }
    p.drawImage(granite,853+14*rise,-79,181,1084);
    p.save();p.globalAlpha=.37;
    cane(p,tuft,955,904,-.09,.95,t*.87,wind*.59,1);p.restore();
    p.save();p.beginPath();p.moveTo(0,682);p.lineTo(798,682);p.lineTo(856,749);p.lineTo(827,1144);p.lineTo(1000,1144);p.lineTo(1000,0);p.lineTo(0,0);p.closePath();p.clip();
    cane(p,tuft,899,838,-.19,1,t,wind,2);
    cane(p,tuft,899,838,-.382,.74,t+.11,wind,3);
    p.restore();
    shape(p,'M836 950L850 925 859 883 875 879 873 855 900 837 924 796 941 791 962 810 975 804 995 861 1009 1042 954 1086 898 1007 842 991Z',
      wash(p,812,1052,'#909981','#686f64','#f4f5ed'));
    shape(p,'M850 957L893 844 908 877 941 828 943 897 969 955Z','#b5b6a4');
    stroke(p,'M880 818Q892 838 902 842L914 864 923 909 935 927 956 932M922 909L896 934','#313831',4.3);
    for(let i=0;i<6;i++){
      stroke(p,'M898 832q'+(-19+i*8)+' 27 '+(-7+7*i)+' '+(27+21*seed(i)),'#293930bd',1.5);
      dot(p,890+i*12,835-29*seed(i+1),6,3,'#35523d8c',-.21);
    }
    for(let j=0;j<53;j++){
      const x=929+71*seed(j+44),y=811+146*seed(j+136);
      stroke(p,'M'+x+' '+y+'l'+(-13*seed(j+14))+' '+(9+41*seed(j+2)),j%3?'#32443124':'#fffed83c',.8+4*seed(j));
      dot(p,x-13,y+2,seed(j)*6,seed(j+6)*3,'#27352e48');
    }
    p.drawImage(boulder,841,838,192,149);
    p.save();p.globalAlpha=.46+.34*rise;
    p.translate(948+69*rise,280-38*first);p.rotate(.23+.34*wind+.06*sin(3*t));
    p.drawImage(tuft,-192,-173,180,249);p.restore();
    c.drawImage(art.finish(),0,0);c.fillStyle=paper;c.fillRect(0,0,1000,1365);
  };
}
