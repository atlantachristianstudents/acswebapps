/* Verse Inserter — document extraction: DOCX / RTF / PDF, including
   empty-password RC4 PDFs (hand-written MD5 + RC4, standard handler).
   Loaded after verse-inserter.js; augments window.VerseInserter with
   extractDocx / extractRtf / extractPdf. Plain vanilla JS. */
(function (global) {
"use strict";
var cleanupExtracted=global.VerseInserter.cleanupExtracted;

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

var api=global.VerseInserter;
api.extractDocx=extractDocx;
api.extractRtf=extractRtf;
api.extractPdf=extractPdf;
api._md5=md5;
api._rc4=rc4;
api._pdfKey=pdfEncryptionKey;
if(typeof module!=="undefined"&&module.exports) module.exports=api;
})(typeof window!=="undefined"?window:globalThis);
