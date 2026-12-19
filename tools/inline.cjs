#!/usr/bin/env node
"use strict";
const fs=require("node:fs"), path=require("node:path");
const read=file=>fs.readFileSync(path.resolve(__dirname,"..",file),"utf8");
const js=[];
const html=read("index.html")
  .replace(/<script defer src="(src\/\w+\.js)"><\/script>/g,(_,file)=>{
    const body=read(file).replace(/<\/script/gi,"<\\/script");
    js.push("<script>\n"+body+"\n</script>");
    return "";
  })
  .replace('<link rel="stylesheet" href="src/studio.css">',()=>"<style>\n"+read("src/studio.css")+"\n</style>")
  .replace("</body>",()=>js.join("\n")+"\n<!--\n"+read("LICENSE").replaceAll("--","—")+"\n-->\n</body>");
if(js.length!==3||html.includes('="src/'))throw Error("Expected one stylesheet and three local scripts");
const out=process.argv[2]||"branchglass.html";
if(path.extname(out).toLowerCase()!==".html")throw Error("Choose a new .html path");
fs.writeFileSync(out,html,{flag:"wx"});
console.log("Wrote",out,Buffer.byteLength(html),"bytes");
