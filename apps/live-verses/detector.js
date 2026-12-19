/* Live Verses detector — adapted from Verse Inserter: book table, reference detector with running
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

function refLabel(book,chapter,v1,v2,style,asWritten,partStart,partEnd){
  if(style==="aswritten"&&asWritten) return asWritten;
  var name = style==="abbr" ? BOOKS[book][1] : BOOKS[book][0];
  if(v1==null) return name+" "+chapter;
  var s=name+" "+chapter+":"+v1+(partStart||"");
  if(v2&&v2!==v1) s+="-"+v2+(partEnd||"");
  else if(partEnd&&partEnd!==partStart) s+="-"+v2+partEnd;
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
    /* 1 full ref Book C:V[-V| -C:V][a-d] with optional continuation handled later */
    "(?<full>\\b"+BOOK_RE_SRC+"\\.?\\s+(?<fc>\\d{1,3}):(?<fv>\\d{1,3})(?<fh>[a-d])?(?:\\s*[-–—]\\s*(?:(?<fec>\\d{1,3}):)?(?<fev>\\d{1,3})(?<feh>[a-d])?)?)",
    /* 2 book + chapter only: Book C (not followed by : or digit) */
    "(?<bookchap>\\b"+BOOK_RE_SRC+"\\.?\\s+(?<bcc>\\d{1,3})(?!\\s*[:\\d]))",
    /* 3 book of X / in X mention */
    "(?<mention>\\b(?:[Bb]ook of|[Ii]n the book of)\\s+"+BOOK_RE_SRC+"\\b|\\b[Ii]n\\s+"+BOOK_RE_SRC+"\\b(?=\\s+(?:we|there|chapter)\\b))",
    /* 4 chapter N verse M / chapter N */
    "(?<chapverse>\\b[Cc]hapter\\s+(?<cvc>"+NUM_SRC+")(?:\\s*,?\\s*(?:verse|verses|v\\.|vv\\.)\\s*(?<cvv>\\d{1,3})(?:\\s*[-–—]\\s*(?<cve>\\d{1,3}))?)?)",
    /* 5 bare verse(s) N[-M], v. N, vv. N-M */
    "(?<bareverse>\\b(?:[Vv]erses?\\s+|vv?\\.\\s*)(?<bvv>\\d{1,3})(?<bvh>[a-d])?(?:\\s*[-–—]\\s*(?<bve>\\d{1,3})(?<bveh>[a-d])?)?)",
    /* 6 bare C:V[-V] (parenthetical or standalone) */
    "(?<barecv>\\(\\s*(?<bcvc>\\d{1,3}):(?<bcvv>\\d{1,3})(?<bcvh>[a-d])?(?:\\s*[-–—]\\s*(?<bcve>\\d{1,3}))?\\s*\\)|(?<![\\d:])(?<bcvc2>\\d{1,3}):(?<bcvv2>\\d{1,3})(?<bcvh2>[a-d])?(?:\\s*[-–—]\\s*(?<bcve2>\\d{1,3}))?(?![\\d:]))"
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
        half:g.fh||g.feh||null,partStart:g.fh||null,partEnd:g.feh||null,
        parenthetical:paren,inferred:false,
        asWritten:m[0].replace(/\s+/g," ")});
      if(g.fh||g.feh) r.flags.push({type:"part",reason:"Partial-verse citation ("+m[0]+") — confirm which portion of the verse it points to."});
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
      if(/^\s+(items|openings|people|men|women|years|times|things)\b/i.test(after)) continue;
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
          half:g.bvh||g.bveh||null,partStart:g.bvh||null,partEnd:g.bveh||null,
          asWritten:BOOKS[ctx.book][1]+" "+ctx.chapter+":"+g.bvv+(g.bvh||"")+
            (g.bve?"-"+g.bve+(g.bveh||""):"")});
        if(g.bvh||g.bveh) r5.flags.push({type:"part",reason:"Partial-verse citation — confirm which portion of the verse it points to."});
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
        half:g.bcvh||g.bcvh2||null,partStart:g.bcvh||g.bcvh2||null,partEnd:null,
        asWritten:BOOKS[ctx.book][1]+" "+bc+":"+bv+(g.bcvh||g.bcvh2||"")+
          (be?"-"+be:"")});
      if(g.bcvh||g.bcvh2) r6.flags.push({type:"part",reason:"Partial-verse citation — confirm which portion of the verse it points to."});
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

