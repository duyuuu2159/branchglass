#!/usr/bin/env node
"use strict";
const fs=require("node:fs");
const tree=require("../src/tree.js");
const model=require("../src/model.js");
const help=`BranchGlass / offline JSON comparison
Usage: branchglass [options] BEFORE AFTER
  --key FIELD    Align arrays of records by a unique field (default: index)
  --format MODE  summary (default), forward, reverse, html
  --lang LANG    en (default) or zh, for the HTML report
  --check        Exit 1 if there are differences (0 otherwise)
  --             End options; one path may be - to read standard input
  --help         Show help
Input: UTF-8 JSON. Output: UTF-8 on standard output. Errors exit 2.
`;
function read(name,side){
  let fd;
  try{
    if(name!=="-"&&!fs.statSync(name).isFile())throw Error("Expected file");
    fd=name==="-"?0:fs.openSync(name,"r");
    const buf=Buffer.alloc(65536);
    const chunks=[];
    let size=0,n;
    while((n=fs.readSync(fd,buf,0,buf.length,null))>0){
      size+=n;
      if(size>4*tree.limits.chars)throw new tree.DataError("size");
      chunks.push(Buffer.from(buf.subarray(0,n)));
    }
    return new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(Buffer.concat(chunks));
  }catch(e){
    throw Error(side+": "+(e.code==="size"?"input too large":"cannot read UTF-8 file"));
  }finally{if(fd!==undefined&&name!=="-")fs.closeSync(fd)}
}
function main(args){
  if(args.length===1&&args[0]==="--help"){process.stdout.write(help);return}
  const files=[],opts={key:"",format:"summary",lang:"en",check:false},seen=new Set();
  let end=false;
  for(let i=0;i<args.length;i++){
    const a=args[i];
    if(!end&&a==="--"){end=true;continue}
    if(end||a==="-"||!a.startsWith("-")){files.push(a);continue}
    if(seen.has(a))throw Error("Repeated option");
    seen.add(a);
    if(a==="--check"){opts.check=true;continue}
    if(!["--key","--format","--lang"].includes(a)||i+1>=args.length)throw Error("Unknown or incomplete option");
    opts[a.slice(2)]=args[++i];
  }
  if(files.length!==2||files.every(p=>p==="-"))throw Error("Specify two inputs; use stdin at most once");
  if(!["en","zh"].includes(opts.lang)||!["forward","reverse","html","summary"].includes(opts.format))throw Error("Unsupported language or format");
  const report=tree.review(read(files[0],"left"),read(files[1],"right"),opts.key);
  process.stdout.write(model.output(report,opts.format,opts.key,opts.lang));
  if(opts.check&&report.changes.length)process.exitCode=1;
}
try{main(process.argv.slice(2))}
catch(e){
  const detail=e instanceof tree.DataError?(e.side?e.side+": ":"")+e.code+" ("+e.line+":"+e.column+")":e.message;
  process.stderr.write("BranchGlass: "+detail+"\nTry --help for usage.\n");
  process.exitCode=2;
}
