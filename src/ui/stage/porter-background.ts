/**
 * 《挑山工》用一把滑杆给两个人计时。回马岭、五松亭各有一次同行，游人停下时石阶和扁担还在动。
 * 原书三页都没有插画。把台阶落在题名旁和段末空地，页中只带过远山、树梢与山壁。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { brush, dot, grain, mix, paperWash, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { softEdge } from './scene-edge.ts';
import { climber, stepAt, trail } from './porter-figures.ts';

type Art=Extract<LandscapeDesign,{renderer:'porter'}>['art'];

function terrace() {
  const p=layer(1040,470);
  const colour=['#c4bb9f','#cbc6ab','#c0b598','#cfc4a5'];
  for(let k=27;k>=0;k--){
    const a=stepAt(k,-1), b=stepAt(k,1), u=stepAt(k+1,-1), v=stepAt(k+1,1);
    shape(p,'M'+a+'L'+u+'L'+v+'L'+b+'Z',colour[k%4]);
    stroke(p,'M'+a+'L'+b,'#635b4b',4.6);
    stroke(p,'M'+stepAt(k+.18,-1)+'L'+stepAt(k+.18,1),'#ebe1c3',2.9);
    const t=seed(k+32)*1.34-.62;
    stroke(p,'M'+stepAt(k,t)+'L'+stepAt(k+.96,t+.015),'#796c537c',1.9);
    for(let j=0;j<11;j++){
      const q=k*45+j,[x,y]=stepAt(k+seed(q+1)*.6,seed(q)*1.99-1);
      dot(p,x,y,1+seed(q+2)*14,.8,'#55473442');
    }
  }
  for(const s of [-1,1]){
    shape(p,'M'+stepAt(27,s)+'L'+stepAt(0,s)+'L'+stepAt(0,1.15*s)+'L'+stepAt(27,1.15*s)+'Z','#908571','#675c51',2);
    stroke(p,'M'+stepAt(27,1.05*s)+'L'+stepAt(0,1.05*s),'#ded1b2',3);
    for(let i=26;i>=0;i-=4){
      const [x,y]=stepAt(i,1.08*s),h=45-i*.78;
      p.fillStyle=wash(p,y-h,y,'#cfbe98','#766f5f');p.fillRect(x-h*.23,y-h,h*.46,h);
      p.fillStyle='#666251';p.fillRect(x-h*.24,y-h*.88,h*.49,h*.1);
      p.fillStyle='#e3d0a6';p.fillRect(x-h*.28,y-h,h*.57,h*.1);
    }
  }
  return p.canvas;
}

function journey(a:Art,d:number) {
  // 最初先把“七八级、换肩”走清楚。第二段游人快走、停步。石壁和古松始终是比较的参照物。
  const e=(a:number,b:number)=>ease(a,b,d), turn=a.bend, start=a.compare;
  const release=e(start-.03,start+.027);
  let k=1+7.5*e(.071,turn)+7.5*e(turn+.012,.202)+3*e(.214,.263);
  let visitor=1,appear=0,rest=0;
  if(d>start-.03) {
    // 游人在第 11.7 级停下。挑山工保持匀速，走到这一高度时才从旁边经过。
    k=mix(k,1.4+10.3*(d-start)/(a.pass-start),release);
    visitor=1+10.7*e(start+.004,a.pause)+4.2*e(.44,.465);
    appear=e(start-.012,start+.015);
    rest=e(.343,a.pause)*(1-e(.425,.446));
  }
  const reset=e(.454,a.meet);
  if(reset>0){
    k=mix(k,1.6+1.5*e(a.meet,.526)+10.6*e(.526,.605)+8.8*e(a.setOff,a.pine),reset);
    visitor=mix(visitor,2+11*e(.519,a.rest)+8.4*e(a.setOff,.696),reset);
    rest=e(a.rest-.008,a.rest+.017)*(1-e(.61,a.setOff))+e(.696,.714)*(1-e(.74,.779));
  }
  // 说话时两人都停在古松下，回想时再同走一程。
  const recap=e(.816,.838);
  k=mix(k,1.2+18*e(.838,.928)+3*e(.928,.947),recap);
  visitor=mix(visitor,1+8.6*e(.838,a.explain)+5.2*e(.916,.94),recap);
  if(d>a.continueUp) k=mix(k,3.5+12*e(.955,1),e(a.continueUp,.961));
  const fade=Math.max(e(.241,.26)*(1-e(.26,.284)),e(.444,.464)*(1-e(.464,.483)),
    e(.812,.827)*(1-e(.827,.84)),e(.939,.956)*(1-e(.956,.966)));
  return {k,visitor,rest,opacity:1-fade,appear:appear*(1-e(.933,a.continueUp)),
    shirt:e(.451,.493)*(1-e(a.pine,a.vest))};
}

export function createPorterPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,page:number) {
  const c=brush(canvas), steps=terrace(),paper=paperWash(1414,'#e1ece7','#fffaf0','#fffdf4','#f3ebd7');
  const pane=softEdge(1040,460,[[0,0],[.13,.89],[.23,1],[.895,1],[1,0]],[[0,0],[.142,.93],[.21,1],[.79,1],[.945,.63],[1,0]]);
  const p=pane.pen, texture=grain(p);
  const edges=softEdge(720,858,[[0,0],[.26,1],[.88,1],[1,0]],
    [[0,.79],[.047,.53],[page===1?.15:.12,.055],[.69,.008],[.88,.06],[.96,.46],[1,.72]]);
  // 山石图在页侧逐渐淡出，不把图集底边印到注脚上方。
  const slab=softEdge(599,410,[[0,1],[.58,1],[1,0]],[[0,1],[.83,.96],[1,0]]);
  slab.pen.drawImage(ink,0,410,599,410,0,0,599,410);
  const stones=slab.finish();
  const tree=(p:Pen,x:number,y:number,w:number,h:number)=>p.drawImage(ink,600,410,600,410,x,y,w,h);
  const rock=(p:Pen,x:number,y:number,w:number,h:number)=>p.drawImage(ink,0,410,599,410,x,y,w,h);
  return (_time:number,t:number,d:number,manual:boolean,presence=1,foot=0,viewportTop=0)=>{
    c.drawImage(paper,0,0,1000,1414);
    if(!presence)return;
    const j=journey(a,d), pan=93*d-18*Math.sin(7*d);
    const e=edges.pen;
    e.clearRect(0,0,720,858);
    e.drawImage(ink,0,0,1200,408,-27-pan*.3,0,932,475);
    tree(e,472+pan*.36,189-pan,338,406); e.drawImage(stones,-309,313-64*d,442,427);
    e.save(); e.translate(700,577);e.scale(-1,1);e.drawImage(stones,-267,16-67*d,437,333);e.restore();
    c.globalAlpha=presence*.74;c.drawImage(edges.finish(),0,0,1000,1371);c.globalAlpha=1;
    // 道路、景物和脚印共用一次透视变换，两人绝不分别用两把比例尺。
    const close=(1-ease(.216,a.compare,d))*.26+ease(.94,1,d)*.3;
    const x=stepAt(j.k,trail(j.k,true))[0], offset=(520-x)*close*.87;
    p.drawImage(ink,0,0,1200,408,-65+offset*.18-42*d+Math.sin(t*.12)*3,-29,1281,486);
    p.save();p.translate(520+offset,326-34+2.91*j.k);p.scale(1+close,1+close);p.translate(-520,-326);
    rock(p,-438,9,793,488); rock(p,660,70,694,405);
    p.drawImage(steps,0,0);tree(p,608-pan*.29+.7*Math.sin(t*.68),-42,467,346);
    function trace(k:number,worker:boolean){
      const path=new Path2D();
      for(let i=1;i<k;i+=.11){const [x,y]=stepAt(i,trail(i,worker));path.lineTo(x,y)}
      const [x,y]=stepAt(k,trail(k,worker));path.lineTo(x,y);
      p.save();
      p.globalAlpha*=.78;
      if(!worker)p.setLineDash([7,6]);
      stroke(p,path,'#fff5dcdb',6);
      stroke(p,path,worker?'#984326':'#216880',3);
      p.restore();
    }
    p.globalAlpha=j.opacity;
    if(d<.454 || d>.818&&d<a.continueUp || manual) {
      trace(j.k,true); if(j.appear>.55)trace(j.visitor,false);
    }
    const traveller=()=>{if(!j.appear)return;p.save();p.globalAlpha*=j.appear;climber(p,j.visitor,false,0,j.rest);p.restore()};
    if(j.visitor>j.k)traveller();
    climber(p,j.k,true,j.shirt,0);
    if(j.visitor<=j.k)traveller();
    p.restore();
    p.fillStyle=texture;p.fillRect(0,0,1040,460);
    const art=pane.finish();
    const place=(x:number,y:number,w:number,h:number,f=1)=>{
      if(f<=0)return;
      c.globalAlpha=presence*f;
      c.drawImage(art,x,y,w,h);c.globalAlpha=1;
    };
    if(page===0){
      place(540,-13,509,277,1-foot);
      // “斜行向上”在横屏的第一行，画到页边会切去两只脚。把木凳、石阶和人一起收进注脚右侧。
      place(339,1165,452,142,foot);
    }else if(page===1){
      place(263,1194,464,151);
      // 横屏随读，页脚还在视口之外时，在书页左侧看山路，再交给横向全景。
      if(foot>0)place(-43,Math.max(120,viewportTop+213),208,143,foot);
    }else{
      place(131,1085,734,261);
      if(foot>0)place(836,Math.max(132,viewportTop+202),201,132,foot);
    }
  };
}
