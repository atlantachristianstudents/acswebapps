"use strict";
/* Leaderboard — offline only. Standings arrive by file/paste; nothing is sent anywhere. */
const SAMPLE={title:"Sample reading leaderboard",standings:[
 {name:"Esther",score:42,detail:"42 chapters"},{name:"Abigail",score:38,detail:"38 chapters"},
 {name:"Grace",score:38,detail:"38 chapters"},{name:"Daniel",score:31,detail:"31 chapters"},
 {name:"Chloe",score:27,detail:"27 chapters"},{name:"Ben",score:19,detail:"19 chapters"},
 {name:"Hannah",score:12,detail:"12 chapters"},{name:"Felix",score:5,detail:"5 chapters"}]};
let standings=[],title="Leaderboard",theme="clean";
const THEMES=["clean","festive","dark"];
function applyTheme(t){theme=THEMES.includes(t)?t:"clean";document.documentElement.dataset.theme=theme;
  const sel=$("theme");if(sel)sel.value=theme;
  try{localStorage.setItem("leaderboard-theme",theme)}catch(_){}}
const $=id=>document.getElementById(id);
function parseCSV(text){
  const rows=[];let row=[],cell="",q=false;
  for(let i=0;i<text.length;i++){const c=text[i];
    if(q){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++}else q=false}else cell+=c}
    else if(c==='"')q=true;else if(c===","){row.push(cell);cell=""}
    else if(c==="\n"||c==="\r"){if(c==="\r"&&text[i+1]==="\n")i++;row.push(cell);cell="";if(row.some(x=>x.trim()))rows.push(row);row=[]}
    else cell+=c}
  row.push(cell);if(row.some(x=>x.trim()))rows.push(row);return rows;
}
function normalize(list){
  return list.map(e=>{
    if(typeof e==="string")return{name:e.trim(),score:0,detail:""};
    return{name:String(e.name??e.Name??"").trim(),
      score:Number(e.score??e.points??e.chapters??e.count??0)||0,
      detail:String(e.detail??e.note??"")};
  }).filter(e=>e.name);
}
function parseImport(text){
  text=text.trim();if(!text)throw new Error("Nothing to import.");
  if(text.startsWith("{")||text.startsWith("[")){
    const data=JSON.parse(text);
    const list=Array.isArray(data)?data:(data.standings||data.leaderboard?.standings);
    if(!Array.isArray(list))throw new Error('JSON needs a "standings" array.');
    return{title:data.title||"Leaderboard",standings:normalize(list)};
  }
  const rows=parseCSV(text),head=rows[0].map(h=>h.trim().toLowerCase());
  const ni=head.indexOf("name"),si=head.findIndex(h=>["score","points","chapters","count"].includes(h)),di=head.indexOf("detail");
  const body=ni>=0?rows.slice(1):rows;
  return{title:"Leaderboard",standings:normalize(body.map(r=>({
    name:r[ni>=0?ni:0],score:si>=0?r[si]:(r[1]??0),detail:di>=0?r[di]:(r[2]??"")})))} ;
}
/* Competition ranking ("1224"): equal scores share a rank, next rank skips. */
function ranked(list){
  const sorted=[...list].sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name));
  let rank=0,prev=null;
  return sorted.map((e,i)=>{
    if(e.score!==prev){rank=i+1;prev=e.score}
    return{...e,rank};
  });
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function render(){
  $("title").textContent=title;
  const all=ranked(standings);
  const q=$("search").value.trim().toLowerCase();
  const topN=Number($("topN").value)||10;
  const shown=(q?all.filter(e=>e.name.toLowerCase().includes(q)):all.slice(0,topN));
  const medals=["🥇","🥈","🥉"];
  const podium=all.filter(e=>e.rank<=3).slice(0,3);
  const order=[podium[1],podium[0],podium[2]].filter(Boolean);
  $("podium").innerHTML=order.map(e=>
    `<div class="place${e.rank===1?" first":""}"><div class="medal">${medals[e.rank-1]}</div>
     <div class="pname">${escapeHtml(e.name)}</div><div class="pscore">${e.score}${e.detail?" · "+escapeHtml(e.detail):""}</div></div>`).join("");
  $("rows").innerHTML=shown.map(e=>
    `<tr class="${e.rank<=3?"top":""}"><td class="rank">${e.rank}</td><td>${escapeHtml(e.name)}</td>
     <td class="muted">${escapeHtml(e.detail)}</td><td class="score">${e.score}</td></tr>`).join("")
    ||'<tr><td colspan="4" class="muted">No standings yet — import a file or load the sample.</td></tr>';
  $("count").textContent=standings.length?`${standings.length} people`:"";
  try{localStorage.setItem("leaderboard-v1",JSON.stringify({title,standings}))}catch(_){}
}
function setData(d){title=d.title||"Leaderboard";standings=d.standings;render()}
function wire(){
  $("theme").onchange=e=>applyTheme(e.target.value);
  $("sample").onclick=()=>setData(structuredClone(SAMPLE));
  $("importPaste").onclick=()=>{try{setData(parseImport($("paste").value));$("status").textContent="Imported."}catch(e){$("status").textContent="Import failed: "+e.message}};
  $("file").onchange=async e=>{const f=e.target.files[0];if(!f)return;
    try{setData(parseImport(await f.text()));$("status").textContent="Imported "+f.name}catch(err){$("status").textContent="Import failed: "+err.message}};
  $("search").oninput=render;$("topN").onchange=render;
  $("present").onclick=async()=>{document.body.classList.add("presenting");
    try{await document.documentElement.requestFullscreen()}catch(_){}};
  document.addEventListener("fullscreenchange",()=>{if(!document.fullscreenElement)document.body.classList.remove("presenting")});
  document.addEventListener("keydown",e=>{if(e.key==="Escape")document.body.classList.remove("presenting")});
}
if(typeof document!=="undefined"){
  try{const d=JSON.parse(localStorage.getItem("leaderboard-v1"));if(d){title=d.title||title;standings=d.standings||[]}}catch(_){}
  theme=document.documentElement.dataset.theme||"clean";wire();applyTheme(theme);render();
  ACSDeepLink.load(m=>{$("status").textContent=m}).then(d=>{if(d&&Array.isArray(d.standings)){setData({title:d.title,standings:normalize(d.standings)});$("status").textContent="Loaded from link."}});
}
if(typeof module!=="undefined")module.exports={parseImport,parseCSV,normalize,ranked,THEMES};
