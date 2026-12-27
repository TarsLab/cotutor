/**
 * 《那个星期天》原页动景。院子四个姿势是同一个孩子在等，按动作分别露出。
 * 到洗衣盆前只缩小视野和那一道光。搓洗的波纹用自然时间，日影随朗读进度。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { cut, dot, leaf, liftPaper, mix, ring, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { narrativePaper } from './narrative-paper.ts';

type Art = Extract<LandscapeDesign,{renderer:'sunday'}>['art'];
const { sin, cos, PI } = Math;

function courtyard(ink:HTMLImageElement){
  const floor=layer(800,576);
  floor.fillStyle=wash(floor,0,578,'#d2af7c','#f4d8af','#efd3a1');floor.fillRect(0,0,800,576);
  for(let j=0;j<2300;j++){
    const x=799*seed(j),y=579*seed(j+1);
    dot(floor,x,y,3+seed(j+12)*14,2+4*seed(j+7),j%5?'#fffced1a':'#bd824021',sin(j)*.31);
  }
  for(let j=-1;j<13;j++){
    const y=j*48;
    for(let k=0;k<2;k++){
      const x=442-y*.94+k*(43+y*.087);
      shape(floor,'M'+x+' '+y+'l'+(44+y*.087)+' -1 -'+(43-k*4)+' 49h-'+(48+y*.087)+'Z',
        j%3?'#c1d0d6':'#cbd8d7','#8292968c',1.14);
      stroke(floor,'M'+(x+3)+' '+(y+3)+'l-38 40','#e5eaedcc',1.5);
    }
  }
  floor.drawImage(cut(ink,3,6,122,138,'M9 69L49 44 52 8 71 1 78 20 58 19 58 44 121 54 120 82 89 109 63 114 43 135 14 123Z'),19,27);
  for(let j=0;j<17;j++){
    const x=385+326*seed(j+35),y=62+395*seed(j+4);
    for(let k=0;k<31;k++){
      const xx=x+61*seed(k+j*17),yy=y+38*seed(k*14+j);
      leaf(floor,xx,yy,3+seed(k+12)*12,2.5,-1.55+.45*sin(k*3.9),'#60894580');
    }
  }
  return floor.canvas;
}

function ants(p:Pen,t:number){
  dot(p,383,415,10,5,'#745334b8');
  for(let i=0;i<9;i++){
    const u=(i/9+t*.061)%1,x=383+u*118,y=415+9*sin(8*u)-7*u;
    p.save();p.translate(x,y);p.rotate(.58*cos(8*u));p.globalAlpha*=sin(u*PI);
    dot(p,0,0,1.78,1.37,'#362a24');dot(p,2.6,0,1.29,1.03,'#362a24');p.restore();
  }
}

export function createSundayPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,i:number){
  const page=narrativePaper(canvas,i%2===1,710),p=page.p;
  const ground=courtyard(ink);
  const roof=cut(ink,0,246,417,258,'M0 0Q91 51 120 90L416 257H0Z');
  const tree=liftPaper(cut(ink,464,282,224,222,'M34 3H224V222H0V142Z'),95,168);
  const poses=[
    cut(ink,140,170,109,146,'M8 41Q10 4 45 3Q69 3 67 46L93 60 108 93 85 88 77 133 52 145 54 119 32 114 27 98 36 86 22 77 0 82 6 61 18 54Z'),
    cut(ink,240,29,71,152,'M5 32Q28 -11 53 6Q75 29 65 53L51 63 65 113 51 128 50 147 30 151 15 137 16 99 6 93 13 77 19 66 2 48Z'),
    cut(ink,363,280,111,141,'M4 60L39 33Q42 5 63 5Q97 2 102 32Q106 60 85 72L78 91 86 110 70 112 74 126 13 141 46 126 20 115 17 91Z'),
    cut(ink,494,67,131,133,'M4 98L36 86 47 79 53 61Q13 0 72 3L94 12 100 48Q145 62 111 108L86 122 61 128 33 120Z')
  ];
  const washScene=liftPaper(cut(ink,0,506,687,450),206,247);
  const low=page.panel(955,448,[[0,0],[.241,0],[.442,.29],[.624,.88],[.82,.98],[.954,0]],
    i===0?[[292,255,496,123,.05]]:[[596,229,532,101,.19]],[[0,0],[.45,0],[.574,.98],[.832,1],[.932,0],[1,0]]);
  const high=i===1?page.panel(0,744,[[0,1],[.79,1],[.93,.96],[1,0]],[[531,23,254,54,.12]]):
    i===2?page.panel(636,773,[[0,0],[.14,1],[.8,.99],[1,0]],[],
      [[0,0],[.11,1],[.89,1],[1,0]]):
    i===3?page.panel(0,445,[[0,0],[.219,.047],[.724,.14],[.92,.81],[1,0]],
      [[568,223,548,188,.19]],[[0,0],[.58,0],[.805,.93],[.96,.4],[1,0]]):
    page.panel(0,292,[[0,0],[.25,.58],[.66,.86],[1,0]],[[510,132,281,118,.08]],
      [[0,.85],[.25,1],[.394,0],[1,0]]);

  function morning(t:number,d:number){
    const gate=ease(a.day,a.gate,d),shade=ease(a.gate+.032,a.hide,d)*(1-ease(a.hide,a.basket,d));
    const play=ease(a.basket,a.bricks,d),look=ease(a.bricks,a.sky,d);
    const groundView=ease(a.sky,a.ants,d),read=ease(a.ants,a.book,d),empty=ease(a.book,a.empty,d);
    const busy=ease(a.empty,a.busy,d),sleep=ease(a.noon,a.nap,d);
    const z=1.44+.43*gate+.43*play+1.32*groundView-2.19*empty;
    const x=mix(288+88*gate-171*play+71*look+135*groundView+132*read,352,empty);
    const y=mix(207-32*gate+56*play-92*look+221*groundView-198*read,251,empty);
    const sx=Math.max(1000-800*z,Math.min(0,500-x*z)),sy=Math.max(710-576*z,Math.min(0,355-y*z));
    p.save();p.translate(sx,sy);p.scale(z,z);
    p.drawImage(ground,0,0);
    const sweep=119*gate+64*busy+11*sin(.37*t);
    p.save();p.globalAlpha=.2;
    shape(p,'M-33 -39H'+(237+81*shade)+'L'+(13+sweep*.3+127*shade)+' 568H-40Z','#31545e');
    for(let j=0;j<22;j++){
      const dx=116+271*seed(j)+97*sin(.24*t+j*.08)+95*look;
      dot(p,dx,96+65*sin(j)+35*cos(t*.22),72,28,'#5d72802f',-.47);
    }
    p.restore();
    if(play<1){
      p.save();p.globalAlpha=1-play;
      p.translate(283+gate*15,0);
      shape(p,'M-348 -142H0V224L-348 264Z',wash(p,-12,234,'#bf9165','#deb487','#a37d58'));
      shape(p,'M194 -112H500V131L230 164Z',wash(p,-12,163,'#b78858','#dfb279','#977056'));
      for(let j=0;j<=10;j++){
        stroke(p,'M-333 '+(j*24+36)+'l336 -38','#825b3740',1.8);
        stroke(p,'M206 '+(j*18)+'l260 -27','#6d463e50',1.2);
        for(let k=0;k<6;k++)stroke(p,'M'+(-320+k*56+j%2*19)+' '+(j*24+34-6*k)+'v-23','#8a5c3d44',1);
      }
      stroke(p,'M-22 227L-20 -80M218 165L194 -42','#603b2e',16);
      shape(p,'M76 194L243 151 477 258 265 292Z','#fff3bea6');
      shape(p,'M0 222L-311 258 -415 415 118 280 182 237Z','#2834413a');
      shape(p,'M105 0L194 0 223 159 105 193Z','#ffefd4');
      shape(p,'M111 133L219 96 219 120 110 154Z','#c8c77865');
      stroke(p,'M198 129L170 74 149 38M175 93L136 79M171 65L187 46','#70583677',4);
      for(let j=0;j<27;j++)dot(p,120+64*seed(j),49+56*seed(j+4),8+20*seed(j+19),8,'#8ca65378');
      p.save();p.translate(108-57*shade,91);p.scale(.72,.72);
      p.drawImage(poses[1],0,0);p.restore();
      shape(p,'M0 -40H105V194L0 224Z',wash(p,13,221,'#734d38','#975841','#6a4535'));
      for(let j=0;j<7;j++)stroke(p,'M'+(j*15+1)+' 0v'+(225-4*j),'#c1895e8a',2);
      dot(p,84,132,6,7,'#b59b67');
      stroke(p,'M0 221L110 190 224 158','#774934',7);
      if(d>a.hide){
        const u=ease(a.hide,a.basket,d);
        p.save();p.translate(180+100*(1-u),228-8*sin(PI*u));p.rotate(-.27+.35*u);
        dot(p,0,0,45,10,'#63452b');
        stroke(p,'M-42 0Q-5 -112 42 -3','#7e532f',5);
        shape(p,'M-45 1Q-26 58 4 54Q36 53 45 -1Q-3 16 -45 1Z','#bb8b4d','#754c32',2);
        for(let j=0;j<6;j++)stroke(p,'M'+(-39+3*j)+' '+(8+6*j)+'q37 17 '+(77-6*j)+' 0','#855c3d',1.5);
        p.restore();
      }
      p.restore();
    }
    const jump=sin(play*PI);
    const weights=[play-look,look-groundView,groundView-read,read-empty];
    for(let j=0;j<4;j++){
      const alpha=weights[j];if(alpha<=0)continue;
      const [x0,y0]=[[140,170],[240,29],[363,280],[494,67]][j];
      p.save();p.globalAlpha=alpha;
      const sx0=x0+67-46*d,sy0=y0+poses[j].height-6;
      dot(p,sx0,sy0,56-j*5,10,'#3d535940',-.092);
      dot(p,sx0+9,sy0-4,64-7*j,17,'#3d515b3b',-.11);
      if(j===2)ants(p,t);
      p.drawImage(poses[j],x0,y0-(j===0?43*jump:0));
      if(j===3)shape(p,'M532 154L512 '+(148-6*sin(t*1.8))+' 503 166 531 179Z','#fff9dd97');
      p.restore();
    }
    if(busy>0){
      p.save();p.globalAlpha=busy*.39;
      p.translate(251+159*sin(t*1.29),280+76*cos(t*1.29));
      p.rotate(.25+.13*sin(t));p.fillStyle='#384556';
      p.beginPath();p.moveTo(-124,-467);p.lineTo(-97,-105);p.lineTo(-72,-58);
      p.lineTo(48,-53);p.lineTo(102,-91);p.lineTo(140,-478);p.closePath();
      for(let j=0;j<2;j++){
        const x0=j*68-32+19*sin(t*3.21+j*PI);
        const y0=16+32*cos(3.21*t+j*PI);
        p.moveTo(x0-21,-124);p.lineTo(x0-12,y0);p.lineTo(x0+14,y0);
        p.lineTo(x0+22,-115);p.closePath();
        p.moveTo(x0+32,y0);p.ellipse(x0+5,y0,27,12,0,0,-2*PI,true);
      }
      p.fill();p.restore();
    }
    p.save();p.translate(-21-137*groundView,253+52*look);p.drawImage(roof,0,0);p.restore();
    p.drawImage(tree,495-82*read+22*sin(t*.84),261+22*groundView);
    p.restore();
    if(sleep>0){p.fillStyle='rgba(72,81,94,'+sleep*.34+')';p.fillRect(0,0,1000,710);}
  }

  function basin(t:number,d:number){
    const waiting=ease(a.washing,a.wait,d),light=ease(a.wait,a.sun,d);
    const rubbing=ease(a.sun,a.foam,d),dim=ease(a.foam,a.cool,d);
    const fall=ease(a.cool,a.fast,d),hold=ease(a.fast,a.embrace,d),dark=ease(a.dusk,1,d);
    const z=1.51+.67*waiting+.72*light+.48*rubbing+1.28*hold;
    p.save();p.translate(492,381);
    p.scale(z,z);p.translate(-319-40*light,-211-36*rubbing-43*hold);
    p.fillStyle=wash(p,-66,399,'#fffdf4','#ecd9ad','#f4e3bd');
    p.fillRect(-96,-124,960,768);
    p.drawImage(washScene,0,0);
    p.save();p.beginPath();p.ellipse(358,254,98,47,0,0,PI*2);p.clip();
    for(let j=0;j<38;j++){
      const phase=(t*.52+seed(j))%1;
      const x=292+124*seed(j+1)+3.6*sin(t*3.61),y=232+47*seed(j+23)+2*cos(t*4.27);
      if(j%5)dot(p,x,y,1+phase*3,.4+phase*2,'#fffafbaf');
      else ring(p,x,y,22,9,phase,'#deedefc7');
    }
    p.restore();
    // 等的时候光线缓慢移动，读到“急遽”才掠过盆沿。手往回拨还能看见那道光。
    const line=164+49*waiting+34*light+56*dim+141*fall+88*hold;
    const shadow=p.createLinearGradient(line-11,211,line+39,196);
    shadow.addColorStop(0,'#26314b76');shadow.addColorStop(1,'#658baa03');
    p.fillStyle=shadow;p.fillRect(-130,-120,940,684);
    const lightEdge=374+28*dim+72*fall;
    p.save();p.globalAlpha=(1-fall)*(.27+.53*waiting);
    shape(p,'M'+lightEdge+' 72l51 1 -109 283 -41 3Z','#fff6c562');
    p.restore();
    if(hold>0){
      p.save();p.globalAlpha=.39*hold;
      for(const [x,y,w]of [[308,313,27],[337,294,44]]){
        dot(p,x,y,w*.55,w*.52,'#2a3549');
        stroke(p,'M'+x+' '+(y+w*.49)+'l-21 94','#2a3549',w);
      }
      p.restore();
    }
    p.restore();
    p.fillStyle='rgba(40,47,82,'+(.05*dim+.17*fall+.12*hold+.24*dark)+')';p.fillRect(0,0,1000,710);
  }

  return (_time:number,t:number,d:number,manual:boolean,presence=1,foot=0,local=0)=>{
    page.start();
    const water=ease(a.nap,a.washing,d);
    if(water<1)morning(t,d);
    if(water>0){p.save();p.globalAlpha=water;basin(t,d);p.restore();}
    const end=d>a.nap,focus=end?519:d<a.basket?478:484;
    if(!i){
      const c=page.sheet;
      c.save();c.globalAlpha=.32+.31*(1-ease(a.noon,a.fast,d));
      c.translate(-32,173);c.rotate(-.05+.04*sin(t*.9));
      c.drawImage(tree,0,-123,209,184);c.restore();
      if(!manual&&foot>.04)high(.94*foot,-26,-8,.432);
      const close=ease(a.sky,a.ants,d)*(1-ease(a.ants,a.book,d));
      const side=manual?0:ease(121,212,local)*(1-ease(596,697,local));
      low((1-.84*Math.max(foot,side))*presence,449,108-35*close,.483);
      if(side>0)page.margin(side,local,d<a.basket?615:focus,348,.371);
    }else if(i===1){
      high(1);low(foot,449,108,.483);
      if(!manual)page.margin(foot*(1-ease(425,658,local)),local,focus,368,.416);
    }else if(i===2){
      high(presence);
      if(!manual)page.margin(foot,local,focus+51,439,.418);
    }else high(.89,446,12,.648);
    page.finish(i===3?446:1355);
  };
}
