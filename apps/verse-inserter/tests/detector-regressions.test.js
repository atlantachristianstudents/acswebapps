// Regression tests: Dec 2026 training ground-truth audit (1,397 verse blocks,
// matched 78.5% -> 94.3%) + June 2026 outline cases.
// Run: node apps/verse-inserter/tests/detector-regressions.test.js
const VI=require("../verse-inserter.js");
let pass=0,fail=0;
function check(name,text,expected){
  const got=VI.detect(text,{contextTracking:true}).refs.map(r=>r.asWritten);
  const ok=JSON.stringify(got)===JSON.stringify(expected);
  console.log((ok?'PASS':'FAIL'),name,ok?'':`\n  got ${JSON.stringify(got)}\n  exp ${JSON.stringify(expected)}`);
  ok?pass++:fail++;
}
check('numbered book after semicolon','Eph. 1:3-6; 1 Pet. 1:2; Rom. 8:29; Acts 20:24; 2 Tim. 4:7',
  ['Eph. 1:3-6','1 Pet. 1:2','Rom. 8:29','Acts 20:24','2 Tim. 4:7']);
check('comma list + chapter continuation','Gen. 1:1, 26; 2:18',['Gen. 1:1','Gen. 1:26','Gen. 2:18']);
check('comma verse after chapter change','Rev. 19:7-8; 21:2, 9-10.',
  ['Rev. 19:7-8','Rev. 21:2','Rev. 21:9-10']);
check('long comma list','John 1:1, 14, 29, 32, 42, 51;',
  ['John 1:1','John 1:14','John 1:29','John 1:32','John 1:42','John 1:51']);
check('bare range before colon','Eph. 1:1\n\nII. x—1:3-6:',['Eph. 1:1','Eph. 1:3-6']);
check('bare list continuations','Rom. 1:1\n\nII. x—1:18; 2:2-3, 16; 1:32.',
  ['Rom. 1:1','Rom. 1:18','Rom. 2:2-3','Rom. 2:16','Rom. 1:32']);
check('vv continuations','Rom. 6:1\n\nVI. x\n\n   A. y—vv. 11, 13, 19; 8:1, 10.',
  ['Rom. 6:1','Rom. 6:11','Rom. 6:13','Rom. 6:19','Rom. 8:1','Rom. 8:10']);
check('single chapter books','2 John 9; 3 John 11:',['2 John 9','3 John 11']);
check('chapter continuation big','Psa. 78:5; 119:88b;',['Psa. 78:5','Psa. 119:88b']);
check('scripture reading list','Scripture Reading: Rom. 1:1, 15; 5:1-11; 11:36',
  ['Rom. 1:1','Rom. 1:15','Rom. 5:1-11','Rom. 11:36']);
// June 2026 Message One cases
check('june numbered book mid-list','Gal. 3:2, 5; 1 Cor. 1:2, 30',
  ['Gal. 3:2','Gal. 3:5','1 Cor. 1:2','1 Cor. 1:30']);
check('june comma range end kept','John 6:35, 51-63, 68',
  ['John 6:35','John 6:51-63','John 6:68']);
console.log(`${pass}/${pass+fail} passed`);
process.exit(fail?1:0);
