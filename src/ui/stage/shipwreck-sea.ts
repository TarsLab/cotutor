/**
 * 《鲁滨逊漂流记》的海面和登岸处。大船搁在岸外，小筏沿岸与船之间往返，
 * 两者各取课本里的原形。海风卷起的浪有远近，退潮时滩地才露出。
 */
import { ease } from './garden-art.ts';
import { cut, dot, mix, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { distantBird, ripples } from './upper-river.ts';

const { sin,cos }=Math;

export function oceanView(ink:HTMLImageElement) {
  const ship=cut(ink,0,492,714,390,
    'M67 112Q63 73 126 57L138 61 143 53 164 57 225 37 262 0H275L255 47 308 66 320 59 329 75 333 112 352 140 467 160 470 109 487 66 419 89 388 80 417 0H514L504 163Q620 169 670 193Q702 208 685 254Q657 281 538 281L435 276Q254 290 146 268Q79 220 67 112Z');
  const hull=ship.getContext('2d')!;
  // 原图里小筏和破船相接处只有三十多个像素，补回小筏划开后露出的船板。
  shape(hull,'M365 241L400 242 396 282H365Z',wash(hull,239,282,'#b89059','#be985f','#b79157'));
  stroke(hull,'M356 262L403 264M370 272L367 266M390 249L389 254','#806033a3',1.4);
  const raft=cut(ink,313,730,137,111,'M5 83L13 75 30 74 30 60 46 53 49 45 62 43 54 15 61 8 69 3 79 4 83 27 81 48 95 58 107 66 127 69 127 79 119 85 136 103 132 105 108 83 46 108 36 101Z');
  return (p:Pen,t:number,storm:number,tide:number,wreck:number,scale:number,ferry:number,out:number)=>{
    p.fillStyle=wash(p,0,311,'#a9dada','#e0ecdf','#f8efcd');p.fillRect(0,0,1000,280);
    for(let j=0;j<62;j++){
      const x=(seed(j+18)*1329+t*(5+6*seed(j)+13*storm))%1329-149,y=58+62*cos(j*4);
      dot(p,x,y,81+42*seed(j),21+seed(j+1)*17,'#fffcef94');
    }
    for(let j=0;j<5;j++){
      const x=128+j*252;
      shape(p,'M'+(x-211)+' 243Q'+x+' '+(42+129*seed(j))+' '+(x+129)+' 228L'+(x+238)+' 263H-2Z','#59958b81');
    }
    p.fillStyle=wash(p,226,693,'#5baebd','#08799a','#5aa3ac','#91c9c3');p.fillRect(0,227,1000,490);
    const shore=568-66*tide;
    ripples(p,t,1000,227,402,116,'#dfede8ad','#356f905c',1.2+storm);
    if(out>0){
      p.save();p.globalAlpha=out;
      const x=749+213*out;
      shape(p,'M'+x+' 240l-40 -16 87 -3 -11 17Z','#59443b');
      stroke(p,'M'+x+' 228v-69','#53372c',2);
      shape(p,'M'+x+' 160q-5 34 -27 56l52 -1Z','#fffce9');p.restore();
    }
    if(wreck>0){
      const x=513+61*scale-135*tide-115*tide*(1-ease(.12,.412,scale))+10*sin(.46*t),y=299+89*scale+10*storm*sin(3*t);
      const s=.33+.717*scale;
      p.save();p.globalAlpha=wreck;
      dot(p,x+8,y+4,285*s,44*s,'#10577285');
      p.translate(x,y);p.rotate(.018*sin(t*1.05)+storm*.092*sin(t*2.21)-.027*tide);
      p.scale(s,s);p.translate(-366,-279);
      p.fillStyle='#a27a4d';p.fillRect(492,-114,14,124);
      stroke(p,'M500 -105L637 189M496 -81L407 162M313 -100L262 27M302 -102L115 78','#8c653e',2.3);
      shape(p,'M488 -87Q468 -25 443 34L398 79 362 54 382 56 425 -61Z','#e1dcc8','#acab94',1);
      p.drawImage(ship,0,0);
      stroke(p,'M496 -143Q513 40 632 180M491 -82Q493 64 402 155M286 -63Q258 28 309 75','#9c7856',2.3);
      p.restore();
    }
    if(ferry>0){
      const u=1-Math.abs(ferry*1.53-1);
      const x=431+359*u,y=399+88*u+4*cos(t*2.4),z=1+u*.56;
      p.save();p.globalAlpha=ease(0,.13,ferry);
      dot(p,x,y-1,z*59,z*6,'#224a6469');
      p.translate(x,y);p.rotate(.054*sin(t*2.1));p.scale(z,z);p.drawImage(raft,-61,-102);p.restore();
    }
    for(let j=0;j<4;j++){
      const u=t*.49+j*1.12;
      const h=shore-44+j*32+8*sin(u);
      const path=new Path2D();
      const level=(x:number)=>h+(8+storm*(j===3?7:53))*sin(x*.012-u*2.6)+6*cos(x*.032+u*2);
      path.moveTo(0,level(0));
      for(let x=0;x<1020;x+=12)path.lineTo(x,level(x));
      path.lineTo(1020,713);path.lineTo(-10,713);
      shape(p,path,j===3?'#eaca92':j===1?'#55a9b9':'#5eafbb');
      for(let k=0;k<=56;k++){
        const x=18*k+7*cos(u+k);
        dot(p,x,level(x),9+11*seed(j+k),1+5*seed(k*7),'#fffefaaf',-.06);
        if(j===3)dot(p,x,level(x)+22+12*cos(k),8*seed(k),3,'#b89b708c');
      }
    }
    if(storm>0) {
      p.save();p.globalAlpha=storm;p.fillStyle=wash(p,0,685,'#253653c9','#2b43678f','#122a4d16');p.fillRect(0,0,1000,690);
      p.beginPath();
      for(let j=0;j<146;j++){
        const y=(seed(j)*717+t*(344+254*seed(j+1)))%717;
        const x=(1000*seed(j+2)-y*.32+1100)%1100;
        p.moveTo(x,y);p.lineTo(x-13,y+29);
      }
      p.strokeStyle='#c9e3f279';p.lineWidth=1.4;p.stroke();p.restore();
    }
    if(storm<.6)for(let j=0;j<3;j++)
      distantBird(p,753+j*47+75*cos(t*.38+j*.18),mix(91,173,tide)-31*sin(j),.86,t+j,'#325e70');
  };
}
