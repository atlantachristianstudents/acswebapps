/* Verse Inserter — book table, reference detector with running
   book/chapter context, document structure/outline, samples.
   Document extraction (DOCX/RTF/PDF) lives in extraction.js, which
   augments this API. Plain vanilla JS, no dependencies.
   Also loadable in Node for tests. */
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
var CHAPTERS=[50,40,27,36,34,24,21,4,31,24,22,25,29,36,10,13,10,42,150,31,12,8,66,52,5,48,12,14,3,9,1,4,7,3,3,3,2,14,4,28,16,24,21,28,16,16,16,6,6,4,4,5,3,6,4,3,1,13,5,5,3,5,1,1,1,22];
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
var FULL_RE_SRC = "(?:" + BOOKS.map(function(b){
  var n=b[0].replace(/^(1|2|3) /,"(?:$1|First|Second|Third) ");
  return n.replace(/ /g,"\\s+");
}).join("|") + ")";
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

function refLabel(book,chapter,v1,v2,style,asWritten,partStart,partEnd,endChapter){
  if(style==="aswritten"&&asWritten) return asWritten;
  var name = style==="abbr" ? BOOKS[book][1] : BOOKS[book][0];
  if(v1==null) return name+" "+chapter;
  var s=name+" "+chapter+":"+v1+(partStart||"");
  if(endChapter&&endChapter!==chapter) s+="-"+endChapter+":"+v2+(partEnd||"");
  else if(v2&&v2!==v1) s+="-"+v2+(partEnd||"");
  else if(partEnd&&partEnd!==partStart) s+="-"+v2+partEnd;
  return s;
}
function verseCount(r){
  if(r.wholeChapter) return r.chapterVerseCount||999;
  if(r.verseStart==null) return 999;
  if(r.endChapter&&r.endChapter!==r.chapter) return r.endChapter<r.chapter?0:Infinity;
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
  var paraObjs=splitParagraphs(text);
  var paraStarts=paraObjs.map(function(p){return p.start;});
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
    if(n>thr) r.flags.push({type:"long",reason:(r.wholeChapter?"Whole chapter":n===Infinity?"Passage across chapters":"Passage of "+n+" verses")+" is long — show all or none?"});
  }
  function contextAgeFlag(r){
    if(r.inferred&&ctx.para>=0&&r.para-ctx.para>=3)
      r.flags.push({type:"context",reason:"Book/chapter context was set "+(r.para-ctx.para)+" paragraphs earlier ("+(ctx.source||"")+") — still right, or reset here?"});
  }



  /* ---- Document priors for bare refs (thematic book inference) ---- */
  var paras=paraObjs.map(function(p){return p.text;});
  var paraLevel=paras.map(function(t){
    var mm=t.match(/^([ ]*)([IVX]{1,6}|[A-Z]|\d{1,3}|[a-z])\.\s/);
    if(!mm) return -1;
    return mm[1].length>=3?Math.min(3,Math.round(mm[1].length/3)):markerLevel(mm[2]+".");
  });
  var scripturePara=-1;
  paras.forEach(function(t,i){ if(/Scripture Reading/i.test(t)) scripturePara=i; });
  var explicitByPara=paras.map(function(t){
    var out=[], mm, re2=new RegExp("\\b"+BOOK_RE_SRC+"\\.?\\s+(\\d{1,3}):(\\d{1,3})","gi");
    while((mm=re2.exec(t))!==null){
      var bp=mm[0].match(new RegExp("^"+BOOK_RE_SRC+"\\.?","i"));
      var bi=bp?bookIndexOf(bp[0]):-1;
      if(bi>=0) out.push({book:bi,chapter:+mm[1]});
    }
    return out;
  });
  var msgCounts={}, scriptureBooks=[];
  explicitByPara.forEach(function(list,i){
    list.forEach(function(e){
      msgCounts[e.book]=(msgCounts[e.book]||0)+1;
      if(i===scripturePara&&scriptureBooks.indexOf(e.book)<0) scriptureBooks.push(e.book);
    });
  });
  function sectionRange(para){
    var start=0,end=paras.length;
    for(var i=para;i>=0;i--){ if(paraLevel[i]===0){start=i;break;} }
    for(var j=para+1;j<paras.length;j++){ if(paraLevel[j]===0){end=j;break;} }
    return [start,end];
  }
  function parentPara(para){
    var lvl=paraLevel[para]; if(lvl<=0) return -1;
    for(var i=para-1;i>=0;i--){ if(paraLevel[i]>=0&&paraLevel[i]<lvl) return i; }
    return -1;
  }
  function resolveBare(chapter, para, wantChapter){
    var scores={}, hints={};
    var invalid={};
    function add(book,score,hint){
      if(book==null||book<0) return;
      if(chapter!=null&&CHAPTERS[book]&&chapter>CHAPTERS[book]){invalid[book]=1;return;}
      if(!(book in scores)||score>scores[book]) scores[book]=score;
      else scores[book]+=score*0.35;
      if(hint!=null&&!(book in hints)) hints[book]=hint;
    }
    if(ctx.book!=null){
      var age=para-ctx.para;
      var cs=age<=1?3.0:age===2?2.2:1.2;
      if(age===0&&ctx.source&&ctx.source.indexOf('mention:')===0) cs=12;
      if(ctx.para===scripturePara&&para>scripturePara+1) cs=0.6;
      add(ctx.book,cs,ctx.chapter);
    }
    if(scriptureBooks.length){ add(scriptureBooks[0],3.0,null);
      scriptureBooks.slice(1).forEach(function(b){add(b,0.7,null);}); }
    Object.keys(msgCounts).forEach(function(b){
      var c=msgCounts[b]; if(c>=8) add(+b,Math.min(2.6,c/12),null);
    });
    var sr=sectionRange(para), secCounts={}, secChapter={};
    for(var i=sr[0];i<sr[1];i++){ if(i===para) continue;
      explicitByPara[i].forEach(function(e){
        secCounts[e.book]=(secCounts[e.book]||0)+1; secChapter[e.book]=e.chapter;
      });
    }
    Object.keys(secCounts).forEach(function(b){
      if(secCounts[b]>=2) add(+b,Math.min(3.6,secCounts[b]*0.6),secChapter[b]);
    });
    var pp=parentPara(para), guard=0;
    while(pp>=0&&guard++<4){
      var pc={};
      explicitByPara[pp].forEach(function(e){ pc[e.book]=(pc[e.book]||0)+1;
        add(e.book,guard===1?3.2:1.6,e.chapter); });
      pp=parentPara(pp);
    }
    var best=null,bestScore=-1e9;
    Object.keys(scores).forEach(function(b){
      if(invalid[b]) return;
      var sc=scores[b]+( +b===ctx.book?0.15:0);
      if(sc>bestScore){bestScore=sc;best=+b;}
    });
    if(best==null||bestScore<=-50) return null;
    return {book:best,chapter:wantChapter?(hints[best]!=null?hints[best]:ctx.chapter):chapter,
      score:bestScore,ctxScore:(ctx.book!=null&&scores[ctx.book]!=null?scores[ctx.book]:-99),
      ctxInvalid:(ctx.book!=null&&chapter!=null&&CHAPTERS[ctx.book]&&chapter>CHAPTERS[ctx.book])};
  }

  /* Continuations after any ref: ", 18" / "; 5:3" / ", 9-10" same book.
     Must not swallow a numbered book ("; 1 Pet. 1:2" is a new full ref):
     a bare continuation number is followed by , ; . ) ] or : (not :digit)
     or a range. Chapter updates carry to later comma verses. */
  function addContinuations(book, chapter, end, paren){
    var contRe=/^([,;]\s*)(\d{1,3})(?::(\d{1,3}))?([a-d])?(?:\s*[-–—]\s*(\d{1,3})([a-d])?)?(?=$|\s*[,;.)\]]|\s*:(?!\d)|\s+[-–—]|\n)/;
    var guard=0, cm, tail=text.slice(end,end+24), contCount=0;
    while((cm=tail.match(contRe))&&guard++<12){
      var cs=end+cm[1].length, ce=end+cm[0].length;
      if(cm[3]) chapter=+cm[2];
      var vs=cm[3]?+cm[3]:+cm[2];
      var cr=addRef({start:cs,end:ce,text:cm[0].trim(),book:book,
        chapter:chapter,verseStart:vs,verseEnd:cm[5]?+cm[5]:vs,
        half:cm[4]||cm[6]||null,partStart:cm[4]||null,partEnd:cm[6]||null,
        inferred:true,parenthetical:paren,
        asWritten:BOOKS[book][1]+" "+chapter+":"+vs+(cm[4]||"")+(cm[5]?"-"+cm[5]+(cm[6]||""):"")});
      longFlag(cr); contCount++;
      end=ce; tail=text.slice(end,end+24);
    }
    if(contCount>0){ ctx.book=book; ctx.chapter=chapter; ctx.para=paraOf(end); }
    return end;
  }
  /* Outline-level context: bare refs in an A. point inherit the book
     context as of the end of its Roman point, not whatever a sibling
     A. point cited last (e.g. Message Two: Rom. throughout, sibling
     cites Psa.). Deeper levels keep sibling context (I.B.4 "v. 2"
     inherits S.S. from I.B.3). */
  var prevLevel=-1, parentCtx={}, scanPos=0;
  function outlineTransitions(upto){
    var seg=text.slice(scanPos,upto), mm;
    var mre=/\n([ ]*)([IVX]{1,6}|[A-Z]|\d{1,3}|[a-z])\.\s/g;
    while((mm=mre.exec(seg))!==null){
      var lvl=mm[1].length>=3?Math.min(3,Math.round(mm[1].length/3)):markerLevel(mm[2]+".");
      if(lvl>prevLevel){ parentCtx[lvl]={book:ctx.book,chapter:ctx.chapter,para:ctx.para,source:ctx.source}; }
      else if(lvl===1&&parentCtx[lvl]){ ctx.book=parentCtx[lvl].book; }
      prevLevel=lvl;
    }
    scanPos=upto;
  }

  /* Master scanning regex. Order matters. */
  var re=new RegExp([
    /* 1 full ref Book C:V[-V| -C:V][a-d] with optional continuation handled later */
    "(?<full>\\b"+BOOK_RE_SRC+"\\.?\\s+(?<fc>\\d{1,3}):(?<fv>\\d{1,3})(?<fh>[a-d])?(?:\\s*[-–—]\\s*(?:(?<fec>\\d{1,3}):)?(?<fev>\\d{1,3})(?<feh>[a-d])?)?)",
    /* 2 book + chapter only: Book C (not followed by : or digit) */
    "(?<bookchap>\\b"+BOOK_RE_SRC+"\\.?\\s+(?<bcc>\\d{1,3})(?!\\s*:\\d|\\d))",
    /* 3 book of X / in X mention */
    "(?<mention>\\b(?:[Bb]ook of|[Ii]n the book of)\\s+"+BOOK_RE_SRC+"\\b|\\b[Ii]n\\s+"+BOOK_RE_SRC+"\\b(?=\\s+(?:we|there|chapter)\\b)|\\b"+FULL_RE_SRC+"\\s+(?:reveals|shows|says|tells|records|speaks)\\b|\\b(?:[Ii]n|[Oo]f|[Ff]rom)\\s+"+FULL_RE_SRC+"\\b(?=\\s*(?:,|\\.|\\bis\\b|\\bwe\\b|\\bthere\\b))|\\b"+FULL_RE_SRC+"\\s+chapter\\b)",
    /* 4 chapter N verse M / chapter N */
    "(?<chapverse>\\b[Cc]hapter\\s+(?<cvc>"+NUM_SRC+")(?:\\s*,?\\s*(?:verse|verses|v\\.|vv\\.)\\s*(?<cvv>\\d{1,3})(?:\\s*[-–—]\\s*(?<cve>\\d{1,3}))?)?)",
    /* 5 bare verse(s) N[-M], v. N, vv. N-M */
    "(?<bareverse>\\b(?:[Vv]erses?\\s+|vv?\\.\\s*)(?<bvv>\\d{1,3})(?<bvh>[a-d])?(?:\\s*[-–—]\\s*(?<bve>\\d{1,3})(?<bveh>[a-d])?|\\s+and\\s+(?<bve2>\\d{1,3}))?)",
    /* 6 bare C:V[-V] (parenthetical or standalone) */
    "(?<barecv>\\(\\s*(?<bcvc>\\d{1,3}):(?<bcvv>\\d{1,3})(?<bcvh>[a-d])?(?:\\s*[-–—]\\s*(?<bcve>\\d{1,3}))?\\s*\\)|(?<![\\d:])(?<bcvc2>\\d{1,3}):(?<bcvv2>\\d{1,3})(?<bcvh2>[a-d])?(?:\\s*[-–—]\\s*(?<bcve2>\\d{1,3}))?(?!\\d|:\\d))"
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
    outlineTransitions(start);
    var paren=inParens(start);

    if(g.full){
      var bookPart=m[0].match(new RegExp("^"+BOOK_RE_SRC+"\\.?","i"))[0];
      var bi=bookIndexOf(bookPart);
      if(bi<0) continue;
      /* ambiguous short forms need the C:V we already have — ok */
      var r=addRef({start:start,end:end,text:m[0],book:bi,chapter:+g.fc,
        verseStart:+g.fv,verseEnd:g.fev?+g.fev:+g.fv,endChapter:g.fec?+g.fec:null,
        half:g.fh||g.feh||null,partStart:g.fh||null,partEnd:g.feh||null,
        parenthetical:paren,inferred:false,
        asWritten:m[0].replace(/\s+/g," ")});
      if(g.fh||g.feh) r.flags.push({type:"part",reason:"Partial-verse citation ("+m[0]+") — confirm which portion of the verse it points to."});
      if(r.endChapter&&r.endChapter!==r.chapter) r.flags.push({type:"verse",reason:"Range crosses chapters."});
      longFlag(r);
      var isCf=/cf\.\s*$/.test(text.slice(Math.max(0,start-6),start));
      if(isCf) r.flags.push({type:"cf",reason:"“cf.” reference — compare; may not need verse text inserted."});
      if(!isCf&&!(paren&&ctx.book!==null&&ctx.book!==bi)){
        ctx={book:bi,chapter:r.chapter,para:r.para,source:m[0]};
      }
      end=addContinuations(bi,r.chapter,end,paren); re.lastIndex=end;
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
      if(/^\s*:(?!\d)/.test(text.slice(end,end+4))&&!SINGLE_CHAPTER[bj]){
        var wr=addRef({start:start,end:end+1,text:m[0]+":",book:bj,chapter:+g.bcc,
          verseStart:null,verseEnd:null,wholeChapter:true,parenthetical:paren,inferred:false,
          asWritten:m[0].replace(/\s+/g," ")});
        longFlag(wr);
        ctx={book:bj,chapter:+g.bcc,para:para,source:m[0]};
        re.lastIndex=end+1; continue;
      }
      if(SINGLE_CHAPTER[bj]){
        /* "2 John 9" / "Jude 3": number is the verse, chapter is 1 */
        var sr=addRef({start:start,end:end,text:m[0],book:bj,chapter:1,
          verseStart:+g.bcc,verseEnd:+g.bcc,inferred:false,parenthetical:paren,
          asWritten:BOOKS[bj][1]+" "+g.bcc});
        ctx={book:bj,chapter:1,para:para,source:m[0]};
        continue;
      }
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
      var mp=m[0].match(new RegExp(FULL_RE_SRC+"|"+BOOK_RE_SRC,"i"));
      if(!mp) continue;
      var bk=bookIndexOf(mp[0]); if(bk<0) continue;
      var p2=paraOf(start);
      var personRisk=PERSON_NAMES[bk]&&!/book of/i.test(m[0]);
      ctx={book:bk,chapter:((ctx.para===p2||ctx.book===bk)?ctx.chapter:null),para:p2,source:'mention:'+m[0]};
      mentions.push({start:start,end:end,text:m[0],book:bk,chapter:null,para:p2,
        flags:personRisk?[{type:"book",reason:"“"+m[0]+"” — book, or the person?"}]:[]});
    }
    else if(g.chapverse){
      var ch=numVal(g.cvc); if(!ch) continue;
      var p3=paraOf(start);
      if(g.cvv){
        var rc=resolveBare(ch,p3,false);
        if(rc&&(ctx.book==null||(rc.book!==ctx.book&&(rc.ctxInvalid||rc.score>=rc.ctxScore+0.8))))
          ctx={book:rc.book,chapter:ch,para:p3,source:"thematic context"};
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
      var rv=resolveBare(ctx.chapter,p4,true);
      if(rv&&ctx.book!=null&&rv.book!==ctx.book&&rv.score>=rv.ctxScore+0.8){
        ctx={book:rv.book,chapter:rv.chapter,para:p4,source:"thematic context"};
      } else if(rv&&ctx.book==null&&rv.chapter!=null){
        ctx={book:rv.book,chapter:rv.chapter,para:p4,source:"thematic context"};
      }
      if(ctx.book==null||ctx.chapter==null){
        addRef({start:start,end:end,text:m[0],book:ctx.book,chapter:ctx.chapter,
          verseStart:+g.bvv,verseEnd:(g.bve||g.bve2)?+(g.bve||g.bve2):+g.bvv,inferred:true,unresolved:true,
          parenthetical:paren,
          flags:[{type:ctx.book==null?"book":"chapter",
            reason:ctx.book==null?"No book/chapter in context yet for “"+m[0]+"”."
              :"Book is "+BOOKS[ctx.book][0]+" but no chapter in context yet for “"+m[0]+"”."}]});
      }else{
        var r5=addRef({start:start,end:end,text:m[0],book:ctx.book,chapter:ctx.chapter,
          verseStart:+g.bvv,verseEnd:(g.bve||g.bve2)?+(g.bve||g.bve2):+g.bvv,inferred:true,parenthetical:paren,
          half:g.bvh||g.bveh||null,partStart:g.bvh||null,partEnd:g.bveh||null,
          asWritten:BOOKS[ctx.book][1]+" "+ctx.chapter+":"+g.bvv+(g.bvh||"")+
            ((g.bve||g.bve2)?"-"+(g.bve||g.bve2)+(g.bveh||""):"")});
        if(g.bvh||g.bveh) r5.flags.push({type:"part",reason:"Partial-verse citation — confirm which portion of the verse it points to."});
        contextAgeFlag(r5); longFlag(r5);
        end=addContinuations(ctx.book,ctx.chapter,end,paren); re.lastIndex=end;
      }
    }
    else if(g.barecv){
      var bc=+(g.bcvc||g.bcvc2), bv=+(g.bcvv||g.bcvv2), be=g.bcve||g.bcve2;
      /* time-like 3:16 pm */
      if(/^\s*(am|pm)\b/i.test(text.slice(end,end+5))) continue;
      var listChapters=[bc], lm, listTail=text.slice(end,end+80);
      var listRe=/^\s*[,;]\s*(\d{1,3}):\d{1,3}(?:\s*[-–—]\s*\d{1,3})?/;
      while((lm=listTail.match(listRe))!==null){ listChapters.push(+lm[1]); listTail=listTail.slice(lm[0].length); }
      var resolved=resolveBare(Math.max.apply(null,listChapters),paraOf(start),false);
      if(resolved&&(ctx.book==null||(resolved.book!==ctx.book&&(resolved.ctxInvalid||
          resolved.score>=resolved.ctxScore+0.8)))){
        ctx={book:resolved.book,chapter:bc,para:paraOf(start),source:"thematic context"};
      }
      if(ctx.book==null){
        if(paren) addRef({start:start,end:end,text:m[0],book:null,chapter:bc,verseStart:bv,
          verseEnd:be?+be:bv,inferred:true,unresolved:true,parenthetical:true,
          flags:[{type:"book",reason:"No book in context yet for “"+m[0]+"”."}]});
        continue;
      }
      var r6=addRef({start:start,end:end,text:m[0],book:ctx.book,chapter:bc,
        verseStart:bv,verseEnd:be?+be:bv,inferred:true,parenthetical:paren,
        half:g.bcvh||g.bcvh2||null,partStart:g.bcvh||g.bcvh2||null,partEnd:null,
        asWritten:BOOKS[ctx.book][1]+" "+bc+":"+bv+(g.bcvh||g.bcvh2||"")+
          (be?"-"+be:"")});
      if(g.bcvh||g.bcvh2) r6.flags.push({type:"part",reason:"Partial-verse citation — confirm which portion of the verse it points to."});
      contextAgeFlag(r6); longFlag(r6);
      /* bare C:V in current book sets chapter context (e.g. (5:13) then (v. 14)) */
      ctx.chapter=bc; ctx.para=r6.para; ctx.source=m[0];
      end=addContinuations(ctx.book,bc,end,paren); re.lastIndex=end;
    }
  }
  /* Quoted-verse suppression + same-para dedupe: when the point already
     quotes the verse in full ("...verse text..."—Ref.) LSM does not
     insert it again; likewise "Ref says, \u201c...\u201d". Continuations
     after the quoted ref are kept. */
  if(opts.suppressQuoted!==false){
    var paraText={}, paraStartPos={};
    paras.forEach(function(t,i){ paraText[i]=t; });
    var starts=paraStarts;
    refs=refs.filter(function(r){
      var ps=starts[r.para]||0;
      var before=text.slice(ps,r.start), after=text.slice(r.end,starts[r.para+1]||text.length);
      var suppress=false;
      var qm=before.match(/\u201c([^\u201d]{20,})\u201d\s*[-–—]\s*$/);
      var startsQuote=/^\s*(?:[IVX]+|[A-Z]|\d+|[a-z])\.\s*\u201c/.test(before)||/^\s*\u201c/.test(before);
      if(qm&&(/^[A-Z]/.test(qm[1].trim())||qm[1].length>80)&&
         (qm[1].length>before.trim().length*0.5||startsQuote)&&
         /^\s*(\.|\(lit\.\)\.|;\s*cf\.|;\s*\d|:)/.test(after)&&
         !(/^\s*:/.test(after)&&!startsQuote)) suppress=true;
      if(qm&&startsQuote&&qm[1].length<35&&/^\s*(\.|;\s*cf\.)/.test(after)) suppress=true;
      var im=after.match(/^\s*(?:says|reveals|shows)?\s*[:,]?\s*\u201c([^\u201d]{60,})\u201d\s*[:.]?\s*$/);
      if(im) suppress=true;
      if(/^\s*says\b[^\u201c]{0,90}:\s*\u201c[^\u201d]{40,}\u201d\s*[:.]?\s*$/.test(after)) suppress=true;
      if(suppress) mentions.push({start:r.start,end:r.end,text:r.text,book:r.book,
        chapter:r.chapter,para:r.para,flags:[{type:"quoted",
        reason:"Verse already quoted in the point — not inserted again."}]});
      return !suppress;
    });
  }
  var seen={};
  refs=refs.filter(function(r){
    if(r.book==null||r.verseStart==null) return true;
    var k=r.para+"|"+r.book+"|"+r.chapter+"|"+r.verseStart+"|"+r.verseEnd+"|"+(r.endChapter||r.chapter)+"|"+(r.partStart||"")+"|"+(r.partEnd||"");
    var bareStyle=/^(verses?|vv?\.)/i.test(r.text.trim());
    if(seen[k]&&(bareStyle||seen[k]==="bare")) return false;
    if(!seen[k]) seen[k]=bareStyle?"bare":"full";
    return true;
  });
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
/* Split into paragraphs keeping offsets. Blank lines separate prose
   paragraphs; in an outline each point line (and the Scripture Reading
   line) also starts a new paragraph, so pasted/uploaded outlines whose
   points are separated by single newlines still place verses below each
   point instead of collecting them after the whole document. Wrapped
   continuation lines stay with their point; single-newline prose lines
   stay one paragraph. */
function splitParagraphs(text){
  var out=[],cur=null,offset=0;
  text.split("\n").forEach(function(line){
    var start=offset;offset+=line.length+1;
    if(!line.trim()){cur=null;return;}
    if(cur&&(MARKER_RE.test(line)||/^\s*Scripture Reading\b/i.test(line)))
      cur=null;
    if(!cur){cur={text:line,start:start,end:start+line.length};out.push(cur);}
    else{cur.text+="\n"+line;cur.end=start+line.length;}
  });
  return out.length?out:[{text:"",start:0,end:0}];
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
  classifyLines:classifyLines,outlinePaths:outlinePaths,splitParagraphs:splitParagraphs,
  cleanupExtracted:cleanupExtracted,
  bookIndexOf:bookIndexOf,MINISTRY_EXAMPLE:MINISTRY_EXAMPLE,SAMPLE_TEXT:SAMPLE_TEXT};
if(typeof module!=="undefined"&&module.exports) module.exports=api;
global.VerseInserter=api;
})(typeof window!=="undefined"?window:globalThis);
