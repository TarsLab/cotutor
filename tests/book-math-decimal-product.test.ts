/** 用独立的十进制整数分母和原题逐格核对小数乘法，尤其是原有零、前补零和进位。 */
import assert from 'node:assert/strict';
import { decimalProductProblem, decimalProductTool } from '../src/schema/legacy-math/decimal-product-source.ts';
import { decimalWork, multiplyDecimals, partialProducts, type DecimalProduct } from '../src/schema/legacy-math/decimal-product.ts';
import { mathDrawing, type MathBlank } from '../src/schema/legacy-math/model.ts';

function check(a: string, b: string, expected: string[], extra: Partial<DecimalProduct> = {}) {
  const t = decimalProductTool.parse({kind:'decimalProduct',mode:'算积',a,b,...extra});
  const w = decimalWork(t), keys = expected.map(v => [v]);
  const fields: MathBlank[] = w.fields.map(({label,choices,type}) => choices ?
    {kind:'choice',label,choices} : type === '数字' ? {kind:'digits',label} :
      {kind:'decimalKeys',label,mode:type === '数' ? '等值':'原样'});
  assert.deepEqual(w.fields.map(f=>f.value),expected);
  assert.equal(decimalProductProblem(t,fields,w.demo,keys),undefined);
  assert.ok(decimalProductProblem(t,fields,['其他式子'],keys));
  for(let i=0;i<keys.length;i++){
    assert.ok(decimalProductProblem(t,fields,w.demo,keys.map((k,j)=>i===j?['0'+k[0]]:k)));
  }
  const {frames}=mathDrawing({tool:t,prompt:'试一试',lines:w.demo.length,blanks:fields});
  const n=t.mode==='点位'?0:1+(w.partials.length>1?w.partials.length:0);
  assert.equal(frames.length,4+n+Number(t.precision!==undefined||t.mode==='验算'));
  return w;
}
check('9.5','3',['28.5']);
assert.equal(check('0.72','60',['43.2']).fixed,'43.20');
check('0.56','0.04',['4','0.0224'],{count:true});
check('1.92','0.9',['100','10','1000','1.728','1.728'],{mode:'变倍',repeat:true});
check('2.79','0.32',['558','8370','0.8928','0.8928'],{work:true,repeat:true});
check('0.46','300',['138.00'],{mode:'点位'});
check('4.6','3',['13.8'],{mode:'点位'});
check('0.37','0.94',['需要移动','0.3478'],{mode:'辨析',printed:'3.478'});
check('1.56','0.9',['位置合适','1.404'],{mode:'辨析',printed:'1.404'});
check('0.049','45',['2.205','2.2'],{precision:1});
check('0.049','45',['2.205','2.21'],{precision:2});
check('0.58','0.08',['0.0464','0.0464'],{mode:'验算'});
check('3.04','21',['63.84','64'],{precision:0});
check('1.05','4',['4.2','4.20'],{precision:2});
check('9.99','1',['9.99','10.0'],{precision:1});
check('1.23','0',[],{mode:'讲解'});
const raw={kind:'decimalProduct',a:'0.36',b:'25',mode:'算积'};
for(const patch of [{b:'3.4.5'},{a:'01.7'},{mode:'点位',b:'0.01'},{mode:'验算',repeat:true},
  {printed:'9.00'},{mode:'辨析',printed:'0.09'},{mode:'辨析',printed:'0..2'},{precision:4},{b:'0',work:true}]){
  assert.ok(!decimalProductTool.safeParse({...raw,...patch}).success);
}
for(let i=0;i<231;i++)for(let j=0;j<145;j+=3){
  const left=Math.floor(i/100)+'.'+String(i%100).padStart(2,'0');
  const right=Math.floor(j/10)+'.'+String(j%10);
  const w=multiplyDecimals(left,right);
  assert.equal(w.fixed,Math.floor((i*j)/1000)+'.'+String((i*j)%1000).padStart(3,'0'));
  assert.equal(partialProducts(w.x.n,w.y.n).reduce((n,p)=>n+Number(p.value),0),i*j);
  assert.equal(multiplyDecimals(right,left).result,w.result);
}
console.log('小数乘法的位值、缩放、部分积、化简、取近似数和验算通过');
