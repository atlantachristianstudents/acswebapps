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
/* Defaults match the December training outline format (measured from the
   printed outline): Letter, 11pt Century Schoolbook, black outline with
   bold Roman points and hanging indents, blue (#0000FF) verse blocks below
   each point at the point-text indent, bold abbreviated reference joined
   to the text by an em dash, superscript bold verse numbers (first verse
   unnumbered, as in print), justified, centered Message/title/Scripture
   Reading header. Long passages are shown in full (the training inserts
   them all); they stay flagged in Verses/Review as an advisory. */
var DEFAULTS={placement:"below",version:"rcv",contextTracking:true,chapterMentions:false,
  longChapter:4,longRange:5,longBehavior:"all",truncateTo:3,indentMode:"training",
  pathLabels:"off",pathStyle:"compact",sidebarHidden:false,apiBase:"http://localhost:3000",
  source:"version",preset:"training",format:"training",
  verseStyle:{refPosition:"same-line",refBold:true,italic:false,block:"training",verseNumbers:true,
    numberStyle:"sup",density:"comfortable",labelStyle:"abbr",quotes:false,translationLabel:false,
    spacing:"normal",removeBrackets:false}};
var settings=JSON.parse(JSON.stringify(DEFAULTS));
try{var saved=JSON.parse(localStorage.getItem("verse-inserter-settings")||"null");
  if(saved){
    /* Saved settings are never silently wiped. Only a device still on the
       exact old defaults (quote-bar / ask / below / RcV, never customized)
       moves to the new training defaults; anyone who customized keeps
       their look (format:"standard") and can pick the Training outline
       preset or Reset to defaults. API base / source / sidebar survive. */
    var untouched=saved.format===undefined&&
      (!saved.preset||saved.preset==="quote-bar")&&
      (!saved.longBehavior||saved.longBehavior==="ask")&&
      (!saved.placement||saved.placement==="below")&&
      (!saved.version||saved.version==="rcv")&&
      (!saved.verseStyle||!saved.verseStyle.block||saved.verseStyle.block==="quote-bar");
    for(var k in saved)settings[k]=saved[k];
    settings.verseStyle=Object.assign({},DEFAULTS.verseStyle,saved.verseStyle||{});
    if(saved.format===undefined){
      if(untouched){var keepApi=settings.apiBase,keepSrc=settings.source,
          keepSide=settings.sidebarHidden;
        settings=JSON.parse(JSON.stringify(DEFAULTS));
        settings.apiBase=keepApi;settings.source=keepSrc;settings.sidebarHidden=keepSide;
      }else settings.format="standard";
      try{localStorage.setItem("verse-inserter-settings",JSON.stringify(settings));}catch(_){}
    }
    /* Translation label now defaults off (all verses share one version);
       force it off once for previously saved settings. Toggling it back on
       in Customize sticks, since the migration flag is persisted. */
    if(!saved.translationLabelMigrated){settings.verseStyle.translationLabel=false;
      settings.translationLabelMigrated=true;
      try{localStorage.setItem("verse-inserter-settings",JSON.stringify(settings));}catch(_){}}}}catch(_){}
function saveSettings(){try{localStorage.setItem("verse-inserter-settings",JSON.stringify(settings));}catch(_){}}
function isTraining(){return settings.format==="training";}
function applyTrainingDefaults(){
  var keepApi=settings.apiBase,keepSrc=settings.source,keepSide=settings.sidebarHidden;
  settings=JSON.parse(JSON.stringify(DEFAULTS));
  settings.apiBase=keepApi;settings.source=keepSrc;settings.sidebarHidden=keepSide;
  saveSettings();syncHeaderControls();
}
function resetToDefaults(){applyTrainingDefaults();verseTexts={};
  render();autoFetch();setFetchStatus("Reset to defaults — Training outline format, RcV, verses below each point.");}
function syncHeaderControls(){
  var pl=$("placement");if(pl)pl.value=settings.placement;
  var vp=$("versionPicker");if(vp&&vp.options&&vp.options.length)vp.value=settings.version;
}
/* Measured training geometry, pt from the body left edge (x=72 on Letter;
   right edge x=543). Point text x: Roman 114, A 136, 1 154, a 173,
   (1) 192, (a) 211 — verse blocks indent to the same x; Scripture
   Reading verses sit at the body edge (x=72, offset 0). */
var TRAINING_VERSE_OFFSETS=[42,64,82,101,120,139];
var TRAINING_FONT='\"Century Schoolbook\",\"New Century Schoolbook\",\"TeX Gyre Schola\",Georgia,serif';
function trainingCSS(){
  return ".training-doc{font-family:"+TRAINING_FONT+";font-size:11pt;line-height:13.9pt;"+
    "color:#000;background:#fff;text-align:justify}"+
    ".training-doc p{margin:0}"+
    ".training-doc .hdr-msg{text-align:center;line-height:13.6pt}"+
    ".training-doc .hdr-title{text-align:center;font-weight:bold;line-height:13.6pt;"+
    "margin-top:7.1pt;max-width:380pt;margin-left:auto;margin-right:auto}"+
    ".training-doc .hdr-scr{text-align:center;line-height:13.4pt;margin-top:10.9pt;"+
    "max-width:400pt;margin-left:auto;margin-right:auto}"+
    ".training-doc .heading{text-align:center;font-weight:bold;line-height:13.6pt}"+
    ".training-doc .point{position:relative;text-align:justify;line-height:13.9pt;margin:0}"+
    ".training-doc .point .lab{position:absolute;left:0}"+
    ".training-doc .point.lvl0{padding-left:42pt;font-weight:bold}"+
    ".training-doc .point.lvl0 .lab{width:36pt;text-align:right}"+
    ".training-doc .point.lvl1{padding-left:64pt}.training-doc .point.lvl1 .lab{left:45pt}"+
    ".training-doc .point.lvl2{padding-left:82pt}.training-doc .point.lvl2 .lab{left:64.8pt}"+
    ".training-doc .point.lvl3{padding-left:101pt}.training-doc .point.lvl3 .lab{left:83.8pt}"+
    ".training-doc .point.lvl4{padding-left:120pt}.training-doc .point.lvl4 .lab{left:102.8pt}"+
    ".training-doc .point.lvl5{padding-left:139pt}.training-doc .point.lvl5 .lab{left:121.8pt}"+
    ".training-doc .point.lvl0+.point{margin-top:4pt}"+
    ".training-doc .hdr-scr+.point{margin-top:9pt}"+
    ".training-doc .verse-block.training{color:#0000FF;font-size:11pt;text-align:justify;"+
    "line-height:14.45pt;margin:0 0 8.25pt 0;padding:0;border:0;background:none;border-radius:0}"+
    ".training-doc .verse-block.training.vscr-first{margin-top:4.7pt}"+
    ".training-doc .verse-block.training .vref{font-weight:bold;color:#0000FF}"+
    ".training-doc .verse-block.training sup{font-size:6.48pt;font-weight:bold;color:#0000FF;"+
    "vertical-align:super;line-height:0}";
}
function trainingPageCSS(){
  return "@page{size:letter;margin:72pt 69pt 60pt 72pt;"+
    "@bottom-center{content:counter(page);font-family:"+TRAINING_FONT+";font-size:9pt}}"+
    "@page:first{@bottom-center{content:none}}";
}
/* One source for training CSS: preview/final use this injected copy;
   exports embed trainingCSS() directly. */
try{var trainingStyleEl=document.createElement("style");
  trainingStyleEl.id="training-format-style";
  trainingStyleEl.textContent=trainingCSS();
  document.head.appendChild(trainingStyleEl);}catch(_){}

/* ---------- document state (persisted) ---------- */
var doc={text:"",decisions:{},pins:[],manual:[],partSegments:{}};
try{var sd=JSON.parse(localStorage.getItem("verse-inserter-document")||"null");if(sd)doc=sd;}catch(_){}
if(!doc.partSegments)doc.partSegments={};if(!doc.decisions)doc.decisions={};
if(!doc.manual)doc.manual=[];
var docSaveFailed=false;
function saveDoc(){
  try{localStorage.setItem("verse-inserter-document",JSON.stringify(doc));docSaveFailed=false;}
  catch(_){docSaveFailed=true;}
  renderBanner();
}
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
  if(d==="truncate")return decision(r).truncateTo||settings.truncateTo;
  if(!d&&settings.longBehavior==="truncate"&&r.flags.some(function(f){return f.type==="long";}))
    return settings.truncateTo;
  return null;
}
function verseCount(r){
  var data=textFor(r);
  if(data&&data.verses&&data.verses.length)return data.verses.length;
  return r.wholeChapter?Infinity:Math.max(VI.verseCount(r),0);
}
function labelFor(r,style){
  var vs=settings.verseStyle;
  return VI.refLabel(r.book,r.chapter,r.verseStart,r.verseEnd,
    style||vs.labelStyle,r.asWritten,r.partStart,r.partEnd,r.endChapter);
}
/* ---- partial-verse (a/b/c) segmentation ----
   The suffix names a successive portion as the citing outline segmented
   it, not a fixed fraction. Propose a boundary from punctuation/poetic
   lines + document context; user confirms/adjusts in Review. */
function candidateBoundaries(text){
  var out=[],m;
  function add(offset,endOffset,rank,label){
    if(offset<=0||offset>=text.length*0.95)return;
    var near=out.filter(function(b){return Math.abs(b.offset-offset)<3;})[0];
    if(near){if(rank>near.rank){near.offset=offset;near.endOffset=endOffset;
      near.rank=rank;near.label=label;}return;}
    out.push({offset:offset,endOffset:endOffset,rank:rank,label:label});
  }
  var re=/(\.|!|\?|--|\u2014|;|:| \/ |,)/g;
  while((m=re.exec(text))!==null){
    var tok=m[1],after=m.index+tok.length;
    while(after<text.length&&text[after]===" ")after++;
    if(text.slice(after,after+2)==="/ ")after+=2;
    if(tok==="."||tok==="!"||tok==="?")add(after,m.index+1,5,"sentence break");
    else if(tok==="--"||tok==="\u2014")add(after,m.index+tok.length,4,"em dash");
    else if(tok===";"||tok===":")add(after,m.index+1,4,tok===";"?"semicolon":"colon");
    else if(tok===" / ")add(after,m.index,3,"poetic line");
    else if(tok===",")add(after,m.index+1,2,"comma clause");
  }
  return out.sort(function(a,b){return a.offset-b.offset;});
}
function docPartLetters(r){
  var letters=[];
  detected.refs.forEach(function(x){
    if(x.book===r.book&&x.chapter===r.chapter&&x.verseStart===r.verseStart&&x.partStart)
      letters.push(x.partStart);
  });
  return letters;
}
function strongBoundaries(text){
  var all=candidateBoundaries(text);
  var pool=all.filter(function(b){return b.rank>=3;});
  return pool.length?pool:all;
}
function proposeStart(text,letter,letters){
  var L=letter.charCodeAt(0)-97;
  if(L<=0)return {offset:0,endOffset:0,rank:9,label:"verse start"};
  var pool=strongBoundaries(text);
  if(!pool.length)return null;
  /* Segment the verse into punctuation sections and pick the section
     boundary closest to this part's balanced share: a/b targets the
     halfway point (S.S. 1:4 sections Draw me; / we will run-- / The king
     ... chambers-- / We will be glad; / ... -> a ends at chambers),
     a/b/c targets thirds, etc. Boundary strength breaks near-ties. */
  var maxLetter=L;
  (letters||[]).forEach(function(x){
    maxLetter=Math.max(maxLetter,x.charCodeAt(0)-97);});
  var parts=Math.max(2,maxLetter+1);
  var target=L/parts,best=null,bestScore=Infinity;
  pool.forEach(function(b){
    var frac=b.offset/text.length;
    if(frac<0.04)return;
    var score=Math.abs(frac-target)-(b.rank-3)*0.02;
    if(score<bestScore){bestScore=score;best=b;}
  });
  return best||pool[0];
}
function proposeSegment(r){
  /* returns {start,end,whole,startLabel,endLabel,candidates} offsets into
     the first verse (start) / last verse (end) text */
  var data=textFor(r);
  if(!data||!data.verses||!data.verses.length)return null;
  var first=data.verses[0].text,last=data.verses[data.verses.length-1].text;
  var seg={start:0,end:last.length,startVerse:0,endVerse:data.verses.length-1,whole:false,candidates:candidateBoundaries(first),sectionCount:strongBoundaries(first).length+1};
  var letters=docPartLetters(r);
  if(r.partStart&&r.partStart!=="a"){
    var b=proposeStart(first,r.partStart,letters);
    if(b){seg.start=b.offset;seg.startLabel=b.label;}
  }
  var single=data.verses.length===1;
  if(single&&r.partStart){
    var L=r.partStart.charCodeAt(0)-97;
    var next=letters.filter(function(x){return x.charCodeAt(0)-97===L+1;})[0];
    if(next){
      var nb=proposeStart(first,next,letters);
      if(nb)seg.end=nb.endOffset;
    }else if(r.partStart==="a"){
      var pool=candidateBoundaries(first).filter(function(x){return x.rank>=3;});
      if(!pool.length)pool=candidateBoundaries(first);
      /* end of "a" is where "b" would start */
      var bb=proposeStart(first,"b",letters.concat(["b"]));
      if(bb)seg.end=bb.endOffset;
      else if(pool.length)seg.end=pool[0].endOffset;
    }
  }
  if(r.partEnd&&!single){
    /* End of the cited part = balanced start of the next part. */
    var nextLetter=String.fromCharCode(r.partEnd.charCodeAt(0)+1);
    var eb=proposeStart(last,nextLetter,[r.partEnd,nextLetter]);
    if(eb)seg.end=eb.endOffset;
    seg.candidates=candidateBoundaries(last);
    seg.sectionCount=strongBoundaries(last).length+1;
  }
  return seg;
}
function citationKey(r){
  return [r.book,r.chapter,r.verseStart,r.verseEnd||r.verseStart,
    r.endChapter||"",r.partStart||"",r.partEnd||""].join(":");
}
function segmentFor(r){
  var central=doc.partSegments&&doc.partSegments[citationKey(r)];
  if(central)return central;
  var d=decision(r);
  if(d.segment)return d.segment;
  if(r.partStart||r.partEnd)return proposeSegment(r);
  return null;
}
function applySegment(r,list){
  var seg=segmentFor(r);
  if(!seg||seg.whole||!list.length)return list;
  if(seg.ranges&&seg.ranges.length){
    /* Union of tapped segments, in verse order, joined with a space. */
    var joined=seg.ranges.map(function(rg){
      var v=list[Math.min(rg.startVerse||0,list.length-1)];
      var v2=list[Math.min(rg.endVerse==null?rg.startVerse||0:rg.endVerse,
        list.length-1)];
      if(v===v2)return v.text.slice(rg.start,rg.end);
      return v.text.slice(rg.start)+" "+v2.text.slice(0,rg.end);
    }).join(" ").replace(/\s*\/\s*/g," ").replace(/\s+/g," ").trim();
    return [{chapter:list[0].chapter,verse:list[0].verse,text:joined}];
  }
  var sv=Math.min(seg.startVerse||0,list.length-1);
  var ev=Math.min(seg.endVerse==null?list.length-1:seg.endVerse,list.length-1);
  if(ev<sv)ev=sv;
  var out=list.slice(sv,ev+1).map(function(v){return {chapter:v.chapter,verse:v.verse,text:v.text};});
  if(sv===ev){
    out[0].text=out[0].text.slice(seg.start||0,seg.end==null?undefined:seg.end)
      .replace(/^\s*\/\s*/,"").trim();
  }else{
    if(seg.start>0)out[0].text=out[0].text.slice(seg.start).replace(/^\s*\/\s*/,"").trim();
    var li=out.length-1;
    if(seg.end!=null&&seg.end<out[li].text.length)out[li].text=out[li].text.slice(0,seg.end).trim();
  }
  return out;
}
function reviewItems(){
  var items=[],groups={};
  function push(item){
    if(item.ref&&!item.ref.unresolved){
      var gk=item.type+":"+citationKey(item.ref);
      if(groups[gk]){groups[gk].refs.push(item.ref);groups[gk].count++;return;}
      item.refs=[item.ref];item.count=1;groups[gk]=item;
    }
    items.push(item);
  }
  detected.refs.forEach(function(r){
    if(isOff(r))return;
    var d=decision(r);
    var central=doc.partSegments&&doc.partSegments[citationKey(r)];
    r.flags.forEach(function(f){
      if(f.type==="part"){
        /* Decided part items stay listed so the decision can be reset
           or changed; they don't count as needing review. */
        push({ref:r,type:"part",reason:f.reason,
          decided:!!((central&&central.confirmed)||
            (d.segment&&d.segment.confirmed))});
      }else if(f.type==="long"){
        if(!d.long&&settings.longBehavior==="ask")
          push({ref:r,type:"long",reason:f.reason});
      }else if(!d.confirmed){
        push({ref:r,type:f.type,reason:f.reason});
      }
    });
    if(r.unresolved&&!d.confirmed&&!r.flags.length)
      push({ref:r,type:"verse",reason:"Could not resolve this reference."});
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
  tx.oncomplete=function(){res();};tx.onerror=tx.onabort=function(){rej(tx.error);};});});}
