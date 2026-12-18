/* Verse Inserter — UI logic: state, rendering, review queue, customize
   panel, version loading, copy/export. Detector/context/outline logic
   lives in verse-inserter.js; document extraction in extraction.js. */
(function(){
"use strict";
var VI=window.VerseInserter;
function $(id){return document.getElementById(id);}
function esc(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
function inlineFmt(s){return esc(s).replace(/\*\*([^*]+)\*\*/g,"<strong>$1</strong>").replace(/\*([^*]+)\*/g,"<em>$1</em>");}

/* ---------- settings (persisted) ---------- */
var DEFAULTS={placement:"below",version:"rcv",contextTracking:true,chapterMentions:false,
  longChapter:4,longRange:5,longBehavior:"ask",truncateTo:3,indentMode:"original",
  pathLabels:"off",pathStyle:"compact",sidebarHidden:false,apiBase:"http://localhost:3000",
  source:"version",preset:"quote-bar",
  verseStyle:{refPosition:"before",refBold:true,italic:false,block:"quote-bar",verseNumbers:true,
    numberStyle:"sup",density:"comfortable",labelStyle:"full",quotes:false,translationLabel:false,
    spacing:"normal"}};
var settings=JSON.parse(JSON.stringify(DEFAULTS));
try{var saved=JSON.parse(localStorage.getItem("verse-inserter-settings")||"null");
  if(saved){for(var k in saved)settings[k]=saved[k];
    settings.verseStyle=Object.assign({},DEFAULTS.verseStyle,saved.verseStyle||{});
    /* Translation label now defaults off (all verses share one version);
       force it off once for previously saved settings. Toggling it back on
       in Customize sticks, since the migration flag is persisted. */
    if(!saved.translationLabelMigrated){settings.verseStyle.translationLabel=false;
      settings.translationLabelMigrated=true;
      try{localStorage.setItem("verse-inserter-settings",JSON.stringify(settings));}catch(_){}}}}catch(_){}
function saveSettings(){try{localStorage.setItem("verse-inserter-settings",JSON.stringify(settings));}catch(_){}}

/* ---------- document state (persisted) ---------- */
var doc={text:"",decisions:{},pins:[],manual:[]};
try{var sd=JSON.parse(localStorage.getItem("verse-inserter-document")||"null");if(sd)doc=sd;}catch(_){}
function saveDoc(){try{localStorage.setItem("verse-inserter-document",JSON.stringify(doc));}catch(_){}}
var detected={refs:[],mentions:[]};
var verseTexts={}; /* refId -> {verses:[{verse,text}],translation,error} */
var view="preview", verseFilter="all", reviewFilter="all";

function decision(r){return doc.decisions[r.id]||{};}
function isOff(r){return !!decision(r).off;}
function longDecision(r){return decision(r).long||null;}
function showText(r){
  if(isOff(r)||r.unresolved) return false;
  var d=longDecision(r);
  if(d==="none")return false;
  if(!d&&settings.longBehavior==="none"&&r.flags.some(function(f){return f.type==="long";}))return false;
  return true;
}
function truncateCount(r){
  var d=longDecision(r);
  if(d==="truncate")return settings.truncateTo;
  if(!d&&settings.longBehavior==="truncate"&&r.flags.some(function(f){return f.type==="long";}))
    return settings.truncateTo;
  return null;
}
function reviewItems(){
  var items=[];
  detected.refs.forEach(function(r){
    if(isOff(r))return;
    var d=decision(r);
    r.flags.forEach(function(f){
      if(f.type==="long"){
        if(!d.long&&settings.longBehavior==="ask")
          items.push({ref:r,type:"long",reason:f.reason});
      }else if(!d.confirmed){
        items.push({ref:r,type:f.type,reason:f.reason});
      }
    });
    if(r.unresolved&&!d.confirmed&&!r.flags.length)
      items.push({ref:r,type:"verse",reason:"Could not resolve this reference."});
  });
  detected.mentions.forEach(function(mn){
    (mn.flags||[]).forEach(function(f){
      items.push({mention:mn,type:f.type,reason:f.reason});
    });
  });
  return items;
}
/* ---------- Bible versions ---------- */
var TRANSLATIONS=[
 {code:"rcv",name:"Recovery Version",short:"RcV",primary:true},
 {code:"kjv",name:"King James Version (1611)",short:"KJV",file:"en_kjv.json"},
 {code:"asv",name:"American Standard Version (1901)",short:"ASV",file:"en_asv.json"},
 {code:"web",name:"World English Bible",short:"WEB",file:"en_web.json"},
 {code:"ylt",name:"Young's Literal Translation (1898)",short:"YLT",file:"en_ylt98.json"},
 {code:"darby",name:"Darby's Translation (1890)",short:"Darby",file:"en_darby.json"},
 {code:"bbe",name:"Bible in Basic English",short:"BBE",file:"en_bbe.json"},
 {code:"dra",name:"Douay-Rheims Bible (1899)",short:"Douay-Rheims",file:"en_dra.json"}
];
var REMOTE_BASE="https://raw.githubusercontent.com/thiagobodruk/bible/master/json/";
var DB_NAME="verse-inserter-database", FIFTEEN_DAYS=15*24*60*60*1000, EXPECTED_VERSES=31103;
var rcvMap=null, transData={};
function openDb(){return new Promise(function(res,rej){
  var rq=indexedDB.open(DB_NAME,1);
  rq.onupgradeneeded=function(){if(!rq.result.objectStoreNames.contains("data"))rq.result.createObjectStore("data");};
  rq.onsuccess=function(){res(rq.result);};rq.onerror=function(){rej(rq.error);};});}
function idbGet(key){return openDb().then(function(db){return new Promise(function(res,rej){
  var rq=db.transaction("data","readonly").objectStore("data").get(key);
  rq.onsuccess=function(){res(rq.result||null);};rq.onerror=function(){rej(rq.error);};});});}
function idbPut(key,val){return openDb().then(function(db){return new Promise(function(res,rej){
  var tx=db.transaction("data","readwrite");tx.objectStore("data").put(val,key);
  tx.oncomplete=function(){res();};tx.onerror=function(){rej(tx.error);};});});}
function normBook(s){return String(s).toLowerCase().replace(/^(\d)\s*/,"$1").replace(/[. ]/g,"");}
var RCV_LOOKUP={};
VI.BOOKS.forEach(function(b,i){RCV_LOOKUP[normBook(b[1])]=i;RCV_LOOKUP[normBook(b[0])]=i;});
RCV_LOOKUP[normBook("Psalms")]=18;RCV_LOOKUP[normBook("Song of Songs")]=21;RCV_LOOKUP[normBook("SS")]=21;
function parseRcv(text){
  var map={},lines=text.split(/\r?\n/),pattern=/^([1-3]?\s?[A-Za-z .-]+?)\s+(\d+):(\d+)\s+(.*)$/,count=0;
  for(var i=0;i<lines.length;i++){var line=lines[i].trim();if(!line)continue;
    var m=line.match(pattern);if(!m)return null;
    var book=RCV_LOOKUP[normBook(m[1])];if(book===undefined)return null;
    map[book+":"+m[2]+":"+m[3]]=m[4];count++;}
  return count===EXPECTED_VERSES?map:null;
}
function loadRcv(){
  if(rcvMap)return Promise.resolve(rcvMap);
  var last=0;try{last=Number(localStorage.getItem("verse-inserter-rcv-last-fetch"))||0;}catch(_){}
  var expired=!last||Date.now()-last>FIFTEEN_DAYS;
  return idbGet("rcv-text-v1").catch(function(){return null;}).then(function(text){
    if(!text&&!expired){try{text=localStorage.getItem("verse-inserter-rcv-backup");}catch(_){}}
    if(text&&!expired){var p=parseRcv(text);if(p){rcvMap=p;return p;}}
    return fetch("https://cdn.rapidfile.cc/FHh3yuZT6Fzl/RcV").then(function(r){
      if(!r.ok)throw new Error("Could not load the Recovery Version. Check your connection.");
      return r.text();}).then(function(fresh){
      var parsed=parseRcv(fresh);
      if(!parsed)throw new Error("The Recovery Version text looked incomplete; please try again when online.");
      rcvMap=parsed;idbPut("rcv-text-v1",fresh).catch(function(){});
      try{localStorage.setItem("verse-inserter-rcv-backup",fresh);
        localStorage.setItem("verse-inserter-rcv-last-fetch",String(Date.now()));}catch(_){}
      return parsed;}).catch(function(err){
      if(text){var p2=parseRcv(text);if(p2){rcvMap=p2;return p2;}}
      throw err;});
  });
}
function validateBooks(data){
  if(!Array.isArray(data)||data.length!==66)return null;
  for(var i=0;i<66;i++){if(!data[i]||!Array.isArray(data[i].chapters)||!data[i].chapters.length)return null;}
  return data;
}
function loadTranslation(code){
  var entry=TRANSLATIONS.filter(function(t){return t.code===code;})[0];
  if(!entry)return Promise.reject(new Error("Unknown version."));
  if(code==="rcv")return loadRcv();
  if(transData[code])return Promise.resolve(transData[code]);
  return idbGet("trans:"+code).catch(function(){return null;}).then(function(raw){
    if(raw){try{var stored=validateBooks(JSON.parse(raw));
      if(stored){transData[code]=stored;return stored;}}catch(_){}}
    return fetch(REMOTE_BASE+entry.file).then(function(r){
      if(!r.ok)throw new Error("Could not load "+entry.short+". Check your connection.");
      return r.text();}).then(function(text){
      var parsed=validateBooks(JSON.parse(text.replace(/^\uFEFF/,"")));
      if(!parsed)throw new Error(entry.short+" arrived in an unexpected format.");
      transData[code]=parsed;idbPut("trans:"+code,text).catch(function(){});
      return parsed;});
  });
}
function lookupLocal(r){
  var code=settings.version;
  var verses=[];
  if(code==="rcv"){
    if(!rcvMap)return null;
    var start=r.wholeChapter?1:r.verseStart;
    var end=r.wholeChapter?999:(r.endChapter&&r.endChapter!==r.chapter?999:r.verseEnd);
    for(var v=start;v<=end;v++){
      var t=rcvMap[r.book+":"+r.chapter+":"+v];
      if(t===undefined)break;
      verses.push({verse:v,text:cleanVerseText(t)});
    }
    if(r.endChapter&&r.endChapter!==r.chapter){
      for(var v2=1;v2<=r.verseEnd;v2++){
        var t2=rcvMap[r.book+":"+r.endChapter+":"+v2];
        if(t2!==undefined)verses.push({verse:v2,text:cleanVerseText(t2)});
      }
    }
  }else{
    var data=transData[code];if(!data)return null;
    var book=data[r.book];if(!book)return {verses:[],error:"Book not found in this version."};
    var chap=book.chapters[r.chapter-1]||[];
    var s2=r.wholeChapter?1:r.verseStart;
    var e2=r.wholeChapter?chap.length:Math.min(r.verseEnd,chap.length);
    for(var i=s2;i<=e2;i++)verses.push({verse:i,text:cleanVerseText(chap[i-1])});
  }
  var entry=TRANSLATIONS.filter(function(t){return t.code===code;})[0];
  return {verses:verses,translation:entry?entry.short:code,
    error:verses.length?null:"Verse not found in this version."};
}
function cleanVerseText(t){
  return String(t==null?"":t).replace(/\s+([,.;:!?%])/g,"$1")
    .replace(/\s+([)\]])/g,"$1").replace(/([(\[])\s+/g,"$1")
    .replace(/\s+/g," ").trim();
}
function setFetchStatus(msg){
  $("fetchStatus").textContent=msg;
  if($("fetchStatus2"))$("fetchStatus2").textContent=msg;
}
var fetching=false,fetchQueued=false,fetchFailedSig=null,fetchRetriedSig=null,fetchRetryTimer=null,autoFetchTimer=null;
function refSig(r){return [settings.source,settings.version,settings.apiBase,r.id,r.book,r.chapter,
  r.verseStart,r.verseEnd,r.endChapter||"",r.wholeChapter?1:0].join(":");}
function activeRefs(){return detected.refs.filter(function(r){return !isOff(r)&&!r.unresolved;});}
function missingRefs(){return activeRefs().filter(function(r){
  var d=verseTexts[r.id];return !d||d._sig!==refSig(r);});}
function scheduleAutoFetch(){
  clearTimeout(autoFetchTimer);
  autoFetchTimer=setTimeout(autoFetch,300);
}
function autoFetch(){
  if(missingRefs().length)fetchVerses();
}
function fetchVerses(isRetry){
  if(fetching){fetchQueued=true;return;}
  var refs=activeRefs();
  if(!refs.length){setFetchStatus(detected.refs.length?"No active references.":"");return;}
  var sig=refs.map(refSig).join("|");
  if(!isRetry&&sig===fetchFailedSig)return;
  fetching=true;
  var finishFetch=function(){fetching=false;
    if(fetchQueued){fetchQueued=false;fetchVerses();}};
  setFetchStatus("Fetching verses…");
  var fail=function(msg){
    fetchFailedSig=sig;
    setFetchStatus(msg);
    render();finishFetch();
    if(fetchRetriedSig!==sig){
      fetchRetriedSig=sig;
      clearTimeout(fetchRetryTimer);
      fetchRetryTimer=setTimeout(function(){
        if(fetchFailedSig===sig){fetchFailedSig=null;fetchVerses(true);}
      },4000);
    }
  };
  var done=function(msg){fetchFailedSig=null;setFetchStatus(msg);render();finishFetch();};
  if(settings.source==="api"){
    var payload={references:refs.map(function(r){return{id:r.id,
      reference:VI.refLabel(r.book,r.chapter,r.verseStart,r.verseEnd,"full"),
      book:VI.BOOKS[r.book][0],chapter:r.chapter,verseStart:r.verseStart,verseEnd:r.verseEnd};})};
    fetch(settings.apiBase.replace(/\/$/,"")+"/verses",{method:"POST",
      headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)})
    .then(function(r){if(!r.ok)throw new Error("API returned "+r.status);return r.json();})
    .then(function(data){
      var byId={};refs.forEach(function(r){byId[r.id]=r;});
      (data.results||[]).forEach(function(res){
        if(!byId[res.id])return;
        verseTexts[res.id]={verses:(res.verses||(res.text?[{verse:null,text:res.text}]:[]))
          .map(function(v){return{verse:v.verse,text:cleanVerseText(v.text)};}),
          translation:res.translation||"",error:res.error||null,_sig:refSig(byId[res.id])};});
      refs.forEach(function(r){var d=verseTexts[r.id];
        if(!d||d._sig!==refSig(r))verseTexts[r.id]={verses:[],translation:"",
          error:"No result returned for this reference.",_sig:refSig(r)};});
      done("Fetched "+refs.length+" references from your API.");
    }).catch(function(e){fail("API unreachable ("+e.message+"). Retrying automatically…");});
    return;
  }
  loadTranslation(settings.version).then(function(){
    refs.forEach(function(r){var d=lookupLocal(r)||{verses:[],translation:"",
      error:"Verse text unavailable."};d._sig=refSig(r);verseTexts[r.id]=d;});
    var entry=TRANSLATIONS.filter(function(t){return t.code===settings.version;})[0];
    done("Verses ready ("+(entry?entry.short:settings.version)+").");
  }).catch(function(e){fail(e.message+" Retrying automatically…");});
}
/* ---------- rendering ---------- */
function verseBlockHTML(r,forExport){
  var vs=settings.verseStyle;
  var data=verseTexts[r.id];
  var label=VI.refLabel(r.book,r.chapter,r.verseStart,r.verseEnd,vs.labelStyle,r.asWritten);
  var body="";
  if(!data){
    body="["+label+" — loading verse text…]";
  }else if(data.error){
    body="["+label+" — "+esc(data.error)+"]";
  }else{
    var list=data.verses.slice();
    var trunc=truncateCount(r);
    var note="";
    if(trunc&&list.length>trunc){list=list.slice(0,trunc);
      note=" … ["+label+" truncated]";}
    body=list.map(function(v){
      var num="";
      if(vs.verseNumbers&&v.verse!=null&&(list.length>1||r.wholeChapter)){
        num=vs.numberStyle==="sup"?"<sup>"+v.verse+"</sup> ":
            vs.numberStyle==="bracket"?"["+v.verse+"] ":""+v.verse+" ";
      }
      return num+esc(cleanVerseText(v.text));
    }).join(" ")+esc(note);
    if(vs.quotes)body="&ldquo;"+body+"&rdquo;";
  }
  var trans=(vs.translationLabel&&data&&data.translation)?" ("+esc(data.translation)+")":"";
  var refHtml="<span class=\"vref\""+(vs.refBold?"":" style=\"font-weight:400\"")+">"+esc(label)+trans+"</span>";
  var inner=vs.refPosition==="after"?body+" — "+refHtml:
            vs.refPosition==="same-line"?refHtml+": "+body:
            refHtml+"<br>"+body;
  var cls="verse-block"+(vs.block==="plain"?" plain":vs.block==="shaded"?" shaded":
    vs.block==="centered"?" centered":"");
  var style=vs.italic?"font-style:italic":"";
  return "<div class=\""+cls+"\""+(style?" style=\""+style+"\"":"")+">"+inner+"</div>";
}
function verseBlockText(r){
  var vs=settings.verseStyle;
  var data=verseTexts[r.id];
  var label=VI.refLabel(r.book,r.chapter,r.verseStart,r.verseEnd,vs.labelStyle,r.asWritten);
  if(!data)return "    ["+label+" — verse text unavailable]";
  if(data.error)return "    ["+label+" — "+data.error+"]";
  var list=data.verses.slice(),trunc=truncateCount(r),note="";
  if(trunc&&list.length>trunc){list=list.slice(0,trunc);note=" … ["+label+" truncated]";}
  var body=list.map(function(v){
    return (vs.verseNumbers&&v.verse!=null&&list.length>1?v.verse+" ":"")+cleanVerseText(v.text);
  }).join(" ")+note;
  if(vs.quotes)body="“"+body+"”";
  var trans=(vs.translationLabel&&data.translation)?" ("+data.translation+")":"";
  if(vs.refPosition==="after")return "    "+body+" — "+label+trans;
  if(vs.refPosition==="same-line")return "    "+label+trans+": "+body;
  return "    "+label+trans+"\n    "+body;
}
function paragraphs(){
  /* split into paragraphs keeping offsets */
  var text=doc.text,out=[],idx=0;
  text.split(/\n\s*\n/).forEach(function(p){
    var start=text.indexOf(p,idx);if(start<0)start=idx;
    out.push({text:p,start:start,end:start+p.length});idx=start+p.length;});
  return out;
}
function renderDocument(mode){ /* mode: preview | result ; returns {html,text} */
  var paras=paragraphs();
  var lines=VI.classifyLines(doc.text);
  var paths=VI.outlinePaths(lines);
  var lineOfPara=[]; /* map paragraph index -> first line index */
  var pos=0;
  paras.forEach(function(p){
    var count=doc.text.slice(0,p.start).split("\n").length-1;
    lineOfPara.push(count);});
  var activeRefs=detected.refs.filter(function(r){return showText(r);});
  function refsIn(p){return activeRefs.filter(function(r){return r.start>=p.start&&r.start<p.end;});}
  function paraHTML(p,pi){
    var ls=p.text.split("\n");
    return ls.map(function(line,li){
      var globalLine=lineOfPara[pi]+li;
      var cls=lines[globalLine]||{kind:"para",level:0};
      var indent=0;
      if(cls.kind==="point"){
        indent=settings.indentMode==="flat"?0:
               settings.indentMode==="extend"?cls.level*2.2:cls.level*1.4;
      }
      var prefix="";
      if(cls.kind==="point"&&settings.pathLabels!=="off"&&paths[globalLine]){
        var show=settings.pathLabels==="full"||
          (settings.pathLabels==="from-abc"&&cls.level>=1)||
          (settings.pathLabels==="abc-only"&&cls.level===1);
        if(show)prefix="<span class=\"chip\">"+esc(settings.pathStyle==="dotted"?
          paths[globalLine].dotted:paths[globalLine].compact)+"</span> ";
      }
      var lineStart=p.start+p.text.split("\n").slice(0,li).join("\n").length+(li?1:0);
      var html=prefix+highlightLine(line,lineStart,mode);
      if(cls.kind==="heading")return "<p class=\"heading\">"+html+"</p>";
      return "<p class=\""+(cls.kind==="point"?"point":"")+"\" style=\"margin-left:"+indent+"em\">"+html+"</p>";
    }).join("");
  }
  function highlightLine(line,lineStart,mode){
    if(mode==="result")return inlineFmt(line);
    var events=[];
    detected.refs.forEach(function(r){
      if(r.start>=lineStart&&r.start<lineStart+line.length)events.push({r:r});});
    detected.mentions.forEach(function(mn){
      if(mn.start>=lineStart&&mn.start<lineStart+line.length)events.push({mn:mn});});
    events.sort(function(a,b){return (a.r||a.mn).start-(b.r||b.mn).start;});
    var html="",cur=0;
    events.forEach(function(ev){
      var o=ev.r||ev.mn,s=o.start-lineStart,e=Math.min(o.end-lineStart,line.length);
      if(s<cur)return;
      html+=inlineFmt(line.slice(cur,s));
      if(ev.r){
        var cls="ref"+(ev.r.inferred?" inferred":"")+(isOff(ev.r)?" off":"")+(ev.r.unresolved?" unresolved":"");
        html+="<mark class=\""+cls+"\" data-ref=\""+ev.r.id+"\" title=\""+
          esc(ev.r.unresolved?"Unresolved — tap to set book/chapter":
            VI.refLabel(ev.r.book,ev.r.chapter,ev.r.verseStart,ev.r.verseEnd,"abbr"))+"\">"+
          inlineFmt(line.slice(s,e))+"</mark>";
      }else{
        html+="<span class=\"mention\" data-mention=\""+o.start+"\" title=\"Sets context\">"+
          inlineFmt(line.slice(s,e))+"</span>";
      }
      cur=e;
    });
    html+=inlineFmt(line.slice(cur));
    return html;
  }
  var placement=settings.placement;
  var htmlParts=[],textParts=[];
  function collectedHTML(){return activeRefs.map(function(r){return verseBlockHTML(r,mode==="result");}).join("");}
  function collectedText(){return activeRefs.map(verseBlockText).join("\n\n");}
  if(placement==="top"||placement==="newpage-before"){
    htmlParts.push(collectedHTML());textParts.push(collectedText());
    if(placement==="newpage-before"){htmlParts.push("<hr style=\"page-break-after:always\">");textParts.push("\f");}
  }
  paras.forEach(function(p,pi){
    var rs=refsIn(p);
    if(placement==="above"&&rs.length){
      htmlParts.push(rs.map(function(r){return verseBlockHTML(r);}).join(""));
      textParts.push(rs.map(verseBlockText).join("\n\n"));
    }
    htmlParts.push(paraHTML(p,pi));
    textParts.push(p.text.replace(/\*\*([^*]+)\*\*/g,"$1").replace(/\*([^*]+)\*/g,"$1"));
    if(placement==="inline"&&rs.length){
      htmlParts.push(rs.map(function(r){return verseBlockHTML(r);}).join(""));
      textParts.push(rs.map(verseBlockText).join("\n\n"));
    }
    if(placement==="below"&&rs.length){
      htmlParts.push(rs.map(function(r){return verseBlockHTML(r);}).join(""));
      textParts.push(rs.map(verseBlockText).join("\n\n"));
    }
  });
  if(placement==="bottom"||placement==="newpage-after"){
    if(placement==="newpage-after"){htmlParts.push("<hr style=\"page-break-before:always\">");textParts.push("\f");}
    htmlParts.push(collectedHTML());textParts.push(collectedText());
  }
  return {html:"<div class=\"density-"+settings.verseStyle.density+"\">"+htmlParts.join("")+"</div>",
          text:textParts.filter(Boolean).join("\n\n")+"\n"};
}
function render(){
  detected=VI.detect(doc.text,{contextTracking:settings.contextTracking,
    chapterMentions:settings.chapterMentions,pins:doc.pins,
    longChapter:settings.longChapter,longRange:settings.longRange});
  doc.manual.forEach(function(mn){
    if(!detected.refs.some(function(r){return r.start===mn.start;}))
      detected.refs.push(mn);});
  detected.refs.sort(function(a,b){return a.start-b.start;});
  var out=renderDocument(view);
  $("sheet").innerHTML=doc.text.trim()?out.html:
    "<p class=\"muted\">Paste or upload a document, or load a sample.</p>";
  var n=detected.refs.length;
  $("refCount").textContent=n?n+" references":"";
  var items=reviewItems();
  $("reviewCount").textContent=items.length?"("+items.length+")":"";
  var longUndecided=items.filter(function(i){return i.type==="long";}).length;
  $("banner").innerHTML=longUndecided&&view==="preview"?
    longUndecided+" long passage"+(longUndecided>1?"s":"")+" to decide — shown in full for now (including in Copy and exports). "+
    "<button class=\"small\" id=\"bannerReview\">Review</button>":"";
  var br=$("bannerReview");if(br)br.onclick=openReview;
  renderVerseList();renderPins();
  $("tabPreview").setAttribute("aria-pressed",view==="preview");
  $("tabResult").setAttribute("aria-pressed",view==="result");
  scheduleAutoFetch();
}
function refChips(r){
  var chips="";
  if(r.inferred)chips+="<span class=\"chip\">from context</span>";
  if(r.unresolved)chips+="<span class=\"chip warn\">unresolved</span>";
  r.flags.forEach(function(f){chips+="<span class=\"chip warn\">"+esc(f.type)+"</span>";});
  if(isOff(r))chips+="<span class=\"chip\">off</span>";
  return chips;
}
function renderVerseList(){
  var filters=[["all","All"],["review","To review"],["long","Long"],["off","Off"]];
  var list=detected.refs.filter(function(r){
    if(verseFilter==="off")return isOff(r);
    if(verseFilter==="long")return r.flags.some(function(f){return f.type==="long";});
    if(verseFilter==="review")return reviewItems().some(function(i){return i.ref===r;});
    return true;});
  var filtersHTML=filters.map(function(f){
    return "<button class=\"small\" data-vf=\""+f[0]+"\" aria-pressed=\""+(verseFilter===f[0])+"\">"+f[1]+"</button>";}).join("");
  var listHTML=list.map(function(r){
    var label=r.unresolved?"? "+r.text:
      VI.refLabel(r.book,r.chapter,r.verseStart,r.verseEnd,"abbr");
    return "<div class=\"card\"><strong>"+esc(label)+"</strong> "+refChips(r)+
      "<div class=\"reason\">\u201c"+esc(r.text)+"\u201d</div>"+
      "<div class=\"row\"><button class=\"small\" data-act=\"toggle\" data-id=\""+r.id+"\">"+
      (isOff(r)?"Turn on":"Turn off")+"</button>"+
      "<button class=\"small\" data-act=\"edit\" data-id=\""+r.id+"\">Correct / pin</button></div></div>";
  }).join("")||"<p class=\"muted\">None.</p>";
  [["verseFilters","verseList","verseListCount"],
   ["verseFilters2","verseList2","verseListCount2"]].forEach(function(ids){
    if(!$(ids[0]))return;
    $(ids[0]).innerHTML=filtersHTML;
    $(ids[1]).innerHTML=listHTML;
    $(ids[2]).textContent="("+list.length+")";
    Array.prototype.forEach.call($(ids[0]).querySelectorAll("button"),function(b){
      b.onclick=function(){verseFilter=b.dataset.vf;renderVerseList();};});
    Array.prototype.forEach.call($(ids[1]).querySelectorAll("button"),function(b){
      b.onclick=function(){
        var r=detected.refs.filter(function(x){return x.id===b.dataset.id;})[0];
        if(b.dataset.act==="toggle")toggleRef(r);else openRefDialog(r);};});
  });
}
function renderPins(){
  var html=doc.pins.length?"<h3>Context pins</h3>"+doc.pins.map(function(p,i){
    return "<div class=\"card\">From character "+p.offset+": <strong>"+
      esc(VI.BOOKS[p.book][0])+(p.chapter?" "+p.chapter:"")+"</strong> "+
      "<button class=\"small\" data-pin=\""+i+"\">Remove</button></div>";}).join(""):"";
  ["pinList","pinList2"].forEach(function(id){
    if(!$(id))return;
    $(id).innerHTML=html;
    Array.prototype.forEach.call($(id).querySelectorAll("button"),function(b){
      b.onclick=function(){doc.pins.splice(+b.dataset.pin,1);saveDoc();render();};});
  });
}
function toggleRef(r){
  doc.decisions[r.id]=doc.decisions[r.id]||{};
  doc.decisions[r.id].off=!doc.decisions[r.id].off;
  saveDoc();render();
}

/* ---------- review queue ---------- */
function openReview(){$("reviewDialog").showModal();renderReview();}
function renderReview(){
  var types=[["all","All"],["context","Context reset"],["book","Book"],["chapter","Chapter"],
    ["verse","Verse"],["long","Long passage"]];
  $("reviewFilters").innerHTML=types.map(function(t){
    return "<button class=\"small\" data-rf=\""+t[0]+"\" aria-pressed=\""+(reviewFilter===t[0])+"\">"+t[1]+"</button>";}).join("");
  Array.prototype.forEach.call($("reviewFilters").querySelectorAll("button"),function(b){
    b.onclick=function(){reviewFilter=b.dataset.rf;renderReview();};});
  var items=reviewItems().filter(function(i){return reviewFilter==="all"||i.type===reviewFilter;});
  $("reviewList").innerHTML=items.map(function(i,ix){
    var title=i.ref?(i.ref.unresolved?"? "+i.ref.text:
      VI.refLabel(i.ref.book,i.ref.chapter,i.ref.verseStart,i.ref.verseEnd,"abbr")):i.mention.text;
    var actions="";
    if(i.type==="long"){
      actions="<button class=\"small\" data-ra=\"all\" data-ix=\""+ix+"\">Show all</button>"+
        "<button class=\"small\" data-ra=\"none\" data-ix=\""+ix+"\">Show none</button>"+
        "<button class=\"small\" data-ra=\"truncate\" data-ix=\""+ix+"\">Truncate</button>";
    }else if(i.ref){
      actions="<button class=\"small\" data-ra=\"confirm\" data-ix=\""+ix+"\">Confirm</button>"+
        "<button class=\"small\" data-ra=\"correct\" data-ix=\""+ix+"\">Correct / pin context</button>"+
        "<button class=\"small\" data-ra=\"off\" data-ix=\""+ix+"\">Turn off</button>";
    }else{
      actions="<button class=\"small\" data-ra=\"pinmention\" data-ix=\""+ix+"\">Pin context here</button>";
    }
    return "<div class=\"card\"><span class=\"chip warn\">"+esc(i.type)+"</span> <strong>"+
      esc(title)+"</strong><div class=\"reason\">"+esc(i.reason)+"</div>"+
      "<div class=\"row\">"+actions+"</div></div>";
  }).join("")||"<p class=\"muted\">Nothing to review. </p>";
  Array.prototype.forEach.call($("reviewList").querySelectorAll("button"),function(b){
    b.onclick=function(){
      var i=items[+b.dataset.ix],act=b.dataset.ra;
      if(i.ref){
        doc.decisions[i.ref.id]=doc.decisions[i.ref.id]||{};
        if(act==="confirm")doc.decisions[i.ref.id].confirmed=true;
        if(act==="off")doc.decisions[i.ref.id].off=true;
        if(act==="all"||act==="none"||act==="truncate")doc.decisions[i.ref.id].long=act;
        saveDoc();render();renderReview();
        if(act==="correct"){$("reviewDialog").close();openRefDialog(i.ref);}
      }else if(act==="pinmention"){
        openPinDialog(i.mention.start,i.mention.book,i.mention.chapter);
      }
    };});
}

/* ---------- reference / pin dialog ---------- */
function bookOptions(sel){
  return VI.BOOKS.map(function(b,i){
    return "<option value=\""+i+"\""+(i===sel?" selected":"")+">"+esc(b[0])+"</option>";}).join("");
}
function openRefDialog(r){
  $("refDialogTitle").textContent=r.unresolved?"Set book and chapter":
    VI.refLabel(r.book,r.chapter,r.verseStart,r.verseEnd,"full");
  var isLong=r.flags.some(function(f){return f.type==="long";});
  $("refDialogBody").innerHTML=
    "<p class=\"muted\">“"+esc(r.text)+"”"+(r.inferred?" — inferred from context":"")+"</p>"+
    (isLong?"<div class=\"field\"><label>Long passage</label><div class=\"row\">"+
      ["all","none","truncate"].map(function(v){
        return "<button class=\"small\" data-long=\""+v+"\" aria-pressed=\""+(longDecision(r)===v)+"\">"+
          (v==="all"?"Show all":v==="none"?"Show none":"Truncate")+"</button>";}).join("")+
      "</div></div>":"")+
    "<div class=\"grid2\">"+
    "<div class=\"field\"><label>Book</label><select id=\"rdBook\">"+bookOptions(r.book||0)+"</select></div>"+
    "<div class=\"field\"><label>Chapter</label><input type=\"number\" id=\"rdChapter\" min=\"1\" value=\""+(r.chapter||1)+"\"></div>"+
    "<div class=\"field\"><label>Verse start</label><input type=\"number\" id=\"rdV1\" min=\"1\" value=\""+(r.verseStart||1)+"\"></div>"+
    "<div class=\"field\"><label>Verse end</label><input type=\"number\" id=\"rdV2\" min=\"1\" value=\""+(r.verseEnd||r.verseStart||1)+"\"></div></div>"+
    "<label class=\"row\"><input type=\"checkbox\" id=\"rdPin\"> Also pin this as the context from here onward</label>"+
    "<div class=\"row\" style=\"margin-top:.7rem\">"+
    "<button class=\"primary\" id=\"rdSave\">Save correction</button>"+
    "<button id=\"rdToggle\">"+(isOff(r)?"Turn on":"Turn off")+"</button>"+
    "<button id=\"rdPinOnly\">Pin context here…</button></div>";
  $("refDialog").showModal();
  Array.prototype.forEach.call($("refDialogBody").querySelectorAll("[data-long]"),function(b){
    b.onclick=function(){doc.decisions[r.id]=doc.decisions[r.id]||{};
      doc.decisions[r.id].long=b.dataset.long;saveDoc();render();openRefDialog(r);};});
  $("rdToggle").onclick=function(){$("refDialog").close();toggleRef(r);};
  $("rdPinOnly").onclick=function(){openPinDialog(r.start,r.book,r.chapter);};
  $("rdSave").onclick=function(){
    var book=+$("rdBook").value,chapter=+$("rdChapter").value;
    var manual={id:r.id,start:r.start,end:r.end,text:r.text,book:book,chapter:chapter,
      verseStart:+$("rdV1").value,verseEnd:+$("rdV2").value,inferred:false,flags:[],
      asWritten:VI.refLabel(book,chapter,+$("rdV1").value,+$("rdV2").value,"abbr"),para:r.para};
    doc.manual=doc.manual.filter(function(m){return m.id!==r.id;});
    doc.manual.push(manual);
    doc.decisions[r.id]=doc.decisions[r.id]||{};
    doc.decisions[r.id].confirmed=true;doc.decisions[r.id].off=false;
    if($("rdPin").checked)doc.pins.push({offset:r.start,book:book,chapter:chapter});
    delete verseTexts[r.id];
    saveDoc();$("refDialog").close();render();
  };
}
function openPinDialog(offset,book,chapter){
  $("refDialogTitle").textContent="Pin context here";
  $("refDialogBody").innerHTML=
    "<p class=\"muted\">Take this as the current book and chapter from this point onward. Following inferred references will be recomputed.</p>"+
    "<div class=\"grid2\"><div class=\"field\"><label>Book</label><select id=\"pinBook\">"+
    bookOptions(book||0)+"</select></div>"+
    "<div class=\"field\"><label>Chapter (blank = none yet)</label>"+
    "<input type=\"number\" id=\"pinChapter\" min=\"1\" value=\""+(chapter||"")+"\"></div></div>"+
    "<div class=\"row\"><button class=\"primary\" id=\"pinSave\">Pin context</button>"+
    "<button id=\"pinReset\">Reset context here</button></div>";
  if(!$("refDialog").open)$("refDialog").showModal();
  $("pinSave").onclick=function(){
    doc.pins.push({offset:offset,book:+$("pinBook").value,
      chapter:$("pinChapter").value?+$("pinChapter").value:null});
    saveDoc();$("refDialog").close();render();};
  $("pinReset").onclick=function(){
    doc.pins.push({offset:offset,book:null,chapter:null});
    saveDoc();$("refDialog").close();render();};
}

/* ---------- customize verses ---------- */
var PRESETS=[
 {id:"simple",name:"Simple text",style:{block:"plain",refPosition:"same-line",refBold:false,italic:false,quotes:false}},
 {id:"classic",name:"Classic blockquote",style:{block:"plain",refPosition:"before",refBold:true,italic:true,quotes:false}},
 {id:"quote-bar",name:"Quote bar",style:{block:"quote-bar",refPosition:"before",refBold:true,italic:false,quotes:false}},
 {id:"shaded",name:"Shaded card",style:{block:"shaded",refPosition:"before",refBold:true,italic:false,quotes:false}},
 {id:"ref-bold",name:"Reference-first bold",style:{block:"plain",refPosition:"same-line",refBold:true,italic:false,quotes:false}},
 {id:"ref-after",name:"Reference after",style:{block:"plain",refPosition:"after",refBold:false,italic:true,quotes:true}},
 {id:"footnote",name:"Inline footnote",style:{block:"plain",refPosition:"same-line",refBold:false,italic:false,quotes:false,density:"compressed"}},
 {id:"minimal",name:"Minimal",style:{block:"plain",refPosition:"before",refBold:false,italic:false,quotes:false,verseNumbers:false}},
 {id:"centered",name:"Centered display",style:{block:"centered",refPosition:"after",refBold:true,italic:true,quotes:true}},
 {id:"compressed",name:"Compressed",style:{block:"quote-bar",refPosition:"same-line",refBold:true,italic:false,quotes:false,density:"compressed"}}
];
var SAMPLE_REFS=[
 {book:42,chapter:3,verseStart:16,verseEnd:16,text:"John 3:16",asWritten:"John 3:16",flags:[],id:"s1"},
 {book:44,chapter:8,verseStart:28,verseEnd:28,text:"Romans 8:28",asWritten:"Rom. 8:28",flags:[],id:"s2"},
 {book:18,chapter:23,verseStart:1,verseEnd:2,text:"Psalms 23:1-2",asWritten:"Psa. 23:1-2",flags:[],id:"s3"}
];
var SAMPLE_TEXTS={s1:{verses:[{verse:16,text:"For God so loved the world that He gave His only begotten Son, that everyone who believes into Him would not perish, but would have eternal life."}],translation:"RcV"},
 s2:{verses:[{verse:28,text:"And we know that all things work together for good to those who love God, to those who are called according to His purpose."}],translation:"RcV"},
 s3:{verses:[{verse:1,text:"Jehovah is my Shepherd; I will lack nothing."},
             {verse:2,text:"He makes me lie down in green pastures; He leads me beside waters of rest."}],translation:"RcV"}};
function sampleHTML(styleOverride){
  var keep=settings.verseStyle,keepTexts=verseTexts;
  settings.verseStyle=Object.assign({},keep,styleOverride||{});
  verseTexts=SAMPLE_TEXTS;
  var html=SAMPLE_REFS.map(function(r){return verseBlockHTML(r);}).join("");
  settings.verseStyle=keep;verseTexts=keepTexts;
  return "<div class=\"density-"+(styleOverride&&styleOverride.density||keep.density)+"\">"+html+"</div>";
}
function renderCustomize(){
  $("presetBoard").innerHTML=PRESETS.map(function(p){
    return "<div class=\"preset"+(settings.preset===p.id?" selected":"")+"\" data-preset=\""+p.id+"\" tabindex=\"0\">"+
      "<h4>"+esc(p.name)+"</h4>"+sampleHTML(p.style)+"</div>";}).join("");
  Array.prototype.forEach.call($("presetBoard").querySelectorAll(".preset"),function(card){
    card.onclick=function(){
      var p=PRESETS.filter(function(x){return x.id===card.dataset.preset;})[0];
      settings.preset=p.id;
      settings.verseStyle=Object.assign({},settings.verseStyle,p.style);
      saveSettings();renderCustomize();render();};});
  var vs=settings.verseStyle;
  function sel(id,label,options,val){
    return "<div class=\"field\"><label>"+label+"</label><select id=\""+id+"\">"+
      options.map(function(o){return "<option value=\""+o[0]+"\""+(o[0]===val?" selected":"")+">"+o[1]+"</option>";}).join("")+
      "</select></div>";}
  function chk(id,label,val){
    return "<label class=\"row\"><input type=\"checkbox\" id=\""+id+"\""+(val?" checked":"")+"> "+label+"</label>";}
  $("granular").innerHTML=
    sel("gBlock","Block style",[["quote-bar","Quote bar"],["plain","Plain paragraph"],["shaded","Shaded"],["centered","Centered"]],vs.block)+
    sel("gRefPos","Reference position",[["before","Own line before"],["same-line","Same line"],["after","After the text"]],vs.refPosition)+
    sel("gDensity","Density",[["comfortable","Comfortable"],["compact","Compact"],["compressed","Compressed"]],vs.density)+
    sel("gLabel","Reference label",[["full","Full book name"],["abbr","Abbreviation"],["aswritten","As written in the text"]],vs.labelStyle)+
    sel("gNumbers","Verse numbers",[["sup","Superscript"],["bracket","[Bracketed]"],["plain","Plain"]],vs.numberStyle)+
    chk("gRefBold","Bold reference",vs.refBold)+chk("gItalic","Italic verse text",vs.italic)+
    chk("gShowNumbers","Show verse numbers",vs.verseNumbers)+
    chk("gQuotes","Quotation marks",vs.quotes)+
    chk("gTranslation","Show translation label",vs.translationLabel);
  $("customSample").innerHTML=sampleHTML(null);
  [["gBlock","block"],["gRefPos","refPosition"],["gDensity","density"],
   ["gLabel","labelStyle"],["gNumbers","numberStyle"]].forEach(function(pair){
    $(pair[0]).onchange=function(){settings.verseStyle[pair[1]]=this.value;
      settings.preset="custom";saveSettings();renderCustomize();render();};});
  [["gRefBold","refBold"],["gItalic","italic"],["gShowNumbers","verseNumbers"],
   ["gQuotes","quotes"],["gTranslation","translationLabel"]].forEach(function(pair){
    $(pair[0]).onchange=function(){settings.verseStyle[pair[1]]=this.checked;
      settings.preset="custom";saveSettings();renderCustomize();render();};});
}

/* ---------- settings UI ---------- */
function renderSettings(){
  function sel(id,label,options,val){
    return "<div class=\"field\"><label>"+label+"</label><select id=\""+id+"\">"+
      options.map(function(o){return "<option value=\""+o[0]+"\""+(String(o[0])===String(val)?" selected":"")+">"+o[1]+"</option>";}).join("")+
      "</select></div>";}
  function chk(id,label,val){
    return "<label class=\"row\"><input type=\"checkbox\" id=\""+id+"\""+(val?" checked":"")+"> "+label+"</label>";}
  function num(id,label,val){
    return "<div class=\"field\"><label>"+label+"</label><input type=\"number\" id=\""+id+"\" min=\"1\" value=\""+val+"\"></div>";}
  $("settingsGrid").innerHTML=
    chk("sContext","Running book/chapter context tracking",settings.contextTracking)+
    chk("sChapterMentions","Insert bare chapter mentions as whole chapters",settings.chapterMentions)+
    num("sLongChapter","Whole chapter is long if more than N verses",settings.longChapter)+
    num("sLongRange","Range is long if more than N verses",settings.longRange)+
    sel("sLongBehavior","Long passages by default",
      [["ask","Ask each time — show all until I decide"],["all","Always show all"],
       ["none","Always show none (reference only)"],["truncate","Truncate (opt-in)"]],settings.longBehavior)+
    num("sTruncateTo","Truncate to first N verses",settings.truncateTo)+
    sel("sIndent","Indentation",[["original","Original"],["flat","Flat"],["extend","Extended"]],settings.indentMode)+
    sel("sPath","Outline path labels",[["off","Off"],["full","Full path on every point"],
      ["from-abc","From A-B-C level down"],["abc-only","A-B-C level only"]],settings.pathLabels)+
    sel("sPathStyle","Path label style",[["compact","Compact (IA3)"],["dotted","Dotted (I.A.3)"]],settings.pathStyle)+
    sel("sSource","Verse text source",[["version","Bible version (above)"],["api","My verse API"]],settings.source)+
    "<div class=\"field\"><label>Verse API base URL</label><input type=\"url\" id=\"sApi\" value=\""+esc(settings.apiBase)+"\"></div>"+
    "<p class=\"muted\">API contract: POST {base}/verses with {references:[{id,reference,book,chapter,verseStart,verseEnd}]}, returning {results:[{id,reference,text,translation?,verses?,error?}]}. "+
    "<button class=\"small\" id=\"sApiTest\">Test connection</button> <span id=\"sApiStatus\"></span></p>";
  $("abbrList").textContent=VI.BOOKS.map(function(b){return b[0]+" ("+b[1]+")";}).join(" · ")+
    " — also 1Cor-style, I Cor. roman, First Cor. spelled, optional periods.";
  function bind(id,key,parse){$(id).onchange=function(){
    settings[key]=parse?parse(this):this.value;saveSettings();
    if(key==="source"||key==="apiBase"){verseTexts={};fetchFailedSig=null;fetchRetriedSig=null;}
    render();autoFetch();};}
  bind("sContext","contextTracking",function(el){return el.checked;});
  bind("sChapterMentions","chapterMentions",function(el){return el.checked;});
  bind("sLongChapter","longChapter",function(el){return +el.value||4;});
  bind("sLongRange","longRange",function(el){return +el.value||5;});
  bind("sLongBehavior","longBehavior");bind("sTruncateTo","truncateTo",function(el){return +el.value||3;});
  bind("sIndent","indentMode");bind("sPath","pathLabels");bind("sPathStyle","pathStyle");
  bind("sSource","source");bind("sApi","apiBase");
  $("sApiTest").onclick=function(){
    $("sApiStatus").textContent="Testing…";
    fetch(settings.apiBase.replace(/\/$/,"")+"/verses",{method:"POST",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify({references:[{id:"t1",reference:"John 3:16",book:"John",chapter:3,verseStart:16,verseEnd:16}]})})
    .then(function(r){return r.text();})
    .then(function(t){$("sApiStatus").textContent="Response: "+t.slice(0,160);})
    .catch(function(e){$("sApiStatus").textContent="Unreachable: "+e.message;});
  };
}

/* ---------- upload / extraction / OCR ---------- */
function setDocument(text,status){
  doc={text:text,decisions:{},pins:[],manual:[]};
  verseTexts={};saveDoc();
  $("docText").value=text;
  $("uploadStatus").textContent=status||"";
  setFetchStatus("");
  if(text.trim())setSidebar(true);
  render();
  autoFetch();
}
function ocrImage(file){
  if(!("TextDetector" in window)){
    $("uploadStatus").textContent="Image OCR needs the browser's built-in text detection, which this browser does not provide. "+
      "Try Chrome on Android/desktop, or paste the text / upload the PDF or Word file instead.";
    return;
  }
  $("uploadStatus").textContent="Reading image…";
  createImageBitmap(file).then(function(bmp){
    return new TextDetector().detect(bmp);
  }).then(function(blocks){
    var text=blocks.map(function(b){return b.rawValue;}).join("\n");
    setDocument(VI.cleanupExtracted(text),"Transcribed from image — please check it, then review the references.");
  }).catch(function(e){$("uploadStatus").textContent="OCR failed: "+e.message;});
}
function handleFile(file){
  if(!file)return;
  var name=file.name.toLowerCase();
  $("ocrOffer").innerHTML="";
  if(file.type.indexOf("image/")===0){ocrImage(file);return;}
  $("uploadStatus").textContent="Reading "+file.name+"…";
  var fail=function(e){
    $("uploadStatus").textContent=e.message;
    if(e.noText){
      $("ocrOffer").innerHTML="<div class=\"banner\">This PDF has no text layer. "+
        "Export or screenshot its pages as images and upload them for OCR"+
        ("TextDetector" in window?" (supported in this browser).":", or paste the text.")+
        " Note: print-to-PDF loses the text layer — upload the original file when you can.</div>";
    }};
  if(name.endsWith(".docx")){
    file.arrayBuffer().then(function(b){return VI.extractDocx(b);})
      .then(function(t){setDocument(t,"Extracted from Word — formatting and outline numbering kept.");})
      .catch(fail);
  }else if(name.endsWith(".pdf")){
    file.arrayBuffer().then(function(b){return VI.extractPdf(b);})
      .then(function(t){setDocument(t,"Extracted from PDF — check headings and outline numbering.");})
      .catch(fail);
  }else if(name.endsWith(".rtf")){
    file.text().then(function(t){setDocument(VI.extractRtf(t),"Extracted from RTF.");}).catch(fail);
  }else{
    file.text().then(function(t){setDocument(t,"Loaded.");}).catch(fail);
  }
}

/* ---------- export ---------- */
function download(name,content,type){
  var a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([content],{type:type}));
  a.download=name;a.click();setTimeout(function(){URL.revokeObjectURL(a.href);},2000);
}
function exportHTML(){
  var out=renderDocument("result");
  return "<!DOCTYPE html>\n<html><head><meta charset=\"utf-8\"><title>Verse Inserter result</title>"+
    "<style>body{font:16px/1.6 Georgia,serif;max-width:760px;margin:2rem auto;padding:0 1rem}"+
    ".heading{font-weight:bold;text-align:center}.verse-block{margin:.5em 0 .5em 1.2em;"+
    "padding:.45em .8em;border-left:3px solid #3b4bf5;background:#f2f4ff}"+
    ".verse-block.plain{border:0;background:none;padding:0;margin-left:0}"+
    ".verse-block.shaded{border:0;border-radius:8px}.verse-block.centered{text-align:center;border:0;background:none}"+
    ".vref{font-weight:bold}sup{font-size:.7em;color:#666}</style></head><body>"+
    out.html+"</body></html>";
}

/* ---------- wiring / init ---------- */
function setSidebar(hidden){
  settings.sidebarHidden=hidden;saveSettings();
  $("sidebar").classList.toggle("hidden",hidden);
  var mobile=window.matchMedia("(max-width:760px)").matches;
  $("sidebarToggle").textContent=mobile?(hidden?"Upload":"Hide upload"):
    (hidden?"Show upload panel":"Hide upload panel");
  $("sidebarToggle").setAttribute("aria-pressed",hidden);
  $("customizeBtn").textContent=mobile?"Customize":"Customize verses";
}
$("sidebarToggle").onclick=function(){setSidebar(!settings.sidebarHidden);};
window.addEventListener("resize",function(){setSidebar(settings.sidebarHidden);});
$("versesBtn").onclick=function(){renderVerseList();renderPins();$("versesDialog").showModal();};
$("versesClose").onclick=function(){$("versesDialog").close();};
$("hideSidebar2").onclick=function(){setSidebar(true);};
var docInputTimer=null;
$("docText").addEventListener("input",function(){
  doc.text=this.value;saveDoc();setFetchStatus("");render();
  clearTimeout(docInputTimer);
  docInputTimer=setTimeout(autoFetch,800);});
$("fileInput").addEventListener("change",function(){handleFile(this.files[0]);});
document.addEventListener("dragover",function(e){e.preventDefault();});
document.addEventListener("drop",function(e){e.preventDefault();
  if(e.dataTransfer.files.length)handleFile(e.dataTransfer.files[0]);});
document.addEventListener("paste",function(e){
  var items=(e.clipboardData||{}).items||[];
  for(var i=0;i<items.length;i++){
    if(items[i].type.indexOf("image/")===0){ocrImage(items[i].getAsFile());return;}}});
$("loadSample").onclick=function(){setDocument(VI.SAMPLE_TEXT,"Sample loaded.");};
$("loadMinistry").onclick=function(){setDocument(VI.MINISTRY_EXAMPLE,"Ministry example loaded.");};
$("placement").value=settings.placement;
$("placement").onchange=function(){settings.placement=this.value;saveSettings();render();};
$("tabPreview").onclick=function(){view="preview";render();};
$("tabResult").onclick=function(){view="result";render();};
$("reviewBtn").onclick=openReview;
$("reviewClose").onclick=function(){$("reviewDialog").close();};
$("customizeBtn").onclick=function(){renderCustomize();$("customizeDialog").showModal();};
$("customizeClose").onclick=function(){$("customizeDialog").close();};
$("settingsBtn").onclick=function(){renderSettings();$("settingsDialog").showModal();};
$("settingsClose").onclick=function(){$("settingsDialog").close();};
$("refDialogClose").onclick=function(){$("refDialog").close();};
$("copyBtn").onclick=function(){
  var out=renderDocument("result");
  function done(){setFetchStatus("Copied clean result.");}
  if(window.ClipboardItem&&navigator.clipboard&&navigator.clipboard.write){
    navigator.clipboard.write([new ClipboardItem({
      "text/html":new Blob([exportHTML()],{type:"text/html"}),
      "text/plain":new Blob([out.text],{type:"text/plain"})})]).then(done,function(){
      navigator.clipboard.writeText(out.text).then(done);});
  }else if(navigator.clipboard){
    navigator.clipboard.writeText(out.text).then(done);
  }
};
$("dlTxt").onclick=function(){download("verse-inserter.txt",renderDocument("result").text,"text/plain");};
$("dlHtml").onclick=function(){download("verse-inserter.html",exportHTML(),"text/html");};
$("sheet").addEventListener("click",function(e){
  var mark=e.target.closest("mark.ref");
  if(mark&&view==="preview"){
    var r=detected.refs.filter(function(x){return x.id===mark.dataset.ref;})[0];
    if(r)openRefDialog(r);return;
  }
  var mn=e.target.closest(".mention");
  if(mn&&view==="preview"){
    var m=detected.mentions.filter(function(x){return x.start===+mn.dataset.mention;})[0];
    if(m)openPinDialog(m.start,m.book,m.chapter);
  }
});
$("sheet").addEventListener("mouseup",function(){
  if(view!=="preview")return;
  var sel=window.getSelection(),text=sel?sel.toString().trim():"";
  if(text.length<3||text.length>60)return;
  var at=doc.text.indexOf(text);
  if(at<0)return;
  if(detected.refs.some(function(r){return at>=r.start&&at<r.end;}))return;
  if(!confirm("Add “"+text+"” as a verse reference?"))return;
  var guess=VI.detect(text,{}).refs[0];
  var manual={id:"m"+at,start:at,end:at+text.length,text:text,
    book:guess?guess.book:42,chapter:guess?guess.chapter:1,
    verseStart:guess?guess.verseStart:1,verseEnd:guess?guess.verseEnd:1,
    inferred:false,flags:[],asWritten:text,para:0};
  doc.manual.push(manual);saveDoc();render();openRefDialog(manual);
});
var picker=$("versionPicker");
picker.innerHTML=TRANSLATIONS.map(function(t){
  return "<option value=\""+t.code+"\">"+esc(t.name)+"</option>";}).join("");
picker.value=settings.version;
picker.onchange=function(){settings.version=this.value;verseTexts={};saveSettings();setFetchStatus("");render();autoFetch();};
$("docText").value=doc.text;
setSidebar(!!settings.sidebarHidden&&!!doc.text.trim());
render();
autoFetch();
/* ---------- guided tour ---------- */
var TOUR_KEY="verse-inserter-tour-done";
function tourMobile(){return window.matchMedia("(max-width:760px)").matches;}
var tourSteps=[
 {title:"Start here — add your document",
  body:"Upload a PDF, Word, RTF, text file or image, or paste your outline in the box. Just looking? Load the ministry example to see it work.",
  target:function(){return $("fileInput");},
  before:function(){setSidebar(false);},
  action:{label:"Load ministry example",run:function(){setDocument(VI.MINISTRY_EXAMPLE,"Ministry example loaded.");}}},
 {title:"Check what got detected",
  body:"Verse references are highlighted and the verse text is fetched automatically. Tap any highlight — or open Verses / Review — to turn off a misread, correct a reference, pin the book and chapter, or decide on uncertain and long passages.",
  target:function(){
    if(tourMobile())return $("versesBtn");
    var m=document.querySelector("mark.ref");return m||$("reviewBtn");},
  before:function(){if(tourMobile())setSidebar(true);}},
 {title:"Customize how verses look",
  body:"Open Customize verses and pick a look from the design board — simple text, quote bar, shaded card and more — then fine-tune labels, verse numbers, spacing and density.",
  target:function(){return $("customizeBtn");},
  before:function(){if(tourMobile())setSidebar(true);}},
 {title:"Clean result — copy or download",
  body:"Switch to Clean result for the finished document with no highlighting. Copy it with formatting, or download it as .txt or .html. That's it — you're ready!",
  target:function(){return $("tabResult");},
  before:function(){if(tourMobile())setSidebar(true);}}
];
var tourEl=null,tourStep=0,tourPrevFocus=null;
function tourDone(){try{localStorage.setItem(TOUR_KEY,"1");}catch(_){}}
function endTour(){
  if(!tourEl)return;
  tourDone();
  tourEl.remove();tourEl=null;
  if(tourMobile()&&doc.text.trim())setSidebar(true);
  document.removeEventListener("keydown",tourKeys,true);
  window.removeEventListener("resize",positionTour);
  if(tourPrevFocus&&tourPrevFocus.focus)tourPrevFocus.focus();
}
function tourKeys(e){
  if(!tourEl)return;
  if(e.key==="Escape"){e.preventDefault();endTour();}
  else if(e.key==="Tab"){
    var btns=[].slice.call(tourEl.querySelectorAll("button:not([disabled])"));
    if(!btns.length)return;
    var first=btns[0],last=btns[btns.length-1];
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
  }
  else if(e.key==="ArrowRight"){showTourStep(tourStep+1);}
  else if(e.key==="ArrowLeft"){showTourStep(tourStep-1);}
}
function positionTour(){
  if(!tourEl)return;
  var step=tourSteps[tourStep],target=step.target();
  var ring=tourEl.querySelector(".tour-ring"),pop=tourEl.querySelector(".tour-pop");
  if(!target){ring.style.display="none";return;}
  var r=target.getBoundingClientRect(),pad=6;
  ring.style.display="block";
  ring.style.left=(r.left-pad)+"px";ring.style.top=(r.top-pad)+"px";
  ring.style.width=(r.width+pad*2)+"px";ring.style.height=(r.height+pad*2)+"px";
  var pw=Math.min(360,window.innerWidth-24);
  pop.style.width=pw+"px";
  var ph=pop.offsetHeight||220;
  var left=Math.max(12,Math.min(r.left,window.innerWidth-pw-12));
  var top=r.bottom+14;
  if(top+ph>window.innerHeight-12)top=r.top-ph-14;
  if(top<12)top=Math.max(12,window.innerHeight-ph-12);
  pop.style.left=left+"px";pop.style.top=top+"px";
}
function showTourStep(i){
  if(i<0)return;
  if(i>=tourSteps.length){endTour();return;}
  tourStep=i;
  var step=tourSteps[i];
  if(step.before)step.before();
  var pop=tourEl.querySelector(".tour-pop");
  var dots=tourSteps.map(function(_,j){
    return "<span class=\"tour-dot"+(j===i?" on":"")+"\" aria-hidden=\"true\"></span>";}).join("");
  pop.innerHTML=
    "<p class=\"tour-count\">Step "+(i+1)+" of "+tourSteps.length+"</p>"+
    "<h2>"+esc(step.title)+"</h2><p>"+esc(step.body)+"</p>"+
    (step.action?"<div class=\"row\"><button type=\"button\" class=\"tour-action\">"+esc(step.action.label)+"</button></div>":"")+
    "<div class=\"tour-nav\">"+
    "<button type=\"button\" class=\"tour-skip\">Skip tour</button>"+
    "<span class=\"tour-dots\">"+dots+"</span>"+
    (i>0?"<button type=\"button\" class=\"tour-back\">Back</button>":"")+
    "<button type=\"button\" class=\"primary tour-next\">"+(i===tourSteps.length-1?"Done":"Next")+"</button>"+
    "</div>";
  pop.setAttribute("aria-label","Guided tour, step "+(i+1)+" of "+tourSteps.length+": "+step.title);
  pop.querySelector(".tour-skip").onclick=endTour;
  pop.querySelector(".tour-next").onclick=function(){showTourStep(tourStep+1);};
  var back=pop.querySelector(".tour-back");
  if(back)back.onclick=function(){showTourStep(tourStep-1);};
  var act=pop.querySelector(".tour-action");
  if(act)act.onclick=function(){step.action.run();showTourStep(tourStep+1);};
  var target=step.target();
  if(target&&target.scrollIntoView)target.scrollIntoView({block:"center",behavior:"smooth"});
  setTimeout(function(){positionTour();pop.querySelector(".tour-next").focus();},60);
  setTimeout(positionTour,380);
}
function startTour(){
  if(tourEl)return;
  tourPrevFocus=document.activeElement;
  tourEl=document.createElement("div");
  tourEl.className="tour";
  tourEl.innerHTML="<div class=\"tour-ring\" aria-hidden=\"true\"></div>"+
    "<div class=\"tour-pop\" role=\"dialog\" aria-modal=\"true\"></div>";
  document.body.appendChild(tourEl);
  document.addEventListener("keydown",tourKeys,true);
  window.addEventListener("resize",positionTour);
  showTourStep(0);
}
$("tourBtn").onclick=startTour;
try{
  if(!localStorage.getItem(TOUR_KEY))setTimeout(startTour,600);
}catch(_){}
})();
