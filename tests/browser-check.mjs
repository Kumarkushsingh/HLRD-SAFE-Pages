import {chromium} from "playwright";
import {createServer} from "node:http";
import {readFile, mkdir} from "node:fs/promises";
import {resolve,extname} from "node:path";
import {execFileSync} from "node:child_process";
import assert from "node:assert/strict";
const root=resolve(import.meta.dirname,".."),prefix="/HLRD-SAFE-Pages/",output=resolve(root,"browser-artifacts");
await mkdir(output,{recursive:true});
const mime={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".json":"application/json",".webp":"image/webp",".csv":"text/csv; charset=utf-8"};
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,"http://localhost");
  if(!url.pathname.startsWith(prefix))throw Error("not found");
  const path=resolve(root,decodeURIComponent(url.pathname.slice(prefix.length))||"index.html");
  if(!path.startsWith(root+"/"))throw Error("not found");
  const bytes=await readFile(path);res.writeHead(200,{"Content-Type":mime[extname(path)]||"application/octet-stream","Cache-Control":"no-store"});res.end(bytes);
 }catch{res.writeHead(404);res.end("Not found");}
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const base="http://localhost:"+server.address().port+prefix;
let browser;
const errors=[];
let assertions=0;
function check(condition,label){assert.ok(condition,label);assertions++;console.log("PASS:",label);}
try{
 browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
 const context=await browser.newContext({viewport:{width:1440,height:960},colorScheme:"light",acceptDownloads:true});
 const page=await context.newPage();page.on("pageerror",e=>errors.push(e.message));
 const wait=async(selector)=>page.locator(selector).waitFor({state:"visible",timeout:15000});
 const navigate=async(url,selector)=>{await page.goto(base+url,{waitUntil:"networkidle"});if(selector)await wait(selector);};
 const screenshot=async(name)=>page.screenshot({path:resolve(output,name+".png"),fullPage:false,animations:"disabled"});
 const noOverflow=async(label)=>{
  const size=await page.evaluate(()=>{
   const width=document.documentElement.scrollWidth;
   const offenders=width>innerWidth+2?[...document.querySelectorAll("body *")].filter(el=>{
     const r=el.getBoundingClientRect();
     if(!r.width||r.right<=innerWidth+2)return false;
     for(let p=el.parentElement;p&&p!==document.body;p=p.parentElement)if(/auto|scroll|hidden|clip/.test(getComputedStyle(p).overflowX))return false;
     return true;
   }).slice(0,12).map(el=>({tag:el.tagName,id:el.id,className:el.getAttribute("class"),right:Math.round(el.getBoundingClientRect().right)})):[];
   return {width,viewport:innerWidth,offenders};
  });
  check(size.width<=size.viewport+2,label+" no horizontal page overflow: "+JSON.stringify(size));
 };
 await navigate("index.html","#overview-bars .overview-system:first-child");
 check(await page.locator("#overview-bars .overview-system").count()===3,"homepage system comparison");
 check(await page.locator(".launch-card").count()===6,"research tool integration");
 await noOverflow("homepage desktop");await screenshot("desktop-home-light");
 check(await page.locator("#architecture-player,#campaign-interactive,#explorer,#disruption").count()===0,"landing page contains no duplicated detailed tools");
 await navigate("index.html#framework","#architecture-player");
 check(page.url().includes("framework.html"),"legacy framework hash redirects");
 await page.locator("#architecture-next").click();
 check((await page.locator("#architecture-position").innerText()).length>0,"architecture player navigation");
 await page.locator("#demo-scenarios input[value=hub_failure]").check();
 check((await page.locator("#replay-scenario").innerText()).includes("Hub failure"),"relocated archived workflow replay");
 await noOverflow("framework desktop");await screenshot("desktop-framework-light");
 await navigate("index.html#reproduce","#sources");
 check(page.url().includes("reproducibility.html"),"legacy reproducibility hash redirects");
 await noOverflow("reproducibility desktop");await screenshot("desktop-reproducibility-light");
 await navigate("index.html?case=MH16.route_blockage.M2#case-detail","#case-dialog");
 check(page.url().includes("analytics.html")&&(await page.locator("#detail-title").innerText()).includes("MH16 · M2"),"legacy exact case permalink redirects");
 await page.locator(".case-stage-expander summary").click();
 await page.locator("#case-dialog .replay-steps button").nth(2).click();
 check(await page.locator("#case-stage-detail a").getAttribute("href")==="./framework.html#code-repair","canonical case repair evidence link");
 await page.locator("#close-dialog").click();
 await wait("#campaign-interactive");
 check(await page.locator("#campaign-chart .campaign-bar").count()===18,"relocated objective profile chart");
 await page.locator("#global-search").click();await wait("#global-command");
 await page.locator("#command-input").fill("MH1 M2 hub failure");
 await page.locator("#command-results a").filter({hasText:"MH1 · M2 · Hub failure"}).waitFor({state:"visible"});
 await page.locator("#command-results a").filter({hasText:"MH1 · M2 · Hub failure"}).click();
 await wait("#case-dialog");check((await page.locator("#detail-title").innerText()).includes("MH1 · M2"),"global search opens exact case");
 await page.locator("#save-case").click();check((await page.locator("#save-case").innerText()).includes("Remove"),"case notebook save");
 await page.locator("#close-dialog").click();check(await page.locator("#saved-list .saved-card").count()===1,"notebook lists saved case");
 await page.locator("#matrix-system").selectOption("M0");check(await page.locator("#profile-matrix-rows .matrix-cell.fail").count()===54,"profile matrix M0 outcomes");
 await page.locator("#matrix-system").selectOption("M2");check(await page.locator("#profile-matrix-rows .matrix-cell.pass").count()===54,"profile matrix M2 outcomes");
 await page.locator("#system").selectOption("M2");await page.locator("#scenario").selectOption("route_blockage");
 check((await page.locator("#result-count").innerText()).includes("18 of 162"),"combined filters");
 await page.locator("#records input").nth(0).check();await page.locator("#records input").nth(1).check();
 check(await page.locator("#compare-content article").count()===2,"side-by-side case comparison");
 for(const [button,ext] of [["export-csv",".csv"],["export-json",".json"]]){
  const promise=page.waitForEvent("download");await page.locator("#"+button).click();const download=await promise;check(download.suggestedFilename().endsWith(ext),"filtered "+ext+" export");await download.saveAs(resolve(output,"filtered"+ext));
 }
 await page.evaluate(()=>{window.print=()=>{};});
 await page.locator("#print-report").click();check(await page.locator("#print-content tbody tr").count()===18,"report includes every filtered row");
 check(await page.locator("#print-content svg").count()===2,"report embeds two vector charts");
 await page.emulateMedia({media:"print"});await page.pdf({path:resolve(output,"campaign-report.pdf"),preferCSSPageSize:true,printBackground:true});await page.emulateMedia({media:"screen"});
 const pdfText=execFileSync("pdftotext",[resolve(output,"campaign-report.pdf"),"-"],{encoding:"utf8"});
 for(const txt of ["Archived campaign report","Validated feasible","MH18","route"]){check(pdfText.toLowerCase().includes(txt.toLowerCase()),"PDF text: "+txt);}
 const pdfInfo=execFileSync("pdfinfo",[resolve(output,"campaign-report.pdf")],{encoding:"utf8"});check(/Pages:\s+[1-9]/.test(pdfInfo),"PDF has rendered pages");
 execFileSync("pdftoppm",["-f","1","-l","1","-r","125","-png",resolve(output,"campaign-report.pdf"),resolve(output,"report-preview")]);
 await page.locator("#theme-toggle").click();check(await page.locator("html").getAttribute("data-theme")==="dark","dark mode toggles");
 await page.evaluate(()=>scrollTo(0,0));await screenshot("desktop-campaign-dark");
 await navigate("experiments.html","#studies");check(await page.locator("html").getAttribute("data-theme")==="dark","theme persists across pages");
 await page.locator("#demand-point").selectOption("125");check((await page.locator("#sensitivity-stats").innerText()).includes("15,352.76"),"archived sensitivity point");
 await page.locator("#ab-profile").selectOption("MH9");await page.locator("#ab-scenario").selectOption("standard");check(await page.locator("#ablation-rows tr").count()===5,"paired branch filter");
 await noOverflow("experiments desktop");await screenshot("desktop-experiments-dark");
 await navigate("lab.html?scenario=hub_failure","#network-body");check(await page.locator("#network-scenario").inputValue()==="hub_failure","network deep link");
 await page.locator("#network-scenario").selectOption("route_blockage");await page.locator("#network-city").selectOption("3");
 check((await page.locator("#city-info").innerText()).includes("Aurangabad"),"archived route-blockage assignment");
 await page.locator("#network-threshold").selectOption("20");check((await page.locator("#network-routes").innerText()).includes("No archived paths"),"route threshold filter");
 await page.locator("#lab-profile").selectOption("MH18");check((await page.locator("#profile-stats").innerText()).includes("150 t"),"formulation profile controls");
 await page.locator("#network").scrollIntoViewIfNeeded();await screenshot("desktop-network-dark");
 await navigate("index.html#route-blockage","#route-blockage [data-comparison=cards] article:first-child");
 check(page.url().includes("lab.html")&&await page.locator("#disruption").isHidden(),"legacy route blockage comparison redirects");
 check(await page.locator("#route-blockage [data-comparison=cards] article").count()===2,"two archived comparison maps preserved");
 await page.locator("#comparison-select").selectOption("disruption");
 await wait("#disruption [data-comparison=cards] article:first-child");
 check(await page.locator("#route-blockage").isHidden(),"single active side-by-side network comparison");
 await page.locator("#maharashtra summary").click();check(await page.locator("#network-plot .city").count()===10,"original city topology retained");
 await page.locator("#maharashtra summary").click();
 await noOverflow("network comparisons desktop");await screenshot("desktop-network-comparison-dark");
 await context.route("https://hlrd-safe-api.onrender.com/**",async route=>{
  const url=new URL(route.request().url());
  const campaign=JSON.parse(await readFile(resolve(root,"campaign.json"),"utf8"));
  let data;
  if(url.pathname==="/healthz")data={status:"ok",release:"v0.1.1",mode:"archived-read-only",validated_at_startup:true};
  else if(url.pathname==="/v1/cases"){const rows=campaign.cases.filter(r=>r.system===url.searchParams.get("system")&&r.scenario===url.searchParams.get("scenario"));data={total:rows.length,cases:rows.slice(0,5)};}
  else if(url.pathname==="/v1/campaign")data=campaign;
  else return route.abort();
  await route.fulfill({json:data,headers:{"access-control-allow-origin":"*"}});
 });
 await navigate("api.html","#api-form");
 await page.locator("#api-check").click();
 await page.waitForFunction(()=>document.querySelector("#api-health").textContent.includes("Connected"));
 check(true,"API explorer health fixture");
 await page.locator("#api-endpoint").selectOption("/v1/cases");
 await page.locator("#api-system").selectOption("M2");
 await page.locator("#api-scenario").selectOption("hub_failure");
 await page.locator("#api-send").click();
 await page.waitForFunction(()=>document.querySelector("#api-result-status").textContent.includes("Request succeeded"));
 check(JSON.parse(await page.locator("#api-response").innerText()).total===18,"API explorer filtered fixture");
 await noOverflow("API desktop");await screenshot("desktop-api-dark");
 await page.locator("#api-source").selectOption("api");
 await navigate("analytics.html","#dashboard");
 await page.waitForFunction(()=>document.querySelector(".evidence-source")?.textContent.includes("API archive"));
 check(true,"opt-in API archive source fixture");
 await context.unroute("https://hlrd-safe-api.onrender.com/**");
 await context.route("https://hlrd-safe-api.onrender.com/**",route=>route.abort());
 await navigate("analytics.html","#dashboard");
 await page.waitForFunction(()=>document.querySelector(".evidence-source")?.textContent.includes("local archive fallback"));
 check(true,"API failure recovers with bundled archive");
 await navigate("api.html","#api-form");
 await page.locator("#api-source").selectOption("archive");
 await context.unroute("https://hlrd-safe-api.onrender.com/**");
 await navigate("notebook.html","#notebook-form");
 await page.locator("#draft-title").fill("Browser test draft");
 await page.locator("#draft-profile").selectOption("MH18");
 check((await page.locator("#draft-controls").innerText()).includes("150"),"notebook profile grounding");
 await page.getByRole("button",{name:"Save on this device"}).click();
 check((await page.locator("#draft-list").innerText()).includes("Browser test draft"),"notebook saves device draft");
 await navigate("notebook.html","#notebook-form");
 check((await page.locator("#draft-list").innerText()).includes("Browser test draft"),"notebook device draft persists");
 check(await page.locator("#draft-cloud-save").isDisabled(),"cloud locked by default");
 await context.route("https://hlrd-safe-api.onrender.com/v1/workspace/**",async route=>{
  const req=route.request();const auth=req.headers()["authorization"];
  if(auth!=="Bearer browser-fixture-key-not-for-production-use")return route.fulfill({status:401,json:{detail:"Unauthorized"},headers:{"access-control-allow-origin":"*"}});
  if(req.method()==="GET")return route.fulfill({json:{total:0,records:[]},headers:{"access-control-allow-origin":"*"}});
  const data=req.postDataJSON();return route.fulfill({json:{...data,id:req.url().split("/").pop(),status:"draft",updated_at:"2026-12-26T00:00:00Z"},headers:{"access-control-allow-origin":"*"}});
 });
 await page.locator("#cloud-key").fill("browser-fixture-key-not-for-production-use");
 await page.locator("#cloud-unlock").click();
 await page.waitForFunction(()=>document.querySelector("#cloud-status").textContent.includes("Unlocked"));
 await page.locator("#draft-title").fill("Cloud fixture");
 await page.locator("#draft-cloud-save").click();
 await page.waitForFunction(()=>document.querySelector("#draft-status").textContent.includes("Saved to private cloud"));
 check((await page.locator("#draft-list").innerText()).includes("Cloud fixture"),"notebook cloud save fixture");
 await page.locator("#cloud-lock").click();check(!(await page.locator("#draft-list").innerText()).includes("Cloud fixture"),"locking clears cloud records");
 await context.unroute("https://hlrd-safe-api.onrender.com/v1/workspace/**");
 await noOverflow("notebook desktop");await screenshot("desktop-notebook-dark");
 await navigate("live.html","#download");check((await page.locator("main").innerText()).includes("local-runner/runner.py"),"local runner setup instructions");
 await page.evaluate(async()=>{await navigator.serviceWorker.ready;});await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 check(await page.evaluate(async()=>{const names=await caches.keys();return names.some(x=>x.startsWith("hlrd-safe-pages-offline-"));}),"offline cache installed in real browser");
 await context.setOffline(true);
 for(const [url,selector] of [["analytics.html","#dashboard"],["experiments.html","#studies"],["lab.html","#network-body"],["framework.html","#architecture-player"],["reproducibility.html","#sources"],["api.html","#api-form"],["notebook.html","#notebook-form"],["index.html","#overview-bars .overview-system:first-child"]]){
  await page.goto(base+url,{waitUntil:"domcontentloaded"});await wait(selector);check(true,"offline navigation and data: "+url);
 }
 await context.setOffline(false);
 await page.setViewportSize({width:390,height:844});
 for(const [url,selector] of [["index.html","#overview-bars .overview-system:first-child"],["analytics.html","#dashboard"],["experiments.html","#studies"],["lab.html","#network-body"],["framework.html","#architecture-player"],["reproducibility.html","#sources"],["live.html","#download"],["api.html","#api-form"],["notebook.html","#notebook-form"]]){
  await navigate(url,selector);await noOverflow(url+" mobile");await screenshot("mobile-"+url.replace(".html","")+"-dark");
 }
 await page.locator("#nav-toggle").click();check(await page.locator("#primary-nav").isVisible(),"mobile navigation opens");
 await page.locator("#primary-nav a").filter({hasText:"Campaign"}).click();await wait("#dashboard");
 check(await page.locator("#saved-list .saved-card").count()===1,"notebook persists across navigation");
 check(errors.length===0,"no uncaught browser errors: "+errors.join("; "));
 console.log("BROWSER CHECKS PASSED:",assertions);
 await context.close();
}finally{await browser?.close();await new Promise(r=>server.close(r));}