function normBook(s){return String(s).toLowerCase().replace(/^(\d)\s*/,"$1").replace(/[. ]/g,"");}
var RCV_LOOKUP={};
VI.BOOKS.forEach(function(b,i){RCV_LOOKUP[normBook(b[1])]=i;RCV_LOOKUP[normBook(b[0])]=i;});
RCV_LOOKUP[normBook("Psalms")]=18;RCV_LOOKUP[normBook("Song of Songs")]=21;RCV_LOOKUP[normBook("SS")]=21;
function parseRcv(text){
  if(typeof text!=="string")return null;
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
  function removeBackup(){try{localStorage.removeItem("verse-inserter-rcv-backup");}catch(_){}}
  function persist(text){
    return idbPut("rcv-text-v1",text).then(removeBackup,function(){});
  }
  return idbGet("rcv-text-v1").catch(function(){return null;}).then(function(text){
    var parsed=parseRcv(text);
    if(parsed){removeBackup();return parsed;}
    try{text=localStorage.getItem("verse-inserter-rcv-backup");}catch(_){}
    parsed=parseRcv(text);
    if(parsed)return persist(text).then(function(){return parsed;});
    return null;
  }).then(function(stored){
    if(stored&&!expired){rcvMap=stored;return stored;}
    return fetch("https://cdn.rapidfile.cc/FHh3yuZT6Fzl/RcV").then(function(r){
      if(!r.ok)throw new Error("Could not load the Recovery Version. Check your connection.");
      return r.text();}).then(function(fresh){
      var parsed=parseRcv(fresh);
      if(!parsed)throw new Error("The Recovery Version text looked incomplete; please try again when online.");
      rcvMap=parsed;
      try{localStorage.setItem("verse-inserter-rcv-last-fetch",String(Date.now()));}catch(_){}
      return persist(fresh).then(function(){return parsed;});
    }).catch(function(err){
      if(stored){rcvMap=stored;return stored;}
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
  var book;
  if(code==="rcv"){
    if(!rcvMap)return null;
  }else{
    var data=transData[code];if(!data)return null;
    book=data[r.book];if(!book)return {verses:[],error:"Book not found in this version."};
  }
  var lastChapter=r.endChapter||r.chapter;
  for(var c=r.chapter;c<=lastChapter;c++){
    var start=c===r.chapter&&!r.wholeChapter?r.verseStart:1;
    var end=c===lastChapter&&!r.wholeChapter?r.verseEnd:Infinity;
    var chap=book?(book.chapters[c-1]||[]):null;
    for(var v=start;v<=end;v++){
      var t=chap?chap[v-1]:rcvMap[r.book+":"+c+":"+v];
      if(t===undefined)break;
      verses.push({chapter:c,verse:v,text:cleanVerseText(t)});
    }
  }
  var entry=TRANSLATIONS.filter(function(t){return t.code===code;})[0];
  return {verses:verses,translation:entry?entry.short:code,
    error:verses.length?null:"Verse not found in this version."};
}
function displayVerseText(t){
  t=cleanVerseText(t);
  if(settings.verseStyle.removeBrackets)
    t=t.replace(/[\[\]]/g,"").replace(/\s+/g," ").trim();
  return t;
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
function textFor(r){
  var d=verseTexts[r.id];
  return d&&(!d._sig||d._sig===refSig(r))?d:null;
}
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
  var done=function(msg){fetchFailedSig=null;setFetchStatus(msg);render();if($("reviewDialog").open)renderReview();finishFetch();};
  if(settings.source==="api"){
    var payload={references:refs.map(function(r){return{id:r.id,
      reference:VI.refLabel(r.book,r.chapter,r.verseStart,r.verseEnd,"full",null,null,null,r.endChapter),
      book:VI.BOOKS[r.book][0],chapter:r.chapter,verseStart:r.verseStart,verseEnd:r.verseEnd,endChapter:r.endChapter||undefined};})};
    return fetch(settings.apiBase.replace(/\/$/,"")+"/verses",{method:"POST",
      headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)})
    .then(function(r){if(!r.ok)throw new Error("API returned "+r.status);return r.json();})
    .then(function(data){
      var byId={};refs.forEach(function(r){byId[r.id]=r;});
      (data.results||[]).forEach(function(res){
        if(!byId[res.id])return;
        var ref=byId[res.id],chapter=ref.chapter;
        verseTexts[res.id]={verses:(res.verses||(res.text?[{verse:null,text:res.text}]:[]))
          .map(function(v,i){
            if(v.chapter!=null)chapter=+v.chapter;
            else if(i&&+v.verse===1&&chapter<ref.endChapter)chapter++;
            return {chapter:chapter,verse:v.verse,text:cleanVerseText(v.text)};
          }),
          translation:res.translation||"",error:res.error||null,_sig:refSig(byId[res.id])};});
      refs.forEach(function(r){var d=verseTexts[r.id];
        if(!d||d._sig!==refSig(r))verseTexts[r.id]={verses:[],translation:"",
          error:"No result returned for this reference.",_sig:refSig(r)};});
      done("Fetched "+refs.length+" references from your API.");
    }).catch(function(e){fail("API unreachable ("+e.message+"). Retrying automatically…");});
  }
  return loadTranslation(settings.version).then(function(){
    refs.forEach(function(r){var d=lookupLocal(r)||{verses:[],translation:"",
      error:"Verse text unavailable."};d._sig=refSig(r);verseTexts[r.id]=d;});
    var entry=TRANSLATIONS.filter(function(t){return t.code===settings.version;})[0];
    done("Verses ready ("+(entry?entry.short:settings.version)+").");
  }).catch(function(e){fail(e.message+" Retrying automatically…");});
}
/* ---------- rendering ---------- */
function verseNumber(r,list,i){
  var v=list[i],previous=i?list[i-1].chapter:r.chapter;
  return v.chapter!=null&&v.chapter!==previous?v.chapter+":"+v.verse:v.verse;
}
function verseBlockHTML(r,forExport,collapsible,opts){ /* opts:{level,first,scripture} */
  var vs=settings.verseStyle;
  var data=textFor(r);
  var label=labelFor(r);
  var body="";
  if(!data){
    body="["+label+" — loading verse text…]";
  }else if(data.error){
    body="["+label+" — "+esc(data.error)+"]";
  }else{
    var list=applySegment(r,data.verses.slice());
    var trunc=truncateCount(r);
    var note="";
    if(trunc&&list.length>trunc){list=list.slice(0,trunc);
      note=" … ["+label+" truncated]";}
    var trainingBlock=vs.block==="training";
    body=list.map(function(v,vi){
      var num="";
      /* Training print leaves the first verse unnumbered (the reference
         head gives it); later verses get superscript bold numbers
         attached to the following word. */
      var number=verseNumber(r,list,vi);
      if(vs.verseNumbers&&v.verse!=null&&(list.length>1||r.wholeChapter||number!==v.verse)&&
         !(trainingBlock&&vi===0&&number===v.verse)){
        var n=esc(number);
        num=vs.numberStyle==="sup"?"<sup>"+n+"</sup>"+(trainingBlock?"":" "):
            vs.numberStyle==="bracket"?"["+n+"] ":""+n+" ";
      }
      return num+esc(displayVerseText(v.text));
    }).join(" ")+esc(note);
    if(vs.quotes)body="&ldquo;"+body+"&rdquo;";
  }
  var trans=(vs.translationLabel&&data&&data.translation)?" ("+esc(data.translation)+")":"";
  var refHtml="<span class=\"vref\""+(vs.refBold?"":" style=\"font-weight:400\"")+">"+esc(label)+trans+"</span>";
  var inner=vs.refPosition==="after"?body+" — "+refHtml:
            vs.refPosition==="same-line"?(vs.block==="training"?refHtml+"—"+body:refHtml+": "+body):
            refHtml+"<br>"+body;
  var cls="verse-block"+(vs.block==="plain"?" plain":vs.block==="shaded"?" shaded":
    vs.block==="centered"?" centered":vs.block==="training"?" training":"");
  if(vs.block==="training"&&opts&&opts.first&&opts.scripture)cls+=" vscr-first";
  var style=vs.italic?"font-style:italic":"";
  if(vs.block==="training"){
    var lvl=opts&&opts.level!=null?opts.level:-1;
    var off=lvl>=0?TRAINING_VERSE_OFFSETS[Math.min(lvl,5)]:0;
    style=(style?style+";":"")+"margin-left:"+off+"pt";
  }
  if(collapsible){
    return "<details class=\""+cls+"\" open"+(style?" style=\""+style+"\"":"")+
      "><summary>"+refHtml+"</summary><div class=\"vbody\">"+body+"</div></details>";
  }
  return "<div class=\""+cls+"\""+(style?" style=\""+style+"\"":"")+">"+inner+"</div>";
}
function verseBlockText(r,opts){ /* opts:{level,scripture} */
  var vs=settings.verseStyle;
  var data=textFor(r);
  var label=labelFor(r);
  var trainingBlock=vs.block==="training";
  /* Txt indent mirrors the point-text column (3 spaces per level in the
     usual outline txt); Scripture Reading verses are flush. */
  var ind=trainingBlock?(opts&&opts.level>=0?Array(opts.level*3+4).join(" "):""):"    ";
  if(!data)return ind+"["+label+" — verse text unavailable]";
  if(data.error)return ind+"["+label+" — "+data.error+"]";
  var list=applySegment(r,data.verses.slice()),trunc=truncateCount(r),note="";
  if(trunc&&list.length>trunc){list=list.slice(0,trunc);note=" … ["+label+" truncated]";}
  var body=list.map(function(v,vi){
    var number=verseNumber(r,list,vi);
    return (vs.verseNumbers&&v.verse!=null&&(list.length>1||number!==v.verse)&&
      !(trainingBlock&&vi===0&&number===v.verse)?number+" ":"")+displayVerseText(v.text);
  }).join(" ")+note;
  if(vs.quotes)body="“"+body+"”";
  var trans=(vs.translationLabel&&data.translation)?" ("+data.translation+")":"";
  if(vs.refPosition==="after")return ind+body+" — "+label+trans;
  if(vs.refPosition==="same-line")
    return ind+label+trans+(trainingBlock?"—":": ")+body;
  return ind+label+trans+"\n"+ind+body;
}
function paragraphs(){
  /* Outline points are paragraphs for placement even when separated by
     single newlines (pasted outlines); prose keeps blank-line paragraphs.
     Shared with the detector so placement and context agree. */
  return VI.splitParagraphs(doc.text);
}
function renderDocument(mode){ /* mode: preview | result | cleanview ; returns {html,text} */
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
  /* Training header: lines before the first point — "Message One" roman
     centered, title bold centered, "Scripture Reading: …" roman centered.
     A leading ALL-CAPS banner stays a heading. */
  var headerRoles={};
  if(isTraining()){
    var seenMsg=false,seenScr=false;
    for(var hi=0;hi<lines.length;hi++){
      var hl=lines[hi],ht=(hl.text||"").trim();
      if(hl.kind==="point")break;
      if(!ht)continue;
      if(/^Scripture Reading\b/i.test(ht)){headerRoles[hi]="scr";seenScr=true;continue;}
      if(seenScr)break;
      if(/^Message\s+\S+\s*:\s*\S/.test(ht)&&!seenMsg){headerRoles[hi]="msgtitle";seenMsg=true;continue;}
      if(/^Message\s+\S+$/.test(ht)&&!seenMsg){headerRoles[hi]="msg";seenMsg=true;continue;}
      if(seenMsg){headerRoles[hi]="title";continue;}
    }
  }
  function levelForRef(r){
    var idx=doc.text.slice(0,r.start).split("\n").length-1;
    for(var i=idx;i>=0;i--){
      var l=lines[i];if(!l)continue;
      if(headerRoles[i]==="scr"||/^\s*Scripture Reading\b/i.test(l.text||""))
        return {level:-1,scripture:true};
      if(l.kind==="point")return {level:l.level,scripture:false};
      if(l.kind==="heading")return {level:-1,scripture:false};
    }
    return {level:-1,scripture:false};
  }
  function verseOpts(r,first){var o=levelForRef(r);o.first=!!first;return o;}
  function verseGroupHTML(rs){
    return rs.map(function(r,i){
      return verseBlockHTML(r,mode!=="preview",
        mode==="cleanview"&&!isTraining(),verseOpts(r,i===0));}).join("");
  }
  function verseGroupText(rs){
    return rs.map(function(r){return verseBlockText(r,verseOpts(r));}).join("\n\n");
  }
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
      if(isTraining()){
        var role=headerRoles[globalLine];
        if(role==="msgtitle"){
          var mm=line.trim().match(/^(Message\s+\S+)\s*:\s*(.+)$/);
          if(mm)return "<p class=\"hdr-msg\">"+esc(mm[1])+"</p>"+
            "<p class=\"hdr-title\">"+inlineFmt(mm[2])+"</p>";
        }
        if(role)return "<p class=\"hdr-"+role+"\">"+
          highlightLine(line.trim(),lineStart+(line.length-line.trimStart().length),mode)+"</p>";
        if(cls.kind==="point"){
          var contentStart=line.length-(cls.content||"").length;
          return "<p class=\"point lvl"+Math.min(cls.level,5)+"\">"+prefix+
            "<span class=\"lab\">"+esc(cls.marker||"")+"</span>"+
            highlightLine(cls.content||"",lineStart+contentStart,mode)+"</p>";
        }
        if(cls.kind==="heading")return "<p class=\"heading\">"+
          highlightLine(line,lineStart,mode)+"</p>";
        if(!line.trim())return "";
        return "<p>"+highlightLine(line,lineStart,mode)+"</p>";
      }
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
        html+="<mark class=\""+cls+"\" data-ref=\""+ev.r.id+"\" tabindex=\"0\" role=\"button\" aria-label=\""+
          esc((ev.r.unresolved?"Unresolved reference ":"Reference ")+ev.r.text+" — open actions")+"\" title=\""+
          esc(ev.r.unresolved?"Unresolved — tap to set book/chapter":
            labelFor(ev.r,"abbr"))+"\">"+
          inlineFmt(line.slice(s,e))+"</mark>";
      }else{
        html+="<span class=\"mention\" data-mention=\""+o.start+"\" tabindex=\"0\" role=\"button\" aria-label=\""+esc("Context mention "+line.slice(s,e)+" — open actions")+"\" title=\"Sets context — tap for actions\">"+
          inlineFmt(line.slice(s,e))+"</span>";
      }
      cur=e;
    });
    html+=inlineFmt(line.slice(cur));
    return html;
  }
  var placement=settings.placement;
  var htmlParts=[],textParts=[];
  function collectedHTML(){return verseGroupHTML(activeRefs);}
  function collectedText(){return verseGroupText(activeRefs);}
  if(placement==="top"||placement==="newpage-before"){
    htmlParts.push(collectedHTML());textParts.push(collectedText());
    if(placement==="newpage-before"){htmlParts.push("<hr style=\"page-break-after:always\">");textParts.push("\f");}
  }
  paras.forEach(function(p,pi){
    var rs=refsIn(p);
    if(placement==="above"&&rs.length){
      htmlParts.push(verseGroupHTML(rs));
      textParts.push(verseGroupText(rs));
    }
    htmlParts.push(paraHTML(p,pi));
    textParts.push(p.text.replace(/\*\*([^*]+)\*\*/g,"$1").replace(/\*([^*]+)\*/g,"$1"));
    if(placement==="inline"&&rs.length){
      htmlParts.push(verseGroupHTML(rs));
      textParts.push(verseGroupText(rs));
    }
    if(placement==="below"&&rs.length){
      htmlParts.push(verseGroupHTML(rs));
      textParts.push(verseGroupText(rs));
    }
  });
  if(placement==="bottom"||placement==="newpage-after"){
    if(placement==="newpage-after"){htmlParts.push("<hr style=\"page-break-before:always\">");textParts.push("\f");}
    htmlParts.push(collectedHTML());textParts.push(collectedText());
  }
  return {html:"<div class=\"density-"+settings.verseStyle.density+
           (isTraining()?" training-doc":"")+"\">"+htmlParts.join("")+"</div>",
          text:textParts.filter(Boolean).join("\n\n")+"\n"};
}
function newManualId(){
  var n=0;
  while(doc.manual.some(function(m){return m.id==="manual-"+n;}))n++;
  return "manual-"+n;
}
function detectDocument(){
  detected=VI.detect(doc.text,{contextTracking:settings.contextTracking,
    chapterMentions:settings.chapterMentions,pins:doc.pins,
    longChapter:settings.longChapter,longRange:settings.longRange});
  var changed=false,paras=doc.manual.length?paragraphs():[];
  doc.manual.forEach(function(mn){
    /* Legacy corrections used position-based detector IDs. Keep their
       decisions, but give them IDs that cannot collide after an edit. */
    if(mn.id.indexOf("manual-")!==0){
      var oldId=mn.id;
      mn.id="manual-"+oldId;
      if(doc.decisions[oldId]){
        doc.decisions[mn.id]=doc.decisions[oldId];delete doc.decisions[oldId];
      }
      delete verseTexts[oldId];
      if(/^[,;]/.test(mn.text)&&mn.text.length>mn.end-mn.start)
        mn.text=mn.text.slice(-(mn.end-mn.start));
      changed=true;
    }
    if(!mn.text)return;
    var best=-1,distance=Infinity,at=doc.text.indexOf(mn.text);
    while(at!==-1){
      var end=at+mn.text.length;
      var conflict=detected.refs.some(function(r){
        return r.start<end&&r.end>at&&
          (r.id.indexOf("manual-")===0||r.start<at||r.end>end);
      });
      if(!conflict&&Math.abs(at-mn.start)<distance){
        best=at;distance=Math.abs(at-mn.start);
      }
      at=doc.text.indexOf(mn.text,at+1);
    }
    if(best===-1)return;
    if(best!==mn.start||mn.end!==best+mn.text.length){
      mn.start=best;mn.end=best+mn.text.length;changed=true;
    }
    var para=0;
    for(var i=0;i<paras.length&&paras[i].start<=best;i++)para=i;
    detected.refs=detected.refs.filter(function(r){return r.start!==best;});
    detected.mentions=detected.mentions.filter(function(m){return m.start!==best;});
    detected.refs.push(Object.assign({},mn,{para:para,flags:mn.flags.slice()}));
  });
  detected.refs.sort(function(a,b){return a.start-b.start;});
  detected.refs.forEach(function(r){
    if(r.id.indexOf("manual-")!==0&&(!r.endChapter||r.endChapter===r.chapter))return;
    r.flags=r.flags.filter(function(f){return f.type!=="long";});
    var n=verseCount(r);
    if(n>(r.wholeChapter?settings.longChapter:settings.longRange))
      r.flags.push({type:"long",reason:n===Infinity?"Passage across chapters is long.":"Passage of "+n+" verses is long."});
  });
  if(changed)saveDoc();
  return detected;
}
function renderBanner(){
  var longUndecided=reviewItems().filter(function(i){return i.type==="long"&&!i.decided;}).length;
  $("banner").innerHTML=(docSaveFailed?"Could not save your document. Changes may be lost. ":"")+
    (longUndecided&&view==="preview"?
      longUndecided+" long passage"+(longUndecided>1?"s":"")+" to decide — shown in full for now (including in Copy and exports). "+
      "<button class=\"small\" id=\"bannerReview\">Review</button>":"");
  var br=$("bannerReview");if(br)br.onclick=openReview;
}
function render(){
  detectDocument();
  var out=renderDocument(view);
  $("sheet").innerHTML=doc.text.trim()?out.html:
    "<div class=\"empty-state\"><h2>Start with a document</h2><p class=\"muted\">Paste or upload an outline — verse references are highlighted here for you to check.</p><div class=\"row\"><button class=\"primary\" id=\"emptyUpload\">Upload or paste</button><button id=\"emptyExample\">Load ministry example</button></div></div>";
  var eu=$("emptyUpload");if(eu)eu.onclick=function(){setSidebar(false);$("docText").focus();};
  var ee=$("emptyExample");if(ee)ee.onclick=function(){setDocument(VI.MINISTRY_EXAMPLE,"Ministry example loaded.");};
  var n=detected.refs.length;
  $("refCount").textContent=n?n+" references":"";
  var items=reviewItems().filter(function(i){return !i.decided;});
  $("reviewCount").textContent=items.length?"("+items.length+")":"";
  renderBanner();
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
    if(verseFilter==="review")return reviewItems().some(function(i){return i.ref===r&&!i.decided;});
    return true;});
  var filtersHTML=filters.map(function(f){
    return "<button class=\"small\" data-vf=\""+f[0]+"\" aria-pressed=\""+(verseFilter===f[0])+"\">"+f[1]+"</button>";}).join("");
  var listHTML=list.map(function(r){
    var label=r.unresolved?"? "+r.text:
      labelFor(r,"abbr");
    return "<div class=\"card\"><strong>"+esc(label)+"</strong> "+refChips(r)+
      "<div class=\"reason\">\u201c"+esc(r.text)+"\u201d</div>"+
      "<div class=\"row\"><button class=\"small\" data-act=\"toggle\" data-id=\""+r.id+"\">"+
      (isOff(r)?"Turn on":"Turn off")+"</button>"+
      "<button class=\"small\" data-act=\"edit\" data-id=\""+r.id+"\">Actions…</button></div></div>";
  }).join("")||"<p class=\"muted\">No references here yet. Add a document, or choose another filter.</p>";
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
        if(b.dataset.act==="toggle")toggleRef(r);else openRefDialog(r,null,b.getBoundingClientRect());};});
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
      b.onclick=function(){doc.pins.splice(+b.dataset.pin,1);saveDoc();render();setFetchStatus("Context pin removed.");};});
  });
}
function toggleRef(r){
  doc.decisions[r.id]=doc.decisions[r.id]||{};
  doc.decisions[r.id].off=!doc.decisions[r.id].off;
  saveDoc();render();
}

