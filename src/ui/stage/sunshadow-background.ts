/**
 * 《影子》以原画里背朝读者的小朋友为参照。视线与他同向，影子分别从两只鞋底起，
 * 随光线投到地面。上、下两处空地之间只走两节诗中间的通道，文字仍可点读。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { brush, cut, dot, grain, liftPaper, paperWash, seed, stroke, type Pen } from './scene-watercolor.ts';
import { bloom } from './first-nature.ts';

type Art=Extract<LandscapeDesign,{renderer:'sunshadow'}>['art'];
const { sin, cos, PI }=Math;

export function shadowOnPath(a:Art,d:number){
  const across=ease(a.follow,a.left,d);
  const angle=-.73+PI*ease(a.front+.027,a.back,d)
    +PI*.5*ease(a.follow,a.left,d)-PI*ease(a.left+.022,a.right,d);
  const side=sin(angle),depth=-cos(angle);
  const size=1-.65*sin(PI*across);
  const reach=145+27*ease(a.back,a.follow,d)+15*sin(angle*2);
  return { across, size, side, depth, dx:side*reach, dy:depth*reach*.59 };
}

function court(p:Pen,x:number,y:number,cool:boolean,u:number,t:number){
  p.save();p.translate(x,y);p.scale(1,.65);
  bloom(p,0,0,268,308,cool?'#bacfce':'#ecd2a2');
  for(let j=0;j<24;j++){
    const a=j*2.39;
    dot(p,(183+31*seed(j))*cos(a)-13*u,183*sin(a),6+26*seed(j+5),8,cool?'#2474760f':'#b8823a15',a);
  }
  p.rotate(-.31);
  for(let j=0;j<4;j++){
    const h=-176+83*j+22*u;
    stroke(p,'M-116 '+h+'h211v78h-210Z','#fffdf6ac',3);
    if(j%2)stroke(p,'M-12 '+h+'v78','#fffdf6a1',3);
  }
  for(let j=0;j<9;j++)dot(p,155*cos(j*1.12),195*sin(2*j)+5*sin(t+j),6,2.7,'#69885b69',j+t*.2);
  p.restore();
}

export function createSunshadowPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,_i:number){
  const p=brush(canvas),paper=paperWash(1414,'#fffefa','#fffefc','#fdfefe');
  const texture=grain(p);
  const boy=cut(ink,0,0,247,268,
    'M176 194L188 181L191 165Q191 155 197 148Q184 129 193 121Q204 106 222 120Q235 129 221 152L229 162L239 187L235 204L230 202L234 219L240 254L226 264L218 261L213 224L207 248L208 265L194 264L190 256L194 232L188 213L199 192L200 186L182 201Z');
  const shade=layer(247,268);shade.drawImage(boy,0,0);
  shade.globalCompositeOperation='source-in';shade.fillStyle='#343646';shade.fillRect(0,0,247,268);
  const games=liftPaper(cut(ink,0,0,179,224,'M27 147L56 119L71 99L60 85L70 67L109 50L127 68L139 48L176 49L178 68L171 79L163 76L157 82L174 120L167 124L160 113L162 139L152 168L134 184L129 171L125 153L112 165L105 197L101 207L89 205L86 196L84 152L78 150L84 118L69 134L52 134L39 149Z'),184);
  const skates=liftPaper(cut(ink,0,363,327,270,'M86 131L116 129L137 120L145 100L178 94L186 116L180 144L198 126L198 116L218 94L228 79L247 68L261 85L259 108L281 143L285 176L272 179L259 142L257 174L241 200L232 200L244 238L218 226L202 186L176 218L157 217L163 193L147 213L143 225L133 261L111 256L122 216L118 191L134 154L135 142L87 140Z'),183);
  return (_time:number,t:number,d:number)=>{
    const {across,size,side,depth,dx,dy}=shadowOnPath(a,d);
    p.drawImage(paper,0,0,1000,1414);
    court(p,229,472,false,across,t);
    court(p,742,992,true,across,t);
    p.save();
    p.globalAlpha=.52+.47*across;
    p.drawImage(games,2-33*across,214,167,211);
    p.globalAlpha=.96-.46*across;
    p.drawImage(skates,672+38*across,640-71*across,329-67*across,275-56*across);p.restore();
    const go=ease(a.back,a.follow,d),home=ease(a.right,a.rest,d);
    const x=261+467*ease(.15,.85,across)-32*go-41*home;
    const y=524-51*go+229*ease(0,.28,across)+348*ease(.72,1,across)-63*home;
    const lightX=x-156*side*size,lightY=y-size*(268+74*depth);
    p.save();p.globalAlpha=1-ease(.05,.23,across)+ease(.78,.96,across);
    bloom(p,lightX,lightY,81,78,'#ffd993');
    dot(p,lightX,lightY,30,30,'#ffbc5d');dot(p,lightX-5,lightY-5,23,22,'#ffdb78');
    for(let j=0;j<10;j++){
      const ang=.63*j+.04*sin(t);
      p.save();p.translate(lightX,lightY);p.rotate(ang);
      stroke(p,'M38 0L50 0','#f1b73dc9',3);p.restore();
    }
    p.restore();
    p.save();p.translate(x,y);p.scale(size,size);
    // 直立的人影平行投影到地面。保持鞋底不动，头顶落在光线的反方向。
    p.save();p.globalAlpha=.52;
    p.transform(-depth,side*.59,-dx/142,-dy/142,0,0);
    p.drawImage(shade.canvas,-210,-258);p.restore();
    dot(p,0,1,31,7,'#41414f50');
    p.rotate(.016*sin(t*1.5)+.033*sin(13*go+15*home+31*across));
    p.drawImage(boy,-210,-258);p.restore();
    p.save();p.globalAlpha=.44;p.fillStyle=texture;p.fillRect(0,0,1000,1414);p.restore();
  };
}
