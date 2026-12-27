/**
 * 黄蝶钻进菜花，凤蝶在雨后的叶上晾翅。两对翅膀绕胸背开合，拢起时只能看见外缘。
 * 翅纹先在局部画布上画好。飞行轨迹归滑杆，停在一处时触须和两翼还能轻动。
 */
import { layer } from './garden-art.ts';
import { dot, shape, stroke, type Pen } from './scene-watercolor.ts';
const {sin}=Math;

function wing(swallow:boolean,near:boolean) {
  const p=layer(157,157);
  p.translate(12,75);
  const yellow=swallow?'#fff1ac':near?'#f4cf3b':'#ffe674', edge=swallow?'#182f3a':'#785b21';
  const front='M3 0Q44 -53 112 -66Q134 -69 127 -44Q108 -17 84 -6Q79 3 65 7L7 20Z';
  const hind=swallow?'M4 10Q53 -16 92 9Q109 23 92 30Q94 39 78 40L94 74Q82 84 64 46Q54 57 46 47Q25 54 16 40Z':
    'M3 5Q84 -22 88 19Q81 43 48 49Q12 52 3 24Z';
  shape(p,hind,yellow,edge,swallow?7:2.7);
  if(swallow) {
    shape(p,'M16 22Q65 39 92 5L94 28Q86 44 70 41L87 72L66 45Q48 55 40 44L22 39Z',edge);
    for(let j=0;j<7;j++){
      const x=j*10+28, y=26+14*sin((j+.25)*.51);
      dot(p,x,y,4.8,6,j===3?'#e65124':'#558bba',-.4);
      stroke(p,'M6 8L'+x+' '+(y-5),edge,2.5);
    }
  }else{
    for(let i=0;i<7;i++)dot(p,32+8*i,41-i*i*.56,1.5,1.8,'#996118');
    dot(p,46,21,4,4,'#ffed95');
  }
  shape(p,front,yellow,edge,swallow?5:2.3);
  if(swallow) {
    shape(p,'M3 0Q59 -58 117 -67Q135 -68 127 -44Q89 -1 59 9L54 2Q90 -18 97 -53Q38 -24 4 2Z',edge);
    for(let j=0;j<7;j++) {
      stroke(p,'M8 1L'+(65+6*j)+' '+(-2-8.9*j),edge,2.6);
      dot(p,78+6.4*j,-7-8*j,6,2.8,yellow,-.65);
    }
    for(let j=0;j<3;j++)shape(p,'M'+(29+j*18)+' '+(-15-9*j)+'l8 -7l-6 19Z',edge);
  }else{
    shape(p,'M66 -51Q128 -79 127 -59L116 -40L106 -54L78 -52Z','#654d25');
    dot(p,80,-20,5,5,'#875f11');
    stroke(p,'M4 2Q44 -11 71 -16M26 -3L78 -43','#ebad34',2);
  }
  return p.canvas;
}

export function wings(swallow:boolean) {
  const front=wing(swallow,true), back=wing(swallow,false);
  return (p:Pen,x:number,y:number,scale:number,turn:number,open:number,tilt:number,t:number)=>{
    p.save();p.translate(x,y);p.rotate(turn);p.scale(scale,scale);
    const ink=swallow?'#183342':'#664c2f';
    for(const side of [-1,1]){
      const k=side*tilt;
      p.save();
      // 根部钉在胸背。俯仰时近翅可挡住远翅的一小段。
      p.transform(side*(.06+.94*open)+k*(1-open),-.59*(1-open),.1*k,.94,0,0);
      p.drawImage(side===1?front:back,-12,-75);p.restore();
      stroke(p,'M0 -12q'+(8*side)+' -26 '+(24*side+1.7*sin(t*4))+' -31',ink,1.75);
    }
    dot(p,0,10,5,31,ink);dot(p,0,-16,6,8,ink);
    stroke(p,'M-2 -9L-2 18',swallow?'#6f9c9b':'#f6d43e',2.6);
    p.restore();
  };
}