/* ---------- review queue ---------- */
function openReview(){bulkOpen=false;$("reviewDialog").showModal();renderReview();autoFetch();}
var bulkMsg="";var bulkOpen=false;
/* Partial-verse Review interaction state: partManual = citation keys
   currently in press-and-hold manual-highlight mode. Tapping a segment
   or completing a manual highlight applies the decision immediately. */
var partManual={};var partSelEmpty={};
function partSegments(fullText){
  /* Punctuation sections of the verse, tappable in Review. */
  var segs=[],start=0;
  strongBoundaries(fullText).forEach(function(b){
    segs.push({start:start,end:b.endOffset});start=b.offset;});
  segs.push({start:start,end:fullText.length});
  return segs.filter(function(s){
    return s.end>s.start&&fullText.slice(s.start,s.end).trim();});
}
function partVerseHtml(fullText,selected,exactStart,exactEnd){
  /* selected = segment indices toggled on; exactStart/End set only for
     a manual highlight span (marks the exact span, not whole segments). */
  var html="",cursor=0;
  partSegments(fullText).forEach(function(s,si){
    if(s.start>cursor)html+=esc(fullText.slice(cursor,s.start));
    var inner;
    if(exactStart!=null){
      var a=Math.max(s.start,exactStart),z=Math.min(s.end,exactEnd);
      inner=z>a?esc(fullText.slice(s.start,a))+"<mark>"+
        esc(fullText.slice(a,z))+"</mark>"+esc(fullText.slice(z,s.end)):
        esc(fullText.slice(s.start,s.end));
    }else{
      inner=selected.indexOf(si)>=0?
        "<mark>"+esc(fullText.slice(s.start,s.end))+"</mark>":
        esc(fullText.slice(s.start,s.end));
    }
    var on=selected.indexOf(si)>=0;
    html+="<span class=\"part-seg"+(on?" chosen":"")+
      "\" role=\"button\" tabindex=\"0\" aria-pressed=\""+on+
      "\" title=\"Tap to select or deselect this part\" data-seg-ix=\""+si+
      "\" data-seg-start=\""+s.start+
      "\" data-seg-end=\""+s.end+"\">"+inner+"</span>";
    cursor=s.end;
  });
  if(cursor<fullText.length)html+=esc(fullText.slice(cursor));
  return html;
}
function longRefs(){return detected.refs.filter(function(r){
  return !isOff(r)&&r.flags.some(function(f){return f.type==="long";});});}