/* ---------------- Spoken-reference normalization (Live Verses) ----------------
   Speech recognition returns "John chapter three verse sixteen" or
   "Romans eight twenty eight". Rewrite those into written form
   ("John 3:16", "Romans 8:28") so detect() above can find them,
   keeping running book/chapter context across segments. */
var SP_ONES={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,
eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,
eighteen:18,nineteen:19};
var SP_TENS={twenty:20,thirty:30,forty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90};
var SP_NUM_SRC="(?:(?:one\\s+)?hundred(?:\\s+and)?(?:\\s+(?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?:[\\s-](?:one|two|three|four|five|six|seven|eight|nine))?|\\s+(?:eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|ten|one|two|three|four|five|six|seven|eight|nine))?|(?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?:[\\s-](?:one|two|three|four|five|six|seven|eight|nine))?|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|ten|one|two|three|four|five|six|seven|eight|nine|\\d{1,3})";
function spokenNumVal(s){
  s=String(s).toLowerCase().replace(/-/g," ").replace(/\s+/g," ").trim();
  if(/^\d+$/.test(s))return parseInt(s,10);
  var parts=s.split(" "),total=0,cur=0;
  for(var i=0;i<parts.length;i++){var w=parts[i];
    if(w==="and")continue;
    else if(w==="hundred")cur=(cur||1)*100;
    else if(SP_TENS[w])cur+=SP_TENS[w];
    else if(SP_ONES[w])cur+=SP_ONES[w];
    else return null;}
  total+=cur;return total>0?total:null;
}
var SP_BOOK_SRC="(?:first|second|third|1st|2nd|3rd|[123])\\s+(?:corinthians|thessalonians|timothy|peter|john|samuel|kings|chronicles)|song\\s+of\\s+(?:solomon|songs)|"+BOOK_RE_SRC;
var CHAPTER_COUNTS=[50,40,27,36,34,24,21,4,31,24,22,25,29,36,10,13,10,42,150,31,12,8,66,52,5,48,12,14,3,9,1,4,7,3,3,2,14,4,28,16,24,21,28,16,16,13,6,6,4,4,5,3,6,4,3,1,13,5,5,3,5,1,1,1,22];
function plausibleRef(bi,c,v){
  if(bi<0||!c||!v)return false;
  if(c>CHAPTER_COUNTS[bi])return false;
  var maxVerse=(bi===18&&c===119)?176:90;
  return v>=1&&v<=maxVerse;
}
/* Speech often runs chapter+verse into one number: "Luke 1735" = 17:35,
   "John 316" = 3:16, "Romans 828" = 8:28. Split only when plausible for
   that book; year-like 19xx/20xx runs are left alone ("John 2026"). */
