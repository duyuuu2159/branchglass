/* Optional: playwright-core and Chromium. Uses an offline, temporary context. */
"use strict";
const path=require("node:path"),fs=require("node:fs"),a=require("node:assert/strict");
const {chromium}=require("playwright-core"),{pathToFileURL}=require("node:url");
const tree=require("../src/tree.js"),model=require("../src/model.js");
const root=path.resolve(__dirname,"..");
const url=pathToFileURL(path.resolve(process.env.STUDIO_PATH||path.join(root,"index.html"))).href;
const out=path.resolve(process.env.QA_OUT||path.join(root,"dist/qa"));
fs.mkdirSync(out,{recursive:true});
const save=name=>path.join(out,name);
const widths=[320,350,375,385,386,390,412,430,480,529,530,531,610,730,731,820,850,851,950,951,1024,1110,1111,1280,1440,1680];
async function run(){
  const browser=await chromium.launch({executablePath:process.env.BROWSER_EXE,headless:true});
  const http=[],errors=[],problems=[];
  try{
    async function context(mobile=false){
      const ctx=await browser.newContext({locale:mobile?"en-GB":"zh-CN",offline:true,hasTouch:mobile,acceptDownloads:true,
        viewport:{width:mobile?390:1440,height:mobile?844:1050}});
      ctx.on("request",r=>{if(/^https?:/.test(r.url()))http.push(r.url())});
      ctx.on("page",p=>{
        p.on("pageerror",e=>errors.push(e.message));
        p.on("console",m=>{if(m.type()==="error")errors.push(m.text())});
        p.setDefaultTimeout(5000);
      });
      return ctx;
    }
    const ctx=await context(),p=await ctx.newPage();
    p.on("dialog",d=>d.accept());
    const click=sel=>p.click(sel);
    const shot=async n=>p.screenshot({path:save(n+".png"),fullPage:true});
    const number=async()=>Number(await p.textContent("#num"));
    async function replace(before,after,key="id"){
      await p.fill("#left",before);await p.fill("#right",after);await p.fill("#key",key);
      await p.keyboard.press("Control+Enter");
    }
    async function get(format){
      const [dl]=await Promise.all([p.waitForEvent("download"),click('[data-format="'+format+'"]')]);
      const dest=save(dl.suggestedFilename());await dl.saveAs(dest);
      a.equal(await dl.failure(),null);return fs.readFileSync(dest,"utf8");
    }
    await p.goto(url);
    a.equal(await p.getAttribute("html","lang"),"zh-CN");a.equal(await number(),8);
    await shot("desktop-zh");
    a.equal(await p.locator("#L .gutter .move").textContent(),"6");
    a.equal(await p.locator("#R .gutter .move").textContent(),"5");
    for(const lang of ["zh","en"]){
      if(lang==="en"){await click("#lang");await p.setViewportSize({width:1440,height:1050});await shot("desktop-en")}
      for(const width of widths){
        await p.setViewportSize({width,height:width<600?844:930});
        const issues=await p.evaluate(()=>{
          const bad=[];
          if(document.documentElement.scrollWidth>innerWidth)bad.push("page > viewport");
          for(const node of document.querySelectorAll(".wrap,.control,.key,.key>span,.actions,.editorTop,.toolbar,.brand,#tabs,button:not(.row),#state")){
            if(!node.clientWidth)continue;
            if(node.scrollWidth>node.clientWidth+3)bad.push([node.id||node.className||node.tagName,node.clientWidth,node.scrollWidth]);
          }
          for(const group of document.querySelectorAll(".key,.actions,.bar,.control,.editorTop,.toolbar")){
            const boxes=Array.from(group.children,n=>n.getBoundingClientRect()).filter(b=>b.width>2&&b.height>2);
            for(const [i,b] of boxes.entries())for(const c of boxes.slice(0,i)){
              if(Math.min(b.right,c.right)>Math.max(b.left,c.left)+2&&Math.min(b.bottom,c.bottom)>Math.max(b.top,c.top)+2)bad.push("overlap "+group.className);
            }
          }
          return bad;
        });
        if(issues.length)problems.push([lang,width,issues]);
        if(width===390&&lang==="zh")await shot("mobile-zh");
      }
    }
    a.deepEqual(problems,[]);
    await click("#lang");await p.setViewportSize({width:1440,height:950});
    await click('[data-op="move"]');a.equal(await p.locator("button.row").count(),1);
    await click("button.row");a.match(await p.innerText("#body"),/T02/);
    await click(".jump");
    a.deepEqual(JSON.parse(await p.evaluate(()=>{const t=document.querySelector("#left");return t.value.slice(t.selectionStart,t.selectionEnd)})),
      JSON.parse(model.demo.left).shows[1]);
    await click('[data-op="all"]');await p.keyboard.press("/");
    a.equal(await p.evaluate(()=>document.activeElement.id),"search");
    await p.keyboard.type("SHOWS/0");a.equal(await p.locator("button.row").count(),2);
    await p.locator("button.row").first().click();await p.keyboard.press("ArrowRight");
    a.equal(await p.locator("#body pre").first().textContent(),'"19:15"');
    await p.screenshot({path:save("review-zh.png")});
    await p.keyboard.press("Escape");await click("#export");
    const report=tree.review(model.demo.left,model.demo.right,"id");
    for(const fmt of ["forward","reverse","html","markdown","summary"]){
      const text=await get(fmt);
      a.equal(text,model.output(report,fmt,"id","zh"));
    }
    a.equal(fs.readFileSync(save("review.md"),"utf8"),model.output(report,"markdown","id","zh"));
    await click("#close");await click("#lang");await click("#export");
    a.equal(await get("markdown"),model.output(report,"markdown","id","en"));
    await click("#close");await click("#lang");
    const proof=await ctx.newPage();await proof.goto(pathToFileURL(save("review.html")).href);
    a.equal(await proof.locator("tbody tr").count(),8);
    await proof.pdf({path:save("review.pdf"),format:"A4",printBackground:true});
    await proof.setViewportSize({width:320,height:780});
    a.ok(await proof.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await proof.close();
    await click("#swap");a.equal(await p.inputValue("#left"),model.demo.right);
    await click("#clear");a.equal(await p.inputValue("#left"),"");a.ok(await p.isDisabled("#export"));
    await replace('{"x":1,\n "x":2}',"[]");a.match(await p.innerText("#alert"),/重复键.*2 行/);
    await click("#alert button");a.equal(await p.evaluate(()=>document.activeElement.id),"left");
    await replace('[{"id":1},{"id":1}]','[{"id":2}]');
    a.ok(await p.isVisible("#warning"));await click("#warning summary");a.match(await p.innerText("#warning"),/缺少唯一/);
    await replace('{"a":1}',' { "a" : 1 }');a.equal(await number(),0);a.ok(!await p.isDisabled("#export"));
    const big="1000000000000000000000007";
    await replace("[0]","["+big+",-0,1.00,1E999]");
    await click("#R .format");a.ok((await p.inputValue("#right")).includes(big));a.equal(await number(),4);
    await p.fill("#left","true");a.ok(await p.isDisabled("#export"));
    await click("#compare");a.equal(await number(),1);
    await replace("[]",JSON.stringify(Array.from({length:109},(_,i)=>i)));
    a.equal(await p.locator("button.row").count(),50);await click("#next");await click("#next");
    a.equal(await p.locator("button.row").count(),9);a.ok(await p.isDisabled("#next"));
    await click("#prev");await p.fill("#search","/108");a.equal(await p.locator("button.row").count(),1);
    await replace("[]",JSON.stringify(Array.from({length:15000},(_,i)=>i+5)));
    a.equal(await number(),15000);a.equal(await p.locator("button.row").count(),50);
    a.ok(!await p.locator("#R .enhanced").count());await click("#clear");
    await p.setInputFiles("#L input[type=file]",path.join(root,"examples/before.json"));
    await p.waitForFunction(()=>document.querySelector("#left").value.includes("Afterglow"));
    await p.evaluate(s=>{
      const dataTransfer=new DataTransfer();
      dataTransfer.items.add(new File([s],"修订.json",{type:"application/json"}));
      document.querySelector("#R").dispatchEvent(new DragEvent("drop",{dataTransfer,bubbles:true,cancelable:true}));
    },model.demo.right);
    await p.waitForFunction(()=>document.querySelector("#R .file").textContent==="修订.json");
    await p.fill("#key","id");await click("#compare");a.equal(await number(),8);
    await p.setInputFiles("#L input[type=file]",{name:"broken.json",mimeType:"application/json",buffer:Buffer.from([0xff])});
    await p.waitForSelector("#alert");a.match(await p.innerText("#alert"),/UTF-8/);a.equal(await p.inputValue("#left"),model.demo.left);
    await click("#demo");a.equal(await number(),8);
    await click("#guide");a.match(await p.innerText("#body"),/2,500/);await p.keyboard.press("Escape");
    a.equal(await p.evaluate(()=>localStorage.length+sessionStorage.length),0);
    const mobile=await context(true);
    await mobile.addInitScript(()=>{for(const key of ["localStorage","sessionStorage"])Object.defineProperty(window,key,{get(){throw Error("Storage is disabled")}})});
    const m=await mobile.newPage();await m.goto(url);
    a.equal(await m.getAttribute("html","lang"),"en");await m.tap("#lang");await m.tap("#swap");
    a.equal(await m.inputValue("#right"),model.demo.left);
    await m.tap('[data-op="replace"]');await m.locator("button.row").first().tap();
    a.ok(await m.isVisible("dialog"));await m.tap("#close");await m.tap("#export");
    a.ok(await m.evaluate(()=>document.querySelector("dialog").scrollWidth<=document.querySelector("dialog").clientWidth));
    await m.tap("#close");await m.tap("#clear");a.ok(await m.isDisabled("#export"));
    a.deepEqual(http,[]);a.deepEqual(errors,[]);
    console.log("PASS: "+widths.length+" widths × 2 languages, keyboard, touch, source jumps, file import/drop, UTF-8 failures, duplicate keys, 15000 edits, 6 exact downloads (including bilingual Markdown), review reopened and printed. No storage required, no HTTP or page errors.");
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