function renderReviewBulk(){
  var longs=longRefs();
  var undecided=longs.filter(function(r){return !longDecision(r);}).length;
  var uncertain=detected.refs.filter(function(r){
    return !isOff(r)&&!r.unresolved&&!decision(r).confirmed&&
      r.flags.some(function(f){return f.type!=="long"&&f.type!=="part";});});
  $("reviewBulk").innerHTML=
    "<details class=\"bulk\" id=\"bulkDetails\""+(bulkOpen?" open":"")+">"+
    "<summary><strong>Bulk decisions</strong> <span class=\"muted\">"+
    longs.length+" long passage"+(longs.length===1?"":"s")+
    " ("+undecided+" undecided) \u00b7 "+uncertain.length+" uncertain</span></summary>"+
    "<p class=\"muted\">Apply one decision to many passages at once.</p>"+
    "<div class=\"row\">"+
    "<button data-bulk=\"all\">Show all long passages ("+longs.length+")</button>"+
    "<button data-bulk=\"none\">Show none, reference only ("+longs.length+")</button>"+
    "</div><div class=\"row\" style=\"margin-top:.5rem\">"+
    "<label>Truncate passages over <input type=\"number\" id=\"bulkN\" min=\"1\" value=\""+
    settings.truncateTo+"\"> verses</label>"+
    "<button data-bulk=\"truncate\">Truncate all over N</button>"+
    "<button data-bulk=\"confirm\">Confirm all uncertain ("+uncertain.length+")</button>"+
    "</div>"+(bulkMsg?"<p class=\"muted\" id=\"bulkStatus\">"+esc(bulkMsg)+"</p>":"")+"</details>";
  $("bulkDetails").addEventListener("toggle",function(){bulkOpen=this.open;});
  Array.prototype.forEach.call($("reviewBulk").querySelectorAll("button[data-bulk]"),function(b){
    b.onclick=function(){
      var act=b.dataset.bulk,n=0;
      if(act==="confirm"){
        uncertain.forEach(function(r){
          doc.decisions[r.id]=doc.decisions[r.id]||{};
          doc.decisions[r.id].confirmed=true;n++;});
        bulkMsg="Confirmed "+n+" uncertain reference"+(n===1?"":"s")+".";
      }else if(act==="truncate"){
        var limit=Math.max(1,+$("bulkN").value||settings.truncateTo);
        longs.forEach(function(r){
          if(verseCount(r)>limit){
            doc.decisions[r.id]=doc.decisions[r.id]||{};
            doc.decisions[r.id].long="truncate";
            doc.decisions[r.id].truncateTo=limit;n++;}});
        bulkMsg="Truncated "+n+" passage"+(n===1?"":"s")+" over "+limit+
          " verses to the first "+limit+".";
      }else{
        longs.forEach(function(r){
          doc.decisions[r.id]=doc.decisions[r.id]||{};
          doc.decisions[r.id].long=act;delete doc.decisions[r.id].truncateTo;n++;});
        bulkMsg=(act==="all"?"Showing all ":"Showing none of ")+n+
          " long passage"+(n===1?"":"s")+".";
      }
      saveDoc();render();renderReview();
    };});
}
function renderReview(){
  var types=[["all","All"],["context","Context reset"],["book","Book"],["chapter","Chapter"],
    ["verse","Verse"],["part","Verse part"],["long","Long passage"]];
  $("reviewFilters").innerHTML=types.map(function(t){
    return "<button class=\"small\" data-rf=\""+t[0]+"\" aria-pressed=\""+(reviewFilter===t[0])+"\">"+t[1]+"</button>";}).join("");
  Array.prototype.forEach.call($("reviewFilters").querySelectorAll("button"),function(b){
    b.onclick=function(){reviewFilter=b.dataset.rf;renderReview();};});
  renderReviewBulk();
  var items=reviewItems().filter(function(i){return reviewFilter==="all"||i.type===reviewFilter;});
  $("reviewList").innerHTML=items.map(function(i,ix){
    var title=i.ref?(i.ref.unresolved?"? "+i.ref.text:
      labelFor(i.ref,"abbr")):i.mention.text;
    var actions="",extra="";
    if(i.type==="part"){
      var seg=segmentFor(i.ref),data=textFor(i.ref);
      var ckey=citationKey(i.ref);
      var emptySel=!!partSelEmpty[ckey];
      /* Clear only when the selection differs from the original
         default (tap/manual change, or all deselected) — not for
         untouched, Accept, or Whole verse. */
      var showClear=emptySel;
      if(seg&&data&&data.verses&&data.verses.length){
        var verseOffsets=[],fullText="";
        data.verses.forEach(function(v,vi){
          verseOffsets.push(fullText.length+(vi?1:0));
          fullText+=(vi?" ":"")+v.text;});
        var dispStart=verseOffsets[seg.startVerse||0]+(seg.start||0);
        var dispEnd=verseOffsets[seg.endVerse==null?data.verses.length-1:seg.endVerse]+
          (seg.end==null?data.verses[data.verses.length-1].text.length:seg.end);
        var manual=!!partManual[ckey];
        var segs=partSegments(fullText);
        /* Selected segments: tapped set, else segments overlapping the
           current portion (default starts with its segments selected). */
        var selected=emptySel?[]:
          (seg.source==="tap"&&seg.segments)?seg.segments.slice():
          segs.map(function(s,si){return si;}).filter(function(si){
            return segs[si].end>dispStart&&segs[si].start<dispEnd;});
        if(i.decided&&(seg.source==="tap"||seg.source==="manual")){
          var prop=proposeSegment(i.ref);
          var propStart=prop?verseOffsets[prop.startVerse||0]+(prop.start||0):0;
          var propEnd=prop?verseOffsets[prop.endVerse==null?
            data.verses.length-1:prop.endVerse]+
            (prop.end==null?data.verses[data.verses.length-1].text.length:prop.end):0;
          var defSel=segs.map(function(s,si){return si;}).filter(function(si){
            return segs[si].end>propStart&&segs[si].start<propEnd;});
          showClear=seg.source==="manual"||
            JSON.stringify(selected.slice().sort())!==JSON.stringify(defSel);
        }
        extra="<div class=\"part-verse part-select"+(manual?" manual":"")+
          "\" data-ix=\""+ix+"\" data-key=\""+esc(ckey)+
          "\" data-selected=\""+selected.join(",")+"\">"+
          partVerseHtml(fullText,selected,
            seg.source==="manual"&&!emptySel?dispStart:null,
            seg.source==="manual"&&!emptySel?dispEnd:null)+"</div>"+
          "<div class=\"reason part-hint\" data-ix=\""+ix+"\">"+
          (manual?
            "Manual selection: highlight the exact portion you want \u2014 completing the highlight applies it. Tap a part instead to go back.":
            emptySel?
            "No part selected \u2014 tap a part to select it, or Clear to restore the default. The default portion is used until you choose.":
            i.decided?
            "Selected parts are the portion. Tap parts to add or remove them, or press and hold to select manually."+
            (showClear?" Clear goes back to the default.":""):
            "Tap parts to select or deselect them \u00b7 press and hold to select manually. Highlighted = default portion (balanced split across "+
            (seg.sectionCount||"?")+" punctuation sections"+
            (seg.startLabel?", at "+esc(seg.startLabel):"")+").")+
          "</div>";
      }else{
        extra="<div class=\"reason\">Verse text loading\u2026</div>";
      }
      actions="<button class=\"small\" data-ra=\"confirmseg\" data-ix=\""+ix+"\""+
        (emptySel?" disabled":"")+">Accept</button>"+
        "<button class=\"small\" data-ra=\"whole\" data-ix=\""+ix+"\">Whole verse</button>"+
        "<button class=\"small\" data-ra=\"manualmode\" data-ix=\""+ix+"\">"+
        (partManual[citationKey(i.ref)]?"Tap a part instead":"Select manually")+"</button>"+
        (showClear?"<button class=\"small\" data-ra=\"resetpart\" data-ix=\""+ix+
          "\">Clear</button>":"");
    }
    if(i.type!=="part"&&i.ref&&!i.ref.unresolved){
      var vdata=textFor(i.ref);
      var vbody;
      if(!vdata)vbody="<span class=\"muted\">Loading verse text\u2026</span>";
      else if(vdata.error)vbody="<span class=\"muted\">"+esc(vdata.error)+"</span>";
      else vbody=applySegment(i.ref,vdata.verses.slice()).map(function(v,vi,list){
        return (v.verse!=null?"<sup>"+esc(verseNumber(i.ref,list,vi))+"</sup> ":"")+esc(displayVerseText(v.text));
      }).join(" ");
      extra+="<details class=\"review-verse\"><summary>Verse text</summary>"+
        "<div class=\"part-verse\">"+vbody+"</div></details>";
    }
    if(i.type==="long"){
      actions="<button class=\"small\" data-ra=\"all\" data-ix=\""+ix+"\">Show all</button>"+
        "<button class=\"small\" data-ra=\"none\" data-ix=\""+ix+"\">Show none</button>"+
        "<button class=\"small\" data-ra=\"truncate\" data-ix=\""+ix+"\">Truncate</button>";
    }else if(i.type!=="part"&&i.ref){
      actions="<button class=\"small\" data-ra=\"confirm\" data-ix=\""+ix+"\">Confirm</button>"+
        "<button class=\"small\" data-ra=\"correct\" data-ix=\""+ix+"\">Correct / pin context</button>"+
        "<button class=\"small\" data-ra=\"off\" data-ix=\""+ix+"\">Turn off</button>";
    }else if(!i.ref){
      actions="<button class=\"small\" data-ra=\"pinmention\" data-ix=\""+ix+"\">Pin context here</button>";
    }
    return "<div class=\"card\"><span class=\"chip warn\">"+esc(i.type==="part"?"Verse part":i.type)+"</span> <strong>"+
      esc(title)+"</strong>"+(i.decided?" <span class=\"chip\">Decided</span>":"")+
      (i.count>1?" <span class=\"chip\">\u00d7"+i.count+" occurrences \u2014 one decision for all</span>":"")+
      "<div class=\"reason\">"+esc(i.reason)+"</div>"+extra+
      "<div class=\"row\">"+actions+"</div></div>";
  }).join("")||"<p class=\"muted\">Nothing to review here — everything in this filter is decided. Choose All to see the full queue.</p>";
  Array.prototype.forEach.call($("reviewList").querySelectorAll(".part-select"),function(el){
    var ix=el.dataset.ix,key=el.dataset.key;
    function isManual(){return !!partManual[key];}
    function applyRanges(ranges,source,segmentIxs){
      /* Toggling segments / completing a highlight IS the decision.
         Portion = union of selected segments in verse order. */
      var item=items[+ix],data=textFor(item.ref);
      if(!data||!data.verses||!data.verses.length)return;
      var offs=[],ft="";
      data.verses.forEach(function(v,vi){
        offs.push(ft.length+(vi?1:0));ft+=(vi?" ":"")+v.text;});
      function locate(pos){
        for(var vi=data.verses.length-1;vi>=0;vi--)
          if(pos>=offs[vi])return {verse:vi,offset:pos-offs[vi]};
        return {verse:0,offset:0};
      }
      var located=ranges.map(function(rg){
        var a=locate(rg.start),z=locate(rg.end);
        return {start:a.offset,end:z.offset,
          startVerse:a.verse,endVerse:z.verse};});
      var chosen={start:located[0].start,
        end:located[located.length-1].end,
        startVerse:located[0].startVerse,
        endVerse:located[located.length-1].endVerse,
        ranges:located,whole:false,confirmed:true,source:source};
      if(segmentIxs)chosen.segments=segmentIxs;
      if(source==="manual")chosen.manual=true;
      delete partSelEmpty[key];
      doc.partSegments[key]=chosen;
      (item.refs||[item.ref]).forEach(function(r){
        doc.decisions[r.id]=doc.decisions[r.id]||{};
        doc.decisions[r.id].segment=chosen;});
      saveDoc();render();renderReview();
    }
    function setManual(on){
      if(on)partManual[key]=true;else delete partManual[key];
      el.classList.toggle("manual",on);
      var mb=$("reviewList").querySelector(
        "button[data-ra=manualmode][data-ix='"+ix+"']");
      if(mb)mb.textContent=on?"Tap a part instead":"Select manually";
      var hint=$("reviewList").querySelector(".part-hint[data-ix='"+ix+"']");
      if(hint)hint.textContent=on?
        "Manual selection: highlight the exact portion you want \u2014 completing the highlight applies it. Tap a part instead to go back.":
        "Tap a part to choose it \u00b7 press and hold to select manually.";
      if(on&&navigator.vibrate)navigator.vibrate(10);
    }
    function chooseSegment(span){
      /* Tap toggles this segment in/out of the selected union. */
      var selected=(el.dataset.selected||"").split(",")
        .filter(function(x){return x!=="";}).map(Number);
      var si=+span.dataset.segIx,at=selected.indexOf(si);
      if(at>=0)selected.splice(at,1);else selected.push(si);
      selected.sort(function(a,b){return a-b;});
      if(!selected.length){
        /* No portion selected: undecided, default used until chosen. */
        partSelEmpty[key]=true;
        delete doc.partSegments[key];
        (items[+ix].refs||[items[+ix].ref]).forEach(function(r){
          if(doc.decisions[r.id])delete doc.decisions[r.id].segment;});
        saveDoc();render();renderReview();
        return;
      }
      var data=textFor(items[+ix].ref);
      var fullText=data.verses.map(function(v){return v.text;}).join(" ");
      var segs=partSegments(fullText);
      applyRanges(selected.map(function(i){
        return {start:segs[i].start,end:segs[i].end};}),"tap",selected);
    }
    /* Press and hold (~500ms, touch or mouse) enters manual highlight
       mode; the tap that would follow the hold is suppressed. */
    var holdTimer=null,holdX=0,holdY=0,suppressTap=false;
    function cancelHold(){if(holdTimer){clearTimeout(holdTimer);holdTimer=null;}}
    el.addEventListener("pointerdown",function(e){
      if(isManual()||e.button>0)return;
      holdX=e.clientX;holdY=e.clientY;suppressTap=false;
      cancelHold();
      holdTimer=setTimeout(function(){
        holdTimer=null;suppressTap=true;setManual(true);
        var sel=window.getSelection();if(sel)sel.removeAllRanges();
      },500);
    });
    el.addEventListener("pointermove",function(e){
      if(holdTimer&&(Math.abs(e.clientX-holdX)>10||
        Math.abs(e.clientY-holdY)>10))cancelHold();
    });
    ["pointerup","pointercancel","pointerleave"].forEach(function(t){
      el.addEventListener(t,cancelHold);});
    el.addEventListener("contextmenu",function(e){
      if(!isManual())e.preventDefault();});
    el.addEventListener("click",function(e){
      if(isManual())return;
      if(suppressTap){suppressTap=false;return;}
      var span=e.target.closest?e.target.closest(".part-seg"):null;
      if(span&&el.contains(span))chooseSegment(span);
    });
    el.addEventListener("keydown",function(e){
      if(isManual())return;
      if(e.key!=="Enter"&&e.key!==" ")return;
      var span=e.target.closest?e.target.closest(".part-seg"):null;
      if(span&&el.contains(span)){e.preventDefault();chooseSegment(span);}
    });
    var selTimer=null,lastManualKey="";
    function checkSel(){
      if(!isManual())return;
      var sel=window.getSelection();
      if(!sel||sel.isCollapsed||!sel.rangeCount)return;
      var range=sel.getRangeAt(0);
      if(!el.contains(range.startContainer)||!el.contains(range.endContainer))return;
      var pre=document.createRange();
      pre.selectNodeContents(el);pre.setEnd(range.startContainer,range.startOffset);
      var start=pre.toString().length;
      var text=range.toString();
      if(!text.trim())return;
      var mkey=start+":"+(start+text.length);
      if(mkey===lastManualKey)return;
      lastManualKey=mkey;
      /* Completing the highlight IS the decision — there is no
         confirmation button. Manual mode stays on so adjusting the
         highlight re-applies. */
      applyRanges([{start:start,end:start+text.length}],"manual",null);
    }
    function checkSelSoon(){
      if(selTimer)clearTimeout(selTimer);
      selTimer=setTimeout(checkSel,450);
    }
    el.addEventListener("mouseup",checkSel);
    el.addEventListener("pointerup",function(){setTimeout(checkSel,50);});
    el.addEventListener("touchend",function(){setTimeout(checkSel,50);});
    el.addEventListener("keyup",checkSel);
    /* Mobile selection handles don't reliably fire touchend on the
       element; a debounced selectionchange catches completion. */
    document.addEventListener("selectionchange",function(){
      if(isManual())checkSelSoon();
    });
    el._setManual=setManual;
  });
  Array.prototype.forEach.call($("reviewList").querySelectorAll("button"),function(b){
    b.onclick=function(){
      var i=items[+b.dataset.ix],act=b.dataset.ra;
      if(act==="manualmode"){
        var el=$("reviewList").querySelector(
          ".part-select[data-ix='"+b.dataset.ix+"']");
        if(el&&el._setManual)
          el._setManual(!partManual[citationKey(i.ref)]);
        return;
      }
      if(i.ref){
        var groupRefs=i.refs||[i.ref];
        groupRefs.forEach(function(r){
          doc.decisions[r.id]=doc.decisions[r.id]||{};});
        if(act==="confirm")groupRefs.forEach(function(r){
          doc.decisions[r.id].confirmed=true;});
        if(act==="confirmseg"||act==="whole"){
          /* Accept = the original default balanced proposal, even if a
             tapped/manual decision is currently applied. */
          var seg=proposeSegment(i.ref)||{start:0,end:1e9};
          var chosen=act==="whole"?
            {start:0,end:1e9,whole:true,confirmed:true}:
            {start:seg.start,end:seg.end,startVerse:seg.startVerse||0,
              endVerse:seg.endVerse,whole:!!seg.whole,confirmed:true};
          delete partSelEmpty[citationKey(i.ref)];
          doc.partSegments[citationKey(i.ref)]=chosen;
          groupRefs.forEach(function(r){doc.decisions[r.id].segment=chosen;});
        }
        if(act==="resetpart"){
          /* Clear: back to what was first there — default proposal,
             undecided. Removes the stored decision (persisted). */
          delete doc.partSegments[citationKey(i.ref)];
          delete partManual[citationKey(i.ref)];
          delete partSelEmpty[citationKey(i.ref)];
          groupRefs.forEach(function(r){
            delete doc.decisions[r.id].segment;});
        }
        if(act==="off")groupRefs.forEach(function(r){doc.decisions[r.id].off=true;});
        if(act==="all"||act==="none"||act==="truncate")
          groupRefs.forEach(function(r){doc.decisions[r.id].long=act;});
        saveDoc();render();renderReview();
        if(act==="correct"){$("reviewDialog").close();openRefDialog(i.ref,"correct");}
      }else if(act==="pinmention"){
        openPinDialog(i.mention.start,i.mention.book,i.mention.chapter);
      }
    };});
}

