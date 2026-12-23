(function(root,make){
  if(typeof module==="object"&&module.exports)module.exports=make(require("./tree.js"));
  else root.GlassModel=make(root.BranchGlass);
})(globalThis,function(tree){
  "use strict";
  const demo=Object.freeze({"left":"{\n  \"venue\": \"North Pier\",\n  \"seats\": 180,\n  \"shows\": [\n    { \"id\": \"T01\", \"title\": \"Afterglow\", \"at\": \"18:30\" },\n    { \"id\": \"T02\", \"title\": \"Blue hour\", \"at\": \"19:15\" },\n    { \"id\": \"T03\", \"title\": \"Moonrise\", \"at\": \"21:00\" }\n  ],\n  \"reserve\": true\n}\n","right":"{\n  \"venue\": \"North Pier\",\n  \"seats\": 204,\n  \"shows\": [\n    { \"id\": \"T02\", \"title\": \"Blue hour\", \"at\": \"18:45\" },\n    { \"id\": \"T01\", \"title\": \"Afterglow\", \"at\": \"20:00\" },\n    { \"id\": \"T04\", \"title\": \"Long tide\", \"at\": \"21:30\" }\n  ],\n  \"doors\": \"18:00\"\n}\n"});
  const names={
    zh:{title:"JSON 变更审阅",add:"新增",remove:"删除",replace:"修改",move:"移动",
      left:"原值",right:"新值",path:"路径",op:"操作",root:"根节点",id:"匹配字段",index:"按下标",
      fallback:"回退到下标的数组",matched:"按字段对齐的数组",key:"缺少唯一字符串或数字字段",length:"数组超过对齐上限",
      count:"变更",verified:"已验证正向与反向补丁",none:"两侧内容一致",notice:"路径相对于每一步操作时的文档。文件包含实际变更值，请谨慎分享。"},
    en:{title:"JSON change review",add:"Add",remove:"Remove",replace:"Replace",move:"Move",
      left:"Before",right:"After",path:"Path",op:"Action",root:"Root",id:"Identity field",index:"By index",
      fallback:"Arrays compared by fallback index",matched:"Arrays aligned by field",key:"Missing or non-unique string or numeric key",length:"Array exceeds alignment limit",
      count:"Changes",verified:"Forward and reverse patches verified",none:"No differences",notice:"Paths refer to the document at each step. This report contains changed values. Share carefully."}
  };
  function counts(report){
    const c={all:report.changes.length,add:0,remove:0,replace:0,move:0};
    for(const entry of report.changes)c[entry.op]++;
    return c;
  }
  // The list is a view, never a partial patch. Preserve original operation numbers.
  function rows(report,op="all",path=""){
    const q=path.toLowerCase(),out=[];
    report.changes.forEach((v,i)=>{
      if(op!=="all"&&op!==v.op)return;
      if(q&&![v.path,v.from].some(p=>p?.toLowerCase().includes(q)))return;
      out.push(i);
    });
    return out;
  }
  function render(value){return value===undefined?"—":tree.stringify(value)}
  function pair(change){
    if(change.op==="move")return [change.from,change.path];
    return [render(change.left),render(change.right)];
  }
  const esc=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;");
  const md=s=>String(s)
    .replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")
    .replace(/\\/g,"&#92;").replace(/`/g,"&#96;")
    .replace(/\r\n?|\n/g,"<br>")
    .replace(/[|*_~\[\]()]/g,c=>({"|":"&#124;","*":"&#42;","_":"&#95;","~":"&#126;","[":"&#91;","]":"&#93;","(":"&#40;",")":"&#41;"})[c]);
  function reportHTML(report,field="",lang="en"){
    const t=names[lang];
    if(!t)throw Error("Unknown report language");
    const tr=report.changes.map((v,i)=>{
      const extra=v.op==="move"?"<small>"+esc(field)+" = "+esc(render(v.identity))+"</small>":"";
      const p=esc(v.path||t.root);
      return "  <tr><td>"+(i+1)+"</td><td class="+v.op+">"+t[v.op]+"</td><th scope=row><code>"+p+"</code>"+extra+"</th>"+
        pair(v).map(s=>"<td><code>"+esc(s)+"</code></td>").join("")+"</tr>";
    }).join("\n");
    const warnings=report.fallbacks.map(w=>"<li><code>"+esc(w.path||t.root)+"</code> · "+t[w.why]+"</li>").join("");
    return `<!doctype html>
<html lang="${lang}"><meta charset=utf-8><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>BranchGlass · ${t.title}</title>
<style>
*{box-sizing:border-box}body{max-width:1160px;margin:5vh auto;padding:0 3vw;color:#192e36;background:#fcfcfc;font:16px/1.5 system-ui,sans-serif}
header{color:#087564;font-weight:700}h1{font-size:clamp(25px,4vw,36px);margin:10px 0}
table{width:100%;border-collapse:collapse;table-layout:fixed;margin:1.75em 0;line-height:1.6}
th,td{text-align:left;vertical-align:top;padding:.7em;border-bottom:1px solid #dfe6e9}
thead{background:#e2eeed}thead th:first-child{width:8%}thead th:nth-child(2){width:14%}
small{display:block;color:#546876}code{white-space:pre-wrap;unicode-bidi:isolate}tr{break-inside:avoid}
body{overflow-wrap:anywhere}.add{color:#0a7751}.remove{color:#bc3047}.move{color:#7754ab}.replace{color:#935312}
@media(max-width:620px){thead{position:absolute;clip-path:inset(100%);height:1px}tr,td,th{display:block}
td,th{padding:.32em 0;border:none}tr{border-bottom:1px solid #cddbdc;padding:1em 0}td:nth-child(-n+2){display:inline;margin-right:1em}
td:nth-child(4):before{content:"${t.left} · "}td:last-child:before{content:"${t.right} · "}}
@media print{body{margin:0;padding:0;font-size:10pt}thead{display:table-header-group}}
</style>
<header>BranchGlass / ${t.verified}</header><h1>${t.title}</h1>
<p>${t.count}: <b>${report.changes.length}</b> · ${t.id}: <code>${field?esc(tree.stringify(field)):t.index}</code> · ${t.matched}: ${report.matched}</p>
${warnings?"<details open><summary>"+t.fallback+" ("+report.fallbacks.length+")</summary><ul>"+warnings+"</ul></details>":""}
<table><thead><tr><th>#</th><th>${t.op}</th><th>${t.path}</th><th>${t.left}</th><th>${t.right}</th></tr></thead><tbody>
${tr||'<tr><td colspan="5">'+t.none+'</td></tr>'}
</tbody></table>
<footer>${t.notice}</footer></html>
`;
  }
  function reportMarkdown(report,field="",lang="en"){
    const t=names[lang];
    if(!t)throw Error("Unknown report language");
    const c=counts(report);
    const lines=["# "+t.title,"",`- ${t.count}: **${c.all}** · ${t.id}: ${md(field?tree.stringify(field):t.index)} · ${t.matched}: ${report.matched}`];
    if(report.fallbacks.length){
      lines.push(`- ${t.fallback} (${report.fallbacks.length})`);
      for(const w of report.fallbacks)lines.push(`  - ${md(w.path||t.root)} · ${t[w.why]}`);
    }
    lines.push("","| # | "+t.op+" | "+t.path+" | "+t.left+" | "+t.right+" |","| --- | --- | --- | --- | --- |");
    report.changes.forEach((v,i)=>{
      const values=pair(v).map(value=>md(value));
      const path=md(v.path||t.root);
      lines.push(`| ${i+1} | ${t[v.op]} | ${path} | ${values[0]} | ${values[1]} |`);
    });
    if(!report.changes.length)lines.push(`|  |  |  | ${t.none} |  |`);
    lines.push("","> "+t.notice);
    return lines.join("\n")+"\n";
  }
  function output(report,format,field="",lang="en"){
    if(format==="html")return reportHTML(report,field,lang);
    if(format==="markdown")return reportMarkdown(report,field,lang);
    if(format==="forward"||format==="reverse")return tree.stringify(report[format],true)+"\n";
    if(format==="summary")return tree.stringify({counts:counts(report),field,matched:report.matched,fallbacks:report.fallbacks,verified:true},true)+"\n";
    throw Error("Unknown output format");
  }
  return Object.freeze({demo,names,rows,pair,counts,reportHTML,reportMarkdown,output});
});
