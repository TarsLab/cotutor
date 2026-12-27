/**
 * 《乡下人家》屋前屋后的近景。鸡脚随行程换步，鸭身绕着水面前倾，
 * 同一排瓜叶白天遮住瓜蔓，入夜让出叶片上的纺织娘。
 */
import { ease } from './garden-art.ts';
import { dot, leaf, ring, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
const {sin,cos,abs}=Math;

function katydid(p:Pen,t:number) {
  p.save(); p.rotate(.12);
  const edge='#304522';
  stroke(p,'M-26 -5Q-47 -48 -98 -28M-26 -3Q-59 -12 -93 3',edge,1.55);
  for(const s of [-1,1]) {
    const y=8*s;
    stroke(p,'M-14 -2l-7 13l-16 4M0 1l13 13l10 -2',edge,2.3);
    stroke(p,'M3 2L27 '+(-27+y)+'L43 9l12 3',edge,3.5);
    stroke(p,'M4 2L27 '+(-27+y),'#b7c862',2.2);
  }
  dot(p,-24,-5,8,8,'#b3c557');dot(p,-26,-7,2.7,2.7,edge);
  p.rotate(.048*sin(t*33));
  shape(p,'M-21 1Q-22 -22 23 -6L48 2Q26 11 -21 1Z','#91a947',edge,1.9);
  stroke(p,'M-15 -6L36 2M-8 -5L-5 2M1 -4L5 2M19 -1L23 5','#d2db7e',1.4);
  p.restore();
}

function vineLeaf(p:Pen,x:number,y:number,k:number,angle:number,dark:boolean) {
  p.save();p.translate(x,y);p.rotate(angle);p.scale(k,k);
  shape(p,'M0 0Q-28 -20 -43 11L-33 10L-38 31L-22 27L-16 51L-9 48L3 63L22 38L19 29L42 25L37 17L48 7Q23 -16 0 0Z',
    dark?'#275b46':'#618637','#385c33',1.2);
  stroke(p,'M0 -7L3 47M0 4L-28 17M0 1L30 12M0 10L-14 30M2 22L16 33',dark?'#8ca158':'#afbe51',1.9);
  p.restore();
}

export function trellis(p:Pen,t:number,grow:number,fruit:number,fall:number) {
  const post='M65 500L84 126M476 488L422 127M24 150Q244 139 497 156M48 124L475 128';
  stroke(p,post,'#654f36',14);stroke(p,post,'#ba9156',7);
  const path=new Path2D('M57 476C83 363 48 171 112 161S283 80 443 149Q533 180 563 151');
  p.save();p.setLineDash([930*grow,1000]);stroke(p,path,'#496439',6);p.restore();
  for(let j=0;j<28;j++){
    const q=j/28, u=Math.min(1,q/.4),v=Math.max(0,(q-.4)/.6);
    const x=65+41*u+424*v+sin(j*1.6)*29,y=479-328*(1-(1-u)**2)-25*sin(4*v)+17*sin(2.57*j);
    const k=ease(.88*q,.12+.88*q,grow);
    if(k)vineLeaf(p,x,y,k*(.77+.47*seed(j)),j*1.84+.14*sin(.91*t+j),j%4===1);
  }
  for(const [j,x] of [159,254,369].entries()){
    const start=139+13*cos(j*1.2),len=85+20*sin(4*j),k=fruit*(1-.75*fall);
    p.save();p.translate(x,start);p.rotate(.086*sin(1.1*t+3*j));
    if(grow>.49){
      p.globalAlpha*=ease(.49,.88,grow);
      stroke(p,'M0 0L-6 '+len+'q-22 -36 -20 -19q5 16 10 -1','#4b612d',4);
      p.translate(-6,len);
      p.save();p.scale(1-fruit,1-fruit);
      for(let i=0;i<5;i++)dot(p,11*cos(i*1.257),12*sin(i*1.257),13,7,'#f6c644',i*1.257);
      p.restore();
      if(k>0){
        p.scale(k,k);
        if(j===1){
          for(let i=-2;i<=2;i++)dot(p,i*11,34,19-abs(i),42-6*abs(i),['#a04419','#bd5123','#ed9843','#d06a27','#9b4a26'][i+2],-i*.13);
          stroke(p,'M0 -6l5 -10','#7c632d',8);
        }else{
          shape(p,'M-3 0Q-9 50 -22 87Q-26 134 -2 132Q26 129 14 66L5 0Z',wash(p,0,139,'#4f7537','#a4a83a','#668135'),'#466236',2);
          stroke(p,'M0 14Q-16 89 -11 119M1 30Q-6 91 6 119','#c4c970',2.2);
        }
      }
    }
    p.restore();
  }
  if(fall>0){
    p.save();p.globalAlpha*=fall;
    p.translate(302,148+2*sin(t*.89));vineLeaf(p,0,0,1.52,-1.25,false);
    p.translate(42,10);katydid(p,t);p.restore();
  }
}

export function borderFlowers(p:Pen,t:number,bloom:number) {
  for(let i=0;i<31;i++) {
    const j=i%4,x=34+i*12+31*sin(i*37),y=507+43*seed(i);
    const h=54+117*seed(i+60),k=ease(.18*j,.45+.18*j,bloom);
    p.save();p.translate(x,y);p.rotate(.14*sin(i)+.065*cos(t*.91+i));
    stroke(p,'M0 0L0 '+(-h),'#60813b',3);
    leaf(p,0,-19,69,26,-.82,'#6b893d');leaf(p,0,-41,55,22,-2.5,'#4e7746');
    p.translate(0,-h);p.scale(k,k);
    const color=['#d76178','#e4888d','#b41832','#f4b239'][j];
    for(let m=0;m<11;m++){
      const a=m*2.4;
      dot(p,13*cos(a),12*sin(a),11,j===2?12:5.8,color,a);
      dot(p,9*cos(a),6*sin(a),6.9,2.9,'#fff3c380',a);
    }
    dot(p,0,0,6,6,'#efa035');p.restore();
  }
}

export function poultry(p:Pen,x:number,y:number,k:number,step:number,head:number,rooster:boolean,chick=false) {
  p.save();p.translate(x,y);p.scale(k,k);
  dot(p,0,1,63,6,'#5d4c3445');
  const ochre=chick?'#eec257':'#a35732', dark=chick?'#b9822c':'#413328';
  for(const s of [-1,1]){
    const u=s*(14+16*cos(step)),v=Math.min(0,13*s*sin(step));
    stroke(p,'M'+s*10+' -31L'+u+' '+v+'l13 -1m-13 1l10 5','#b87226',4.6);
  }
  p.translate(0,-2.3*abs(sin(step)));
  if(rooster){
    for(let i=0;i<6;i++) {
      stroke(p,'M-22 -46q-42 '+(-88-i*9)+' '+(-74+i*4)+' '+(-21-i*7),i%2?'#225355':'#35312c',12);
    }
  }
  shape(p,'M-69 -92Q-54 -57 -7 -73C28 -87 56 -58 38 -35Q-17 3 -69 -92Z',ochre,dark,2);
  shape(p,'M-56 -68Q3 -81 16 -56Q-1 -28 -56 -68Z',chick?'#ffe9a1':rooster?'#15504f':'#eeb872',dark,2);
  stroke(p,'M-21 -62L-43 -68M-14 -55L-32 -59',dark,1.8);
  p.translate(26,-51);p.rotate(2.16*head);
  shape(p,'M-22 -10Q-9 -29 6 -47L23 -49Q31 -18 10 13Z',rooster?'#d67d29':ochre);
  p.translate(15,-49);
  if(!chick) {
    for(let j=0;j<4;j++)dot(p,j*7-14,-12,6.6,9+4*sin(j),'#bb2e22',-.26);
    dot(p,10,13,5.3,12,'#b92f24');
  }
  dot(p,1,0,16,16,chick?'#ffdf79':rooster?'#d55029':'#db9061');
  dot(p,6,-3,3,3,'#2d2822');shape(p,'M16 -3L31 4L13 6Z','#d78a25',dark,1);
  p.restore();
}

export function mallard(p:Pen,x:number,y:number,k:number,dip:number,t:number,green:boolean) {
  p.save();p.translate(x,y);p.scale(k,k);
  ring(p,0,0,114,17,t*.53+x*.002,'#f5ffef');
  dot(p,0,7,72,8,'#005d714a');
  p.save();p.beginPath();p.rect(-108,-159,224,163);p.clip();p.rotate(.96*dip);
  shape(p,'M-72 -38Q-47 -22 -7 -37Q46 -49 52 -10Q23 31 -30 -5Z',green?'#ddd8c3':'#c38d63','#62442e',2);
  shape(p,'M-67 -32Q4 -52 20 -26Q7 -9 -21 -17Z',green?'#696257':'#816242');
  stroke(p,'M-32 -23L-13 -20','#344766',5);
  stroke(p,'M29 -14Q39 -31 36 -49',green?'#9b5c41':'#b78956',26);
  dot(p,39,-51,16,16,green?'#175548':'#87552f');
  dot(p,44,-54,2.6,2.6,'#fff6db');shape(p,'M52 -53L75 -43L52 -44Z','#d98827');
  p.restore();
  stroke(p,'M-49 5Q-20 3 32 6M12 10l43 1','#dcf5ec',2.7);
  if(dip>.36)ring(p,57,-1,49,16,t*.79+dip,'#fffde7');p.restore();
}
