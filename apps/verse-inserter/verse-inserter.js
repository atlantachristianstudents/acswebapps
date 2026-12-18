/* Verse Inserter — detector, context tracking, extraction, rendering.
   Plain vanilla JS, no dependencies. Also loadable in Node for tests. */
(function (global) {
"use strict";

/* ---------------- Book table (canonical order) ---------------- */
var BOOKS = [
["Genesis","Gen.",["Ge","Gn"]],["Exodus","Exo.",["Exod","Ex"]],["Leviticus","Lev.",["Lv"]],
["Numbers","Num.",["Nu","Nm"]],["Deuteronomy","Deut.",["Dt","Deu"]],["Joshua","Josh.",["Jos","Jsh"]],
["Judges","Judg.",["Jdg","Judges","Jg"]],["Ruth","Ruth",["Ru","Rth"]],
["1 Samuel","1 Sam.",["1 Sa","1Samuel","I Samuel","First Samuel","1st Samuel"]],
["2 Samuel","2 Sam.",["2 Sa","2Samuel","II Samuel","Second Samuel","2nd Samuel"]],
["1 Kings","1 Kings",["1 Kgs","1Kings","I Kings","First Kings","1st Kings","1 Ki"]],
["2 Kings","2 Kings",["2 Kgs","2Kings","II Kings","Second Kings","2nd Kings","2 Ki"]],
["1 Chronicles","1 Chron.",["1 Chr","1Chronicles","I Chronicles","First Chronicles","1st Chronicles"]],
["2 Chronicles","2 Chron.",["2 Chr","2Chronicles","II Chronicles","Second Chronicles","2nd Chronicles"]],
["Ezra","Ezra",["Ezr"]],["Nehemiah","Neh.",["Ne"]],["Esther","Esth.",["Est","Es"]],
["Job","Job",["Jb"]],["Psalms","Psa.",["Ps","Psalm","Pss","Psalms"]],
["Proverbs","Prov.",["Pr","Pro"]],["Ecclesiastes","Eccl.",["Ec","Qoh","Ecc"]],
["Song of Solomon","S.S.",["Song of Songs","Song","Canticles","Cant","SS","S. S."]],
["Isaiah","Isa.",["Is"]],["Jeremiah","Jer.",["Jr","Je"]],["Lamentations","Lam.",["La"]],
["Ezekiel","Ezek.",["Ezk","Eze"]],["Daniel","Dan.",["Dn","Da"]],["Hosea","Hosea",["Hos","Ho"]],
["Joel","Joel",["Jl"]],["Amos","Amos",["Am"]],["Obadiah","Oba.",["Obad","Ob"]],
["Jonah","Jonah",["Jnh","Jon"]],["Micah","Micah",["Mic","Mi"]],["Nahum","Nahum",["Nah","Na"]],
["Habakkuk","Hab.",["Hb"]],["Zephaniah","Zeph.",["Zep","Zph"]],["Haggai","Hag.",["Hg"]],
["Zechariah","Zech.",["Zec","Zch"]],["Malachi","Mal.",["Ml"]],
["Matthew","Matt.",["Mt","Mat"]],["Mark","Mark",["Mk","Mrk"]],["Luke","Luke",["Lk","Luk"]],
["John","John",["Jn","Joh"]],["Acts","Acts",["Ac","Acts of the Apostles"]],["Romans","Rom.",["Ro","Rm"]],
["1 Corinthians","1 Cor.",["1Cor","1 Corinthians","I Corinthians","First Corinthians","1st Corinthians","1 Co"]],
["2 Corinthians","2 Cor.",["2Cor","2 Corinthians","II Corinthians","Second Corinthians","2nd Corinthians","2 Co"]],
["Galatians","Gal.",["Ga"]],["Ephesians","Eph.",["Ep"]],["Philippians","Phil.",["Php","Pp"]],
["Colossians","Col.",["Co"]],["1 Thessalonians","1 Thes.",["1 Thess","1Thes","I Thessalonians","First Thessalonians","1st Thessalonians","First Thes"]],
["2 Thessalonians","2 Thes.",["2 Thess","2Thes","II Thessalonians","Second Thessalonians","2nd Thessalonians","Second Thes"]],
["1 Timothy","1 Tim.",["1Tim","I Timothy","First Timothy","1st Timothy","1 Ti"]],
["2 Timothy","2 Tim.",["2Tim","II Timothy","Second Timothy","2nd Timothy","2 Ti"]],
["Titus","Titus",["Tit","Ti"]],["Philemon","Philem.",["Phlm","Phm"]],["Hebrews","Heb.",["He"]],
["James","James",["Jas","Jm"]],
["1 Peter","1 Pet.",["1Pet","I Peter","First Peter","1st Peter","1 Pe"]],
["2 Peter","2 Pet.",["2Pet","II Peter","Second Peter","2nd Peter","2 Pe"]],
["1 John","1 John",["1John","1 Jn","I John","First John","1st John"]],
["2 John","2 John",["2John","2 Jn","II John","Second John","2nd John"]],
["3 John","3 John",["3John","3 Jn","III John","Third John","3rd John"]],
["Jude","Jude",["Jud"]],["Revelation","Rev.",["Re","Revelations"]]
];
var SINGLE_CHAPTER = {31:1,57:1,63:1,64:1,65:1}; /* Obadiah, Philemon, 2/3 John, Jude (0-based approx check below) */
SINGLE_CHAPTER = {}; [30,56,62,63,64].forEach(function(i){SINGLE_CHAPTER[i]=1;});
var PERSON_NAMES = {5:1,7:1,17:1,39:1,42:1,56:1,58:1,64:1}; /* Joshua Ruth Job Mark John Titus James Jude */
var AMBIGUOUS = {3:1,17:1,21:1,22:1,28:1,39:1,42:1,43:1,57:1}; /* Numbers Job Song Isa Amos Mark John Acts Heb(He) */

function normName(s){return String(s).toLowerCase().replace(/[.]/g,"").replace(/\s+/g," ").trim();}
var ALIAS = {}; /* normalized alias -> book index */
var ALIAS_LIST = [];
BOOKS.forEach(function(b,i){
  var names=[b[0],b[1]].concat(b[2]);
  /* run-together + roman variants for numbered books */
  var m=b[0].match(/^([123])\s+(.+)$/);
  if(m){ names.push(m[1]+m[2]); }
  names.forEach(function(n){
    var k=normName(n);
    if(!(k in ALIAS)){ALIAS[k]=i;}
    ALIAS_LIST.push(n.replace(/\.$/,""));
  });
});
/* unique, longest first for regex alternation */
ALIAS_LIST = ALIAS_LIST.filter(function(v,i,a){return a.indexOf(v)===i;})
  .sort(function(a,b){return b.length-a.length;});
function escRe(s){return s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");}
function aliasPattern(a){
  /* allow optional periods after abbrev parts and flexible spacing: S.S. / S. S. / SS */
  return escRe(a).replace(/\\\./g,"\\.?").replace(/\s+/g,"\\s*") ;
}
var BOOK_RE_SRC = "(?:" + ALIAS_LIST.map(aliasPattern).join("|") + ")";
function bookIndexOf(name){
  var k=normName(name);
  if(k in ALIAS) return ALIAS[k];
  k=k.replace(/\s/g,"");
  for(var key in ALIAS){ if(key.replace(/\s/g,"")===k) return ALIAS[key]; }
  return -1;
}
var NUM_WORDS={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,
eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,
nineteen:19,twenty:20,"twenty-one":21,"twenty-two":22,"twenty-three":23,"twenty-four":24,
"twenty-five":25,"twenty-six":26,"twenty-seven":27,"twenty-eight":28,"twenty-nine":29,thirty:30};
function numVal(s){ s=String(s).toLowerCase(); return /^\d+$/.test(s)?parseInt(s,10):(NUM_WORDS[s]||null); }
var NUM_SRC="(?:\\d{1,3}|"+Object.keys(NUM_WORDS).sort(function(a,b){return b.length-a.length;}).join("|")+")";

function refLabel(book,chapter,v1,v2,style,asWritten){
  if(style==="aswritten"&&asWritten) return asWritten;
  var name = style==="abbr" ? BOOKS[book][1] : BOOKS[book][0];
  if(v1==null) return name+" "+chapter;
  var s=name+" "+chapter+":"+v1;
  if(v2&&v2!==v1) s+="-"+v2;
  return s;
}
function verseCount(r){
  if(r.wholeChapter) return r.chapterVerseCount||999;
  if(r.verseStart==null) return 999;
  return (r.verseEnd||r.verseStart)-r.verseStart+1;
}

/* ---------------- Detector with running context ----------------
   opts: {contextTracking:true, chapterMentions:false, pins:[{offset,book,chapter}],
          longChapter:4, longRange:5}
   Returns {refs:[...], mentions:[...]}
   ref: {id,start,end,text,book,chapter,verseStart,verseEnd,wholeChapter,
         inferred,parenthetical,unresolved,flags:[{type,reason}],asWritten,para}
*/
function detect(text, opts){
  opts=opts||{};
  var pins=(opts.pins||[]).slice().sort(function(a,b){return a.offset-b.offset;});
  var refs=[], mentions=[];
  var ctx={book:null,chapter:null,para:-1,source:null};
  var paraStarts=[0];
  for(var i=0;i<text.length;i++){ if(text[i]==="\n"&&text[i+1]==="\n") paraStarts.push(i+2); }
  function paraOf(pos){ var p=0; for(var j=0;j<paraStarts.length;j++){ if(paraStarts[j]<=pos)p=j; } return p; }
  function inParens(pos){
    var depth=0;
    for(var j=pos-1;j>=0&&pos-j<400;j--){
      var c=text[j];
      if(c===")")depth++;
      else if(c==="("){ if(depth===0)return true; depth--; }
      else if(c==="\n"&&text[j-1]==="\n") break;
    }
    return false;
  }
  function addRef(r){
    r.id="r"+r.start+"_"+r.end;
    r.para=paraOf(r.start);
    r.flags=r.flags||[];
    refs.push(r); return r;
  }
  function longFlag(r){
    var n=verseCount(r);
    var thr=r.wholeChapter?(opts.longChapter||4):(opts.longRange||5);
    if(n>thr) r.flags.push({type:"long",reason:(r.wholeChapter?"Whole chapter":"Passage of "+n+" verses")+" is long — show all or none?"});
  }
  function contextAgeFlag(r){
    if(r.inferred&&ctx.para>=0&&r.para-ctx.para>=3)
      r.flags.push({type:"context",reason:"Book/chapter context was set "+(r.para-ctx.para)+" paragraphs earlier ("+(ctx.source||"")+") — still right, or reset here?"});
  }

  /* Master scanning regex. Order matters. */
  var re=new RegExp([
    /* 1 full ref Book C:V[-V| -C:V][ab] with optional continuation handled later */
    "(?<full>\\b"+BOOK_RE_SRC+"\\.?\\s+(?<fc>\\d{1,3}):(?<fv>\\d{1,3})(?<fh>[ab])?(?:\\s*[-–—]\\s*(?:(?<fec>\\d{1,3}):)?(?<fev>\\d{1,3})(?<feh>[ab])?)?)",
    /* 2 book + chapter only: Book C (not followed by : or digit) */
    "(?<bookchap>\\b"+BOOK_RE_SRC+"\\.?\\s+(?<bcc>\\d{1,3})(?!\\s*[:\\d]))",
    /* 3 book of X / in X mention */
    "(?<mention>\\b(?:[Bb]ook of|[Ii]n the book of)\\s+"+BOOK_RE_SRC+"\\b|\\b[Ii]n\\s+"+BOOK_RE_SRC+"\\b(?=\\s+(?:we|there|chapter)\\b))",
    /* 4 chapter N verse M / chapter N */
    "(?<chapverse>\\b[Cc]hapter\\s+(?<cvc>"+NUM_SRC+")(?:\\s*,?\\s*(?:verse|verses|v\\.|vv\\.)\\s*(?<cvv>\\d{1,3})(?:\\s*[-–—]\\s*(?<cve>\\d{1,3}))?)?)",
    /* 5 bare verse(s) N[-M], v. N, vv. N-M */
    "(?<bareverse>\\b(?:[Vv]erses?\\s+|vv?\\.\\s*)(?<bvv>\\d{1,3})(?<bvh>[ab])?(?:\\s*[-–—]\\s*(?<bve>\\d{1,3})(?<bveh>[ab])?)?)",
    /* 6 bare C:V[-V] (parenthetical or standalone) */
    "(?<barecv>\\(\\s*(?<bcvc>\\d{1,3}):(?<bcvv>\\d{1,3})(?<bcvh>[ab])?(?:\\s*[-–—]\\s*(?<bcve>\\d{1,3}))?\\s*\\)|(?<![\\d:])(?<bcvc2>\\d{1,3}):(?<bcvv2>\\d{1,3})(?<bcvh2>[ab])?(?:\\s*[-–—]\\s*(?<bcve2>\\d{1,3}))?(?![\\d:]))"
  ].join("|"),"g");

  var pinIdx=0, m;
  while((m=re.exec(text))!==null){
    var start=m.index, end=start+m[0].length, g=m.groups||{};
    while(pinIdx<pins.length&&pins[pinIdx].offset<=start){
      ctx={book:pins[pinIdx].book,chapter:pins[pinIdx].chapter,para:paraOf(pins[pinIdx].offset),source:"pinned by you"};
      pinIdx++;
    }
    /* skip page markers [409] — regex never matches them, but guard overlaps */
    if(refs.length&&start<refs[refs.length-1].end) continue;
    var paren=inParens(start);

    if(g.full){
      var bookPart=m[0].match(new RegExp("^"+BOOK_RE_SRC+"\\.?","i"))[0];
      var bi=bookIndexOf(bookPart);
      if(bi<0) continue;
      /* ambiguous short forms need the C:V we already have — ok */
      var r=addRef({start:start,end:end,text:m[0],book:bi,chapter:+g.fc,
        verseStart:+g.fv,verseEnd:g.fev?+g.fev:+g.fv,endChapter:g.fec?+g.fec:null,
        half:g.fh||g.feh||null,parenthetical:paren,inferred:false,
        asWritten:m[0].replace(/\s+/g," ")});
      if(g.fh||g.feh) r.flags.push({type:"verse",reason:"Half-verse citation ("+m[0]+") — whole verse will be shown."});
      if(r.endChapter&&r.endChapter!==r.chapter) r.flags.push({type:"verse",reason:"Range crosses chapters."});
      longFlag(r);
      if(!(paren&&ctx.book!==null&&ctx.book!==bi)){
        ctx={book:bi,chapter:r.chapter,para:r.para,source:m[0]};
      }
      /* continuations: ", 18" or "; 5:3" right after */
      var tail=text.slice(end,end+24), cm;
      var contRe=/^([,;]\s*)(\d{1,3})(?::(\d{1,3}))?(?:\s*[-–—]\s*(\d{1,3}))?/;
      var guard=0;
      while((cm=tail.match(contRe))&&guard++<4){
        var cs=end+cm[1].length, ce=end+cm[0].length;
        var cr=addRef({start:cs,end:ce,text:cm[0].trim(),book:bi,
          chapter:cm[3]?+cm[2]:r.chapter,verseStart:cm[3]?+cm[3]:+cm[2],
          verseEnd:cm[4]?+cm[4]:(cm[3]?+cm[3]:+cm[2]),inferred:true,parenthetical:paren,
          asWritten:BOOKS[bi][1]+" "+(cm[3]?cm[2]+":"+cm[3]:r.chapter+":"+cm[2])});
        longFlag(cr);
        end=ce; re.lastIndex=end; tail=text.slice(end,end+24);
      }
    }
    else if(g.bookchap){
      var bp=m[0].match(new RegExp("^"+BOOK_RE_SRC+"\\.?","i"))[0];
      var bj=bookIndexOf(bp); if(bj<0) continue;
      /* avoid outline markers / person + number: "Mark 5 items" */
      var after=text.slice(end,end+16);
      if(AMBIGUOUS[bj]&&/^\s+(items|openings|people|men|women|years|times|things)\b/i.test(after)) continue;
      if(PERSON_NAMES[bj]&&!/^(1|2|3|I{1,3}\s)/.test(bp)&&/^\s+[a-z]/.test(after)&&!/^\s+(we|there)\b/.test(after)){
        /* "Joshua 5 fell" style — still likely a chapter ref in ministry text; flag it */
      }
      var para=paraOf(start);
      if(!(paren&&ctx.book!==null&&ctx.book!==bj))
        ctx={book:bj,chapter:+g.bcc,para:para,source:m[0]};
      mentions.push({start:start,end:end,text:m[0],book:bj,chapter:+g.bcc,para:para});
      if(opts.chapterMentions){
        var br=addRef({start:start,end:end,text:m[0],book:bj,chapter:+g.bcc,
          verseStart:null,verseEnd:null,wholeChapter:true,parenthetical:paren,inferred:false,
          asWritten:m[0].replace(/\s+/g," ")});
        longFlag(br);
      }
    }
    else if(g.mention){
      var mp=m[0].match(new RegExp(BOOK_RE_SRC+"$","i"));
      if(!mp) continue;
      var bk=bookIndexOf(mp[0]); if(bk<0) continue;
      var p2=paraOf(start);
      var personRisk=PERSON_NAMES[bk]&&!/book of/i.test(m[0]);
      ctx={book:bk,chapter:null,para:p2,source:m[0]};
      mentions.push({start:start,end:end,text:m[0],book:bk,chapter:null,para:p2,
        flags:personRisk?[{type:"book",reason:"“"+m[0]+"” — book, or the person?"}]:[]});
    }
    else if(g.chapverse){
      var ch=numVal(g.cvc); if(!ch) continue;
      var p3=paraOf(start);
      if(g.cvv){
        if(ctx.book==null){
          addRef({start:start,end:end,text:m[0],book:null,chapter:ch,verseStart:+g.cvv,
            verseEnd:g.cve?+g.cve:+g.cvv,inferred:true,unresolved:true,parenthetical:paren,
            flags:[{type:"book",reason:"No book in context yet for “"+m[0]+"”."}]});
        }else{
          var r3=addRef({start:start,end:end,text:m[0],book:ctx.book,chapter:ch,
            verseStart:+g.cvv,verseEnd:g.cve?+g.cve:+g.cvv,inferred:true,parenthetical:paren,
            asWritten:BOOKS[ctx.book][1]+" "+ch+":"+g.cvv});
          contextAgeFlag(r3); longFlag(r3);
        }
        if(!paren||ctx.book!=null) { ctx.chapter=ch; ctx.para=p3; ctx.source=m[0]; }
      }else{
        if(ctx.book!=null){ ctx.chapter=ch; ctx.para=p3; ctx.source=m[0]; }
        mentions.push({start:start,end:end,text:m[0],book:ctx.book,chapter:ch,para:p3});
        if(opts.chapterMentions&&ctx.book!=null){
          var r4=addRef({start:start,end:end,text:m[0],book:ctx.book,chapter:ch,
            verseStart:null,verseEnd:null,wholeChapter:true,inferred:true,parenthetical:paren,
            asWritten:BOOKS[ctx.book][1]+" "+ch});
          longFlag(r4);
        }
      }
    }
    else if(g.bareverse){
      var p4=paraOf(start);
      if(ctx.book==null||ctx.chapter==null){
        addRef({start:start,end:end,text:m[0],book:ctx.book,chapter:ctx.chapter,
          verseStart:+g.bvv,verseEnd:g.bve?+g.bve:+g.bvv,inferred:true,unresolved:true,
          parenthetical:paren,
          flags:[{type:ctx.book==null?"book":"chapter",
            reason:ctx.book==null?"No book/chapter in context yet for “"+m[0]+"”."
              :"Book is "+BOOKS[ctx.book][0]+" but no chapter in context yet for “"+m[0]+"”."}]});
      }else{
        var r5=addRef({start:start,end:end,text:m[0],book:ctx.book,chapter:ctx.chapter,
          verseStart:+g.bvv,verseEnd:g.bve?+g.bve:+g.bvv,inferred:true,parenthetical:paren,
          half:g.bvh||g.bveh||null,
          asWritten:BOOKS[ctx.book][1]+" "+ctx.chapter+":"+g.bvv});
        if(g.bvh||g.bveh) r5.flags.push({type:"verse",reason:"Half-verse citation — whole verse will be shown."});
        contextAgeFlag(r5); longFlag(r5);
      }
    }
    else if(g.barecv){
      var bc=+(g.bcvc||g.bcvc2), bv=+(g.bcvv||g.bcvv2), be=g.bcve||g.bcve2;
      /* time-like 3:16 pm */
      if(/^\s*(am|pm)\b/i.test(text.slice(end,end+5))) continue;
      if(ctx.book==null){
        if(paren) addRef({start:start,end:end,text:m[0],book:null,chapter:bc,verseStart:bv,
          verseEnd:be?+be:bv,inferred:true,unresolved:true,parenthetical:true,
          flags:[{type:"book",reason:"No book in context yet for “"+m[0]+"”."}]});
        continue;
      }
      var r6=addRef({start:start,end:end,text:m[0],book:ctx.book,chapter:bc,
        verseStart:bv,verseEnd:be?+be:bv,inferred:true,parenthetical:paren,
        half:g.bcvh||g.bcvh2||null,
        asWritten:BOOKS[ctx.book][1]+" "+bc+":"+bv});
      contextAgeFlag(r6); longFlag(r6);
      /* bare C:V in current book sets chapter context (e.g. (5:13) then (v. 14)) */
      ctx.chapter=bc; ctx.para=r6.para; ctx.source=m[0];
    }
  }
  return {refs:refs,mentions:mentions};
}

/* ---------------- Document structure / outline ---------------- */
var MARKER_RE=/^(\s*)((?:[IVXLCDM]{1,6}|[A-Z]|\d{1,3}|[a-z])\.|\((?:\d{1,3}|[a-z]|[ivxlcdm]{1,6})\)|\((?:[IVXLCDM]{1,6}|[A-Z])\))\s+/;
function markerLevel(marker){
  var m=marker.replace(/[().]/g,"");
  if(/^\d+$/.test(m)) return marker[0]==="("?4:2;
  if(m==="I"&&marker[0]!=="(") return 0; /* Roman I. heading */
  if(/^[A-Z]$/.test(m)) return marker[0]==="("?5:1;
  if(/^[a-z]$/.test(m)) return marker[0]==="("?5:3;
  if(/^[IVXLCDM]+$/.test(m)) return 0;
  if(/^[ivxlcdm]+$/.test(m)) return 5;
  return 2;
}
function classifyLines(text){
  return text.split("\n").map(function(line){
    var mm=line.match(MARKER_RE);
    if(mm) return {text:line,kind:"point",level:markerLevel(mm[2]),marker:mm[2],
      indent:mm[1].length,content:line.slice(mm[0].length)};
    var t=line.trim();
    if(!t) return {text:line,kind:"blank",level:0};
    if(t.length<90&&t===t.toUpperCase()&&/[A-Z]/.test(t)&&!/^\d/.test(t))
      return {text:line,kind:"heading",level:0,content:t};
    if(t.length<80&&/^(Message|Chapter|Section|Part)\b/.test(t))
      return {text:line,kind:"heading",level:0,content:t};
    return {text:line,kind:"para",level:0,content:line};
  });
}
function outlinePaths(lines){
  var stack=[];
  return lines.map(function(l){
    if(l.kind!=="point") return null;
    stack.length=l.level;
    stack[l.level]=l.marker.replace(/[().]/g,"");
    var parts=stack.filter(Boolean);
    return {compact:parts.join(""),dotted:parts.join(".")};
  });
}
function cleanupExtracted(text){
  /* rejoin hyphenated line breaks: minis-\ntering -> ministering */
  text=text.replace(/([a-z])-\n([a-z])/g,"$1$2");
  /* **bold** artifacts -> keep markers for renderer; stray ** removed */
  text=text.replace(/\*\*([^*]+)\*\*/g,"**$1**").replace(/(^|\s)\*\*(\s|$)/g,"$1$2");
  text=text.replace(/[ \t]+\n/g,"\n").replace(/\n{3,}/g,"\n\n");
  return text.trim()+"\n";
}

/* ---------------- Extraction: DOCX / RTF / PDF ---------------- */
function inflate(bytes,format){
  var ds=new DecompressionStream(format||"deflate-raw");
  return new Response(new Blob([bytes]).stream().pipeThrough(ds)).arrayBuffer()
    .then(function(b){return new Uint8Array(b);});
}
function zipEntries(buf){
  var dv=new DataView(buf), entries={}, off=0;
  while(off+30<=buf.byteLength){
    if(dv.getUint32(off,true)!==0x04034b50) break;
    var method=dv.getUint16(off+8,true), csize=dv.getUint32(off+18,true);
    var nlen=dv.getUint16(off+26,true), elen=dv.getUint16(off+28,true);
    var name=new TextDecoder().decode(new Uint8Array(buf,off+30,nlen));
    var dataStart=off+30+nlen+elen;
    entries[name]={method:method,data:new Uint8Array(buf,dataStart,csize)};
    off=dataStart+csize;
  }
  return entries;
}
function extractDocx(buf){
  var entries=zipEntries(buf);
  var doc=entries["word/document.xml"];
  if(!doc) return Promise.reject(new Error("No word/document.xml in that .docx"));
  var get=function(e){ return e.method===8?inflate(e.data):Promise.resolve(e.data); };
  return get(doc).then(function(bytes){
    var xml=new TextDecoder().decode(bytes);
    var paras=xml.split(/<w:p[\s>]/).slice(1).map(function(p){
      var style=(p.match(/<w:pStyle w:val="([^"]+)"/)||[])[1]||"";
      var num=/<w:numPr>/.test(p), ilvl=+(p.match(/<w:ilvl w:val="(\d+)"/)||[])[1]||0;
      var runs=p.split(/<w:r[\s>]/).slice(1).map(function(r){
        var t=(r.match(/<w:t[^>]*>([^<]*)<\/w:t>/g)||[])
          .map(function(x){return x.replace(/<[^>]+>/g,"");}).join("");
        t=t.replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"');
        if(/<w:b\/>|<w:b\s/.test(r)&&t.trim()) t="**"+t+"**";
        if(/<w:i\/>|<w:i\s/.test(r)&&t.trim()) t="*"+t+"*";
        return t;
      }).join("");
      if(/^Heading|^Title/.test(style)&&runs.trim()) runs=runs.toUpperCase();
      if(num&&runs.trim()&&!/^(\s*)(\(?[IVX\dA-Za-z]+[.)])\s/.test(runs))
        runs="  ".repeat(ilvl)+["I.","A.","1.","a.","(1)","(a)"][Math.min(ilvl,5)]+" "+runs;
      return runs;
    });
    return cleanupExtracted(paras.join("\n\n"));
  });
}
function extractRtf(text){
  var out=text.replace(/\\par[d]?\b/g,"\n\n").replace(/\\line\b/g,"\n")
    .replace(/\\b\b\s?/g,"**").replace(/\\i\b\s?/g,"*")
    .replace(/\\'[0-9a-f]{2}/gi,function(h){return String.fromCharCode(parseInt(h.slice(2),16));})
    .replace(/\\u(-?\d+)\??/g,function(_,n){return String.fromCharCode(+n<0?+n+65536:+n);})
    .replace(/\{\\\*[^}]*\}/g,"").replace(/\\[a-z]+-?\d*\s?/gi,"").replace(/[{}]/g,"");
  return cleanupExtracted(out);
}
/* MD5 + RC4 for empty-password RC4 PDFs (standard handler R<=4) */
function md5(input){
  var S=[7,12,17,22,7,12,17,22,7,12,17,22,7,12,17,22,5,9,14,20,5,9,14,20,5,9,14,20,5,9,14,20,
    4,11,16,23,4,11,16,23,4,11,16,23,4,11,16,23,6,10,15,21,6,10,15,21,6,10,15,21,6,10,15,21];
  var K=[]; for(var i=0;i<64;i++)K[i]=Math.floor(Math.abs(Math.sin(i+1))*4294967296);
  var msg=Array.from(input), bitLen=input.length*8;
  msg.push(0x80); while(msg.length%64!==56)msg.push(0);
  for(i=0;i<8;i++)msg.push(Math.floor(bitLen/Math.pow(2,8*i))%256);
  var a0=0x67452301,b0=0xefcdab89,c0=0x98badcfe,d0=0x10325476;
  function rol(x,c){return (x<<c)|(x>>>(32-c));}
  for(var off=0;off<msg.length;off+=64){
    var M=[]; for(i=0;i<16;i++)M[i]=msg[off+i*4]|(msg[off+i*4+1]<<8)|(msg[off+i*4+2]<<16)|(msg[off+i*4+3]<<24);
    var A=a0,B=b0,C=c0,D=d0;
    for(i=0;i<64;i++){
      var F,g;
      if(i<16){F=(B&C)|(~B&D);g=i;}else if(i<32){F=(D&B)|(~D&C);g=(5*i+1)%16;}
      else if(i<48){F=B^C^D;g=(3*i+5)%16;}else{F=C^(B|~D);g=(7*i)%16;}
      F=(F+A+K[i]+M[g])|0; A=D;D=C;C=B; B=(B+rol(F,S[i]))|0;
    }
    a0=(a0+A)|0;b0=(b0+B)|0;c0=(c0+C)|0;d0=(d0+D)|0;
  }
  var out=new Uint8Array(16);
  [a0,b0,c0,d0].forEach(function(v,j){for(var i2=0;i2<4;i2++)out[j*4+i2]=(v>>(8*i2))&255;});
  return out;
}
function rc4(key,data){
  var S=[]; for(var i=0;i<256;i++)S[i]=i;
  var j=0; for(i=0;i<256;i++){j=(j+S[i]+key[i%key.length])&255;var t=S[i];S[i]=S[j];S[j]=t;}
  var out=new Uint8Array(data.length),a=0,b=0;
  for(i=0;i<data.length;i++){a=(a+1)&255;b=(b+S[a])&255;t=S[a];S[a]=S[b];S[b]=t;
    out[i]=data[i]^S[(S[a]+S[b])&255];}
  return out;
}
var PAD=new Uint8Array([0x28,0xbf,0x4e,0x5e,0x4e,0x75,0x8a,0x41,0x64,0x00,0x4e,0x56,0xff,0xfa,0x01,0x08,
0x2e,0x2e,0x00,0xb6,0xd0,0x68,0x3e,0x80,0x2f,0x0c,0xa9,0xfe,0x64,0x53,0x69,0x7a]);
function latin1(bytes){var out="";for(var i=0;i<bytes.length;i+=8192)
  out+=String.fromCharCode.apply(null,bytes.subarray(i,i+8192));return out;}
function pdfEncryptionKey(raw){
  var s=latin1(raw);
  var enc=s.match(/\/Encrypt\s+(\d+)\s+(\d+)\s+R/);
  var idm=s.match(/\/ID\s*\[\s*<([0-9A-Fa-f]+)>/);
  if(!enc) return null;
  var objRe=new RegExp("(?:^|[\\r\\n])"+enc[1]+"\\s+"+enc[2]+"\\s+obj([\\s\\S]*?)endobj");
  var body=(s.match(objRe)||[])[1]||s;
  function strVal(name){
    var hex=body.match(new RegExp("/"+name+"\\s*<([0-9A-Fa-f\\s]+)>"));
    if(hex){var h=hex[1].replace(/\s/g,"");var o=new Uint8Array(h.length/2);
      for(var i=0;i<o.length;i++)o[i]=parseInt(h.substr(i*2,2),16);return o;}
    var li=body.search(new RegExp("/"+name+"\\s*\\("));
    if(li>=0){
      var start=body.indexOf("(",li),bytes=[],depth=1;
      for(var j=start+1;j<body.length&&depth>0;j++){
        var c=body[j];
        if(c==="\\"){var n=body[++j];
          if(n>="0"&&n<="7"){var oct=n;
            while(oct.length<3&&body[j+1]>="0"&&body[j+1]<="7")oct+=body[++j];
            bytes.push(parseInt(oct,8)&255);}
          else bytes.push({n:10,r:13,t:9,b:8,f:12}[n]!==undefined?
            {n:10,r:13,t:9,b:8,f:12}[n]:n.charCodeAt(0)&255);
        }else if(c==="("){depth++;bytes.push(40);}
        else if(c===")"){depth--;if(depth>0)bytes.push(41);}
        else bytes.push(c.charCodeAt(0)&255);
      }
      return new Uint8Array(bytes);
    }
    return null;
  }
  var O=strVal("O"),U=strVal("U");
  var P=+(body.match(/\/P\s+(-?\d+)/)||[])[1];
  var R=+(body.match(/\/R\s+(\d+)/)||[])[1]||2;
  var lenBits=40;
  (body.match(/\/Length\s+(\d+)/g)||[]).forEach(function(x){
    var v=+x.match(/\d+/)[0];if(v>=40&&v>lenBits)lenBits=v;});
  if(!O||!idm) return {error:"encrypted"};
  var id=new Uint8Array(idm[1].length/2);
  for(var i=0;i<id.length;i++)id[i]=parseInt(idm[1].substr(i*2,2),16);
  var data=[]; PAD.forEach(function(b){data.push(b);});
  O.forEach(function(b){data.push(b);});
  for(i=0;i<4;i++)data.push((P>>(8*i))&255);
  id.forEach(function(b){data.push(b);});
  var digest=md5(new Uint8Array(data));
  var keyLen=R>=3?lenBits/8:5;
  if(R>=3) for(var k=0;k<50;k++) digest=md5(digest.slice(0,keyLen));
  var key=digest.slice(0,keyLen);
  /* verify empty user password */
  if(U){
    var ok=false;
    if(R===2){ var dec=rc4(key,U); ok=dec.every(function(b,ix){return b===PAD[ix];}); }
    else{
      var val=rc4(key,md5(new Uint8Array([].concat(Array.from(PAD),Array.from(id)))));
      for(var x=1;x<=19;x++){var kk=key.map(function(b){return b^x;});val=rc4(kk,val);}
      ok=val.every(function(b,ix){return b===U[ix];});
    }
    if(!ok) return {error:"password"};
  }
  return {key:key};
}
function decryptObj(key,objNum,gen,data){
  var kd=Array.from(key);
  kd.push(objNum&255,(objNum>>8)&255,(objNum>>16)&255,gen&255,(gen>>8)&255);
  return rc4(md5(new Uint8Array(kd)).slice(0,Math.min(key.length+5,16)),data);
}
function pdfUnescape(s){
  return s.replace(/\\([nrtbf()\\])/g,function(_,c){
    return {n:"\n",r:"\r",t:"\t",b:"\b",f:"\f","(":"(",")":")","\\":"\\"}[c];})
    .replace(/\\([0-7]{1,3})/g,function(_,o){return String.fromCharCode(parseInt(o,8));})
    .replace(/\\\n/g,"");
}
function extractPdf(buf){
  var raw=new Uint8Array(buf);
  var s=latin1(raw);
  var enc=pdfEncryptionKey(raw);
  if(enc&&enc.error==="password")
    return Promise.reject(new Error("This PDF needs a password to open."));
  var key=enc?enc.key:null;
  /* collect objects + object streams */
  var objects={};
  var re=/(\d+)\s+(\d+)\s+obj\b/g,m;
  while((m=re.exec(s))!==null){
    var end=s.indexOf("endobj",m.index);
    objects[m[1]]={gen:+m[2],body:s.slice(m.index,end),start:m.index};
  }
  function streamBytes(obj){
    var si=obj.body.indexOf("stream");
    if(si<0) return null;
    var start=obj.start+si+6;
    if(raw[start]===13)start++; if(raw[start]===10)start++;
    var ei=s.indexOf("endstream",start);
    var data=raw.slice(start,ei);
    while(data.length&&(data[data.length-1]===10||data[data.length-1]===13))data=data.slice(0,-1);
    return data;
  }
  function decodeStream(num,obj){
    var data=streamBytes(obj); if(!data) return Promise.resolve(null);
    if(key) data=decryptObj(key,+num,obj.gen,data);
    if(/FlateDecode/.test(obj.body))
      return inflate(data).catch(function(){return inflate(data,"deflate");}).catch(function(){return null;});
    return Promise.resolve(data);
  }
  var nums=Object.keys(objects);
  return Promise.all(nums.map(function(n){
    var o=objects[n];
    if(!/stream/.test(o.body)) return null;
    return decodeStream(n,o).then(function(data){return {n:n,o:o,data:data};});
  })).then(function(streams){
    /* expand object streams for font/ToUnicode dicts */
    var extraText="";
    streams.forEach(function(st){
      if(st&&st.data&&/\/ObjStm/.test(st.o.body))
        extraText+=latin1(st.data)+"\n";
    });
    /* ToUnicode maps: font object -> map */
    var toUni={};
    streams.forEach(function(st){
      if(!st||!st.data) return;
      var t=latin1(st.data);
      if(!/beginbfchar|beginbfrange/.test(t)) return;
      var map={};
      t.replace(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g,function(_,a,b){
        map[parseInt(a,16)]=String.fromCodePoint(parseInt(b.slice(-4),16));return _;});
      t.replace(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g,function(_,a,b,c){
        var lo=parseInt(a,16),hi=parseInt(b,16),base=parseInt(c.slice(-4),16);
        for(var i=lo;i<=hi&&i-lo<512;i++)map[i]=String.fromCodePoint(base+(i-lo));
        return _;});
      toUni[st.n]=map;
    });
    /* font resource name -> ToUnicode object (best effort, document-wide) */
    var fontUni={};
    var allDict=s+"\n"+extraText;
    allDict.replace(/\/(F\d+)\s+(\d+)\s+\d+\s+R/g,function(_,name,objNum){
      var fo=objects[objNum];
      var body=fo?fo.body:"";
      var tu=body.match(/\/ToUnicode\s+(\d+)\s+\d+\s+R/);
      if(tu&&toUni[tu[1]]) fontUni[name]=toUni[tu[1]];
      else if(Object.keys(toUni).length===1) fontUni[name]=toUni[Object.keys(toUni)[0]];
      return _;
    });
    var pages=[];
    streams.forEach(function(st){
      if(!st||!st.data) return;
      var t=latin1(st.data);
      if(!/\b(Tj|TJ|BT)\b/.test(t)) return;
      var lines=[],cur="",curFont=null,curSize=0,lastY=null;
      var tok=/\/(F\d+)\s+([\d.]+)\s+Tf|(-?[\d.]+)\s+(-?[\d.]+)\s+Td|1\s+0\s+0\s+1\s+(-?[\d.]+)\s+(-?[\d.]+)\s+Tm|\((?:\\.|[^()\\])*\)\s*Tj|<([0-9A-Fa-f\s]+)>\s*Tj|\[((?:[^\]]|\](?!\s*TJ))*)\]\s*TJ|T\*|'|"/g;
      var tm;
      function pushLine(){ if(cur.trim())lines.push({text:cur,size:curSize}); cur=""; }
      function decodeHex(hex){
        var clean=hex.replace(/\s/g,""),out="";
        var map=fontUni[curFont];
        if(map){
          for(var i=0;i+4<=clean.length;i+=4){
            var code=parseInt(clean.substr(i,4),16);
            out+=map[code]||"";
          }
          if(out) return out;
        }
        for(var j=0;j+2<=clean.length;j+=2)out+=String.fromCharCode(parseInt(clean.substr(j,2),16));
        return out;
      }
      while((tm=tok.exec(t))!==null){
        if(tm[1]){curFont=tm[1];curSize=+tm[2];}
        else if(tm[3]!==undefined){ if(Math.abs(+tm[4])>2)pushLine(); }
        else if(tm[5]!==undefined){ if(lastY!==null&&Math.abs(+tm[6]-lastY)>2)pushLine(); lastY=+tm[6]; }
        else if(tm[7]){ cur+=decodeHex(tm[7]); }
        else if(tm[8]){
          var inner=tm[8],parts=inner.match(/\((?:\\.|[^()\\])*\)|<[0-9A-Fa-f\s]+>|-?\d+(?:\.\d+)?/g)||[];
          parts.forEach(function(p){
            if(p[0]==="(")cur+=pdfUnescape(p.slice(1,-1));
            else if(p[0]==="<")cur+=decodeHex(p.slice(1,-1));
            else if(+p<-180)cur+=" ";
          });
        }
        else if(tm[0]==="T*"||tm[0]==="'"||tm[0]==='"'){ pushLine(); }
        else { var lit=tm[0].match(/^\(((?:\\.|[^()\\])*)\)\s*Tj$/); if(lit)cur+=pdfUnescape(lit[1]); }
      }
      pushLine();
      if(lines.length)pages.push(lines);
    });
    if(!pages.length){
      var err=new Error("No extractable text in that PDF — it is likely a scan, page photos, or vector outlines (print-to-PDF).");
      err.noText=true; throw err;
    }
    var out=pages.map(function(lines){
      var sizes=lines.map(function(l){return l.size;}).filter(Boolean).sort(function(a,b){return a-b;});
      var median=sizes[Math.floor(sizes.length/2)]||0;
      return lines.map(function(l){
        var t=l.text.replace(/\s+/g," ").trim();
        if(median&&l.size>median*1.25&&t.length<90) return "\n"+t.toUpperCase()+"\n";
        return t;
      }).join("\n");
    }).join("\n\n");
    /* merge wrapped lines: line not ending sentence/marker joins next lowercase */
    out=out.replace(/([a-z,;])\n([a-z(])/g,"$1 $2");
    return cleanupExtracted(out);
  });
}

/* ---------------- Samples ---------------- */
var MINISTRY_EXAMPLE=[
"How we need to learn from Moses' actions in Exodus 34:8-9! He saw that God was severe, and he could do nothing [409] but kneel and bow down to the ground. Moses did not reason with God. Instead, Moses worshipped.",
"",
"WORSHIPPING GOD AS THE CAPTAIN OF JEHOVAH'S ARMY",
"In the book of Joshua, God commissioned Joshua to lead the Israelites into the land of Canaan. What a weighty responsibility! Joshua was faced with this challenge.",
"",
"At this point, however, Joshua saw a vision of a great Man with a drawn sword. Joshua did not recognize the Man and asked, \"Are You for us or for our adversaries?\" (5:13). In His answer He first said, \"Neither\"; \"as the Captain of Jehovah's army have I now come\" (v. 14).",
"",
"WORSHIPPING GOD FOR OPENING THE WAY",
"In the book of Judges there is a section that relates to Gideon. In chapter seven Gideon had no assurance; he went to the camp of the Midianites and heard the dream of the barley loaf. When Gideon heard the account of the dream and its interpretation, he worshipped (vv. 13-15).",
"",
"WORSHIPPING GOD FOR THE GIFT OF A CHILD",
"In 1 Samuel 1 we truly touch the spirit of worship. Hannah begged the Lord for a child, and her request was granted. She brought him to the temple in Shiloh and said, \"Jehovah has granted me my request. Therefore I, for my part, have lent him to Jehovah\" (vv. 27-28)."
].join("\n");

var SAMPLE_TEXT=[
"THE OVERCOMING LIFE",
"",
"I. In Ephesians we see the mystery of Christ and the church",
"   A. In chapter 3 verse 5 it is revealed to His holy apostles and prophets",
"   B. Later in verse 8 Paul speaks of the unsearchable riches of Christ (John 3:16)",
"   C. Then verse 9 continues the thought of the economy of the mystery",
"",
"II. The seeking of the lover in S. S. 1:4b and 1:10b-11",
"   A. She is drawn to run after her Beloved",
"   B. Her cheeks are comely with plaits of ornaments",
"",
"III. A long passage to decide about: Romans 8:28-39",
"   A. All things work together for good to those who love God",
"",
"IV. The whole of Psalm 23 is a shepherd psalm"
].join("\n");

var api={BOOKS:BOOKS,detect:detect,refLabel:refLabel,verseCount:verseCount,
  classifyLines:classifyLines,outlinePaths:outlinePaths,cleanupExtracted:cleanupExtracted,
  extractDocx:extractDocx,extractRtf:extractRtf,extractPdf:extractPdf,
  bookIndexOf:bookIndexOf,MINISTRY_EXAMPLE:MINISTRY_EXAMPLE,SAMPLE_TEXT:SAMPLE_TEXT,
  _md5:md5,_rc4:rc4,_pdfKey:pdfEncryptionKey};
if(typeof module!=="undefined"&&module.exports) module.exports=api;
global.VerseInserter=api;
})(typeof window!=="undefined"?window:globalThis);
