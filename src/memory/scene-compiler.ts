/**
 * 制稿和按 Git 提交复核时只解析画笔源码，不执行讲稿仓代码。输出有界的绘图表达式与局部作用域。
 * 顶层工厂接收纸、图、分镜、页码和页高，返回逐帧绘制函数。路径只能指向同目录的具名画笔。
 */
import ts from 'typescript';
import { animationRenderers } from '../schema/scene-renderers.ts';
import { linkScore, type Animation, type Step } from '../schema/animation-score.ts';

// 内置笔触在播放器里合并到 brushes。制包仍按原模块核对导入，不能依赖工作区里碰巧同名的文件。
type Module = { name:string; exports:ReadonlySet<string> };
const brushModule = (names:string):Module => ({name:'brushes', exports:new Set(names.split(' '))});
const builtins = new Map([
  ['garden-art.ts',brushModule('ease layer figure')],
  ['scene-watercolor.ts',brushModule('seed mix brush wash dot shape stroke leaf crown paperWash grain ring cut liftPaper willow songbird')],
  ['first-nature.ts',brushModule('bloom softEdges carplet lily pearl ripple dragonfly reeds')],
]);

const id = (name:string):Step => ['$', name];
const unsupported = (n:ts.Node):never => {
  throw Error('动景不支持 ' + ts.SyntaxKind[n.kind] + ' ' + n.getText().slice(0,90));
};
function pattern(n:ts.BindingName):Step {
  if (ts.isIdentifier(n)) return n.text;
  const object = ts.isObjectBindingPattern(n);
  return [object?'fields':'items',...n.elements.map(e=>{
    if(ts.isOmittedExpression(e)) return null;
    if(e.dotDotDotToken) return unsupported(e);
    return [e.propertyName?.getText() ?? (object?e.name.getText():null),pattern(e.name),e.initializer?step(e.initializer):['void']];
  })];
}
function group(list:ts.NodeArray<ts.Statement>):Step {
  const steps = list.filter(n=>!ts.isTypeAliasDeclaration(n) && !ts.isInterfaceDeclaration(n)
    && !ts.isImportDeclaration(n) && !ts.isEmptyStatement(n));
  return ['block',...steps.map(step)];
}
function binds(n:ts.VariableDeclarationList):Step {
  return ['bind',...n.declarations.map(d=>[pattern(d.name),d.initializer?step(d.initializer):['void']])];
}
function fn(n:ts.FunctionDeclaration|ts.ArrowFunction|ts.MethodDeclaration):Step {
  if (!n.body || n.asteriskToken || n.modifiers?.some(m=>m.kind===ts.SyntaxKind.AsyncKeyword)) return unsupported(n);
  return ['fn',n.parameters.map(p=>[pattern(p.name),p.initializer?step(p.initializer):['void'],!!p.dotDotDotToken]),
    ts.isBlock(n.body)?group(n.body.statements):['return',step(n.body)]];
}
function step(n:ts.Node):Step {
  if (ts.isBlock(n)) return group(n.statements);
  if (ts.isIdentifier(n)) return id(n.text);
  if (ts.isNumericLiteral(n)) return Number(n.text);
  if (ts.isStringLiteralLike(n)) return n.text;
  if (ts.isVariableStatement(n)) return binds(n.declarationList);
  if (ts.isVariableDeclarationList(n)) return binds(n);
  if (ts.isExpressionStatement(n)) return ['do',step(n.expression)];
  if (ts.isReturnStatement(n)) return ['return', n.expression?step(n.expression):['void']];
  if (ts.isIfStatement(n)) return ['if',step(n.expression),step(n.thenStatement),n.elseStatement?step(n.elseStatement):['block']];
  if (ts.isForStatement(n) && n.initializer && n.condition && n.incrementor)
    return ['loop',step(n.initializer),step(n.condition),step(n.incrementor),step(n.statement)];
  if (ts.isWhileStatement(n)) return ['loop',['block'],step(n.expression),['void'],step(n.statement)];
  if (ts.isForOfStatement(n) && ts.isVariableDeclarationList(n.initializer))
    return ['each',pattern(n.initializer.declarations[0].name),step(n.expression),step(n.statement)];
  if (ts.isContinueStatement(n)||ts.isBreakStatement(n)) return [ts.isBreakStatement(n)?'break':'continue'];
  if (ts.isThrowStatement(n) && ts.isNewExpression(n.expression) && n.expression.expression.getText()==='Error') return ['fail'];
  if (ts.isFunctionDeclaration(n) && n.name) return ['def',n.name.text,fn(n)];
  if (ts.isArrowFunction(n)) return fn(n);
  if (ts.isParenthesizedExpression(n)||ts.isNonNullExpression(n)||ts.isAsExpression(n)) return step(n.expression);
  if (ts.isConditionalExpression(n)) return ['?',step(n.condition),step(n.whenTrue),step(n.whenFalse)];
  if (ts.isBinaryExpression(n)) return [n.operatorToken.getText(),step(n.left),step(n.right)];
  if (ts.isPrefixUnaryExpression(n)||ts.isPostfixUnaryExpression(n))
    return [(ts.isPostfixUnaryExpression(n)?'post':'pre')+ts.tokenToString(n.operator),step(n.operand)];
  if (ts.isPropertyAccessExpression(n) && n.expression.getText()==='globalThis' && ['innerWidth','innerHeight'].includes(n.name.text))
    return ['.',id('viewport'),n.name.text];
  if (ts.isPropertyAccessExpression(n)) return [n.questionDotToken?'?.':'.',step(n.expression),n.name.text];
  if (ts.isElementAccessExpression(n)) return ['index',step(n.expression),step(n.argumentExpression)];
  if (ts.isCallExpression(n)) {
    const e=n.expression, args=n.arguments.map(step);
    if (ts.isPropertyAccessExpression(e)) return [e.questionDotToken?'maybeMethod':'method',step(e.expression),e.name.text,...args];
    return [n.questionDotToken?'maybeCall':'call',step(e),...args];
  }
  if (ts.isNewExpression(n)&&ts.isIdentifier(n.expression)) return ['new',n.expression.text,...(n.arguments??[]).map(step)];
  if (ts.isArrayLiteralExpression(n)) return ['array',...n.elements.map(step)];
  if (ts.isSpreadElement(n)) return ['spread',step(n.expression)];
  if (ts.isObjectLiteralExpression(n)) return ['object',...n.properties.map(p=>{
    if(!p.name || !ts.isIdentifier(p.name)) return unsupported(p);
    return [p.name.text,ts.isShorthandPropertyAssignment(p)?id(p.name.text):ts.isPropertyAssignment(p)?
      step(p.initializer):ts.isMethodDeclaration(p)?fn(p):unsupported(p)];
  })];
  if(ts.isTemplateExpression(n)) return ['text',n.head.text,...n.templateSpans.flatMap(s=>[step(s.expression),s.literal.text])];
  switch(n.kind){
    case ts.SyntaxKind.TrueKeyword:return true;
    case ts.SyntaxKind.FalseKeyword:return false;
    case ts.SyntaxKind.NullKeyword:return null;
    default:return unsupported(n);
  }
}