function splitRunTogether(bi,digits){
  if(/^(19|20)\d\d$/.test(digits))return null;
  var tries=[];
  if(digits.length===4)tries=[[digits.slice(0,2),digits.slice(2)]];
  else if(digits.length===3)tries=[[digits.slice(0,1),digits.slice(1)],[digits.slice(0,2),digits.slice(2)]];
  else return null;
  for(var i=0;i<tries.length;i++){
    var c=parseInt(tries[i][0],10),v=parseInt(tries[i][1],10);
    if(String(v)!==String(parseInt(tries[i][1],10)))continue;
    if(plausibleRef(bi,c,v))return {chapter:c,verse:v};
  }
  return null;
}
var PAUSE_MARK="\u2016"; /* ‖ inserted by app between number tokens separated by a spoken pause */
function bookIdxSpoken(b){
  return bookIndexOf(b.replace(/^(first|second|third)\s+/i,function(x){return {first:"1 ",second:"2 ",third:"3 "}[x.trim().toLowerCase()];}));
}
function normalizeSpoken(text){
  var t=" "+String(text).replace(/-/g," ")+" ";
  var N=SP_NUM_SRC;
  var BND="(?:\\s*"+PAUSE_MARK+"\\s*|\\s*,\\s*|\\s*(?:\\.\\.\\.|\u2026|\u2014|\u2013)\\s*)";
  /* "chapter 1 of 1 Timothy" / "first chapter of First Timothy" */
  t=t.replace(new RegExp("\\bchapter\\s+("+N+")\\s+of\\s+("+SP_BOOK_SRC+")\\b","gi"),
    function(m,c,b){var cn=spokenNumVal(c);return cn?b+" "+cn:m;});
  t=t.replace(new RegExp("\\b(first|second|third|fourth|fifth)\\s+chapter\\s+of\\s+("+SP_BOOK_SRC+")\\b","gi"),
    function(m,o,b){return b+" "+({first:1,second:2,third:3,fourth:4,fifth:5}[o.toLowerCase()]);});
  /* Numbered-book mention sets running context: "First Timothy unveils..." */
  t=t.replace(/\b(book of\s+)?(first|second|third)\s+(corinthians|thessalonians|timothy|peter|john|samuel|kings|chronicles)\b(?!\s+(?:chapter|\d|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty)\b)/gi,
    function(m,pre,a,b,off,str){if(/\band\s+$/i.test(str.slice(0,off)))return m;return (pre?"":"book of ")+a+" "+b;});
  /* Pause/comma boundary is a strong chapter:verse signal:
     "John 3 [pause] 16", "Luke 17, 35", "Luke seventeen, thirty five" */
  t=t.replace(new RegExp("\\b("+SP_BOOK_SRC+")\\s+("+N+")"+BND+"("+N+")(?:\\s+(?:through|to|and)\\s+("+N+"))?","gi"),
    function(m,b,c,v,v2){var cn=spokenNumVal(c),vn=spokenNumVal(v),v2n=v2?spokenNumVal(v2):null;
      if(!plausibleRef(bookIdxSpoken(b),cn,vn))return m;
      return b+" "+cn+":"+vn+(v2n&&v2n>vn?"-"+v2n:"");});
  /* chapter C [pause] V (book from running context) */
  t=t.replace(new RegExp("\\bchapter\\s+("+N+")"+BND+"("+N+")","gi"),
    function(m,c,v){var cn=spokenNumVal(c),vn=spokenNumVal(v);
      if(!cn||!vn||cn>150||vn>176)return m;return cn+":"+vn;});
  /* Book chapter C [pause] V */
  t=t.replace(new RegExp("\\b("+SP_BOOK_SRC+")\\s*,?\\s+chapter\\s+("+N+")"+BND+"("+N+")","gi"),
    function(m,b,c,v){var cn=spokenNumVal(c),vn=spokenNumVal(v);
      if(!plausibleRef(bookIdxSpoken(b),cn,vn))return m;return b+" "+cn+":"+vn;});
  /* "John 15 [pause] verse 5" / "John chapter 3, verse 16" collapse to one ref */
  t=t.replace(new RegExp("\\b("+SP_BOOK_SRC+")\\s+(?:chapter\\s+)?("+N+")"+BND+"verses?\\s+("+N+")(?:\\s+(?:through|to|and)\\s+("+N+"))?","gi"),
    function(m,b,c,v,v2){var cn=spokenNumVal(c),vn=spokenNumVal(v),v2n=v2?spokenNumVal(v2):null;
      if(!plausibleRef(bookIdxSpoken(b),cn,vn))return m;
      return b+" "+cn+":"+vn+(v2n&&v2n>vn?"-"+v2n:"");});
  t=t.replace(new RegExp("\\bchapter\\s+("+N+")"+BND+"verses?\\s+("+N+")(?:\\s+(?:through|to|and)\\s+("+N+"))?","gi"),
    function(m,c,v,v2){var cn=spokenNumVal(c),vn=spokenNumVal(v),v2n=v2?spokenNumVal(v2):null;
      if(!cn||!vn||cn>150||vn>176)return m;return cn+":"+vn+(v2n&&v2n>vn?"-"+v2n:"");});
  /* Book + run-together digits: Luke 1735, John 316 */
  t=t.replace(new RegExp("\\b("+SP_BOOK_SRC+")\\s+(\\d{3,4})\\b(?!\\s*:)","gi"),
    function(m,b,digits){
      var bi=bookIndexOf(b.replace(/^(first|second|third)\s+/i,function(x){return {first:"1 ",second:"2 ",third:"3 "}[x.trim().toLowerCase()];}));
      var s=splitRunTogether(bi,digits);
      return s?b+" "+s.chapter+":"+s.verse:m;});
  /* ASR decimal refs: "Genesis 3.15" (Whisper/Chrome write chapter.verse) */
  t=t.replace(new RegExp("\\b("+SP_BOOK_SRC+")\\s+(\\d{1,3})\\.(\\d{1,3})\\b","gi"),
    function(m,b,c,v){var cn=+c,vn=+v;
      if(!plausibleRef(bookIdxSpoken(b),cn,vn))return m;
      return b+" "+cn+":"+vn;});
  /* Book chapter C verse V (through/to V2) */
  t=t.replace(new RegExp("\\b("+SP_BOOK_SRC+")\\s*,?\\s+chapter\\s+("+N+")\\s+verses?\\s+("+N+")(?:\\s+(?:through|to|and)\\s+("+N+"))?","gi"),
    function(m,b,c,v,v2){var cn=spokenNumVal(c),vn=spokenNumVal(v),v2n=v2?spokenNumVal(v2):null;
      if(!cn||!vn)return m;return b+" "+cn+":"+vn+(v2n&&v2n>vn?"-"+v2n:"");});
  /* Book C verse V */
  t=t.replace(new RegExp("\\b("+SP_BOOK_SRC+")\\s+("+N+")\\s+verses?\\s+("+N+")(?:\\s+(?:through|to|and)\\s+("+N+"))?","gi"),
    function(m,b,c,v,v2){var cn=spokenNumVal(c),vn=spokenNumVal(v),v2n=v2?spokenNumVal(v2):null;
      if(!cn||!vn)return m;return b+" "+cn+":"+vn+(v2n&&v2n>vn?"-"+v2n:"");});
  /* Book C V spoken numbers only (at least one spelled out, avoids prose digits) */
  t=t.replace(new RegExp("\\b("+SP_BOOK_SRC+")\\s+("+N+")\\s+("+N+")(?:\\s+(?:through|to)\\s+("+N+"))?","gi"),
    function(m,b,c,v,v2){
      if(/^\d+$/.test(c.trim())&&/^\d+$/.test(v.trim()))return m;
      var cn=spokenNumVal(c),vn=spokenNumVal(v),v2n=v2?spokenNumVal(v2):null;
      if(!cn||!vn||cn>150||vn>176)return m;
      return b+" "+cn+":"+vn+(v2n&&v2n>vn?"-"+v2n:"");});
  /* chapter C verse V / verse V alone (running context in detect) */
  t=t.replace(new RegExp("\\bchapter\\s+("+N+")\\s+verses?\\s+("+N+")(?:\\s+(?:through|to|and)\\s+("+N+"))?","gi"),
    function(m,c,v,v2){var cn=spokenNumVal(c),vn=spokenNumVal(v),v2n=v2?spokenNumVal(v2):null;
      if(!cn||!vn)return m;return cn+":"+vn+(v2n&&v2n>vn?"-"+v2n:"");});
  t=t.replace(new RegExp("\\bverses?\\s+("+N+")(?:\\s+(?:through|to|and)\\s+("+N+"))?","gi"),
    function(m,v,v2){var vn=spokenNumVal(v),v2n=v2?spokenNumVal(v2):null;
      if(!vn)return m;return "verse "+vn+(v2n&&v2n>vn?"-"+v2n:"");});
  /* Book + spelled chapter only: "John fifteen" -> John 15 */
  t=t.replace(new RegExp("\\b("+SP_BOOK_SRC+")\\s+("+N+")(?=\\s+(?:and|but|so|then|we|there|is|says|said|today|tonight)|\\s*[.!?,;]|\\s*$)","gi"),
    function(m,b,c){
      if(/^\d+$/.test(c.trim()))return m;
      var cn=spokenNumVal(c);if(!cn)return m;
      var bi=bookIndexOf(b.replace(/^(first|second|third)\s+/i,function(x){return {first:"1 ",second:"2 ",third:"3 "}[x.trim().toLowerCase()];}));
      if(bi>=0&&cn>CHAPTER_COUNTS[bi])return m;
      return b+" "+cn;});
  t=t.replace(/\b(first|second|third)\s+(corinthians|thessalonians|timothy|peter|john|samuel|kings|chronicles)\b/gi,function(m,a,b){return a[0].toUpperCase()+a.slice(1).toLowerCase()+" "+b[0].toUpperCase()+b.slice(1).toLowerCase();});
  return t.trim();
}
/* Confidence by signal strength: explicit chapter/verse or colon is
   strongest, a spoken pause/comma boundary next, spelled pair weaker,
   run-together digits weakest. Context-inferred refs score lower. */
