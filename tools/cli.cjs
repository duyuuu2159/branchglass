#!/usr/bin/env node
"use strict";
const fs=require("node:fs");
const tree=require("../src/tree.js");
const model=require("../src/model.js");
const help=`BranchGlass / offline JSON comparison
Usage: branchglass [options] BEFORE AFTER
  --key FIELD    Align arrays of records by a unique field (default: index)
  --format MODE  summary (default), forward, reverse, html, markdown
  --lang LANG    en (default) or zh / zh-CN, for HTML, Markdown and diagnostics
  --check        Exit 1 if there are differences (0 otherwise)
  --             End options; one path may be - to read standard input
  --help         Show help
Input: UTF-8 JSON. Output: UTF-8 on standard output. Errors exit 2.
`;
const helpZh=`BranchGlass / 离线 JSON 结构对比
用法：branchglass [选项] 原始文件 新版文件
  --key 字段      按唯一字段对齐数组中的记录（默认按下标）
  --format 格式   summary（统计，默认）、forward（正向补丁）、reverse（反向补丁）
                  html（打印报告）、markdown（审阅表）
  --lang 语言     en（默认）、zh 或 zh-CN；仅影响帮助、错误与审阅报告
  --check         有差异时退出 1，无差异时退出 0
  --              结束选项；文件名 - 表示标准输入，仅限一侧
  --help          显示帮助
输入须为 UTF-8 JSON；标准输出为 UTF-8。输入或参数错误时退出 2。
示例：branchglass --lang zh --format markdown --key id before.json after.json
`;
const explainZh={
  "Repeated option":"选项不能重复",
  "Unknown or incomplete option":"选项未知或缺少参数",
  "Specify two inputs; use stdin at most once":"请指定两个文件，最多一侧可从标准输入读取",
  "Unsupported language or format":"不支持的语言或输出格式",
  size:"超出大小或复杂度限制，请拆分输入",duplicate:"对象中有重复键",key:"键名必须用双引号包围",
  colon:"键名后缺少冒号",delimiter:"需要逗号或结束括号",value:"缺少有效的 JSON 值",
  string:"字符串未正确结束或转义",trailing:"完整值之后还有多余内容"
};
const sideZh={left:"原始文件",right:"新版文件"};
function read(name,side,zh){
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
    if(zh)throw Error(sideZh[side]+"："+(e.code==="size"?"输入过大":"无法读取，请检查文件路径及 UTF-8 编码"));
    throw Error(side+": "+(e.code==="size"?"input too large":"cannot read UTF-8 file"));
  }finally{if(fd!==undefined&&name!=="-")fs.closeSync(fd)}
}
const opts={key:"",format:"summary",lang:"en",check:false,help:false};
function main(args){
  const files=[],seen=new Set();
  let end=false;
  for(let i=0;i<args.length;i++){
    const a=args[i];
    if(!end&&a==="--"){end=true;continue}
    if(end||a==="-"||!a.startsWith("-")){files.push(a);continue}
    if(seen.has(a))throw Error("Repeated option");
    seen.add(a);
    if(a==="--check"||a==="--help"){opts[a.slice(2)]=true;continue}
    if(!["--key","--format","--lang"].includes(a)||i+1>=args.length)throw Error("Unknown or incomplete option");
    opts[a.slice(2)]=args[++i];
  }
  if(opts.lang==="zh-CN")opts.lang="zh";
  const zh=opts.lang==="zh";
  if(!["en","zh"].includes(opts.lang)||!["forward","reverse","html","markdown","summary"].includes(opts.format))throw Error("Unsupported language or format");
  if(opts.help){process.stdout.write(zh?helpZh:help);return}
  if(files.length!==2||files.every(p=>p==="-"))throw Error("Specify two inputs; use stdin at most once");
  const report=tree.review(read(files[0],"left",zh),read(files[1],"right",zh),opts.key);
  process.stdout.write(model.output(report,opts.format,opts.key,opts.lang));
  if(opts.check&&report.changes.length)process.exitCode=1;
}
try{main(process.argv.slice(2))}
catch(e){
  if(opts.lang==="zh"||opts.lang==="zh-CN"){
    const detail=e instanceof tree.DataError?
      (e.side?sideZh[e.side]+"：":"")+(explainZh[e.code]||"数据校验失败")+"（第 "+e.line+" 行，第 "+e.column+" 列）":
      explainZh[e.message]||e.message;
    process.stderr.write("BranchGlass: "+detail+"\n使用 --lang zh --help 查看用法。\n");
    process.exitCode=2;
    return;
  }
  const detail=e instanceof tree.DataError?(e.side?e.side+": ":"")+e.code+" ("+e.line+":"+e.column+")":e.message;
  process.stderr.write("BranchGlass: "+detail+"\nTry --help for usage.\n");
  process.exitCode=2;
}