/* ---------- reference action sheet / correction / pin ---------- */
/* Progressive disclosure: tapping a highlight opens a compact action
   sheet first. The book picker (searchable, context/recent books first)
   only appears when the user explicitly chooses Correct / change book. */
function recentBooks(){
  try{return JSON.parse(localStorage.getItem("verse-inserter-recent-books")||"[]");}
  catch(_){return [];}
}
function rememberBook(i){
  try{var r=recentBooks().filter(function(x){return x!==i;});
    r.unshift(i);localStorage.setItem("verse-inserter-recent-books",
      JSON.stringify(r.slice(0,6)));}catch(_){}
}
function suggestedBooks(current,nearOffset){
  var out=[],seen={};
  function add(i,why){if(i==null||i<0||seen[i]||!VI.BOOKS[i])return;
    seen[i]=1;out.push({i:i,why:why});}
  add(current,"current");
  /* context: nearest preceding mention / pin / reference */
  var ctx=null,ctxAt=-1;
  detected.mentions.forEach(function(m){
    if(m.book!=null&&m.start<=(nearOffset==null?1e12:nearOffset)&&m.start>=ctxAt){
      ctx=m.book;ctxAt=m.start;}});
  doc.pins.forEach(function(p){
    if(p.book!=null&&p.offset<=(nearOffset==null?1e12:nearOffset)&&p.offset>=ctxAt){
      ctx=p.book;ctxAt=p.offset;}});
  add(ctx,"context");
  recentBooks().forEach(function(i){add(i,"recent");});
  var freq={};
  detected.refs.forEach(function(r){if(r.book!=null)freq[r.book]=(freq[r.book]||0)+1;});
  Object.keys(freq).sort(function(a,b){return freq[b]-freq[a];})
    .forEach(function(i){add(+i,"in this document");});
  return out.slice(0,6);
}
function bookPickerHTML(prefix,selected,nearOffset){
  var sugg=suggestedBooks(selected,nearOffset);
  return "<div class=\"field book-picker\"><label for=\""+prefix+"Search\">Book</label>"+
    "<input type=\"hidden\" id=\""+prefix+"Book\" value=\""+(selected||0)+"\">"+
    "<p class=\"muted book-current\">Selected: <strong id=\""+prefix+"Current\">"+
    esc(VI.BOOKS[selected||0][0])+"</strong></p>"+
    "<div class=\"row book-suggested\" role=\"group\" aria-label=\"Suggested books\">"+
    sugg.map(function(s){
      return "<button type=\"button\" class=\"small book-chip\" data-book=\""+s.i+
        "\" aria-pressed=\""+(s.i===selected)+"\">"+esc(VI.BOOKS[s.i][0])+
        " <span class=\"muted\">("+s.why+")</span></button>";}).join("")+"</div>"+
    "<input type=\"search\" id=\""+prefix+"Search\" placeholder=\"Search all 66 books — try \u201cRom\u201d or \u201cS.S.\u201d\" "+
    "aria-label=\"Search books\" autocomplete=\"off\">"+
    "<div class=\"book-results\" id=\""+prefix+"Results\" role=\"listbox\" aria-label=\"Book results\"></div>"+
    "<p class=\"muted\" id=\""+prefix+"Hint\">Suggested books first — search to see all 66.</p></div>";
}
function wireBookPicker(prefix,selected,nearOffset){
  var hidden=$(prefix+"Book"),search=$(prefix+"Search"),
      results=$(prefix+"Results"),current=$(prefix+"Current"),hint=$(prefix+"Hint");
  function choose(i){
    hidden.value=i;current.textContent=VI.BOOKS[i][0];rememberBook(i);
    Array.prototype.forEach.call(
      document.querySelectorAll("#refDialogBody .book-chip"),function(c){
        c.setAttribute("aria-pressed",String(+c.dataset.book===i));});
    renderResults();
  }
  function renderResults(){
    var q=search.value.trim().toLowerCase().replace(/\./g,"");
    if(!q){results.innerHTML="";hint.textContent=
      "Suggested books first — search to see all 66.";return;}
    var hits=VI.BOOKS.map(function(b,i){return {b:b,i:i};}).filter(function(x){
      var names=[x.b[0],x.b[1]].concat(x.b[2]||[]);
      return names.some(function(n){
        return n.toLowerCase().replace(/\./g,"").indexOf(q)>=0;});});
    results.innerHTML=hits.slice(0,12).map(function(x){
      return "<button type=\"button\" class=\"book-result\" role=\"option\" data-book=\""+x.i+
        "\" aria-selected=\""+(+hidden.value===x.i)+"\">"+esc(x.b[0])+
        " <span class=\"muted\">"+esc(x.b[1])+"</span></button>";}).join("")||
      "<p class=\"muted\">No book matches \u201c"+esc(search.value)+"\u201d.</p>";
    hint.textContent=hits.length>12?"Showing first 12 — keep typing to narrow.":
      hits.length+" match"+(hits.length===1?"":"es")+".";
    Array.prototype.forEach.call(results.querySelectorAll(".book-result"),function(b){
      b.onclick=function(){choose(+b.dataset.book);};});
  }
  Array.prototype.forEach.call(
    document.querySelectorAll("#refDialogBody .book-chip"),function(c){
      c.onclick=function(){choose(+c.dataset.book);};});
  search.addEventListener("input",renderResults);
  search.addEventListener("keydown",function(e){
    if(e.key==="Enter"){e.preventDefault();
      var first=results.querySelector(".book-result");
      if(first)choose(+first.dataset.book);}});
  renderResults();
  return choose;
}
function refStatusText(r){
  var bits=[];
  if(r.unresolved)bits.push("Unresolved — book/chapter not set yet");
  else bits.push(isOff(r)?"Turned off — not inserted":"On — verse text will be inserted");
  if(r.inferred)bits.push("inferred from context");
  r.flags.forEach(function(f){
    bits.push(f.type==="long"?"long passage":f.type==="part"?"verse part":"needs review ("+f.type+")");});
  if(decision(r).confirmed)bits.push("confirmed");
  return bits.join(" · ");
}
var lastRefAnchor=null;
function showRefDialog(){
  var dlg=$("refDialog");
  var mobile=window.matchMedia("(max-width:760px)").matches;
  if(mobile||!lastRefAnchor){dlg.classList.remove("anchored");dlg.style.left="";dlg.style.top="";}
  else dlg.classList.add("anchored");
  if(!dlg.open)dlg.showModal();
  if(!mobile&&lastRefAnchor){
    var w=dlg.offsetWidth,h=dlg.offsetHeight,r=lastRefAnchor;
    var left=Math.max(12,Math.min(r.left,window.innerWidth-w-12));
    var top=r.bottom+8;
    if(top+h>window.innerHeight-12)top=r.top-h-8;
    top=Math.max(12,Math.min(top,window.innerHeight-h-12));
    dlg.style.left=left+"px";dlg.style.top=top+"px";
  }
}
function openRefSheet(r,anchor){if(anchor)lastRefAnchor=anchor;
  $("refDialogTitle").textContent=r.unresolved?"Unresolved reference":
    labelFor(r,"full");
  var flagged=reviewItems().some(function(i){return i.ref===r&&!i.decided;});
  $("refDialogBody").innerHTML=
    "<p class=\"muted\">\u201c"+esc(r.text)+"\u201d</p>"+
    "<p>"+refChips(r)+"</p>"+
    "<p class=\"muted\" role=\"status\">"+esc(refStatusText(r))+"</p>"+
    "<div class=\"sheet-actions\">"+
    "<button class=\"primary\" id=\"rsToggle\">"+(isOff(r)?"Turn on":"Turn off")+"</button>"+
    "<button id=\"rsCorrect\">"+(r.unresolved?"Set book / chapter…":"Correct…")+"</button>"+
    "<button id=\"rsPin\">Pin context here…</button>"+
    (flagged?"<button id=\"rsReview\">Review this…</button>":"")+
    "</div>";
  showRefDialog();
  $("rsToggle").onclick=function(){$("refDialog").close();toggleRef(r);
    setFetchStatus((isOff(r)?"Turned off ":"Turned on ")+
      labelFor(r,"abbr")+".");};
  $("rsCorrect").onclick=function(){openRefDialog(r,"correct");};
  $("rsPin").onclick=function(){openPinDialog(r.start,r.book,r.chapter);};
  var rv=$("rsReview");
  if(rv)rv.onclick=function(){$("refDialog").close();openReview();};
  $("rsToggle").focus({preventScroll:true});
}
function openRefDialog(r,mode,anchor){if(anchor)lastRefAnchor=anchor;
  if(mode!=="correct"){openRefSheet(r);return;}
  $("refDialogTitle").textContent=r.unresolved?"Set book and chapter":
    "Correct "+labelFor(r,"full");
  var isLong=r.flags.some(function(f){return f.type==="long";});
  $("refDialogBody").innerHTML=
    "<p class=\"muted\">\u201c"+esc(r.text)+"\u201d"+(r.inferred?" — inferred from context":"")+"</p>"+
    (isLong?"<div class=\"field\"><label>Long passage</label><div class=\"row\">"+
      ["all","none","truncate"].map(function(v){
        return "<button class=\"small\" data-long=\""+v+"\" aria-pressed=\""+(longDecision(r)===v)+"\">"+
          (v==="all"?"Show all":v==="none"?"Show none":"Truncate")+"</button>";}).join("")+
      "</div></div>":"")+
    bookPickerHTML("rd",r.book||0,r.start)+
    "<div class=\"grid2\">"+
    "<div class=\"field\"><label for=\"rdChapter\">Chapter</label><input type=\"number\" id=\"rdChapter\" min=\"1\" value=\""+(r.chapter||1)+"\"></div>"+
    "<div class=\"field\"><label for=\"rdV1\">Verse start</label><input type=\"number\" id=\"rdV1\" min=\"1\" value=\""+(r.verseStart||1)+"\"></div>"+
    (r.endChapter&&r.endChapter!==r.chapter?"<div class=\"field\"><label for=\"rdC2\">End chapter</label><input type=\"number\" id=\"rdC2\" min=\"1\" value=\""+r.endChapter+"\"></div>":"")+
    "<div class=\"field\"><label for=\"rdV2\">Verse end</label><input type=\"number\" id=\"rdV2\" min=\"1\" value=\""+(r.verseEnd||r.verseStart||1)+"\"></div></div>"+
    "<label class=\"row\"><input type=\"checkbox\" id=\"rdPin\"> Also pin this as the context from here onward</label>"+
    "<div class=\"row\" style=\"margin-top:.7rem\">"+
    "<button class=\"primary\" id=\"rdSave\">Save correction</button>"+
    "<button id=\"rdBack\">Back</button>"+
    "<button id=\"rdToggle\">"+(isOff(r)?"Turn on":"Turn off")+"</button>"+
    "<button id=\"rdPinOnly\">Pin context here…</button></div>";
  showRefDialog();
  wireBookPicker("rd",r.book||0,r.start);
  Array.prototype.forEach.call($("refDialogBody").querySelectorAll("[data-long]"),function(b){
    b.onclick=function(){doc.decisions[r.id]=doc.decisions[r.id]||{};
      doc.decisions[r.id].long=b.dataset.long;saveDoc();render();openRefDialog(r,"correct");};});
  $("rdBack").onclick=function(){openRefSheet(r);};
  $("rdToggle").onclick=function(){$("refDialog").close();toggleRef(r);};
  $("rdPinOnly").onclick=function(){openPinDialog(r.start,r.book,r.chapter);};
  $("rdSave").onclick=function(){
    var book=+$("rdBook").value,chapter=Math.max(1,+$("rdChapter").value||1);
    var c2=Math.max(chapter,$("rdC2")?+$("rdC2").value||chapter:chapter);
    var v1=Math.max(1,+$("rdV1").value||1),v2=Math.max(c2>chapter?1:v1,+$("rdV2").value||v1);
    var id=r.id.indexOf("manual-")===0?r.id:newManualId();
    var manual={id:id,start:r.start,end:r.end,text:doc.text.slice(r.start,r.end),book:book,chapter:chapter,
      verseStart:v1,verseEnd:v2,endChapter:c2>chapter?c2:null,inferred:false,flags:[],
      asWritten:VI.refLabel(book,chapter,v1,v2,"abbr",null,null,null,c2),para:r.para};
    doc.manual=doc.manual.filter(function(m){return m.id!==id;});
    doc.manual.push(manual);
    var d=doc.decisions[r.id]||{};
    if(id!==r.id)delete doc.decisions[r.id];
    delete d.segment;
    d.confirmed=true;d.off=false;doc.decisions[id]=d;
    if($("rdPin").checked)doc.pins.push({offset:r.start,book:book,chapter:chapter});
    delete verseTexts[r.id];
    saveDoc();$("refDialog").close();render();
    setFetchStatus("Corrected to "+manual.asWritten+".");
  };
  var s=$("rdSearch");if(s&&window.matchMedia("(min-width:761px)").matches)s.focus({preventScroll:true});
}
function openPinDialog(offset,book,chapter,mode,anchor){if(anchor)lastRefAnchor=anchor;
  if(mode!=="change"){
    $("refDialogTitle").textContent="Context here";
    $("refDialogBody").innerHTML=
      "<p>Current context: <strong>"+
      esc(book!=null?VI.BOOKS[book][0]+(chapter?" "+chapter:""):"none set")+
      "</strong></p>"+
      "<p class=\"muted\">Pinning takes this as the book/chapter from here onward; following inferred references recompute.</p>"+
      "<div class=\"sheet-actions\">"+
      "<button class=\"primary\" id=\"pinHere\">Pin this context</button>"+
      "<button id=\"pinChange\">Change book / chapter…</button>"+
      "<button id=\"pinReset\">Reset context here</button></div>";
    showRefDialog();
    $("pinHere").onclick=function(){
      doc.pins.push({offset:offset,book:book,chapter:chapter||null});
      saveDoc();$("refDialog").close();render();
      setFetchStatus("Context pinned here.");};
    $("pinChange").onclick=function(){openPinDialog(offset,book,chapter,"change");};
    $("pinReset").onclick=function(){
      doc.pins.push({offset:offset,book:null,chapter:null});
      saveDoc();$("refDialog").close();render();
      setFetchStatus("Context reset here.");};
    $("pinHere").focus({preventScroll:true});
    return;
  }
  $("refDialogTitle").textContent="Pin context here";
  $("refDialogBody").innerHTML=
    "<p class=\"muted\">Take this as the current book and chapter from this point onward. Following inferred references will be recomputed.</p>"+
    bookPickerHTML("pin",book||0,offset)+
    "<div class=\"field\"><label for=\"pinChapter\">Chapter (blank = none yet)</label>"+
    "<input type=\"number\" id=\"pinChapter\" min=\"1\" value=\""+(chapter||"")+"\"></div>"+
    "<div class=\"row\"><button class=\"primary\" id=\"pinSave\">Pin context</button>"+
    "<button id=\"pinBack\">Back</button>"+
    "<button id=\"pinReset\">Reset context here</button></div>";
  showRefDialog();
  wireBookPicker("pin",book||0,offset);
  $("pinBack").onclick=function(){openPinDialog(offset,book,chapter);};
  $("pinSave").onclick=function(){
    doc.pins.push({offset:offset,book:+$("pinBook").value,
      chapter:$("pinChapter").value?+$("pinChapter").value:null});
    saveDoc();$("refDialog").close();render();
    setFetchStatus("Context pinned here.");};
  $("pinReset").onclick=function(){
    doc.pins.push({offset:offset,book:null,chapter:null});
    saveDoc();$("refDialog").close();render();
    setFetchStatus("Context reset here.");};
}