function scoreRef(r,raw){
  var t=String(raw||"").toLowerCase(),conf=0.85,signal="spoken";
  var bookName=BOOKS[r.book]?BOOKS[r.book][0].toLowerCase():"";
  if(r.wholeChapter){conf=0.8;signal="chapter-only";}
  else if(new RegExp("\\b"+escRe(bookName)+"\\s+\\d{3,4}\\b").test(t)){conf=0.72;signal="run-together";}
  else if(new RegExp(escRe(bookName)+"[^.]{0,40}"+PAUSE_MARK).test(t)||new RegExp("chapter[^.]{0,30}"+PAUSE_MARK).test(t)||new RegExp(PAUSE_MARK+"\\s*verses?\\b").test(t)){conf=0.95;signal="pause";}
  else if(/\bchapter\b[^.]*\bverses?\b/.test(t)||/\d\s*:\s*\d/.test(t)){conf=0.97;signal="explicit";}
  else if(new RegExp("\\b"+escRe(bookName)+"\\s+\\S+\\s*,\\s*\\S+").test(t)){conf=0.93;signal="comma-pause";}
  else if(r.inferred){conf=0.82;signal="context";}
  if(r.inferred&&signal==="explicit"){conf=0.9;signal="context-explicit";}
  r.confidence=conf;r.signal=signal;return r;
}
function detectSpoken(text,opts){
  opts=Object.assign({chapterMentions:true},opts||{});
  var out=detect(normalizeSpoken(text),opts);
  out.refs.forEach(function(r){if(r.book!=null)scoreRef(r,text);});
  return out;
}
/* Segment-aware detection. segments: [{text, at (ms epoch/relative),
   pauseBeforeMs}] in spoken order. A pause between number tokens marks
   the chapter/verse boundary; a bare number segment right after a
   book/chapter segment continues it ("John chapter 3" … "16",
   "John 15" … "verse 5"); running book/chapter context follows Verse
   Inserter rules (parenthetical other-book refs don't override it,
   chapter-only mentions set it, bare "verse N" continues it). */
