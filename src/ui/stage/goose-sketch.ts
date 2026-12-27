/**
 * 《白鹅》院子里的动物。保留原图的粗墨边、白羽和橘脚。鹅的步幅由走过的距离决定，
 * 顾盼和低头另算，停在饭罐前时不会继续原地走。狗从篱边来，跑和吃饭用同一副四肢。
 */
import { dot, mix, shape, stroke, type Pen } from './scene-watercolor.ts';
const ink='#191b18', white='#fffdfa',orange='#d76729';
const {abs,sin,cos,PI}=Math;

function foot(p:Pen,x:number,y:number,raise:number) {
  const joint='M'+(x*.31)+' -53L'+(x*.67-5)+' '+(-27-raise*.48)+'L'+x+' '+y;
  stroke(p,joint,ink,5.8);
  stroke(p,joint,orange,2.05);
  p.save();p.translate(x,y);p.rotate(.65*raise/16);
  shape(p,'M-4 -1Q12 -6 18 -2L12 0L16 4Q4 1 -5 3Z',orange,ink,2.6);
  p.restore();
}

export function fowl(p:Pen,x:number,y:number,size:number,face:number,phase:number,walk:number,
  peck:number,look:number,call:number,t:number,duck=false) {
  p.save();p.translate(x,y);p.scale(face*size,size);
  dot(p,0,1,48,4,'#75614044');
  const gait=phase*PI, step=sin(gait)*walk;
  for(const side of [-1,1]) {
    const lift=Math.max(0,side*cos(gait))*walk*(duck?9:17);
    foot(p,(12+21*step)*side,-2-lift,lift);
    if(side<0) {
      shape(p,'M-13 -55L-32 -28L-15 -38L-10 -29L9 -53Z',white,ink,2.8);
    }
  }
  p.translate(0,-abs(step)*3+1.2*sin(t*2.56));
  p.rotate(.095*peck+.034*step);
  shape(p,'M-64 -80Q-43 -62 -16 -74Q15 -82 31 -69Q54 -69 40 -44Q14 -23 -25 -38L-48 -51L-36 -51Q-56 -62 -63 -65L-43 -62Z',duck?'#ca9c61':white,ink,4.1);
  shape(p,'M-64 -80Q-36 -69 -3 -76Q24 -79 29 -61Q22 -44 -14 -48L-35 -55L-15 -54Q-41 -61 -51 -64L-28 -60Q-42 -65 -64 -80Z',duck?'#957144':white,ink,3.3);
  stroke(p,'M-13 -67L-47 -72M-10 -62L-40 -65M-11 -57L-30 -59',ink,2.4);
  const high=duck?-88:-141-13*call-11*look+3*step;
  const u=mix(17+29*look+(duck?27:0),83,peck),v=mix(high,-38,peck);
  const neck='M26 -52C'+(15+46*peck)+' -70 '+(u+mix(31,-17,peck))+' '+(v+mix(55,-41,peck))+' '+u+' '+v;
  stroke(p,neck,ink,duck?23:22);
  stroke(p,neck,duck?'#586843':white,duck?16:15);
  p.save();p.translate(u,v);p.rotate(.88*peck-.26*call+.13*look);
  if(!duck)shape(p,'M4 -5Q1 -25 12 -20Q19 -14 13 -6Z','#df481a',ink,2.7);
  dot(p,0,-3,14,12.9,ink); dot(p,0,-3,11,10.3,duck?'#506746':white);
  if(!duck)stroke(p,'M-1 -1L0 7',white,9);
  dot(p,4,-6,3.1,3.6,ink);dot(p,5,-7,.9,.9,'#fff');
  const open=call*(.7+.3*cos(t*15));
  p.save();p.translate(9,-3);p.rotate(.39*open);
  shape(p,'M0 2L20 4Q12 9 0 7Z',orange,ink,2.2);p.restore();
  shape(p,'M9 -7Q13 -5 26 -3L30 1L10 2Z',duck?'#d69334':orange,ink,2.8);
  p.restore();p.restore();
}

export function hound(p:Pen,x:number,y:number,phase:number,stalk:number,bend:number) {
  p.save();p.translate(x,y);
  const fur='#c58a4c',run=sin(phase*PI)*(1-stalk);
  dot(p,0,1,54,5,'#76502c42');
  for(const side of [-1,1])for(const s of [-1,1]){
    const u=35*side-s*side*24*run,v=Math.min(0,8*s*run);
    const foot='M'+(32*side)+' -38L'+(u-6*side)+' '+(v-16)+'L'+u+' '+v+'l-6 0';
    stroke(p,foot,ink,10);stroke(p,foot,s>0?fur:'#8b5a32',5.5);
  }
  p.translate(0,-3*abs(run));
  stroke(p,'M37 -37Q76 -46 55 -70Q47 -79 47 -63',ink,13);
  stroke(p,'M37 -37Q76 -46 55 -70Q47 -79 47 -63',fur,8);
  shape(p,'M-41 -45Q-8 -63 25 -55Q53 -53 45 -32Q39 -21 24 -27Q5 -20 -15 -23Q-42 -18 -41 -45Z',fur,ink,3.5);
  p.save();p.translate(-34,-44);p.rotate(-.96*bend+.22*stalk);
  shape(p,'M11 7L-12 -19L-10 -32L-22 -27L-38 -33L-40 -15L-54 -8Q-50 4 -39 5L-30 4L-15 17',fur,ink,3.1);
  shape(p,'M-31 -25L-9 -34Q-17 -2 -31 -10Z','#744527',ink,2.2);
  dot(p,-37,-14,2.7,2.9,ink);
  dot(p,-52,-8,4,3.6,ink);p.restore();p.restore();
}