/* ---------- customize verses ---------- */
var PRESETS=[
 {id:"training",name:"Training outline",style:{block:"training",refPosition:"same-line",refBold:true,italic:false,quotes:false,verseNumbers:true,numberStyle:"sup",density:"comfortable",labelStyle:"abbr",translationLabel:false,removeBrackets:false}},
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
  return "<div class=\"density-"+(styleOverride&&styleOverride.density||keep.density)+
    (settings.verseStyle.block==="training"?" training-doc":"")+"\">"+html+"</div>";
}
function renderCustomize(){
  $("presetBoard").innerHTML=PRESETS.map(function(p){
    return "<div class=\"preset"+(settings.preset===p.id?" selected":"")+"\" data-preset=\""+p.id+"\" tabindex=\"0\" role=\"radio\" aria-checked=\""+(settings.preset===p.id)+"\" aria-label=\""+esc(p.name)+" preset\">"+
      "<h4>"+esc(p.name)+"</h4>"+sampleHTML(p.style)+"</div>";}).join("");
  Array.prototype.forEach.call($("presetBoard").querySelectorAll(".preset"),function(card){
    card.onclick=function(){choosePreset(card);};
    card.onkeydown=function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();choosePreset(card);}};
    function choosePreset(card){
      var p=PRESETS.filter(function(x){return x.id===card.dataset.preset;})[0];
      if(p.id==="training"){applyTrainingDefaults();}
      else{settings.preset=p.id;settings.format="standard";
        settings.verseStyle=Object.assign({},settings.verseStyle,p.style);
        saveSettings();}
      renderCustomize();render();}
  });
  var vs=settings.verseStyle;
  function sel(id,label,options,val){
    return "<div class=\"field\"><label for=\""+id+"\">"+label+"</label><select id=\""+id+"\">"+
      options.map(function(o){return "<option value=\""+o[0]+"\""+(o[0]===val?" selected":"")+">"+o[1]+"</option>";}).join("")+
      "</select></div>";}
  function chk(id,label,val){
    return "<label class=\"row\"><input type=\"checkbox\" id=\""+id+"\""+(val?" checked":"")+"> "+label+"</label>";}
  $("granular").innerHTML=
    sel("gBlock","Block style",[["training","Training outline (blue)"],["quote-bar","Quote bar"],["plain","Plain paragraph"],["shaded","Shaded"],["centered","Centered"]],vs.block)+
    sel("gRefPos","Reference position",[["before","Own line before"],["same-line","Same line"],["after","After the text"]],vs.refPosition)+
    sel("gDensity","Density",[["comfortable","Comfortable"],["compact","Compact"],["compressed","Compressed"]],vs.density)+
    sel("gLabel","Reference label",[["full","Full book name"],["abbr","Abbreviation"],["aswritten","As written in the text"]],vs.labelStyle)+
    sel("gNumbers","Verse numbers",[["sup","Superscript"],["bracket","[Bracketed]"],["plain","Plain"]],vs.numberStyle)+
    chk("gRefBold","Bold reference",vs.refBold)+chk("gItalic","Italic verse text",vs.italic)+
    chk("gShowNumbers","Show verse numbers",vs.verseNumbers)+
    chk("gQuotes","Quotation marks",vs.quotes)+
    chk("gTranslation","Show translation label",vs.translationLabel)+
    chk("gBrackets","Remove brackets from verses (keeps the words)",vs.removeBrackets);
  $("customSample").innerHTML=sampleHTML(null);
  [["gBlock","block"],["gRefPos","refPosition"],["gDensity","density"],
   ["gLabel","labelStyle"],["gNumbers","numberStyle"]].forEach(function(pair){
    $(pair[0]).onchange=function(){
      if(pair[1]==="block"&&this.value==="training"){applyTrainingDefaults();
        renderCustomize();render();return;}
      settings.verseStyle[pair[1]]=this.value;
      settings.preset="custom";saveSettings();renderCustomize();render();};});
  [["gRefBold","refBold"],["gItalic","italic"],["gShowNumbers","verseNumbers"],
   ["gQuotes","quotes"],["gTranslation","translationLabel"],["gBrackets","removeBrackets"]].forEach(function(pair){
    $(pair[0]).onchange=function(){settings.verseStyle[pair[1]]=this.checked;
      settings.preset="custom";saveSettings();renderCustomize();render();};});
}

/* ---------- settings UI ---------- */
function renderSettings(){
  function sel(id,label,options,val){
    return "<div class=\"field\"><label for=\""+id+"\">"+label+"</label><select id=\""+id+"\">"+
      options.map(function(o){return "<option value=\""+o[0]+"\""+(String(o[0])===String(val)?" selected":"")+">"+o[1]+"</option>";}).join("")+
      "</select></div>";}
  function chk(id,label,val){
    return "<label class=\"row\"><input type=\"checkbox\" id=\""+id+"\""+(val?" checked":"")+"> "+label+"</label>";}
  function num(id,label,val){
    return "<div class=\"field\"><label for=\""+id+"\">"+label+"</label><input type=\"number\" id=\""+id+"\" min=\"1\" value=\""+val+"\"></div>";}
  $("settingsGrid").innerHTML=
    chk("sContext","Running book/chapter context tracking",settings.contextTracking)+
    chk("sChapterMentions","Insert bare chapter mentions as whole chapters",settings.chapterMentions)+
    num("sLongChapter","Whole chapter is long if more than N verses",settings.longChapter)+
    num("sLongRange","Range is long if more than N verses",settings.longRange)+
    sel("sLongBehavior","Long passages by default",
      [["all","Always show all (training default)"],["ask","Ask each time — show all until I decide"],
       ["none","Always show none (reference only)"],["truncate","Truncate (opt-in)"]],settings.longBehavior)+
    num("sTruncateTo","Truncate to first N verses",settings.truncateTo)+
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
  bind("sSource","source");bind("sApi","apiBase");
  $("sApiTest").onclick=function(){
    $("sApiStatus").textContent="Testing…";
    return fetch(settings.apiBase.replace(/\/$/,"")+"/verses",{method:"POST",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify({references:[{id:"t1",reference:"John 3:16",book:"John",chapter:3,verseStart:16,verseEnd:16}]})})
    .then(function(r){return r.text();})
    .then(function(t){$("sApiStatus").textContent="Response: "+t.slice(0,160);})
    .catch(function(e){$("sApiStatus").textContent="Unreachable: "+e.message;});
  };
}

/* ---------- outline formatting panel ---------- */
function renderOutline(){
  function sel(id,label,options,val){
    return "<div class=\"field\"><label for=\""+id+"\">"+label+"</label><select id=\""+id+"\">"+
      options.map(function(o){return "<option value=\""+o[0]+"\""+(String(o[0])===String(val)?" selected":"")+">"+o[1]+"</option>";}).join("")+
      "</select></div>";}
  $("outlineGrid").innerHTML=
    sel("oFormat","Document format",[["training","Training outline (exact print format)"],
      ["standard","Standard"]],settings.format||"standard")+
    sel("oIndent","Indentation",[["training","Training (hanging, measured)"],["original","Original"],["flat","Flat"],["extend","Extended"]],settings.indentMode)+
    sel("oPath","Outline path labels",[["off","Off"],["full","Full path on every point"],
      ["from-abc","From A-B-C level down"],["abc-only","A-B-C level only"]],settings.pathLabels)+
    sel("oPathStyle","Path label style",[["compact","Compact (IA3)"],["dotted","Dotted (I.A.3)"]],settings.pathStyle);
  $("outlineExample").textContent=settings.pathLabels==="off"?
    "Path labels are off \u2014 outline points show only their own numeral (I. A. 1.).":
    "Example path label: "+(settings.pathStyle==="dotted"?"I.A.3":"IA3")+
    " (Roman numeral I, point A, sub-point 3).";
  $("oFormat").onchange=function(){
    if(this.value==="training")applyTrainingDefaults();
    else{settings.format="standard";if(settings.preset==="training")settings.preset="custom";
      saveSettings();}
    renderOutline();render();};
  $("oIndent").onchange=function(){
    if(this.value==="training"){applyTrainingDefaults();}
    else{settings.indentMode=this.value;
      if(isTraining()){settings.format="standard";settings.preset="custom";}
      saveSettings();}
    renderOutline();render();};
  [["oPath","pathLabels"],["oPathStyle","pathStyle"]].forEach(function(pair){
    $(pair[0]).onchange=function(){settings[pair[1]]=this.value;saveSettings();renderOutline();render();};});
}

/* ---------- upload / extraction / OCR ---------- */
function setDocument(text,status){
  doc={text:text,decisions:{},pins:[],manual:[],partSegments:{}};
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
  if(isTraining()){
    return "<!DOCTYPE html>\n<html><head><meta charset=\"utf-8\"><title>Verse Inserter result</title>"+
      "<style>"+trainingPageCSS()+
      "body{margin:2rem auto;width:471pt;max-width:calc(100% - 2rem);background:#fff}"+
      "@media print{body{margin:0;width:auto;max-width:none}}"+
      trainingCSS()+"hr{border:0}</style></head><body>"+out.html+"</body></html>";
  }
  return "<!DOCTYPE html>\n<html><head><meta charset=\"utf-8\"><title>Verse Inserter result</title>"+
    "<style>body{font:16px/1.6 Georgia,serif;max-width:760px;margin:2rem auto;padding:0 1rem}"+
    ".heading{font-weight:bold;text-align:center}.verse-block{margin:.5em 0 .5em 1.2em;"+
    "padding:.45em .8em;border-left:3px solid #3b4bf5;background:#f2f4ff}"+
    ".verse-block.plain{border:0;background:none;padding:0;margin-left:0}"+
    ".verse-block.shaded{border:0;border-radius:8px}.verse-block.centered{text-align:center;border:0;background:none}"+
    ".vref{font-weight:bold}sup{font-size:.7em;color:#666}</style></head><body>"+
    out.html+"</body></html>";
}

