(function(root,make){
  const api=make();
  if(typeof module==="object"&&module.exports)module.exports=api;
  else root.BranchGlass=api;
})(globalThis,function(){
  "use strict";
  const limits=Object.freeze({chars:3000000,nodes:80000,depth:80,array:2500,operations:20000,key:2048,paths:4000000});
  class DataError extends Error {
    constructor(code,source="",i=0){
      const prefix=source.slice(0,i),line=1+(prefix.match(/\r\n?|\n/g)||[]).length;
      const column=i-Math.max(prefix.lastIndexOf("\n"),prefix.lastIndexOf("\r"));
      super(code+" ("+line+":"+column+")");
      Object.assign(this,{code,offset:i,line,column});
    }
  }
  class Numeric{
    constructor(raw){this.raw=raw;Object.freeze(this)}
  }
  const kind=v=>v===null?"null":v instanceof Numeric?"number":Array.isArray(v)?"array":typeof v;
  const dict=()=>Object.create(null);
  const own=(o,k)=>Object.hasOwn(o,k);
  function parse(input,spans){
    if(typeof input!=="string"||input.length>limits.chars)throw new DataError("size");
    const s=input.replace(/^\uFEFF/,"");
    let i=0,total=0;
    const fail=(k,at=i)=>{throw new DataError(k,s,at)};
    const ws=()=>{while(s[i]===" "||s[i]==="\t"||s[i]==="\r"||s[i]==="\n")i++};
    function text(){
      const start=i++;
      while(i<s.length){
        const c=s[i++];
        if(c==='"'){
          try{return JSON.parse(s.slice(start,i))}catch{fail("string",start)}
        }
        if(c==="\\")i++;
        else if(c.charCodeAt(0)<32)fail("string",i-1);
      }
      fail("string",start);
    }
    const num=/-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
    // Keep source spans on the *original* container, not the evolving patch
    // path. This makes source navigation correct even after moves and splices.
    function value(depth,parent,slot){
      ws();
      const start=i, parsed=read(depth);
      if(spans){
        const bom=input.length-s.length;
        const span=[start+bom,i+bom];
        if(parent)spans.get(parent)[slot]=span;
        else spans.root=span;
      }
      return parsed;
    }
    function read(depth){
      if(++total>limits.nodes||depth>limits.depth)fail("size");
      ws();
      const c=s[i];
      if(c==='"')return text();
      if(c==="{"||c==="["){
        const arr=c==="[",end=arr?"]":"}",node=arr?[]:dict();
        if(spans)spans.set(node,dict());
        i++;ws();
        if(s[i]===end){i++;return node}
        while(true){
          if(arr)node.push(value(depth+1,node,node.length));
          else{
            if(s[i]!=='"')fail("key");
            const at=i,key=text();
            if(key.length>limits.key)fail("size",at);
            if(own(node,key))fail("duplicate",at);
            ws();if(s[i]!==":")fail("colon");
            i++;node[key]=value(depth+1,node,key);
          }
          ws();
          if(s[i]===end){i++;return node}
          if(s[i]!==",")fail("delimiter");
          i++;ws();
        }
      }
      for(const [literal,v] of [["true",true],["false",false],["null",null]]){
        if(s.startsWith(literal,i)){i+=literal.length;return v}
      }
      num.lastIndex=i;
      const match=num.exec(s);
      if(!match)fail("value");
      i=num.lastIndex;return new Numeric(match[0]);
    }
    const data=value(0);ws();
    if(i!==s.length)fail("trailing");
    return data;
  }
  function stringify(node,pretty=false){
    const space=pretty?" ":"";
    function print(v,depth){
      if(v instanceof Numeric)return v.raw;
      if(v===null||typeof v!=="object"){
        const raw=JSON.stringify(v);
        if(raw===undefined||typeof v==="number"&&!Number.isFinite(v))throw Error("Not a JSON value");
        return raw;
      }
      const arr=Array.isArray(v),start=arr?"[":"{",end=arr?"]":"}";
      const keys=Object.keys(v);
      if(!keys.length)return start+end;
      const parts=keys.map(k=>(arr?"":JSON.stringify(k)+":"+space)+print(v[k],depth+1));
      const prefix=pretty?"\n"+"  ".repeat(depth+1):"",suffix=pretty?"\n"+"  ".repeat(depth):"";
      return start+prefix+parts.join(","+prefix)+suffix+end;
    }
    return print(node,0);
  }
  function same(a,b){
    if(a===b)return true;
    const k=kind(a);
    if(k!==kind(b))return false;
    if(k==="number")return stringify(a)===stringify(b);
    if(k!=="object"&&k!=="array")return false;
    const keys=Object.keys(a);
    return keys.length===Object.keys(b).length&&keys.every(key=>own(b,key)&&same(a[key],b[key]));
  }
  function copy(v){
    if(kind(v)==="object"){
      const o=dict();
      for(const key of Object.keys(v))o[key]=copy(v[key]);
      return o;
    }
    return Array.isArray(v)?v.map(copy):v;
  }
  function escapePath(key){return String(key).replaceAll("~","~0").replaceAll("/","~1")}
  function parts(path){
    if(typeof path!=="string"||path!==""&&path[0]!=="/"||/~(?![01])/.test(path))throw Error("Bad path");
    return path===""?[]:path.slice(1).split("/").map(k=>k.replaceAll("~1","/").replaceAll("~0","~"));
  }
  function ids(items,key){
    const list=[],known=new Set();
    for(const o of items){
      if(kind(o)!=="object"||!own(o,key)||!["string","number"].includes(kind(o[key])))return null;
      const token=stringify(o[key]);
      if(known.has(token))return null;
      list.push(token);known.add(token);
    }
    return list;
  }
  function diff(before,after,field="",origins){
    if(typeof field!=="string"||field.length>limits.key)throw new DataError("key");
    const changes=[],fallbacks=[];
    let matched=0,totalPaths=0;
    const pos=(parent,key)=>origins?.get(parent)?.[key];
    function emit(op,path,left,right,aSpan,bSpan,from,identity){
      totalPaths+=path.length+(from?.length||0);
      if(changes.length>=limits.operations||totalPaths>limits.paths)throw new DataError("size");
      const change={op,path,left,right,from,identity};
      if(origins)change.ranges={left:aSpan,right:bSpan};
      changes.push(change);
    }
    function visit(a,b,path,aSpan,bSpan){
      if(a===b)return;
      const type=kind(a);
      if(type!==kind(b)){emit("replace",path,a,b,aSpan,bSpan);return}
      if(type==="object"){
        for(const k of Object.keys(a)){
          const p=path+"/"+escapePath(k);
          if(!own(b,k))emit("remove",p,a[k],undefined,pos(a,k));
          else visit(a[k],b[k],p,pos(a,k),pos(b,k));
        }
        for(const k of Object.keys(b))if(!own(a,k))emit("add",path+"/"+escapePath(k),undefined,b[k],undefined,pos(b,k));
        return;
      }
      if(type==="array"){
        if(field&&a.length&&b.length&&(a.some(v=>kind(v)==="object")||b.some(v=>kind(v)==="object"))){
          const bounded=Math.max(a.length,b.length)<=limits.array;
          const left=bounded&&ids(a,field),right=bounded&&ids(b,field);
          if(left&&right){
            // After each iteration, the prefix is in target order. Work from a
            // private list of references; source trees stay immutable.
            matched++;
            const map=new Map(left.map((key,i)=>[key,i])),want=new Set(right);
            for(let i=left.length-1;i>=0;i--){
              if(!want.has(left[i])){
                emit("remove",path+"/"+i,a[i],undefined,pos(a,i));
                left.splice(i,1);
              }
            }
            for(const [i,key] of right.entries()){
              const p=path+"/"+i;
              if(!map.has(key)){
                emit("add",p,undefined,b[i],undefined,pos(b,i));left.splice(i,0,key);
              }else{
                const j=left.indexOf(key,i),origin=map.get(key);
                if(j!==i){
                  emit("move",p,undefined,undefined,pos(a,origin),pos(b,i),path+"/"+j,a[origin][field]);
                  left.splice(j,1);left.splice(i,0,key);
                }
                visit(a[origin],b[i],p,pos(a,origin),pos(b,i));
              }
            }
            return;
          }
          totalPaths+=path.length;
          if(totalPaths>limits.paths)throw new DataError("size");
          fallbacks.push({path,why:bounded?"key":"length"});
        }
        for(let i=0;i<Math.min(a.length,b.length);i++)visit(a[i],b[i],path+"/"+i,pos(a,i),pos(b,i));
        for(let i=a.length-1;i>=b.length;i--)emit("remove",path+"/"+i,a[i],undefined,pos(a,i));
        for(let i=a.length;i<b.length;i++)emit("add",path+"/"+i,undefined,b[i],undefined,pos(b,i));
        return;
      }
      if(!same(a,b))emit("replace",path,a,b,aSpan,bSpan);
    }
    visit(before,after,"",origins?.left,origins?.right);
    const forward=changes.map(({op,path,right,from})=>{
      if(op==="move")return {op,path,from};
      return op==="remove"?{op,path}:{op,path,value:right};
    });
    const reverse=changes.slice().reverse().map(({op,path,left,from})=>{
      if(op==="move")return {op,from:path,path:from};
      if(op==="add")return {op:"remove",path};
      return {op:op==="remove"?"add":"replace",path,value:left};
    });
    return {changes,forward,reverse,matched,fallbacks};
  }
  function index(key,length,insert=false){
    if(!/^(?:0|[1-9]\d*)$/.test(key)||Number(key)>=length+(insert?1:0))throw Error("Bad array index");
    return Number(key);
  }
  // An interpreter for our own add/remove/replace and same-array move subset.
  // Never reuse a source object as mutable output.
  function apply(source,ops){
    if(!Array.isArray(ops)||ops.length>limits.operations)throw Error("Bad change set");
    let doc=copy(source);
    function locate(path){
      const route=parts(path),key=route.pop();
      let v=doc;
      for(const step of route){
        if(kind(v)==="array")index(step,v.length);
        if(!["object","array"].includes(kind(v))||!own(v,step))throw Error("Missing parent");
        v=v[step];
      }
      if(!["object","array"].includes(kind(v)))throw Error("Not a container");
      return {v,key};
    }
    for(const item of ops){
      if(kind(item)!=="object"||!own(item,"op")||!own(item,"path"))throw Error("Bad operation");
      const {op,path}=item;
      if(!["add","remove","replace","move"].includes(op))throw Error("Unsupported operation");
      if((op==="add"||op==="replace")&&!own(item,"value"))throw Error("Missing value");
      if(path===""){
        if(op!=="replace")throw Error("Root supports replacement only");
        doc=copy(item.value);continue;
      }
      const {v,key}=locate(path),arr=Array.isArray(v);
      if(op==="move"){
        if(!arr||!own(item,"from"))throw Error("Only array moves are supported");
        const from=locate(item.from);
        if(from.v!==v)throw Error("Move must stay in the same array");
        const j=index(from.key,v.length),i=index(key,v.length);
        const [node]=v.splice(j,1);v.splice(i,0,node);
      }else if(op==="add"){
        if(arr)v.splice(index(key,v.length,true),0,copy(item.value));
        else{
          if(own(v,key))throw Error("Object key already exists");
          v[key]=copy(item.value);
        }
      }else{
        if(!own(v,key))throw Error("Missing value");
        if(arr)index(key,v.length);
        if(op==="replace")v[key]=copy(item.value);
        else if(arr)v.splice(Number(key),1);
        else delete v[key];
      }
    }
    return doc;
  }
  function review(left,right,field="",withRanges=false){
    const spans=withRanges?new WeakMap():null;
    function read(text,side){
      try{
        const data=parse(text,spans);
        if(spans)spans[side]=spans.root;
        return data;
      }catch(e){if(e instanceof DataError)e.side=side;throw e}
    }
    const a=read(left,"left"),b=read(right,"right"),report=diff(a,b,field,spans);
    if(!same(apply(a,report.forward),b)||!same(apply(b,report.reverse),a))throw Error("Round trip failed");
    return report;
  }
  return Object.freeze({parse,stringify,kind,same,diff,review,apply,parts,escapePath,limits,DataError});
});
