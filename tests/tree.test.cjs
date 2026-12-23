"use strict";
const {test}=require("node:test");
const a=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),{spawnSync}=require("node:child_process");
const tree=require("../src/tree.js"),model=require("../src/model.js");
const {review,parse,stringify,apply,parts,same,kind,DataError,limits}=tree;
const {demo,rows,pair,counts,output}=model;
const root=path.resolve(__dirname,"..");
const read=p=>fs.readFileSync(path.join(root,p),"utf8").replace(/\r\n/g,"\n");
function invalid(input,code){
  a.throws(()=>parse(input),e=>e instanceof DataError&&e.code===code);
}
function command(args,input){
  return spawnSync(process.execPath,["tools/cli.cjs",...args],{cwd:root,encoding:"utf8",input});
}
const examples=["examples/before.json","examples/after.json"];
test("the built-in sample is identical to both editable fixtures",()=>{
  a.equal(read(examples[0]),demo.left);a.equal(read(examples[1]),demo.right);
});
test("sample produces all four operation types and one matched array",()=>{
  const r=review(demo.left,demo.right,"id");
  a.deepEqual(counts(r),{all:8,remove:2,add:2,move:1,replace:3});a.equal(r.matched,1);
  a.equal(r.changes[2].identity,"T02");a.deepEqual(pair(r.changes[2]),["/shows/1","/shows/0"]);
});
test("fine-grained edits follow moves, not the original indices",()=>{
  const r=review(demo.left,demo.right,"id");
  a.equal(r.changes[3].path,"/shows/0/at");
  a.deepEqual(pair(r.changes[3]),['"19:15"','"18:45"']);
  a.deepEqual(r.forward[2],{op:"move",path:"/shows/0",from:"/shows/1"});
});
test("sample query is case-insensitive, includes move origins, leaves both patches intact",()=>{
  const r=review(demo.left,demo.right,"id");
  const original=stringify([r.forward,r.reverse]);
  a.deepEqual(rows(r,"all","SHOWS/1"),[2,4]);a.deepEqual(rows(r,"replace"),[0,3,4]);a.deepEqual(rows(r,"move","/1"),[2]);
  a.equal(original,stringify([r.forward,r.reverse]));
});
test("numbers wider than double, fractional spelling, signed zero, huge exponents round trip",()=>{
  const raw="[18446744073709551615,1.000,-0,3.141592653589793238462643383279,1e-9999,1E+400]";
  const n=parse(raw);a.equal(stringify(n),raw);
  a.ok(n.every(v=>kind(v)==="number"));a.equal(stringify(parse(stringify(n,true))),raw);
  a.equal(stringify(review("null",raw).forward),'[{"op":"replace","path":"","value":'+raw+"}]");
});
test("numerically equal but differently written tokens count as changes",()=>{
  a.equal(review("[0,1.0,2E1]","[-0,1,20]").changes.length,3);a.equal(same(1,2),false);
});
test("string escapes compare by meaning, not spelling",()=>{
  a.equal(review('"\\u0061\\uD83C\\uDF0A"','"a🌊"').changes.length,0);
  a.equal(stringify(parse('"\\ud800"')),'"\\ud800"');
});
test("objects ignore source order, arrays preserve it",()=>{
  a.equal(review('{"x":0,"a":{}}','  { "a" : {}, "x":0 } ').changes.length,0);
  a.equal(review("[1,2]","[2,1]").changes.length,2);
});
test("the parser accepts JSON whitespace and a single initial BOM only",()=>{
  a.equal(stringify(parse("\uFEFF [\r\nfalse,\ttrue,null ]")),"[false,true,null]");
  invalid("\uFEFF\uFEFF{}","value");invalid("\u00a0{}","value");
});
test("duplicate keys are refused, including escape aliases and empty keys",()=>{
  for(const s of ['{"a":0,"a":1}','{"":1,"":2}','{"q":[{"id":2,"\\u0069d":2}]}'])invalid(s,"duplicate");
});
test("error locations handle CRLF, CR and LF without echoing private input",()=>{
  for(const sep of ["\r","\r\n","\n"]){
    a.throws(()=>review('{"x":0}','{"private": 1,'+sep+' "private": 2}'),
      e=>e.line===2&&e.column===2&&e.side==="right"&&!e.message.includes("private"));
  }
  a.throws(()=>review("!","!"),e=>e.side==="left");
});
test("reject non-JSON number grammar and extra data",()=>{
  for(const s of ["01","-01","1e","-","1.","1E+","NaN","+1",".1","Infinity","0x20","{} 0","0 false"])a.throws(()=>parse(s),DataError);
});
test("reject invalid strings and control characters",()=>{
  for(const s of ['"hello','"a\\b\\uQ234"','"\\x80"','"\n"','"a\0b"','"\t"'])invalid(s,"string");
});
test("reject comments, trailing commas, missing keys and broken delimiters",()=>{
  for(const s of ["[1,]","{a:1}",'{"x":1,}',"/* */0","true //","{","[{} {}]",'{"id" 2}',""])a.throws(()=>parse(s),DataError);
});
test("input limits bound depth, length, nodes and keys",()=>{
  const nest=n=>"[".repeat(n)+"0"+"]".repeat(n);
  a.equal(stringify(parse(nest(limits.depth))),nest(limits.depth));
  invalid(nest(limits.depth+1),"size");
  invalid(" ".repeat(limits.chars+1),"size");
  invalid("["+"0,".repeat(limits.nodes-1)+"0]","size");
  invalid('{"'+"x".repeat(limits.key+1)+'":0}',"size");
  a.throws(()=>review("0","0","k".repeat(limits.key+1)),DataError);
});
test("operation and pointer budgets stop oversized reviews",()=>{
  a.throws(()=>review("[]",JSON.stringify(Array(limits.operations+1).fill(1))),e=>e.code==="size");
  const big="z".repeat(2000);
  a.throws(()=>review(JSON.stringify({[big]:[]}),JSON.stringify({[big]:Array(2050).fill(1)})),e=>e.code==="size");
});
test("all JSON root kinds can replace each other",()=>{
  for(const before of ["null","true","0",'"x"',"[]","{}"])for(const after of ["null","false","1",'"y"',"[]","{}"]){
    const r=review(before,after);
    a.ok(same(apply(parse(before),r.forward),parse(after)));
    if(kind(parse(before))!==kind(parse(after)))a.equal(r.forward[0].path,"");
  }
});
test("null, false, zero, an empty string, and an absent value stay distinct",()=>{
  const r=review('{"a":null,"b":false,"c":0,"d":""}',"{}");
  a.deepEqual(r.changes.map(c=>pair(c)[0]),["null","false","0",'""']);
  a.ok(r.changes.every(c=>pair(c)[1]==="—"));
});
test("pointer escaping is reversible, including slash, tilde, empty and Unicode",()=>{
  for(const key of ["/","~","~1","~01","a/b~/c","","🌇","\r","\u0000"])a.deepEqual(parts("/"+tree.escapePath(key)),[key]);
  a.deepEqual(parts(""),[]);a.deepEqual(parts("//"),["",""]);
  const r=review('{"":{"a/b~":{}}}','{"":{"a/b~":1}}');
  a.equal(r.forward[0].path,"//a~1b~0");
});
test("reject malformed pointers",()=>{
  for(const p of [undefined,3,"x","/~","/~99","/~x","x/0"])a.throws(()=>parts(p));
});
test("prototype-like strings are data keys and dictionaries have no prototype",()=>{
  const raw='{"__proto__":{"sample":1},"constructor":false,"toString":"ordinary"}';
  const after=apply(parse("{}"),review("{}",raw).forward);
  a.equal(Object.getPrototypeOf(after),null);a.equal(Object.getPrototypeOf(after.__proto__),null);
  a.equal(stringify(after),raw);a.equal(Object.hasOwn({},"sample"),false);
});
test("removing tails goes backwards; reverse appends in original order",()=>{
  const r=review("[1,2,3,4]","[1]");
  a.deepEqual(r.forward.map(o=>o.path),["/3","/2","/1"]);
  a.deepEqual(r.reverse.map(o=>o.path),["/1","/2","/3"]);
});
test("aligned additions do not spuriously move later records",()=>{
  const r=review('[{"k":1},{"k":2}]','[{"k":0},{"k":1},{"k":2}]',"k");
  a.equal(r.changes.length,1);a.equal(r.forward[0].op,"add");a.equal(r.forward[0].path,"/0");
});
test("typed IDs stay distinct, including equal-looking number tokens",()=>{
  const r=review('[{"key":"1"},{"key":1},{"key":1.0}]','[{"key":1.0},{"key":"1"},{"key":1}]',"key");
  a.equal(r.changes.length,1);a.equal(r.matched,1);a.equal(stringify(r.changes[0].identity),"1.0");
});
test("nested arrays can align independently after their parent moves",()=>{
  const b='[{"id":"a","x":[]},{"id":"b","x":[{"id":1},{"id":2}]}]';
  const c='[{"id":"b","x":[{"id":2},{"id":1}]},{"id":"a","x":[]}]';
  const r=review(b,c,"id");a.equal(r.matched,2);a.deepEqual(r.forward.map(o=>o.path),["/0","/0/x/0"]);
});
test("missing, null, repeated and non-scalar identity values fall back explicitly",()=>{
  for(const b of ['[{}]','[{"id":null}]','[{"id":false}]','[{"id":[]}]','[{"id":{}}]','[{"id":1},{"id":1}]','[0,{"id":1}]']){
    const r=review(b,'[{"id":1}]',"id");
    a.deepEqual(r.fallbacks,[{path:"",why:"key"}]);a.equal(r.matched,0);
  }
  a.equal(review("[1,2]","[3,4]","id").fallbacks.length,0);
});
test("arrays bigger than the alignment budget use a linear pass",()=>{
  const sample=JSON.stringify(Array.from({length:limits.array+1},(_,id)=>({id})));
  a.deepEqual(review(sample,sample,"id").fallbacks,[{path:"",why:"length"}]);
});
test("a move source span references the original, not a transient index",()=>{
  const b='\uFEFF [ {"id":0}, {"id":1}, {"id":2, "v": -1e20} ]';
  const c='[ {"id":2,"v":17}, {"id":1} ]';
  const r=review(b,c,"id",true),[removed,moved,edited]=r.changes;
  a.equal(b.slice(...removed.ranges.left),'{"id":0}');a.equal(removed.ranges.right,undefined);
  a.equal(moved.from,"/1");a.equal(b.slice(...moved.ranges.left),'{"id":2, "v": -1e20}');
  a.equal(c.slice(...moved.ranges.right),'{"id":2,"v":17}');
  a.equal(b.slice(...edited.ranges.left),"-1e20");a.equal(c.slice(...edited.ranges.right),"17");
  a.equal(stringify(r.forward),stringify(review(b,c,"id").forward));
});
test("source ranges cover root replacements and deeply addressable keys",()=>{
  const r=review("  true ", "\n[0] ","",true);a.deepEqual(r.changes[0].ranges,{left:[2,6],right:[1,4]});
  const after='{"__proto__":[{"":true}]}';
  a.equal(after.slice(...review('{"__proto__":[{}]}',after,"",true).changes[0].ranges.right),"true");
});
test("patch application never shares mutable subtrees with inputs or payloads",()=>{
  const input=parse('{"keep":{"a":1}}'),ops=parse('[{"op":"add","path":"/b","value":[{}]}]');
  const r=apply(input,ops);r.keep.a=false;r.b[0].x=0;
  a.equal(stringify(input),'{"keep":{"a":1}}');a.equal(stringify(ops[0].value),"[{}]");
});
test("self-produced forward and reverse files can be parsed and replayed",()=>{
  const r=review(demo.left,demo.right,"id");
  const a1=parse(demo.left),a2=parse(demo.right);
  a.ok(same(apply(a1,parse(output(r,"forward"))),a2));a.ok(same(apply(a2,parse(output(r,"reverse"))),a1));
});
test("invalid array positions, missing data and cross-array moves are not interpreted",()=>{
  for(const item of [{op:"remove",path:"/0/01"},{op:"add",path:"/1/1",value:true},{op:"move",from:"/0/0",path:"/1/0"},
    {op:"replace",path:"/0/0"},{op:"remove",path:""},{op:"copy",path:"/1/0"},{op:"remove",path:"/0/length"},
    {op:"remove",path:"/0/-"},{op:"move",path:"/0/0"},{op:"replace",path:"/3/0",value:null},null])
    a.throws(()=>apply(parse("[[1],[]]"),[item]));
  a.throws(()=>apply(parse('{"k":1}'),[{op:"add",path:"/k",value:0}]));
});
test("HTML reports escape markup and show fallback explanations",()=>{
  const r=review('{"<a>":[{}]}','{"<a>":[{"x":"</code><b>hello</b>"}]}',"<x>");
  const html=output(r,"html","<x>","zh");a.ok(!html.includes("<b>hello"));a.match(html,/&lt;b&gt;hello/);
  a.match(html,/&lt;x&gt;/);a.match(html,/缺少唯一/);a.match(html,/&lt;a&gt;/);a.ok(!html.includes("<script"));
});
test("an empty change report remains a complete HTML document",()=>{
  const html=output(review("true","true"),"html");a.match(html,/No differences/);a.match(html,/<\/html>/);
  a.throws(()=>output(review("true","true"),"zip"));
});
// A second, intentionally different replay implementation uses plain JS values.
// Random inputs are restricted to exact small integers for this independent oracle.
function replay(source,operations){
  let doc=structuredClone(source);
  const split=p=>p.slice(1).split("/").map(s=>s.replace(/~[01]/g,t=>t==="~1"?"/":"~"));
  const at=p=>{const route=split(p),k=route.pop();return [route.reduce((v,s)=>v[s],doc),k]};
  function take(p){
    const [parent,key]=at(p);
    if(Array.isArray(parent))return parent.splice(+key,1)[0];
    const value=parent[key];delete parent[key];return value;
  }
  for(const {op,path,from,value} of operations){
    if(path===""){doc=structuredClone(value);continue}
    if(op==="remove"){take(path);continue}
    const data=op==="move"?take(from):structuredClone(value);
    const [parent,k]=at(path);
    if(op!=="replace"&&Array.isArray(parent))parent.splice(+k,0,data);
    else parent[k]=data;
  }
  return doc;
}
function oracle(b,c){
  const left=JSON.stringify(b),right=JSON.stringify(c),r=review(left,right,"id",true);
  a.deepEqual(replay(b,JSON.parse(output(r,"forward"))),c);a.deepEqual(replay(c,JSON.parse(output(r,"reverse"))),b);
  for(const change of r.changes)for(const [side,source] of [["left",left],["right",right]]){
    const span=change.ranges[side];
    if(!span){a.equal(change[side],undefined);continue}
    const v=parse(source.slice(...span));
    a.ok(change.op==="move"?same(v.id,change.identity):same(v,change[side]));
  }
}
function random(seed){
  return n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed/4294967296*n)};
}
test("1,200 seeded edits: inserts, drops, nested moves and stable-key value changes",()=>{
  const rnd=random(7531);
  function list(deep){
    const keys=Array.from({length:deep?12:5},(_,i)=>i),out=[];
    for(let n=rnd(keys.length+1);n>0;n--){
      const id=keys.splice(rnd(keys.length),1)[0];
      out.push(deep?{id,"a/b":list(false),"~":rnd(4)}:{id,v:rnd(4)});
    }
    return out;
  }
  for(let i=0;i<1200;i++)oracle(list(true),list(true));
});
test("1,500 arbitrary tree pairs cross-checked against independent replay",()=>{
  const rnd=random(32901);
  function gen(level){
    const n=rnd(5);
    if(level>0&&n===0)return Array.from({length:rnd(5)},()=>gen(level-1));
    if(level>0&&n===1)return Object.fromEntries(Array.from({length:rnd(5)},()=>[["","","a/b","x~1","0","~q","天气"][rnd(7)],gen(level-1)]));
    return [null,false,true,"x","\n☔",rnd(9)][rnd(6)];
  }
  for(let i=0;i<1500;i++)oracle(gen(5),gen(5));
});
test("CLI prints compactly scoped summary and distinct check exit codes",()=>{
  const r=command([...examples,"--key","id","--check"]);
  a.equal(r.status,1);a.equal(r.stderr,"");a.equal(JSON.parse(r.stdout).counts.all,8);
  const same=command([examples[0],examples[0],"--check"]);a.equal(same.status,0);a.equal(JSON.parse(same.stdout).counts.all,0);
});
test("CLI accepts one standard input while preserving exact new values",()=>{
  const n="123456789012345678901234567890";
  const r=command(["--format","forward",examples[0],"-"],n);
  a.equal(r.status,0);a.ok(r.stdout.includes(n));a.equal(r.stderr,"");
});
test("CLI emits a printable Chinese report and matching patches",()=>{
  const r=command(["--format","html","--lang","zh","--key","id",...examples]);
  a.equal(r.status,0);a.match(r.stdout,/双向|正向与反向/);
  const rev=command(["--key","id",...examples,"--format","reverse"]);a.equal(rev.status,0);
  a.deepEqual(replay(JSON.parse(demo.right),JSON.parse(rev.stdout)),JSON.parse(demo.left));
});
test("CLI emits an escaped Markdown review in both languages",()=>{
  const en=command(["--format","markdown","--key","id",...examples]);
  a.equal(en.status,0);a.match(en.stdout,/^# JSON change review/);a.match(en.stdout,/\| # \| Action \| Path \|/);
  a.match(en.stdout,/T03|Long tide/);a.ok(!en.stdout.includes("<script>"));
  const zh=command(["--format","markdown","--lang","zh","--key","id",...examples]);
  a.equal(zh.status,0);a.match(zh.stdout,/^# JSON 变更审阅/);a.match(zh.stdout,/操作/);
});
test("Markdown cells keep hostile punctuation as plain text",()=>{
  const raw=JSON.stringify({value:"`code` | <script> *bold* [link](x) &amp; \\\\path\nnext"});
  const r=command(["--format","markdown","-",examples[0]],raw);
  a.equal(r.status,0);a.equal(r.stderr,"");
  a.ok(r.stdout.includes("&#96;code&#96; &#124; &lt;script&gt; &#42;bold&#42; &#91;link&#93;&#40;x&#41;"));
  a.ok(r.stdout.includes("&amp;amp; &#92;&#92;&#92;&#92;path"));
  a.ok(r.stdout.includes("path&#92;nnext"));
  a.ok(!r.stdout.includes("<script>"));
});
test("CLI argument errors, bad UTF-8 and parse errors use stderr and status 2",()=>{
  for(const args of [[],["-","-"],["--key"],["--format","x",...examples],["--check","--check",...examples],["--unknown"],["absent.json","-"]]){
    const r=command(args);a.equal(r.status,2);a.equal(r.stdout,"");a.match(r.stderr,/BranchGlass/);
  }
  const bad=command([examples[0],"-"],Buffer.from([0xff,0xff]));a.equal(bad.status,2);a.match(bad.stderr,/UTF-8/);
  const dup=command(["-",examples[0]],'{"private":1,"private":2}');
  a.equal(dup.status,2);a.match(dup.stderr,/left: duplicate/);a.ok(!dup.stderr.includes("private"));
});
test("CLI --help does not read any files",()=>{
  const r=command(["--help"]);a.equal(r.status,0);a.match(r.stdout,/BEFORE AFTER/);
});

test("CLI localizes help in either option order without reading files",()=>{
  for(const args of [["--help","--lang","zh"],["--lang","zh-CN","--help"]]){
    const r=command(args);a.equal(r.status,0);a.equal(r.stderr,"");
    a.match(r.stdout,/离线 JSON 结构对比/);a.match(r.stdout,/markdown（审阅表）/);
  }
  a.equal(command(["--lang","fr","--help"]).status,2);
});
test("Chinese diagnostics identify the side and location without echoing JSON values",()=>{
  const r=command(["--lang","zh","-",examples[0]],'{"private":1,\n"private":2}');
  a.equal(r.status,2);a.equal(r.stdout,"");a.match(r.stderr,/原始文件：对象中有重复键（第 2 行/);
  a.doesNotMatch(r.stderr,/private/);
  const bad=command(["--lang","zh-CN",examples[0],"-"],Buffer.from([255]));
  a.equal(bad.status,2);a.match(bad.stderr,/新版文件：无法读取/);
  a.match(command(["--lang","zh","--key"]).stderr,/缺少参数/);
});
test("Chinese alias preserves machine output and localizes Markdown with all eight operations",()=>{
  for(const format of ["summary","forward","reverse","markdown"]){
    const args=["--key","id","--format",format,"--lang","zh-CN","--check",...examples];
    const r=command(args);
    a.equal(r.status,1);a.equal(r.stderr,"");
    a.equal(r.stdout,output(review(demo.left,demo.right,"id"),format,"id","zh"));
  }
});