function detectSpokenSegments(segments,opts){
  opts=opts||{};
  var pauseMs=opts.pauseMs==null?450:opts.pauseMs;
  var windowMs=opts.windowMs==null?20000:opts.windowMs;
  var parts=[],prevAt=null;
  (segments||[]).forEach(function(seg,i){
    var text=String(seg&&seg.text||"").trim();if(!text)return;
    var pause=seg.pauseBeforeMs;
    var startGap=(seg.at!=null&&prevAt!=null)?seg.at-prevAt:null;
    if(seg.at!=null)prevAt=seg.at;
    var gap=pause==null?null:pause;
    var within=(gap==null||gap<=windowMs)&&(startGap==null||startGap<=windowMs);
    /* Bare-number segment continuing a book/chapter context */
    var bare=text.match(new RegExp("^("+SP_NUM_SRC+")(?:\\s+(?:through|to)\\s+("+SP_NUM_SRC+"))?[.!?]?$","i"));
    if(bare&&i>0&&within){
      var vn=spokenNumVal(bare[1]),v2n=bare[2]?spokenNumVal(bare[2]):null;
      var prevJoined=parts.join(" ");
      var prev=detectSpoken(prevJoined);
      var lastRef=prev.refs.filter(function(r){return !r.unresolved;}).pop();
      var lastMention=prev.mentions[prev.mentions.length-1];
      var ctxBook=lastMention&&lastMention.book!=null?lastMention.book:(lastRef?lastRef.book:null);
      var ctxChap=lastMention&&lastMention.chapter!=null?lastMention.chapter:(lastRef?lastRef.chapter:null);
      /* only continue if the previous segment actually ended on the
         book/chapter (not a completed verse ref) */
      var prevSeg=String(segments[i-1].text||"");
      var endedOnChapter=/(?:chapter\s+\S+|\b(?:john|luke|mark|matthew|romans|psalms?|genesis|exodus|isaiah|acts|hebrews|james|revelation|corinthians|ephesians|philippians|colossians|galatians|daniel|ezekiel|jeremiah|proverbs|ecclesiastes|joshua|judges|ruth|ezra|nehemiah|esther|job|hosea|joel|amos|jonah|micah|nahum|habakkuk|zephaniah|haggai|zechariah|malachi|titus|philemon|jude|obadiah|samuel|kings|chronicles|thessalonians|timothy|peter|solomon|songs)\s+(?:\d{1,3}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?:\s+(?:one|two|three|four|five|six|seven|eight|nine))?)\s*[.!?,]?$/i.test(prevSeg.trim());
      if(ctxBook!=null&&ctxChap!=null&&endedOnChapter&&vn&&plausibleRef(ctxBook,ctxChap,vn)){
        text="verse "+vn+(v2n&&v2n>vn?" through "+v2n:"");
        seg._continued=true;
      }
    }
    if(i>0&&gap!=null&&gap>=pauseMs&&within)parts.push(PAUSE_MARK);
    parts.push(text);
  });
  var joined=parts.join(" ");
  var out=detectSpoken(joined,opts);
  out.refs.forEach(function(r){
    if(r.book==null)return;
    if(joined.indexOf(PAUSE_MARK)>=0&&r.signal!=="explicit"&&r.signal!=="run-together"){
      /* pause separated the segments that produced this ref */
      if(r.confidence<0.9){r.confidence=Math.max(r.confidence,0.9);r.signal="segment-pause";}
    }
  });
  out.joined=joined;
  return out;
}

var api={BOOKS:BOOKS,detect:detect,normalizeSpoken:normalizeSpoken,detectSpoken:detectSpoken,detectSpokenSegments:detectSpokenSegments,PAUSE_MARK:PAUSE_MARK,spokenNumVal:spokenNumVal,refLabel:refLabel,verseCount:verseCount,
  classifyLines:classifyLines,outlinePaths:outlinePaths,cleanupExtracted:cleanupExtracted,
  bookIndexOf:bookIndexOf,MINISTRY_EXAMPLE:MINISTRY_EXAMPLE,SAMPLE_TEXT:SAMPLE_TEXT};
if(typeof module!=="undefined"&&module.exports) module.exports=api;
global.LiveVersesDetector=api;
})(typeof window!=="undefined"?window:globalThis);
