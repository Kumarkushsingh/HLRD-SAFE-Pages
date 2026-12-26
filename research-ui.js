import {names,summary} from "./analytics-core.js";
export function element(tag,text,cls){
 const node=document.createElement(tag);
 if(text!==undefined)node.textContent=text;
 if(cls)node.className=cls;
 return node;
}
export function svg(tag,attrs={},value){
 const node=document.createElementNS("http://www.w3.org/2000/svg",tag);
 for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
 if(value!==undefined)node.textContent=value;
 return node;
}
// Shared summary visual, calculated only from the canonical campaign records.
export function renderSystemBars(target,records){
 target.replaceChildren(...summary(records).map(r=>{
  const a=element("article",undefined,"overview-system"),t=element("div",undefined,"analytics-track"),f=element("span");
  f.dataset.system=r.system;f.style.width=r.rate+"%";t.append(f);
  a.append(element("h4",r.system+" · "+names[r.system]),element("strong",r.rate.toFixed(1)+"%"),t,element("p",r.passed+" / "+r.total+" validated feasible","chart-note"));
  return a;
 }));
}