function exportWord(){
  var out=renderDocument("result");
  var body=out.html.replace(/<hr[^>]*>/g,
    "<br clear=\"all\" style=\"page-break-before:always\">");
  if(isTraining()){
    return "<html xmlns:o=\"urn:schemas-microsoft-com:office:office\" "+
      "xmlns:w=\"urn:schemas-microsoft-com:office:word\" "+
      "xmlns=\"http://www.w3.org/TR/REC-html40\"><head><meta charset=\"utf-8\">"+
      "<title>Verse Inserter result</title>"+
      "<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View></w:WordDocument></xml><![endif]-->"+
      "<style>@page Section1{size:8.5in 11in;margin:72pt 69pt 60pt 72pt;"+
      "mso-title-page:yes;mso-footer:f1;mso-first-footer:f0}"+
      "div.Section1{page:Section1}body{font:11pt/13.9pt "+TRAINING_FONT+"}"+
      trainingCSS()+
      ".chip{border:1pt solid #999;border-radius:8pt;padding:0 .4em;font-size:.8em;color:#555}"+
      "</style></head><body><div class=\"Section1\">"+body+"</div>"+
      "<div style=\"mso-element:footer\" id=\"f1\"><p align=\"center\" "+
      "style=\"font:9pt "+TRAINING_FONT.replace(/"/g,"'")+"\">"+
      "<span style=\"mso-field-code:' PAGE '\"></span></p></div>"+
      "<div style=\"mso-element:footer\" id=\"f0\"><p></p></div>"+
      "</body></html>";
  }
  return "<html xmlns:o=\"urn:schemas-microsoft-com:office:office\" "+
    "xmlns:w=\"urn:schemas-microsoft-com:office:word\" "+
    "xmlns=\"http://www.w3.org/TR/REC-html40\"><head><meta charset=\"utf-8\">"+
    "<title>Verse Inserter result</title>"+
    "<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View></w:WordDocument></xml><![endif]-->"+
    "<style>@page{margin:2cm}body{font:12pt/1.6 Georgia,serif}"+
    ".heading{font-weight:bold;text-align:center}.verse-block{margin:.5em 0 .5em 1.2em;"+
    "padding:.45em .8em;border-left:3pt solid #3b4bf5;background:#f2f4ff}"+
    ".verse-block.plain{border:0;background:none;padding:0;margin-left:0}"+
    ".verse-block.shaded{border:0}.verse-block.centered{text-align:center;border:0;background:none}"+
    ".vref{font-weight:bold}sup{font-size:.7em;color:#666}"+
    ".chip{border:1pt solid #999;border-radius:8pt;padding:0 .4em;font-size:.8em;color:#555}"+
    "</style></head><body>"+body+"</body></html>";
}
var lastPrintAt=0;
function printPDF(){
  if(Date.now()-lastPrintAt<1500)return;
  lastPrintAt=Date.now();
  view="result";render();
  if(isTraining()&&!document.getElementById("trainingPageStyle")){
    var st=document.createElement("style");st.id="trainingPageStyle";
    st.textContent=trainingPageCSS();document.head.appendChild(st);
  }
  setFetchStatus("Opening print \u2014 choose \u201cSave as PDF\u201d as the destination.");
  setTimeout(function(){window.print();},60);
}
function cleanViewHTML(){
  var out=renderDocument("cleanview");
  if(isTraining()){
    return "<!DOCTYPE html>\n<html lang=\"en\"><head><meta charset=\"utf-8\">"+
      "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">"+
      "<title>Verse Inserter \u2014 final result</title>"+
      "<style>"+trainingPageCSS()+
      "body{margin:0 auto;padding:1.2rem 1rem 3rem;background:#f7f8fc;"+
      "width:471pt;max-width:calc(100% - 2rem)}"+
      ".bar{display:flex;gap:.5rem;align-items:center;flex-wrap:wrap;margin-bottom:1rem;"+
      "font:14px system-ui,sans-serif;color:#68738a}"+
      ".sheet{background:#fff;border:1px solid #dfe3ee;padding:1.4rem 1.6rem}"+
      trainingCSS()+
      "hr{border:0}@media print{.bar{display:none}body{background:#fff;padding:0;width:auto;max-width:none}"+
      ".sheet{border:0;padding:0}}"+
      "</style></head><body>"+
      "<div class=\"bar\"><span>Final result \u2014 Training outline format.</span></div>"+
      "<div class=\"sheet\">"+out.html+"</div></body></html>";
  }
  return "<!DOCTYPE html>\n<html lang=\"en\"><head><meta charset=\"utf-8\">"+
    "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">"+
    "<title>Verse Inserter \u2014 final result</title>"+
    "<style>:root{color-scheme:light dark}body{font:16px/1.65 Georgia,serif;max-width:760px;"+
    "margin:0 auto;padding:1.2rem 1rem 3rem;background:#f7f8fc;color:#182033}"+
    "@media(prefers-color-scheme:dark){body{background:#0d111b;color:#edf0fa}"+
    ".verse-block{background:#171e33;border-color:#7886ff}.chip{color:#9ba7bd;border-color:#273047}}"+
    ".bar{display:flex;gap:.5rem;align-items:center;flex-wrap:wrap;margin-bottom:1rem;"+
    "font:14px system-ui,sans-serif}.bar span{flex:1;color:#68738a}"+
    ".bar button{min-height:44px;border:1px solid #dfe3ee;border-radius:8px;background:transparent;"+
    "color:inherit;padding:.4rem .8rem;cursor:pointer;font:inherit}"+
    ".sheet{background:#fff;border:1px solid #dfe3ee;border-radius:12px;padding:1.4rem 1.6rem}"+
    "@media(prefers-color-scheme:dark){.sheet{background:#151b2a;border-color:#273047}}"+
    ".heading{font-weight:bold;text-align:center}.point{margin:.35em 0}"+
    ".verse-block{margin:.5em 0 .5em 1.2em;padding:.45em .8em;border-left:3px solid #3b4bf5;"+
    "background:#f2f4ff;border-radius:0 8px 8px 0}"+
    ".verse-block.plain{border:0;background:none;padding:0;margin-left:0}"+
    ".verse-block.shaded{border:0;border-radius:8px}.verse-block.centered{text-align:center;border:0;background:none}"+
    ".density-compact .verse-block{font-size:.92em;line-height:1.4}"+
    ".density-compressed .verse-block{font-size:.85em;line-height:1.3}"+
    "details.verse-block>summary{cursor:pointer;list-style-position:outside}"+
    ".vref{font-weight:bold}sup{font-size:.7em;color:#68738a}"+
    ".chip{display:inline-block;border:1px solid #dfe3ee;border-radius:999px;padding:.05rem .55rem;"+
    "font-size:.78rem;margin-right:.3rem;color:#68738a;font-family:system-ui,sans-serif}"+
    "hr{border:0}@media print{.bar{display:none}body{background:#fff}.sheet{border:0;padding:0}"+
    "details.verse-block{break-inside:avoid}}"+
    "</style></head><body>"+
    "<div class=\"bar\"><span>Final result \u2014 tap a verse reference to collapse or expand it.</span>"+
    "<button id=\"expandAll\">Expand all</button><button id=\"collapseAll\">Collapse all</button></div>"+
    "<div class=\"sheet\">"+out.html+"</div>"+
    "<script>function setAll(open){document.querySelectorAll('details.verse-block')"+
    ".forEach(function(d){d.open=open;});}"+
    "document.getElementById('expandAll').onclick=function(){setAll(true);};"+
    "document.getElementById('collapseAll').onclick=function(){setAll(false);};</"+"script>"+
    "</body></html>";
}
function openCleanView(){
  var url=URL.createObjectURL(new Blob([cleanViewHTML()],{type:"text/html"}));
  var win=window.open(url,"_blank");
  if(!win){setFetchStatus("Pop-up blocked \u2014 allow pop-ups to open the final result.");}
  setTimeout(function(){URL.revokeObjectURL(url);},60000);
}
/* Exposed for tests (tests/training-defaults.test.js) and debugging. */
window.VerseInserterApp={DEFAULTS:DEFAULTS,PRESETS:PRESETS,
  getSettings:function(){return settings;},
  trainingCSS:trainingCSS,trainingPageCSS:trainingPageCSS,
  exportHTML:exportHTML,exportWord:exportWord,cleanViewHTML:cleanViewHTML,
  renderDocument:renderDocument,
  _test:{applyTrainingDefaults:applyTrainingDefaults,resetToDefaults:resetToDefaults,
    setDocument:function(text,texts){
      doc={text:text,decisions:{},pins:[],manual:[],partSegments:{}};
      verseTexts=texts||{};return detectDocument();},
    getDetected:function(){return detected;},
    openRefDialog:openRefDialog,lookupLocal:lookupLocal,verseCount:verseCount,
    setBibleData:function(rcv,translations){rcvMap=rcv;transData=translations;},
    loadRcv:loadRcv,fetchVerses:fetchVerses,reviewItems:reviewItems}};


/* Quick dismiss for every panel/dialog/menu: x, backdrop, Esc, focus return */
(function(){
  var openers=new WeakMap();
  var origShow=HTMLDialogElement.prototype.showModal;
  HTMLDialogElement.prototype.showModal=function(){
    if(document.activeElement&&document.activeElement!==document.body)openers.set(this,document.activeElement);
    this.scrollTop=0;
    var out=origShow.call(this);
    this.setAttribute("tabindex","-1");
    try{this.focus({preventScroll:true});}catch(_){}
    fitDialog(this);
    return out;
  };
  function fitDialog(dlg){
    if(!dlg.open)return;
    var vv=window.visualViewport;
    if(vv&&window.matchMedia("(max-width:760px)").matches){
      dlg.style.maxHeight=Math.round(vv.height*0.94)+"px";
      dlg.style.bottom=Math.max(0,Math.round(window.innerHeight-vv.height-vv.offsetTop))+"px";
    }else{dlg.style.maxHeight="";dlg.style.bottom="";}
  }
  if(window.visualViewport){
    var fitAll=function(){document.querySelectorAll("dialog[open]").forEach(fitDialog);};
    window.visualViewport.addEventListener("resize",fitAll);
    window.visualViewport.addEventListener("scroll",fitAll);
  }
  document.querySelectorAll("dialog").forEach(function(dlg){
    var x=document.createElement("button");
    x.type="button";x.className="panel-x";x.textContent="\u00d7";
    x.setAttribute("aria-label","Close");
    x.onclick=function(){dlg.close();};
    dlg.insertBefore(x,dlg.firstChild);
    dlg.addEventListener("click",function(e){
      var r=dlg.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dlg.close();
    });
    dlg.addEventListener("close",function(){
      var o=openers.get(dlg);
      if(o&&o.focus&&document.contains(o))o.focus({preventScroll:true});
    });
  });
  var help=document.querySelector(".acswebapps-help");
  if(help){
    var hc=$("helpClose");
    if(hc)hc.onclick=function(){help.removeAttribute("open");var sm=help.querySelector("summary");if(sm)sm.focus({preventScroll:true});};
    document.addEventListener("click",function(e){
      if(help.hasAttribute("open")&&!help.contains(e.target))help.removeAttribute("open");
    });
    document.addEventListener("keydown",function(e){
      if(e.key==="Escape"&&help.hasAttribute("open")){help.removeAttribute("open");var sm=help.querySelector("summary");if(sm)sm.focus({preventScroll:true});}
    });
  }
  var sc=$("sidebarClose");
  if(sc)sc.onclick=function(){setSidebar(true);$("sidebarToggle").focus({preventScroll:true});};
  document.addEventListener("keydown",function(e){
    if(e.key!=="Escape")return;
    if(window.matchMedia("(max-width:760px)").matches&&!$("sidebar").classList.contains("hidden")
       &&!document.querySelector("dialog[open]")){setSidebar(true);$("sidebarToggle").focus({preventScroll:true});}
  });
  document.addEventListener("click",function(e){
    if(!window.matchMedia("(max-width:760px)").matches)return;
    var sb=$("sidebar");
    if(sb.classList.contains("hidden"))return;
    if(e.target===sb){setSidebar(true);$("sidebarToggle").focus({preventScroll:true});}
  });
})();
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
function loadExample(text,status){if(doc.text.trim()&&doc.text!==text&&!confirm("Replace the current document? Your decisions for it will be cleared."))return;setDocument(text,status);}
$("loadSample").onclick=function(){loadExample(VI.SAMPLE_TEXT,"Sample loaded.");};
$("loadMinistry").onclick=function(){loadExample(VI.MINISTRY_EXAMPLE,"Ministry example loaded.");};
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
Array.prototype.forEach.call(document.querySelectorAll(".reset-defaults"),function(b){
  b.onclick=function(){resetToDefaults();renderCustomize();renderSettings();renderOutline();};});
$("refDialogClose").onclick=function(){$("refDialog").close();};
$("copyBtn").onclick=function(){
  var out=renderDocument("result");
  function done(){setFetchStatus("Copied final result.");}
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
$("dlWord").onclick=function(){download("verse-inserter.doc",exportWord(),"application/msword");};
$("dlPdf").onclick=printPDF;
var cvb=$("cleanViewBtn");if(cvb)cvb.onclick=openCleanView;
$("cleanViewHeaderBtn").onclick=openCleanView;
$("outlineBtn").onclick=function(){renderOutline();$("outlineDialog").showModal();};
$("outlineClose").onclick=function(){$("outlineDialog").close();};
(function(){
  var btn=$("saveAsBtn"),menu=$("saveMenu");
  function close(){menu.hidden=true;btn.setAttribute("aria-expanded","false");
    window.removeEventListener("resize",place);window.removeEventListener("scroll",place,true);}
  function place(){
    if(menu.hidden)return;
    var r=btn.getBoundingClientRect(),mw=menu.offsetWidth,mh=menu.offsetHeight;
    var left=Math.max(12,Math.min(r.right-mw,window.innerWidth-mw-12));
    var top=r.bottom+6;
    if(top+mh>window.innerHeight-12)top=Math.max(12,r.top-mh-6);
    menu.style.left=left+"px";menu.style.top=top+"px";
  }
  btn.onclick=function(e){e.stopPropagation();
    var open=menu.hidden;menu.hidden=!open;
    btn.setAttribute("aria-expanded",String(open));
    if(open){place();window.addEventListener("resize",place);
      window.addEventListener("scroll",place,true);
      var first=menu.querySelector("button");if(first)first.focus({preventScroll:true});}
    else close();};
  menu.addEventListener("click",function(){close();btn.focus({preventScroll:true});});
  document.addEventListener("click",function(e){
    if(!menu.hidden&&!e.target.closest(".save-wrap"))close();});
  document.addEventListener("keydown",function(e){
    if(e.key==="Escape"&&!menu.hidden){close();btn.focus({preventScroll:true});}});
})();
$("sheet").addEventListener("click",function(e){
  var mark=e.target.closest("mark.ref");
  if(mark&&view==="preview"){
    var r=detected.refs.filter(function(x){return x.id===mark.dataset.ref;})[0];
    if(r)openRefDialog(r,null,mark.getBoundingClientRect());return;
  }
  var mn=e.target.closest(".mention");
  if(mn&&view==="preview"){
    var m=detected.mentions.filter(function(x){return x.start===+mn.dataset.mention;})[0];
    if(m)openPinDialog(m.start,m.book,m.chapter,null,mn.getBoundingClientRect());
  }
});
$("sheet").addEventListener("keydown",function(e){
  if(e.key!=="Enter"&&e.key!==" ")return;
  var t=e.target.closest?e.target.closest("mark.ref,.mention"):null;
  if(!t)return;e.preventDefault();t.click();
});
$("sheet").addEventListener("mouseup",function(){
  if(view!=="preview")return;
  var sel=window.getSelection(),text=sel?sel.toString().trim():"";
  if(text.length<3||text.length>60)return;
  var at=doc.text.indexOf(text);
  if(at<0)return;
  if(detected.refs.some(function(r){return at>=r.start&&at<r.end;}))return;
  var guess=VI.detect(text,{}).refs[0];
  var manual={id:newManualId(),start:at,end:at+text.length,text:text,
    book:guess?guess.book:42,chapter:guess?guess.chapter:1,
    verseStart:guess?guess.verseStart:1,verseEnd:guess?guess.verseEnd:1,endChapter:guess?guess.endChapter:null,
    inferred:false,flags:[],asWritten:text,para:0};
  doc.manual.push(manual);saveDoc();render();openRefSheet(manual,sel.rangeCount?sel.getRangeAt(0).getBoundingClientRect():null);
  setFetchStatus("Added \u201c"+text+"\u201d as a reference — turn it off in its actions if that was wrong.");
});
var picker=$("versionPicker");
picker.innerHTML=TRANSLATIONS.map(function(t){
  return "<option value=\""+t.code+"\">"+esc(t.name)+"</option>";}).join("");
picker.value=settings.version;
picker.onchange=function(){settings.version=this.value;verseTexts={};saveSettings();setFetchStatus("");render();autoFetch();};
$("docText").value=doc.text;
/* Mobile: start with the drawer closed so the document/empty state
   is visible; Upload in the header opens it. Desktop keeps saved state. */
setSidebar(window.matchMedia("(max-width:760px)").matches?true:
  (!!settings.sidebarHidden&&!!doc.text.trim()));
render();
autoFetch();
/* ---------- guided tours: quick start + extended ---------- */
var TOUR_KEY="verse-inserter-tour-v2-done";
var TOUR_EXT_KEY="verse-inserter-tour-extended-done";
function tourMobile(){return window.matchMedia("(max-width:760px)").matches;}
function tourHideSidebar(){if(tourMobile())setSidebar(true);}
function tourShowSidebarDesktop(){if(!tourMobile())setSidebar(false);else tourHideSidebar();}
var quickSteps=[
 {title:"Start here — add your document",
  body:"Upload a PDF, Word, RTF, text or image file, drag and drop it, or paste your outline in the box. References are detected as you type and verse text is fetched automatically — there is no Fetch button. Just looking? Load the ministry example.",
  target:function(){return $("fileInput");},
  before:function(){setSidebar(false);},
  action:{label:"Load ministry example",run:function(){setDocument(VI.MINISTRY_EXAMPLE,"Ministry example loaded.");}}},
 {title:"Check what got detected",
  body:"References are highlighted in Fix detections, with running book/chapter context so \u201cverse 8\u201d resolves from what came before. Tap a highlight to turn a misread off or on, correct it, or pin the context. Select missed text in Fix detections to add it as a verse by hand.",
  target:function(){
    if(tourMobile())return $("versesBtn");
    var m=document.querySelector("mark.ref");return m||$("verseFilters");},
  before:tourShowSidebarDesktop},
 {title:"Review the uncertain ones",
  body:"Review gathers everything needing a decision: uncertain context, long passages (show all, show none, or truncate — bulk decisions are tucked at the top), and partial verses like S.S. 1:4b, where you tap punctuation segments to choose the portion or press and hold to highlight it yourself.",
  target:function(){return $("reviewBtn");},
  before:tourHideSidebar},
 {title:"Customize and save",
  body:"Customize verses picks how inserted verses look, from a design board of preset looks. When you're happy, Save as copies the final result or downloads it as .txt, .html, Word, or PDF. Version and Placement up top choose the Bible version and where verses go.",
  target:function(){return $("customizeBtn");},
  before:tourHideSidebar},
 {title:"Final result and Open final",
  body:"Final result is the finished document with no highlighting. Open final next to Save as puts it in a new tab by itself, where each verse taps to collapse or expand. That's the core flow — choose Explore features for everything else, or Close and jump in!",
  target:function(){return $("cleanViewHeaderBtn");},
  before:tourHideSidebar,
  explore:true}
];
var extendedSteps=[
 {title:"Input in depth",
  body:"Uploads keep formatting, headings and outline numbering, and the extracted text stays editable in the box. Paste an image for OCR (where the browser supports it); a scanned PDF with no text layer will tell you to upload its pages as images instead — print-to-PDF loses the text layer, so prefer the original file. The upload panel hides itself after an upload; bring it back with the upload button. Load sample and Load ministry example are in the panel too.",
  target:function(){return $("fileInput");},
  before:function(){setSidebar(false);}},
 {title:"Detection smarts",
  body:"All 66 books and their abbreviations are recognized (S.S., 1Cor, I Cor., First Cor., half-verses like 1:4b). Running context resolves \u201cin Ephesians\u2026 chapter 3 verse 5\u2026 verse 8\u201d to Ephesians 3:8; a parenthetical (John 3:16) does not override the context, a bare (5:13) sets the chapter for a following (v. 14), and page numbers like [409] are ignored. Dotted mentions set context — tap one to pin or reset it there.",
  target:function(){
    if(tourMobile())return $("versesBtn");
    var m=document.querySelector("mark.ref");return m||$("verseFilters");},
  before:tourShowSidebarDesktop},
 {title:"The Verses list",
  body:"Verses lists every detected reference with its chips — from context, unresolved, long, verse part, off. Filter by All, To review, Long or Off, and turn a reference off or correct/pin it right from the list. Your context pins are listed underneath, each removable.",
  target:function(){return tourMobile()?$("versesBtn"):$("verseFilters");},
  before:tourShowSidebarDesktop},
 {title:"Review in depth",
  body:"Review items filter by context reset, book, chapter, verse, verse part or long passage, each with a plain-language reason and its verse text — expanded for portion choices, collapsed otherwise. Repeated citations share one decision for all occurrences. Confirm, correct/pin, or turn off uncertain items; long passages are never truncated by default. Partial verses: tap segments to toggle them, press and hold to highlight the exact portion (completing the highlight is the decision), Accept the default split, Whole verse, or Clear back to the default. Bulk decisions show all / show none / truncate over N / confirm all uncertain.",
  target:function(){return $("reviewBtn");},
  before:tourHideSidebar},
 {title:"Version and placement",
  body:"Versions: Recovery Version first, plus KJV, ASV, WEB, YLT, Darby, BBE and Douay-Rheims — each works offline after first use. Placement: below or above the paragraph, inline, collected at the top or bottom, or on a new page before or after. Changes apply right away.",
  target:function(){return $("placement");},
  before:tourHideSidebar},
 {title:"Outline formatting",
  body:"Outline controls the roman numerals and points (I. A. 1. a. (1) (a)): keep the original indentation, flatten it, or extend it, and optionally show path labels — full path, from the A-B-C level down, or A-B-C only — as IA3 or I.A.3.",
  target:function(){return $("outlineBtn");},
  before:tourHideSidebar},
 {title:"Customize in depth",
  body:"Design-board presets: Training outline (the default — exact training print format, blue verses below each point), simple text, classic blockquote, quote bar, shaded card, reference-first bold, reference-after, inline footnote, minimal, centered display, compressed — each card showing verses from different passages stacked. Fine-tune with a live sample: block style, reference position, label style (full name, abbreviation, or as written in the text), verse numbers and their style, density, bold reference, italic text, quotation marks, removing the [ ] brackets (the words stay), and showing the translation label.",
  target:function(){return $("customizeBtn");},
  before:tourHideSidebar},
 {title:"Settings",
  body:"Settings holds the deeper switches: running context tracking on/off, inserting bare chapter mentions as whole chapters, what counts as a long chapter or range, the default for long passages (ask, always show all/none, or truncate to N verses), using your own verse API instead of a Bible version (with a Test connection button), and the full list of recognized book names and abbreviations.",
  target:function(){return $("settingsBtn");},
  before:tourHideSidebar},
 {title:"Save as in depth",
  body:"Copy result is a rich copy — formatting survives pasting into Word or Docs. Downloads: .txt, .html, Word (.doc), and PDF via print (choose \u201cSave as PDF\u201d), with new-page placements honored as page breaks. Long passages are included in full by default (training format); change that in Settings if you want to be asked.",
  target:function(){return $("saveAsBtn");},
  before:tourHideSidebar},
 {title:"Offline, remembered, help",
  body:"Settings, your document and your decisions are remembered on this device, and the app works offline and can be installed. The Fix detections tab is for deciding; Final result and the standalone final result (Expand all / Collapse all) are the finished document. The ? button has help and Check for updates, the Quick tour and Explore features buttons by Settings replay either tour anytime.",
  target:function(){return $("cleanViewHeaderBtn");},
  before:tourHideSidebar}
];
var tourSteps=quickSteps,tourKind="quick";
var tourEl=null,tourStep=0,tourPrevFocus=null;
function tourDone(){
  try{
    if(tourKind==="extended")localStorage.setItem(TOUR_EXT_KEY,"1");
    else{localStorage.setItem(TOUR_KEY,"1");
      localStorage.setItem("verse-inserter-tour-done","1");}
  }catch(_){}
}
function endTour(){
  if(!tourEl)return;
  tourDone();
  tourEl.remove();tourEl=null;
  if(tourMobile())setSidebar(true); /* keep header (incl. Explore features) reachable */
  document.removeEventListener("keydown",tourKeys,true);
  window.removeEventListener("resize",positionTour);
  if(tourPrevFocus&&tourPrevFocus.focus)tourPrevFocus.focus({preventScroll:true});
}
function tourKeys(e){
  if(!tourEl)return;
  if(e.key==="Escape"){e.preventDefault();endTour();}
  else if(e.key==="Tab"){
    var btns=[].slice.call(tourEl.querySelectorAll("button:not([disabled])"));
    if(!btns.length)return;
    var first=btns[0],last=btns[btns.length-1];
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus({preventScroll:true});}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus({preventScroll:true});}
  }
  else if(e.key==="ArrowRight"){showTourStep(tourStep+1);}
  else if(e.key==="ArrowLeft"){showTourStep(tourStep-1);}
}
function positionTour(){
  if(!tourEl)return;
  var step=tourSteps[tourStep],target=step&&step.target();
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
  var last=i===tourSteps.length-1;
  pop.innerHTML=
    "<button type=\"button\" class=\"panel-x tour-x\" aria-label=\"Close tour\">\u00d7</button>"+
    "<p class=\"tour-count\">"+(tourKind==="extended"?"Explore features":"Quick start")+
    " · Step "+(i+1)+" of "+tourSteps.length+"</p>"+
    "<h2>"+esc(step.title)+"</h2><p>"+esc(step.body)+"</p>"+
    (step.action?"<div class=\"row\"><button type=\"button\" class=\"tour-action\">"+esc(step.action.label)+"</button></div>":"")+
    "<div class=\"tour-nav\">"+
    (step.explore?"":"<button type=\"button\" class=\"tour-skip\">Skip tour</button>")+
    "<span class=\"tour-dots\">"+dots+"</span>"+
    (!step.explore&&i>0?"<button type=\"button\" class=\"tour-back\">Back</button>":"")+
    (step.explore?"<button type=\"button\" class=\"tour-explore\" aria-label=\"Extended tour: explore more features\" title=\"Extended tour: explore more features\">Explore features</button>":"")+
    "<button type=\"button\" class=\"primary tour-next\">"+(step.explore?"Close":last?"Done":"Next")+"</button>"+
    "</div>";
  pop.setAttribute("aria-label",(tourKind==="extended"?"Explore features tour":"Quick start tour")+
    ", step "+(i+1)+" of "+tourSteps.length+": "+step.title);
  pop.querySelector(".tour-x").onclick=endTour;
  var skip=pop.querySelector(".tour-skip");
  if(skip)skip.onclick=endTour;
  pop.querySelector(".tour-next").onclick=function(){showTourStep(tourStep+1);};
  var back=pop.querySelector(".tour-back");
  if(back)back.onclick=function(){showTourStep(tourStep-1);};
  var act=pop.querySelector(".tour-action");
  if(act)act.onclick=function(){step.action.run();showTourStep(tourStep+1);};
  var explore=pop.querySelector(".tour-explore");
  if(explore)explore.onclick=function(){
    tourDone(); /* quick start finished */
    tourEl.remove();tourEl=null;
    document.removeEventListener("keydown",tourKeys,true);
    window.removeEventListener("resize",positionTour);
    startTour("extended");
  };
  var target=step.target();
  if(target&&target.scrollIntoView)target.scrollIntoView({block:"center",behavior:"smooth"});
  setTimeout(function(){positionTour();pop.querySelector(".tour-next").focus({preventScroll:true});},60);
  setTimeout(positionTour,380);
}
function startTour(kind){
  if(tourEl)return;
  tourKind=kind==="extended"?"extended":"quick";
  tourSteps=tourKind==="extended"?extendedSteps:quickSteps;
  tourPrevFocus=document.activeElement;
  tourEl=document.createElement("div");
  tourEl.className="tour";
  tourEl.innerHTML="<div class=\"tour-ring\" aria-hidden=\"true\"></div>"+
    "<div class=\"tour-pop\" role=\"dialog\" aria-modal=\"true\"></div>";
  document.body.appendChild(tourEl);
  tourEl.addEventListener("click",function(e){if(e.target===tourEl)endTour();});
  document.addEventListener("keydown",tourKeys,true);
  window.addEventListener("resize",positionTour);
  showTourStep(0);
}
function openTourChooser(){
  if(tourEl)return;
  tourPrevFocus=document.activeElement;
  var quickDone=false,extDone=false;
  try{quickDone=!!localStorage.getItem(TOUR_KEY);
    extDone=!!localStorage.getItem(TOUR_EXT_KEY);}catch(_){}
  tourEl=document.createElement("div");
  tourEl.className="tour";
  tourEl.style.background="rgb(0 0 0/.55)";
  tourEl.innerHTML="<div class=\"tour-ring\" aria-hidden=\"true\" style=\"display:none\"></div>"+
    "<div class=\"tour-pop\" role=\"dialog\" aria-modal=\"true\" aria-label=\"Choose a tour\"><button type=\"button\" class=\"panel-x tour-x\" aria-label=\"Close tour chooser\">\u00d7</button>"+
    "<p class=\"tour-count\">Guided tours</p><h2>Which tour?</h2>"+
    "<p><strong>Quick start</strong> — the core flow in 5 steps: add a document, check detections, review, customize/save, final result."+
    (quickDone?" ✓":"")+"</p>"+
    "<p><strong>Explore features</strong> — every remaining feature in 10 steps: detection smarts, Verses list, version/placement, outline, customize in depth, settings, exports, offline."+
    (extDone?" ✓":"")+"</p>"+
    "<div class=\"tour-nav\">"+
    "<button type=\"button\" class=\"tour-skip\">Not now</button>"+
    "<span class=\"tour-dots\"></span>"+
    "<button type=\"button\" class=\"tour-choose-quick\">Quick start</button>"+
    "<button type=\"button\" class=\"primary tour-choose-extended\" aria-label=\"Extended tour: explore more features\" title=\"Extended tour: explore more features\">Explore features</button>"+
    "</div></div>";
  document.body.appendChild(tourEl);
  var pop=tourEl.querySelector(".tour-pop");
  var pw=Math.min(360,window.innerWidth-24);
  pop.style.width=pw+"px";
  pop.style.left=Math.max(12,(window.innerWidth-pw)/2)+"px";
  pop.style.top=Math.max(12,(window.innerHeight-(pop.offsetHeight||300))/2)+"px";
  function closeChooser(){
    tourEl.remove();tourEl=null;
    document.removeEventListener("keydown",chooserKeys,true);
    if(tourPrevFocus&&tourPrevFocus.focus)tourPrevFocus.focus({preventScroll:true});
  }
  function chooserKeys(e){
    if(e.key==="Escape"){e.preventDefault();closeChooser();}
  }
  document.addEventListener("keydown",chooserKeys,true);
  pop.querySelector(".tour-x").onclick=closeChooser;
  pop.querySelector(".tour-skip").onclick=closeChooser;
  tourEl.addEventListener("click",function(e){if(e.target===tourEl)closeChooser();});
  pop.querySelector(".tour-choose-quick").onclick=function(){
    closeChooser();startTour("quick");};
  pop.querySelector(".tour-choose-extended").onclick=function(){
    closeChooser();startTour("extended");};
  pop.querySelector(".tour-choose-quick").focus({preventScroll:true});
}
var tourBtnEl=$("tourBtn");if(tourBtnEl)tourBtnEl.onclick=openTourChooser;
$("extendedTourBtn").onclick=function(){startTour("extended");};
$("quickTourBtn").onclick=function(){startTour("quick");};
["helpQuickTour","helpExtendedTour"].forEach(function(id){
  var b=$(id);if(!b)return;
  b.onclick=function(){
    var help=b.closest("details");if(help)help.removeAttribute("open");
    startTour(id==="helpExtendedTour"?"extended":"quick");
  };
});
try{
  if(!localStorage.getItem(TOUR_KEY))setTimeout(function(){startTour("quick");},600);
}catch(_){}
})();