export function compileAnimation(kind:string, read:(file:string)=>string):Animation {
  if (!Object.hasOwn(animationRenderers,kind)) throw Error('未登记的编排');
  const modules = new Map<string,Module|null>(), defs:Step[]=[];
  let bytes=0;
  function load(file:string,main=false):Module {
    const prev=modules.get(file);
    if (prev) return prev;
    if (prev===null || modules.size>=24 || !/^[a-z][a-z0-9-]*\.ts$/.test(file)) throw Error('非法或循环画笔引用 '+file);
    modules.set(file,null);
    // 注释和类型不进入指令预算，必须在解析前限制原文。同篇的共享依赖只计一次。
    const source=read(file), size=Buffer.byteLength(source);
    if (size>128*1024 || (bytes+=size)>256*1024) throw Error(file+' 动景源码过大');
    const tree=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TS);
    const errors=(tree as ts.SourceFile & {parseDiagnostics:ts.Diagnostic[]}).parseDiagnostics;
    if(errors.length) throw Error(file+' 编排语法错误 '+errors[0].messageText);
    const imports:Step[]=[], exported=new Set<string>();
    const expected='create'+kind[0].toUpperCase()+kind.slice(1)+'Painter';
    let entry:string|undefined;
    function expose(name:string, callable:boolean) {
      if (exported.has(name)) throw Error(file+' 重复导出 '+name);
      exported.add(name);
      // LotusPond 等复合词沿用原来的大小写，入口必须唯一且是函数。
      if (main && name.toLowerCase()===expected.toLowerCase()) {
        if (!callable || entry) throw Error(file+' 需要唯一的绘图入口函数 '+expected);
        entry=name;
      }
    }
    for (const n of tree.statements) {
      if (ts.isImportDeclaration(n)) {
        const c=n.importClause;
        if (c?.isTypeOnly) continue;
        if (!c?.namedBindings || c.name || !ts.isNamedImports(c.namedBindings) ||
            !ts.isStringLiteral(n.moduleSpecifier)||!n.moduleSpecifier.text.startsWith('./')) unsupported(n);
        else {
          const path=n.moduleSpecifier.text.slice(2);
          const names=c.namedBindings.elements.filter(e=>!e.isTypeOnly);
          if (!names.length) continue;
          const from=builtins.get(path)??load(path);
          for (const e of names) {
            const key=e.propertyName?.text??e.name.text;
            if (!from.exports.has(key)) throw Error(file+' 引用的 '+path+' 未导出 '+key);
            imports.push([e.name.text,['.',id(from.name),key]]);
          }
        }
      }
      if (ts.canHaveModifiers(n)&&ts.getModifiers(n)?.some(m=>m.kind===ts.SyntaxKind.ExportKeyword)) {
        if (ts.getModifiers(n)?.some(m=>m.kind===ts.SyntaxKind.DefaultKeyword)) unsupported(n);
        if (ts.isFunctionDeclaration(n)&&n.name) expose(n.name.text,!!n.body);
        if (ts.isVariableStatement(n)) for(const d of n.declarationList.declarations) {
          if (!ts.isIdentifier(d.name) || !d.initializer) unsupported(d);
          else expose(d.name.text,ts.isArrowFunction(d.initializer));
        }
      }
    }
    if(main&&!entry) throw Error(file+' 缺少绘图入口 '+expected);
    const name='_module'+defs.length;
    const body=group(tree.statements) as Step[];
    const result:Step=entry?id(entry):['object',...Array.from(exported,k=>[k,id(k)])];
    const block:Step=['block',['bind',...imports],...body.slice(1),['return',result]];
    defs.push(['bind',[name,['call',['fn',[],block]]]]);
    const module={name,exports:exported};
    modules.set(file,module);
    return module;
  }
  const entry=load(kind+'-background.ts',true).name;
  const data:Animation={v:3,renderer:kind as Animation['renderer'],speed:1,score:['block',...defs,['return',id(entry)]]};
  linkScore(data,kind);
  return data;
}
