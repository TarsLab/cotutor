/**
 * 《琥珀》近看的同一对小虫。足尖、足上的毛和旁边的圆环共用局部坐标。
 * 凝住后关节也要停住，拖回滴落之前才能看见它们原来的动作。
 */
import { dot, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

const { sin, cos, PI }=Math;

function limb(c:Pen,x:number,y:number,dx:number,dy:number,bend:number,mark:number) {
  const u=x+dx, v=y+dy, a=x+.53*dx, b=y+.54*dy+bend;
  const path='M'+x+' '+y+'L'+a+' '+b+'L'+u+' '+v+'l4 -1';
  stroke(c,path,'#231513',2.15);
  stroke(c,'M'+(x+1)+' '+(y-1)+'L'+a+' '+(b-1),'#846439',.72);
  dot(c,a,b,1.94,1.73,'#201518');
  for(let i=1;i<6;i++) {
    const x1=a+.17*i*(u-a), y1=b+.17*i*(v-b);
    stroke(c,'M'+x1+' '+y1+'l1.7 -3.2','#291b18',.72);
  }
  if(mark>0) {
    c.save(); c.globalAlpha*=mark;
    for(let k=0;k<3;k++) {
      c.beginPath(); c.ellipse(u,v,5+k*4.4,4+k*3.48,-.43,0,2*PI);
      c.lineWidth=1.41-k*.22; c.strokeStyle='#312019'; c.stroke();
    }
    c.restore();
  }
}

function hairs(c:Pen,x:number,y:number,w:number,h:number) {
  const p=new Path2D();
  for(let i=0;i<31;i++) {
    const a=i*PI*2/31;
    p.moveTo(x+w*cos(a),y+h*sin(a));
    p.lineTo(x+(w+3+3*seed(i))*cos(a+.075),y+(h+3.3)*sin(a+.075));
  }
  stroke(c,p,'#2d1814',.92);
}

export function spider(c:Pen,x:number,y:number,t:number,action:number,kick:number,mark:number) {
  c.save(); c.translate(x,y); c.rotate(.73+kick*.16);
  dot(c,2,-9,21,29,'#2b121b50');
  for(const side of [-1,1]) {
    c.save(); c.scale(side,1);
    for(let i=0;i<4;i++) {
      const u=sin(t*6+i*2.9+side)*action;
      limb(c,7,-8+4*i,30+13*sin(.22+.91*i)+4*u,-36+22*i+8*u+kick*5,-13+4*i+3*u,
        side<0 && i===2?mark:0);
    }
    c.restore();
  }
  hairs(c,0,-17,15,19);
  dot(c,0,-17,16,20,wash(c,-37,3,'#816044','#3c2722','#231b1b'));
  dot(c,-3,-23,6,9,'#956a42',-.27);
  for(let i=0;i<4;i++) stroke(c,'M-10 '+(-29+i*6)+'q9 8 20 0','#b291626f',1.5);
  dot(c,0,6,12,11,'#302324');
  dot(c,0,3,9,6,'#62412e');
  for(const side of [-1,1]) {
    dot(c,side*4.6,10,2.2,2.2,'#14181b');
    dot(c,side*4.9,10,.97,.94,'#ffdb92');
    stroke(c,'M'+7*side+' 14l'+3*side+' 4l'+(-side*2)+' 6','#35201e',2.45);
  }
  c.restore();
}

export function fly(c:Pen,x:number,y:number,t:number,air:number,wipe:number,kick:number,mark:number) {
  c.save(); c.translate(x,y); c.rotate(.57+kick*.36);
  dot(c,3,6,17,29,'#481a0c52');
  const buzz=air*sin(t*41), clean=wipe*(.55+.45*cos(t*11));
  for(const side of [-1,1]) {
    c.save(); c.scale(side,1);
    for(let i=0;i<3;i++) {
      const dx=[21-14*clean,26,17][i], dy=[-23-4*clean+5*kick,5+11*kick,29+4*kick][i];
      limb(c,4,-9+8*i,dx,dy,i===0?-8-4*clean:6,side>0&&i===1?mark:0);
    }
    c.restore();
  }
  hairs(c,0,12,11,18);
  dot(c,0,13,11,18,wash(c,0,29,'#233b34','#526f46','#29352c'));
  for(let i=0;i<4;i++) stroke(c,'M-9 '+(7+i*5)+'q10 6 18 0','#111b21',2);
  dot(c,0,-4,13,14,'#163736'); dot(c,-3,-8,8,8,'#457769');
  hairs(c,0,-19,10,10);
  dot(c,0,-20,12,10,'#142c31');
  for(const side of [-1,1]) {
    c.save(); c.scale(side,1);
    dot(c,7,-20,6.3,9.1,'#a82c17',-.22);
    dot(c,7,-23,4.3,5.1,'#ed5030',-.34);
    dot(c,6.8,-25,1.87,1.7,'#ffcb81');
    stroke(c,'M1 -27L4 -33','#282025',1.7);
    c.translate(8,-5); c.rotate(-.17-.47*air-.32*buzz-.13*kick);
    shape(c,'M0 0Q24 0 23 41C22 58 6 49 4 32Q3 17 0 0',
      wash(c,0,49,'#52a986c9','#99edbdc9','#d5fff1c2'),'#365e47',1.34);
    stroke(c,'M1 0Q13 18 18 44M2 1Q5 26 8 35L17 31L20 24M8 12L17 8M7 33L14 23L16 17','#407559bd',.98);
    stroke(c,'M5 3Q21 8 21 33','#ffffb3b8',1.65);
    c.restore();
  }
  c.restore();
}
