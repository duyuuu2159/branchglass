(function(tree,model){
  "use strict";
  const $=id=>document.getElementById(id);
  const el=(tag,cls="",str)=>{const e=document.createElement(tag);e.className=cls;if(str!==undefined)e.textContent=str;return e};
  const svg=id=>{const s=document.createElementNS("http://www.w3.org/2000/svg","svg");
    const use=document.createElementNS(s.namespaceURI,"use");use.setAttribute("href","#i-"+id);s.append(use);s.setAttribute("aria-hidden","true");return s};
  let lang=navigator.language?.toLowerCase().startsWith("zh")?"zh":"en";
  const i18n={
    zh:{
      local:"仅在本机处理",guide:"使用指南",demo:"载入示例",clear:"清空",export:"导出",open:"打开文件",format:"格式化",swap:"交换两侧",close:"关闭",jump:"查看原文",line:"行",
      title:"JSON 结构对比",A:"原始版本",B:"新版",paste:"粘贴 JSON，或拖入本地文件",key:"数组匹配字段",index:"按下标",align:n=>n+" 个数组按字段对齐",
      compare:"对比",ready:"双向校验通过",dirty:"等待重新对比",empty:"等待输入",results:"变更",all:"全部",search:"筛选路径",prev:"上一页",next:"下一页",
      foot:"不自动保存。数字按原文比较，忽略对象键顺序。",pending:"编辑后请重新对比，或按 Ctrl + Enter。",start:"输入两份 JSON，再点「对比」。",
      nothing:"没有符合筛选条件的变更。",field:"字段",details:"变更详情",copy:"复制路径",copied:"已复制",manual:"请选择并复制下方路径。",prevRow:"上一项",nextRow:"下一项",
      files:"导出全部变更",forward:"正向补丁 · A → B",reverse:"反向补丁 · B → A",html:"可打印审阅报告",markdown:"Markdown 审阅表",summary:"统计摘要",
      fileHint:"补丁与报告包含实际数据，导出全部变更，不受筛选影响。补丁仅适用于对应版本，使用前请备份。",
      locate:"定位错误",loading:"正在读取文件…",position:(l,c)=>"第 "+l+" 行，第 "+c+" 列",prefix:"无法对比",read:"无法读取。请选择一个 UTF-8 JSON 文件。",
      large:"格式化后超出输入长度上限，原文已保留。",confirm:"将替换编辑区内容，是否继续？",confirmOne:"将替换这一侧未保存的内容，是否继续？",
      warn:n=>n+" 个数组改用下标对比，展开查看原因",errors:{
        size:"超出大小或复杂度限制，请拆分输入。",duplicate:"对象中有重复键。",key:"需要用双引号包围的对象键。",colon:"键名后缺少冒号。",delimiter:"需要逗号或结束括号。",
        value:"缺少有效的 JSON 值。",string:"字符串没有正确结束或转义。",trailing:"完整值之后还有多余内容。",other:"校验未通过，已停止导出。"},
      guideText:[
        ["1. 放入两个版本","粘贴或拖入 UTF-8 JSON。原始版本为 A，新版为 B。点「对比」或按 Ctrl / ⌘ + Enter。对象键顺序和空白不影响结果，数字原文不同（例如 1 和 1.0）会标为修改。"],
        ["2. 对齐记录","填入精确字段名，例如 id。两侧记录需全部具备该字段，且同一数组内值为唯一的字符串或数字。条件不满足或超过 2,500 项的记录数组按下标比较。清空字段可强制按下标比较。"],
        ["3. 查阅变更","路径中的 ~0 表示 ~，~1 表示 /。空路径是文档根节点。路径相对于每一步操作时的文档，并非原始下标。点每一行可看完整内容，用左右方向键切换。筛选不会改变导出的补丁。"],
        ["4. 导出并复查","选择 Markdown 审阅表可下载 review.md，便于粘贴到代码评审。正向、反向补丁分别从 A、B 开始，采用 add、remove、replace 和同数组 move。已在内存中逐步往返验证，不保留原始空白或键顺序。外部工具可能舍入长数字。"],
        ["隐私与限制","本工具不上传或主动保存输入。报告与补丁会包含原始数据。单侧最多 300 万个 UTF-16 单元、8 万个值、80 层嵌套，最多 2 万次操作。关闭或刷新前请自行备份。"]
      ]},
    en:{
      local:"Processed locally",guide:"Guide",demo:"Load sample",clear:"Clear",export:"Export",open:"Open file",format:"Format",swap:"Swap inputs",close:"Close",jump:"Show source",line:"Ln",
      title:"JSON comparison",A:"Original",B:"Revised",paste:"Paste JSON or drop a local file",key:"Array key",index:"By index",align:n=>n+(n===1?" array matched by key":" arrays matched by key"),
      compare:"Compare",ready:"Round trip verified",dirty:"Compare again",empty:"Waiting for input",results:"Changes",all:"All",search:"Filter paths",prev:"Previous",next:"Next",
      foot:"No autosave. Number tokens are exact; object key order is ignored.",pending:"Compare again or press Ctrl + Enter.",start:"Add two JSON documents, then compare.",
      nothing:"No changes match your filters.",field:"Field",details:"Change details",copy:"Copy path",copied:"Copied",manual:"Select and copy this path.",prevRow:"Previous",nextRow:"Next",
      files:"Export all changes",forward:"Forward patch · A → B",reverse:"Reverse patch · B → A",html:"Printable review",markdown:"Markdown review",summary:"Summary",
      fileHint:"Patches and reports can contain your data. Filters do not limit exports. Use patches on the matching version only, with a backup.",
      locate:"Show error",loading:"Reading file…",position:(l,c)=>"Line "+l+", column "+c,prefix:"Cannot compare",read:"Select one readable UTF-8 JSON file.",
      large:"Formatted text would be too long. Original kept.",confirm:"Replace both editors, including unsaved text?",confirmOne:"Replace the unsaved text on this side?",
      warn:n=>n+(n===1?" array uses":" arrays use")+" index fallback. Show reasons.",errors:{
        size:"Size or complexity limit reached. Split the input.",duplicate:"Duplicate object key.",key:"Expected a double-quoted key.",colon:"Expected a colon after the key.",delimiter:"Expected a comma or closing bracket.",
        value:"Expected a valid JSON value.",string:"Invalid escape or unterminated string.",trailing:"Unexpected content after the top-level value.",other:"Verification failed. Export disabled."},
      guideText:[
        ["1. Load two versions","Paste or drop UTF-8 JSON. A is the original and B is the revision. Choose Compare or press Ctrl / ⌘ + Enter. Object key order and whitespace are ignored. Different number tokens (such as 1 and 1.0) count as changes."],
        ["2. Align records","Enter an exact field such as id. Every record on both sides must have a unique string or numeric identity within its own array. Ineligible record arrays and arrays above 2,500 entries use index order. Clear the field to always compare by index."],
        ["3. Inspect changes","In paths, ~0 means ~ and ~1 means /. The empty path is the document root. Paths refer to the document at each step, not original indices. Open a row to review the full values. Use the left and right arrows to navigate. Filters do not affect patches."],
        ["4. Export and check","Choose Markdown review to download review.md for a pull request. Forward and reverse patches start at A and B respectively. They use add, remove, replace and same-array move. Both directions are checked in memory. Formatting and key order are not preserved. Other tools may round long numbers."],
        ["Privacy and limits","The app does not upload or persist inputs. Exports may include them. Each side allows 3 million UTF-16 units, 80,000 values, and depth 80. The limit is 20,000 changes. Back up your data before refreshing or closing."]
      ]}
  };
  let t,report=null,key="",filter="all",page=0,selected=null,visible=[],pending=false,problem=null;
  const pageSize=50,ops=["all","add","remove","replace","move"],glyph={add:"+",remove:"−",replace:"~",move:"↱"};
  const makeButton=(txt,fn,cls="")=>{const b=el("button",cls,txt);b.onclick=fn;return b};
  function editor(id,side){
    const box=$(id);
    box.append($("editor").content.cloneNode(true));
    const find=s=>box.querySelector(s),ta=find("textarea"),label=find("label"),pad=find(".pad"),input=find('input[type=file]');
    const name=find(".file"),gutter=find(".gutter pre"),paper=find(".paper pre");
    ta.id=side;label.htmlFor=side;
    let version=0,own=false,rawName="",busy=false;
    function sync(){
      paper.style.transform="translate("+(-ta.scrollLeft)+"px,"+(-ta.scrollTop)+"px)";
      gutter.style.transform="translateY("+(-ta.scrollTop)+"px)";
    }
    let starts=[],marks=[];
    function lineAt(index){
      if(!starts.length)return ta.value.slice(0,index).split("\n").length;
      let lo=0,hi=starts.length;
      while(lo<hi){
        const mid=(lo+hi)>>1;
        if(starts[mid]<=index)lo=mid+1;else hi=mid;
      }
      return lo;
    }
    function annotate(changes){
      if(!starts.length)return;
      for(const row of marks)row.className="";
      marks=[];
      for(const {ranges,op} of changes){
        const span=ranges[side];
        if(!span)continue;
        const row=gutter.children[lineAt(span[0])-1];
        if(row&&!row.className){row.className=op;marks.push(row)}
      }
    }
    function paint(){
      const s=ta.value;
      const enhanced=s.length<65000&&(s.match(/\n/g)||[]).length<3000;
      pad.classList.toggle("enhanced",enhanced);
      gutter.textContent="";paper.replaceChildren();starts=[];marks=[];
      if(enhanced){
        let n=0;
        const frag=document.createDocumentFragment();
        for(const [i,line] of s.split("\n").entries()){
          starts.push(n);n+=line.length+1;
          frag.append(el("span","",i+1));
        }
        gutter.append(frag);
        let at=0;
        for(const m of s.matchAll(/"(?:[^"\\\n]|\\.)*"?|-?\d+(?:\.\d+)?(?:[Ee][+-]?\d+)?|true|false|null/g)){
          const word=m[0],end=m.index+word.length;
          const type=word[0]==='"'?(/^[\t ]*:/.test(s.slice(end))?"key":"string"):/^[tfnu]/.test(word)?"literal":"number";
          paper.append(s.slice(at,m.index),el("span","token-"+type,word));at=end;
        }
        paper.append(s.slice(at));
      }
      sync();
    }
    function rename(value){rawName=value;name.textContent=value;name.title=value}
    function change(){
      version++;busy=false;own=true;rename("");paint();invalidate();
    }
    ta.addEventListener("input",change);ta.addEventListener("scroll",sync);
    function set(value,file="",user=true){
      version++;busy=false;ta.value=value;rename(file);own=user;ta.scrollLeft=0;ta.scrollTop=0;paint();
    }
    async function load(files){
      if(files.length!==1){error({side,reason:"read"});return}
      const f=files[0];
      if(f.size>4*tree.limits.chars){error({side,code:"size"});return}
      if(own&&ta.value&&!confirm(t.confirmOne))return;
      const rev=++version;busy=true;invalidate();
      try{
        const s=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(await f.arrayBuffer());
        if(version!==rev)return;
        busy=false;
        if(s.length>tree.limits.chars){error({side,code:"size"});return}
        set(s,f.name,true);invalidate();
        if(left.value()&&right.value()&&!left.busy()&&!right.busy())compare();
      }catch{if(version===rev){busy=false;error({side,reason:"read"})}}
    }
    find(".open").onclick=()=>input.click();
    input.onchange=()=>{if(input.files.length)load([...input.files]);input.value=""};
    box.ondragover=e=>{e.preventDefault();box.classList.add("over")};
    box.ondragleave=e=>{if(!box.contains(e.relatedTarget))box.classList.remove("over")};
    box.ondrop=e=>{e.preventDefault();box.classList.remove("over");load([...e.dataTransfer.files])};
    find(".format").onclick=()=>{
      try{
        const s=tree.stringify(tree.parse(ta.value),true);
        if(s.length>tree.limits.chars){error({side,reason:"large"});return}
        const wasValid=!!report;
        set(s,rawName,own);invalidate();if(wasValid)compare();
      }catch(e){e.side=side;error(e)}
    };
    return {get:()=>[ta.value,rawName,own],value:()=>ta.value,set,busy:()=>busy,unsaved:()=>own&&!!ta.value,
      annotate,lineAt,
      locate:(i,end=i+1)=>{
        ta.focus();ta.setSelectionRange(i,end);
        ta.scrollIntoView({block:"center"});
        ta.scrollTop=Math.max(0,(lineAt(i)-3)*parseFloat(getComputedStyle(ta).lineHeight));
        const start=ta.value.lastIndexOf("\n",i-1)+1;
        const measure=document.createElement("canvas").getContext("2d");
        const style=getComputedStyle(ta);measure.font=style.fontSize+" "+style.fontFamily;
        ta.scrollLeft=Math.max(0,measure.measureText(ta.value.slice(start,i).replaceAll("\t","  ")).width-ta.clientWidth*.32);
        sync();
      },
      translate:()=>{label.textContent=side==="left"?t.A:t.B;ta.placeholder=t.paste;
        find(".open").setAttribute("aria-label",t.open+" · "+label.textContent);
        find(".format").setAttribute("aria-label",t.format+" · "+label.textContent)}};
  }
  const left=editor("L","left"),right=editor("R","right");
  function translate(){
    t={...model.names[lang],...i18n[lang]};
    document.documentElement.lang=lang==="en"?"en":"zh-CN";
    document.title="BranchGlass · "+t.title;
    $("lang").textContent=lang==="en"?"中文":"EN";$("lang").lang=lang==="en"?"zh-CN":"en";
    document.querySelectorAll("[data-t]").forEach(e=>e.textContent=t[e.dataset.t]);
    document.querySelectorAll("[data-label]").forEach(e=>{e.title=t[e.dataset.label];e.setAttribute("aria-label",e.title)});
    $("key").placeholder=t.index;$("search").placeholder=t.search;
    left.translate();right.translate();draw();
  }
  function invalidate(){
    pending=!!(left.value()||right.value());report=null;problem=null;draw();
  }
  function error(e){report=null;problem=e;pending=true;draw()}
  function compare(){
    if(left.busy()||right.busy())return;
    key=$("key").value;
    try{report=tree.review(left.value(),right.value(),key,true)}
    catch(e){error(e);return}
    problem=null;pending=false;page=0;filter="all";$("search").value="";draw();
  }
  function reset(demo){
    if((left.unsaved()||right.unsaved())&&!confirm(t.confirm))return;
    left.set(demo?model.demo.left:"",demo?"before.json":"",false);
    right.set(demo?model.demo.right:"",demo?"after.json":"",false);
    $("search").value="";$("key").value=demo?"id":"";filter="all";
    if(demo)compare();else invalidate();
  }
  function draw(){
    const err=$("alert"),warn=$("warning"),state=$("state"),busy=left.busy()||right.busy();
    left.annotate(report?.changes||[]);right.annotate(report?.changes||[]);
    $("export").disabled=!report;$("compare").disabled=busy;$("swap").disabled=busy;
    err.replaceChildren();warn.replaceChildren();err.hidden=warn.hidden=true;
    if(problem){
      const e=problem,side=e.side==="left"?t.A:e.side==="right"?t.B:t.prefix;
      const message=e.reason?t[e.reason]:t.errors[e.code]||t.errors.other;
      err.hidden=false;err.append(side+" · "+message);
      if(e.side&&e.code!=="size"&&Number.isInteger(e.offset)){
        const target=e.side==="left"?left:right;
        const off=e.offset+(target.value().startsWith("\uFEFF")?1:0);
        err.append(" "+t.position(e.line,e.column),makeButton(t.locate,()=>target.locate(off)));
      }
    }
    state.className=report?"":"pending";
    if(report)state.replaceChildren(svg("check"),t.ready);
    else state.textContent=busy?t.loading:pending?t.dirty:t.empty;
    $("alignment").textContent=!report?"":key?t.align(report.matched):t.index;
    if(report?.fallbacks.length){
      const d=el("details"),ul=el("ul"),n=report.fallbacks.length;
      d.append(el("summary","",t.warn(n)));
      for(const w of report.fallbacks.slice(0,50))ul.append(el("li","",(w.path||t.root)+" · "+model.names[lang][w.why]));
      if(n>50)ul.append(el("li","","… +"+(n-50)));
      d.append(ul);warn.append(d);warn.hidden=false;
    }
    $("num").textContent=report?report.changes.length:"—";
    $("search").disabled=!report;
    const tabs=$("tabs"),c=report?model.counts(report):null;
    tabs.replaceChildren();
    for(const op of ops){
      const b=makeButton(t[op],()=>{
        filter=op;page=0;
        for(const btn of tabs.children)btn.setAttribute("aria-pressed",btn===b);
        drawList();
      });
      b.dataset.op=op;b.disabled=!report;b.setAttribute("aria-pressed",op===filter);
      if(c)b.append(el("small","",c[op]));
      tabs.append(b);
    }
    drawList();
  }
  function mark(op){const tag=el("span","mark "+op,t[op]);tag.prepend(el("i","",glyph[op]));return tag}
  function drawList(){
    visible=report?model.rows(report,filter,$("search").value):[];
    const list=$("list");
    list.replaceChildren();document.querySelector(".paging").hidden=true;
    if(!visible.length){
      list.append(el("p","empty",report?(report.changes.length?t.nothing:t.none):pending?t.pending:t.start));return;
    }
    const head=el("div","row head");
    for(const txt of ["#",t.op,t.path,t.left,t.right,""])head.append(el("span","",txt));
    list.append(head);
    const start=page*pageSize;
    visible.slice(start,start+pageSize).forEach((n,i)=>{
      const entry=report.changes[n],path=entry.path||t.root;
      const b=makeButton("",()=>showEntry(start+i),"row");
      b.append(el("span","ordinal",String(n+1).padStart(2,"0")),mark(entry.op),el("code","path",path.slice(0,512)));
      model.pair(entry).forEach((s,j)=>b.append(el("code","value"+(j?" new":"")+(s==="—"?" na":""),s.length>300?s.slice(0,300)+"…":s)));
      b.append(svg("next"));list.append(b);
    });
    document.querySelector(".paging").hidden=visible.length<=pageSize;
    $("pages").textContent=(start+1)+"–"+Math.min(visible.length,start+pageSize)+" / "+visible.length;
    $("prev").disabled=page===0;$("next").disabled=start+pageSize>=visible.length;
  }
  const modal=$("modal"),body=$("body");
  function show(title,...els){
    $("modalTitle").textContent=title;body.replaceChildren(...els);
    if(!modal.open)modal.showModal();
    modal.scrollTop=0;
  }
  function showEntry(i){
    if(!report||i<0||i>=visible.length)return;
    selected=i;
    const n=visible[i],entry=report.changes[n];
    const fields=el("div","fields"),path=el("code","",entry.path||t.root);
    fields.append(mark(entry.op),path);
    const copy=makeButton(t.copy,async()=>{
      try{await navigator.clipboard.writeText(entry.path);copy.textContent=t.copied}
      catch{copy.textContent=t.manual;const range=document.createRange();range.selectNodeContents(path);getSelection().removeAllRanges();getSelection().addRange(range)}
    },"outline");
    copy.id="copy";copy.prepend(svg("copy"));if(entry.path)fields.append(copy);
    const els=[fields];
    if(entry.op==="move")els.push(el("p","",key+" = "+tree.stringify(entry.identity)));
    const pair=entry.op==="move"?model.pair(entry):[entry.left,entry.right].map(v=>v===undefined?"—":tree.stringify(v,true));
    pair.forEach((v,j)=>{
      const title=el("h3","",j?t.right:t.left);
      const where=entry.ranges[j?"right":"left"],editor=j?right:left;
      if(where)title.append(makeButton(t.jump+" · "+t.line+" "+editor.lineAt(where[0]),()=>{
        modal.close();editor.locate(...where);
      },"jump"));
      els.push(title,el("pre","",v));
    });
    const nav=el("div","nav");
    const back=makeButton(t.prevRow,()=>showEntry(i-1),"outline"),next=makeButton(t.nextRow,()=>showEntry(i+1),"outline");
    back.disabled=i===0;next.disabled=i===visible.length-1;
    nav.append(back,el("span","",(i+1)+" / "+visible.length),next);
    show(t.details+" #"+(n+1),...els,nav);
    if(!modal.contains(document.activeElement))$("close").focus();
  }
  function save(format,name){
    const data=model.output(report,format,key,lang);
    const blob=new Blob([data],{type:(format==="html"?"text/html":format==="markdown"?"text/markdown":"application/json")+";charset=utf-8"});
    const link=el("a");link.href=URL.createObjectURL(blob);link.download=name;
    document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(link.href),2000);
  }
  $("export").onclick=()=>{
    if(!report)return;
    const choices=["forward","reverse","html","markdown","summary"].map(format=>{
      const name=format==="html"?"review.html":format==="markdown"?"review.md":format==="summary"?"summary.json":format+".patch.json";
      const b=makeButton(t[format],()=>save(format,name),"download");
      b.dataset.format=format;b.append(svg("down"),el("small","",name));return b;
    });
    show(t.files,el("p","",t.fileHint),...choices);
  };
  $("guide").onclick=()=>show(t.guide,...t.guideText.flatMap(([a,b])=>[el("h3","",a),el("p","",b)]));
  $("close").onclick=()=>modal.close();
  modal.addEventListener("close",()=>{selected=null;body.replaceChildren()});
  $("lang").onclick=()=>{lang=lang==="zh"?"en":"zh";translate()};
  $("demo").onclick=()=>reset(true);$("clear").onclick=()=>reset(false);
  $("compare").onclick=compare;$("key").oninput=invalidate;
  $("swap").onclick=()=>{
    const prior=left.get();left.set(...right.get());right.set(...prior);
    if(left.value()&&right.value())compare();else invalidate();
  };
  $("search").oninput=()=>{page=0;drawList()};
  for(const [id,step] of [["prev",-1],["next",1]])$(id).onclick=()=>{
    page+=step;drawList();$("result").scrollIntoView({block:"start"});
  };
  document.addEventListener("keydown",e=>{
    if(modal.open){
      if(selected!==null&&["ArrowLeft","ArrowRight"].includes(e.key)){e.preventDefault();showEntry(selected+(e.key==="ArrowLeft"?-1:1))}
      return;
    }
    if((e.ctrlKey||e.metaKey)&&e.key==="Enter"){e.preventDefault();compare()}
    if(e.key==="/"&&!e.ctrlKey&&!e.metaKey&&!["INPUT","TEXTAREA"].includes(document.activeElement.tagName)&&report){e.preventDefault();$("search").focus()}
  });
  document.addEventListener("dragover",e=>e.preventDefault());
  document.addEventListener("drop",e=>e.preventDefault());
  translate();reset(true);
})(BranchGlass,GlassModel);
