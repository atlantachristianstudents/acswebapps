// Regression tests: Dec 2026 training ground-truth audit (1,397 verse blocks,
// matched 78.5% -> 94.3% -> 97.7%) + June 2026 outline cases.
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
// Automatic-matching improvements (94.3% -> 97.7% matched, extras 105 -> 27)
check('continuation sets chapter context','Rom. 1:1\n\nVI. x\n\n   A. y—5:19; 6:3.\n\n   B. z—vv. 3-5.',
  ['Rom. 1:1','Rom. 5:19','Rom. 6:3','Rom. 6:3-5']);
check('prose book mention','Luke 15:22\n\nI. x\n\n   A. Jeremiah reveals our condition—2:13; 31:33.',
  ['Luke 15:22','Jer. 2:13','Jer. 31:33']);
check('chapter validity rejects context book','Scripture Reading: 1 John 1:1-3; 3 John 11\n\nVII. x—2:20, 27.',
  ['1 John 1:1-3','3 John 11','1 John 2:20','1 John 2:27']);
check('thematic scripture-first book','Scripture Reading: 1 Pet. 1:2-4, 15, 23; 2:19; 4:6; 2 Pet. 1:2, 8; 3:18\n\nI. Chapter 1 of 1 Peter reveals this—v. 3.\n\nII. To bless God—v. 3.',
  ['1 Pet. 1:2-4','1 Pet. 1:15','1 Pet. 1:23','1 Pet. 2:19','1 Pet. 4:6','2 Pet. 1:2','2 Pet. 1:8','2 Pet. 3:18','1 Pet. 1:3','1 Pet. 1:3']);
check('quoted verse not reinserted','I. x\n\n   A. y\n\n      1. “I have loved you with an eternal love; therefore I have drawn you with lovingkindness”—Jer. 31:3.',
  []);
check('intro quote not reinserted','Galatians 3:13 says, “Christ has redeemed us out of the curse of the law, having become a curse on our behalf”:',
  []);
check('duplicate bare verse deduped','Rom. 8:1\n\nI. x (v. 3), and again (v. 3).',
  ['Rom. 8:1','Rom. 8:3']);
check('verses N and M','1 Peter 1:1\n\nI. Chapter 1 of 1 Peter, especially verses 2 and 3, reveals this:',
  ['1 Peter 1:1','1 Pet. 1:2-3']);
console.log(`${pass}/${pass+fail} passed`);
process.exit(fail?1:0);
