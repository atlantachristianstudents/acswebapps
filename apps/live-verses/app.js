/* Live Verses — live transcription + verse detection + rolling display.
   Speech recognition uses the browser's Web Speech API. In Chrome/Edge
   that service may send audio to the browser vendor for recognition;
   this app itself sends no audio or transcript anywhere. */
(function(){
"use strict";
var D=window.LiveVersesDetector;
var $=function(id){return document.getElementById(id);};
var settings={version:"rcv",lang:"en-US",confidence:0,sensitivity:"context",autoAdvance:6,previous:3};
try{Object.assign(settings,JSON.parse(localStorage.getItem("live-verses-settings")||"{}"));}catch(_){}
function saveSettings(){try{localStorage.setItem("live-verses-settings",JSON.stringify(settings));}catch(_){}}
var segments=[],verses=[],displayQueue=[],pinned=null,seenRefCounts={},cumulative="";
var recognition=null,listening=false,demoTimer=null,advanceTimer=null,startedAt=null;
var lastFinalAt=null,prevInterim=null; /* timing for pause-as-boundary detection */

/* ---------- Bible text (same sources/cache approach as Verse Inserter) ---------- */
var TRANSLATIONS=[
 {code:"rcv",name:"Recovery Version",short:"RcV"},
 {code:"kjv",name:"King James Version",short:"KJV",file:"en_kjv.json"},
 {code:"asv",name:"American Standard Version",short:"ASV",file:"en_asv.json"},
 {code:"web",name:"World English Bible",short:"WEB",file:"en_web.json"},
 {code:"ylt",name:"Young's Literal Translation",short:"YLT",file:"en_ylt98.json"},
 {code:"darby",name:"Darby's Translation",short:"Darby",file:"en_darby.json"},
 {code:"bbe",name:"Bible in Basic English",short:"BBE",file:"en_bbe.json"},
 {code:"dra",name:"Douay-Rheims Bible",short:"Douay-Rheims",file:"en_dra.json"}];
var REMOTE_BASE="https://raw.githubusercontent.com/thiagobodruk/bible/master/json/";
var DB_NAME="live-verses-database",FIFTEEN_DAYS=15*24*60*60*1000,EXPECTED=31103;
var rcvMap=null,transData={};
function openDb(){return new Promise(function(res,rej){var rq=indexedDB.open(DB_NAME,1);
 rq.onupgradeneeded=function(){if(!rq.result.objectStoreNames.contains("data"))rq.result.createObjectStore("data");};
 rq.onsuccess=function(){res(rq.result);};rq.onerror=function(){rej(rq.error);};});}
function idbGet(k){return openDb().then(function(db){return new Promise(function(res,rej){
 var rq=db.transaction("data","readonly").objectStore("data").get(k);
 rq.onsuccess=function(){res(rq.result||null);};rq.onerror=function(){rej(rq.error);};});});}
function idbPut(k,v){return openDb().then(function(db){return new Promise(function(res,rej){
 var tx=db.transaction("data","readwrite");tx.objectStore("data").put(v,k);
 tx.oncomplete=res;tx.onerror=function(){rej(tx.error);};});});}
function normBook(s){return String(s).toLowerCase().replace(/^(\d)\s*/,"$1").replace(/[. ]/g,"");}
var RCV_LOOKUP={};D.BOOKS.forEach(function(b,i){RCV_LOOKUP[normBook(b[1])]=i;RCV_LOOKUP[normBook(b[0])]=i;});
RCV_LOOKUP[normBook("Psalms")]=18;RCV_LOOKUP[normBook("Song of Songs")]=21;RCV_LOOKUP[normBook("SS")]=21;
function parseRcv(text){var map={},lines=text.split(/\r?\n/),pat=/^([1-3]?\s?[A-Za-z .-]+?)\s+(\d+):(\d+)\s+(.*)$/,count=0;
 for(var i=0;i<lines.length;i++){var line=lines[i].trim();if(!line)continue;
  var m=line.match(pat);if(!m)return null;var book=RCV_LOOKUP[normBook(m[1])];
  if(book===undefined)return null;map[book+":"+m[2]+":"+m[3]]=m[4];count++;}
 return count===EXPECTED?map:null;}
function loadRcv(){if(rcvMap)return Promise.resolve(rcvMap);
 var last=0;try{last=Number(localStorage.getItem("live-verses-rcv-last-fetch"))||0;}catch(_){}
 var expired=!last||Date.now()-last>FIFTEEN_DAYS;
 return idbGet("rcv-text-v1").catch(function(){return null;}).then(function(text){
  if(text&&!expired){var p=parseRcv(text);if(p){rcvMap=p;return p;}}
  return fetch("https://cdn.rapidfile.cc/FHh3yuZT6Fzl/RcV").then(function(r){
   if(!r.ok)throw new Error("Could not load verse text. Check your connection.");return r.text();})
  .then(function(fresh){var parsed=parseRcv(fresh);
   if(!parsed)throw new Error("Verse text looked incomplete; try again when online.");
   rcvMap=parsed;idbPut("rcv-text-v1",fresh).catch(function(){});
   try{localStorage.setItem("live-verses-rcv-last-fetch",String(Date.now()));}catch(_){}
   return parsed;}).catch(function(err){
   if(text){var p2=parseRcv(text);if(p2){rcvMap=p2;return p2;}}throw err;});});}
function validateBooks(data){if(!Array.isArray(data)||data.length!==66)return null;
 for(var i=0;i<66;i++){if(!data[i]||!Array.isArray(data[i].chapters))return null;}return data;}
function loadTranslation(code){var entry=TRANSLATIONS.filter(function(t){return t.code===code;})[0];
 if(code==="rcv")return loadRcv();
 if(transData[code])return Promise.resolve(transData[code]);
 return idbGet("trans:"+code).catch(function(){return null;}).then(function(raw){
  if(raw){try{var s=validateBooks(JSON.parse(raw));if(s){transData[code]=s;return s;}}catch(_){}}
  return fetch(REMOTE_BASE+entry.file).then(function(r){if(!r.ok)throw new Error("Could not load "+entry.short+".");return r.text();})
  .then(function(text){var parsed=validateBooks(JSON.parse(text.replace(/^\uFEFF/,"")));
   if(!parsed)throw new Error(entry.short+" arrived in an unexpected format.");
   transData[code]=parsed;idbPut("trans:"+code,text).catch(function(){});return parsed;});});}
function clean(t){return String(t==null?"":t).replace(/\s+([,.;:!?%])/g,"$1").replace(/\s+/g," ").trim();}
function lookup(r){var code=settings.version,out=[];
 if(code==="rcv"){if(!rcvMap)return null;
  var end=r.wholeChapter?999:r.verseEnd;
  for(var v=r.wholeChapter?1:r.verseStart;v<=end;v++){
   var t=rcvMap[r.book+":"+r.chapter+":"+v];if(t===undefined)break;
   out.push({verse:v,text:clean(t)});}
 }else{var data=transData[code];if(!data)return null;
  var chap=(data[r.book]&&data[r.book].chapters[r.chapter-1])||[];
  var e=r.wholeChapter?chap.length:Math.min(r.verseEnd,chap.length);
  for(var i=r.wholeChapter?1:r.verseStart;i<=e;i++)out.push({verse:i,text:clean(chap[i-1])});}
 return out;}

/* ---------- Transcript + detection ---------- */
function stamp(){if(!startedAt)startedAt=Date.now();
 var s=Math.floor((Date.now()-startedAt)/1000);
 return String(Math.floor(s/60)).padStart(2,"0")+":"+String(s%60).padStart(2,"0");}
function refKey(r){return [r.book,r.chapter,r.verseStart,r.verseEnd,r.wholeChapter?1:0].join(":");}
function foundRefs(text){
 var found=D.detectSpoken(text).refs.filter(function(r){return !r.unresolved;});
 if(settings.sensitivity==="strict")found=found.filter(function(r){return !r.inferred;});
 return found;
}
function foundRefsSegments(segs){
 var found=D.detectSpokenSegments(segs).refs.filter(function(r){return !r.unresolved;});
 if(settings.sensitivity==="strict")found=found.filter(function(r){return !r.inferred;});
 return found;
}
function addSegment(text,confidence,meta){
 text=text.trim();if(!text)return;
 meta=meta||{};
 var now=meta.at||Date.now();
 var seg={text:text,time:stamp(),confidence:confidence==null?null:confidence,refs:[],
  at:now,pauseBeforeMs:meta.pauseBeforeMs!=null?meta.pauseBeforeMs:
   (segments.length&&lastFinalAt?now-lastFinalAt:null)};
 segments.push(seg);lastFinalAt=now;prevInterim=null;
 cumulative+=(cumulative?" ":"")+text;
 renderCaptions();
 var counts={};
 foundRefsSegments(segments).forEach(function(r){
  var key=refKey(r);
  counts[key]=(counts[key]||0)+1;
  if(counts[key]>(seenRefCounts[key]||0)){
   seg.refs.push(r);enqueueVerse(r,seg,false);
  }else{
   /* already shown provisionally from interim — confirm it */
   var prov=verses.filter(function(v){return v.provisional&&v.key===key;})[0];
   if(prov){prov.provisional=false;seg.refs.push(r);renderVerses();}
  }});
 /* provisional refs the final transcript didn't confirm were mishears */
 verses.filter(function(v){return v.provisional;}).forEach(function(v){
  v.dismissed=true;v.provisional=false;
  displayQueue=displayQueue.filter(function(q){return q!==v;});
  if(seenRefCounts[v.key])seenRefCounts[v.key]--;
 });
 seenRefCounts=counts;renderCaptions();renderVerses();
}
/* Run detection on interim results too so verses appear while speaking.
   Provisional items are confirmed (or removed) when the final lands. */
function detectInterim(interim){
 if(!interim)return;
 var counts={};
 var interimSeg={text:interim,at:Date.now(),
  pauseBeforeMs:lastFinalAt?Date.now()-lastFinalAt:null};
 foundRefsSegments(segments.concat([interimSeg])).forEach(function(r){
  var key=refKey(r);
  counts[key]=(counts[key]||0)+1;
  if(counts[key]>(seenRefCounts[key]||0)){
   seenRefCounts[key]=counts[key];
   enqueueVerse(r,{time:stamp()},true);
  }});
}
function enqueueVerse(r,seg,provisional){
 var label=D.refLabel(r.book,r.chapter,r.wholeChapter?null:r.verseStart,r.verseEnd);
 /* a specific verse supersedes a just-shown whole chapter of it */
 if(!r.wholeChapter)verses.forEach(function(v){
  if(v.ref.wholeChapter&&v.ref.book===r.book&&v.ref.chapter===r.chapter&&!v.pinned&&!v.dismissed){
   v.dismissed=true;displayQueue=displayQueue.filter(function(q){return q!==v;});}});
 var item={ref:r,key:refKey(r),label:label,time:seg.time,text:null,error:null,
  pinned:false,dismissed:false,provisional:!!provisional};
 verses.push(item);displayQueue.push(item);
 loadTranslation(settings.version).then(function(){
  item.text=lookup(r);if(!item.text||!item.text.length)item.error="Verse text not found in this version.";
  renderVerses();}).catch(function(err){item.error=err.message;renderVerses();});
 maybeAdvance(true);
}
function maybeAdvance(immediate){
 if(!displayQueue.length)return;
 var showing=verses.filter(function(v){return v.shown&&!v.dismissed;});
 if(showing.length&&displayQueue.length&&!immediate)return;
 showNext();
}
function showNext(){
 var next=displayQueue.shift();if(!next)return;
 verses.forEach(function(v){if(v.shown)v.previous=true;});
 next.shown=true;next.previous=false;renderVerses();
 clearTimeout(advanceTimer);
 if(displayQueue.length)advanceTimer=setTimeout(showNext,settings.autoAdvance*1000);
}
function renderCaptions(interim){
 var box=$("captions");box.innerHTML="";
 segments.forEach(function(seg){
  var div=document.createElement("div");div.className="caption";
  var labels=seg.refs.map(function(r){return D.refLabel(r.book,r.chapter,r.wholeChapter?null:r.verseStart,r.verseEnd);});
  div.innerHTML="<time></time><span></span>"+(labels.length?' <span class="ref"></span>':"");
  div.querySelector("time").textContent=seg.time;
  div.querySelector("span").textContent=seg.text;
  if(labels.length)div.querySelector(".ref").textContent="→ "+labels.join(", ");
  box.appendChild(div);});
 if(interim){var d=document.createElement("div");d.className="caption interim";
  d.textContent=interim;box.appendChild(d);}
 box.scrollTop=box.scrollHeight;
}
function verseCard(item,cls){
 var card=document.createElement("article");card.className="verse-card "+cls+(item.provisional?" provisional":"");
 var h=document.createElement("h3");h.textContent=item.label+(item.pinned?" 📌":"")+(item.provisional?" · hearing…":"");card.appendChild(h);
 if(item.error){var p=document.createElement("p");p.textContent=item.error;card.appendChild(p);}
 else if(!item.text){var p2=document.createElement("p");p2.textContent="Loading verse text…";card.appendChild(p2);}
 else item.text.forEach(function(v){var p3=document.createElement("p");
  p3.innerHTML="<sup></sup> <span></span>";p3.querySelector("sup").textContent=v.verse;
  p3.querySelector("span").textContent=v.text;card.appendChild(p3);});
 var actions=document.createElement("div");actions.className="verse-actions";
 var pin=document.createElement("button");pin.textContent=item.pinned?"Unpin":"Pin";
 pin.onclick=function(){item.pinned=!item.pinned;pinned=item.pinned?item:null;renderVerses();};
 var dis=document.createElement("button");dis.textContent="Dismiss";
 dis.onclick=function(){item.dismissed=true;renderVerses();};
 actions.appendChild(pin);actions.appendChild(dis);card.appendChild(actions);
 return card;
}
function renderVerses(){
 var screen=$("verseScreen");screen.innerHTML="";
 var shown=verses.filter(function(v){return v.shown&&!v.dismissed;});
 if(pinned&&!pinned.dismissed)screen.appendChild(verseCard(pinned,"latest"));
 var latest=shown.filter(function(v){return !v.previous&&v!==pinned;}).pop();
 if(latest)screen.appendChild(verseCard(latest,"latest"));
 shown.filter(function(v){return v.previous&&v!==pinned;}).slice(-settings.previous).reverse()
  .forEach(function(v){screen.appendChild(verseCard(v,"previous"));});
 if(!screen.children.length){
  var empty=document.createElement("p");empty.className="muted";
  empty.textContent="Detected verses will appear here, newest first. Try saying “John chapter three verse sixteen.”";
  screen.appendChild(empty);}
 $("verseCount").textContent=verses.filter(function(v){return !v.dismissed;}).length?verses.filter(function(v){return !v.dismissed;}).length+" detected":"";
}

/* ---------- Speech recognition ---------- */
var SR=window.SpeechRecognition||window.webkitSpeechRecognition;
function setStatus(msg,on){$("status").innerHTML='<span class="dot'+(on?" on":"")+'"></span>';
 $("status").appendChild(document.createTextNode(msg));}
function startListening(){
 if(!SR){setStatus("Speech recognition isn't available in this browser. Use Chrome or Edge, or paste/type below.",false);return;}
 recognition=new SR();recognition.lang=settings.lang;recognition.continuous=true;
 recognition.interimResults=true;recognition.maxAlternatives=1;
 recognition.onresult=function(e){
  var interim="";
  for(var i=e.resultIndex;i<e.results.length;i++){
   var res=e.results[i],alt=res[0];
   if(res.isFinal){
    if(settings.confidence>0&&alt.confidence&&alt.confidence<settings.confidence)continue;
    addSegment(alt.transcript,alt.confidence);
   }else interim+=alt.transcript;}
  var annotated=interim,nowI=Date.now();
  if(prevInterim&&interim&&nowI-prevInterim.at>=450&&
     interim.trim().toLowerCase().indexOf(prevInterim.text.trim().toLowerCase())===0){
   var added=interim.trim().slice(prevInterim.text.trim().length);
   if(/^\s*(?:\d|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|verses?\b)/i.test(added))
    annotated=prevInterim.text.trim()+" "+D.PAUSE_MARK+added;
  }
  if(interim)prevInterim={text:interim,at:nowI};
  detectInterim(annotated);renderCaptions(interim);};
 recognition.onerror=function(e){
  /* Fatal errors: stop instead of letting onend auto-restart into a loop
     that overwrites the message and hammers the speech service. */
  var fatal={
   "network":"Couldn't reach the browser's speech service. Live transcription needs an internet connection and Chrome or Edge — Brave and Firefox don't provide a speech service, and a VPN/firewall can block it. Check your connection and try again, or paste/type below.",
   "not-allowed":"Microphone permission was denied. Allow mic access for this site and try again.",
   "service-not-allowed":"Speech recognition is blocked for this site/browser. Allow mic access and try again in Chrome or Edge, or paste/type below.",
   "audio-capture":"No microphone was found. Connect or enable a mic, check your system sound settings, and try again.",
   "language-not-supported":"The selected recognition language isn't supported by this browser. Pick another language in Settings and try again."};
  if(fatal[e.error]){listening=false;recognition._fatal=true;
   $("listenBtn").textContent="🎙 Start listening";$("listenBtn").classList.remove("listening");
   setStatus(fatal[e.error],false);}
  else if(e.error!=="no-speech"&&e.error!=="aborted")
   setStatus("Recognition error: "+e.error,false);};
 recognition.onend=function(){
  if(listening){try{recognition.start();}catch(_){}} /* keep rolling */
  else if(!recognition._fatal)setStatus("Stopped.",false);};
 try{recognition._fatal=false;recognition.start();listening=true;startedAt=startedAt||Date.now();
  $("listenBtn").textContent="■ Stop listening";$("listenBtn").classList.add("listening");
  setStatus("Listening… speak a reference like “Romans eight twenty eight.”",true);
  listMics();
 }catch(err){setStatus("Could not start recognition: "+err.message,false);}
}
function stopListening(){listening=false;
 if(recognition)try{recognition.stop();}catch(_){}
 $("listenBtn").textContent="🎙 Start listening";$("listenBtn").classList.remove("listening");
 setStatus("Stopped.",false);}
function listMics(){
 if(!navigator.mediaDevices||!navigator.mediaDevices.enumerateDevices)return;
 navigator.mediaDevices.enumerateDevices().then(function(devices){
  var mics=devices.filter(function(d){return d.kind==="audioinput"&&d.label;});
  if(mics.length)$("micNote").textContent="Microphone: "+mics[0].label+
   " (choose a different mic in your browser/OS sound settings — speech recognition uses the system default).";
 }).catch(function(){});}

/* ---------- Demo mode ---------- */
var DEMO=["Welcome everyone, let's open to John chapter three","sixteen.",
 "And we know this promise in Romans eight twenty eight.",
 "Later in verse twenty nine it continues the thought.",
 "Turn also to Psalm twenty three verse one.",
 "And first Corinthians chapter thirteen verses four through seven."];
function runDemo(){
 stopDemo();startedAt=Date.now();var i=0;
 setStatus("Demo mode — simulated transcript.",true);
 demoTimer=setInterval(function(){
  if(i>=DEMO.length){stopDemo();setStatus("Demo finished.",false);return;}
  renderCaptions(DEMO[i].slice(0,Math.floor(DEMO[i].length/2))+"…");
  var line=DEMO[i++];
  setTimeout(function(){addSegment(line,0.98);},450);
 },2600);
}
function stopDemo(){if(demoTimer)clearInterval(demoTimer);demoTimer=null;}

/* ---------- Wire up ---------- */
function init(){
 var picker=$("versionPicker");
 TRANSLATIONS.forEach(function(t){var o=document.createElement("option");
  o.value=t.code;o.textContent=t.name;picker.appendChild(o);});
 picker.value=settings.version;
 picker.onchange=function(){settings.version=picker.value;saveSettings();
  verses.forEach(function(v){v.text=null;v.error=null;});
  loadTranslation(settings.version).then(function(){
   verses.forEach(function(v){v.text=lookup(v.ref);});renderVerses();})
  .catch(function(err){setStatus(err.message,false);});};
 $("langPicker").value=settings.lang;
 $("langPicker").onchange=function(){settings.lang=this.value;saveSettings();
  if(listening){stopListening();startListening();}};
 $("confidence").value=settings.confidence;
 $("confidenceVal").textContent=Math.round(settings.confidence*100)+"%";
 $("confidence").oninput=function(){settings.confidence=Number(this.value);
  $("confidenceVal").textContent=Math.round(settings.confidence*100)+"%";saveSettings();};
 $("sensitivity").value=settings.sensitivity;
 $("sensitivity").onchange=function(){settings.sensitivity=this.value;saveSettings();};
 $("autoAdvance").value=settings.autoAdvance;
 $("autoAdvance").onchange=function(){settings.autoAdvance=Number(this.value)||6;saveSettings();};
 $("previousCount").value=settings.previous;
 $("previousCount").onchange=function(){settings.previous=Number(this.value)||3;saveSettings();renderVerses();};
 $("listenBtn").onclick=function(){listening?stopListening():startListening();};
 $("demoBtn").onclick=runDemo;
 $("addTextBtn").onclick=function(){var t=$("manualText").value;
  t.split(/\n+/).forEach(function(line){addSegment(line,null);});
  $("manualText").value="";};
 $("presentBtn").onclick=function(){
  document.body.classList.toggle("presenting");
  if(document.body.classList.contains("presenting")&&document.documentElement.requestFullscreen)
   document.documentElement.requestFullscreen().catch(function(){});
  else if(document.exitFullscreen)document.exitFullscreen().catch(function(){});};
 document.addEventListener("fullscreenchange",function(){
  if(!document.fullscreenElement)document.body.classList.remove("presenting");});
 $("exportBtn").onclick=function(){
  var lines=["Live Verses transcript — "+new Date().toLocaleString(),""];
  segments.forEach(function(s){lines.push("["+s.time+"] "+s.text);});
  lines.push("","Detected verses:");
  verses.filter(function(v){return !v.dismissed;}).forEach(function(v){lines.push("["+v.time+"] "+v.label);
   (v.text||[]).forEach(function(x){lines.push("  "+x.verse+" "+x.text);});});
  var blob=new Blob([lines.join("\n")],{type:"text/plain"});
  var a=document.createElement("a");a.href=URL.createObjectURL(blob);
  a.download="live-verses-transcript.txt";a.click();
  setTimeout(function(){URL.revokeObjectURL(a.href);},2000);};
 $("clearBtn").onclick=function(){segments=[];verses=[];displayQueue=[];pinned=null;
  seenRefCounts={};cumulative="";startedAt=null;lastFinalAt=null;prevInterim=null;renderCaptions();renderVerses();};
 if(!SR)setStatus("Speech recognition isn't available in this browser (Chrome/Edge support it). Paste/type or try the demo.",false);
 else setStatus("Ready. Press Start listening and allow microphone access.",false);
 renderCaptions();renderVerses();
 loadTranslation(settings.version).catch(function(){});
}
document.addEventListener("DOMContentLoaded",init);
})();
