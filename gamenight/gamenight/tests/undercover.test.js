// Run with: node tests/undercover.test.js
const fs=require("fs"),path=require("path"),assert=require("assert");
const code=fs.readFileSync(path.join(__dirname,"../public/assets/undercover.js"),"utf8");
// gkey lives in app.js: how two written names are compared
const app=fs.readFileSync(path.join(__dirname,"../public/assets/app.js"),"utf8"),gkey=new Function(app.match(/^(const|function) norm\b.*$/m)[0]+app.match(/^const gkey=.*$/m)[0]+"return gkey")();
const{UC_THEMES,UC_CATS,ucDeal,ucImpostors,ucVerdict,ucMin,ucOrder,ucIsWhite,ucNext,ucVoted}=new Function("gkey",code+";return{UC_THEMES,UC_CATS,ucDeal,ucImpostors,ucVerdict,ucMin,ucOrder,ucIsWhite,ucNext,ucVoted}")(gkey);
const uids=n=>Array.from({length:n},(_,i)=>"u"+i);

// Themes: every card has a usable address, and every group can supply a pair
assert.equal(new Set(UC_THEMES.map(t=>t.id)).size,UC_THEMES.length);
for(const t of UC_THEMES)assert(UC_CATS.some(c=>c[0]===t.cat),t.id+" is under no button");
for(const t of UC_THEMES)for(const g of t.groups){
  assert(Object.keys(g).length>=2,t.id+" has a group under 2 cards");
  for(const[n,k]of Object.entries(g)){
    assert(n&&n.length<=100&&!ucIsWhite(n),t.id+" / "+n);
    if(t.kind==="mot")continue;
    assert(k&&new URL(t.src(k,t.start)).protocol==="https:",t.id+" / "+n);
    assert(t.credit(k)[0],t.id+" / "+n+" has no credit");
    if(t.kind==="yt")assert(/^[\w-]{11} \S/.test(k),t.id+" / "+n+" : "+k);
  }
}
// Deals: right number of impostors, similar cards, everyone served
for(const t of UC_THEMES)for(const n of[3,4,5,8,13,250])for(const mode of["1","2","tous","hasard"])for(let i=0;i<20;i++){
  if(n<ucMin(mode,t))continue;
  const h=ucDeal(uids(n),t,mode),imp=ucImpostors(h).length,cards=[...new Set(Object.values(h))];
  assert.equal(Object.keys(h).length,n);assert(Object.values(h).every(Boolean));
  if(t.kind==="yt"||t.kind==="video"||mode==="1")assert.equal(imp,1,"clips and mode 1: exactly one different card");
  else if(mode==="2")assert.equal(imp,2);
  else if(mode==="tous")assert.equal(imp,n);
  else assert(imp===n||(imp>=1&&imp<n/2));
  if(imp<n)assert(cards.length===2&&t.groups.some(g=>cards.every(c=>c in g)),"both cards come from one group");
}
// Mr. White: exactly one, never first to speak, on top of the usual impostors
for(const n of[4,5,6,9])for(const mode of["1","2","tous","hasard"])for(let i=0;i<200;i++){
  const t=UC_THEMES[0];if(n<ucMin(mode,t,true))continue;
  const h=ucDeal(uids(n),t,mode,true),w=Object.keys(h).filter(u=>ucIsWhite(h[u])),imp=ucImpostors(h),o=ucOrder(h);
  assert(w.length===1&&!imp.includes(w[0]));
  assert(o.length===n&&new Set(o).size===n&&o[0]!==w[0]);
  if(mode==="1")assert.equal(imp.length,1);
  if(mode==="2")assert.equal(imp.length,2);
  if(mode==="tous")assert.equal(imp.length,n-1);
}
// Verdicts
const h={a:"X",b:"X",c:"X",d:"Y"};
assert.deepEqual(ucVerdict(h,{a:"d",b:"d",c:"a",d:"a",}).pts,{a:0,b:0,c:0,d:2}); // tie
assert.deepEqual(ucVerdict(h,{a:"d",b:"d",c:"d",d:"a"}).pts,{a:1,b:1,c:1,d:0});  // caught
assert.deepEqual(ucVerdict(h,{a:"b",b:"c",c:"b",d:"b"}).pts,{a:0,b:0,c:0,d:2});  // wrong person
assert.deepEqual(ucVerdict(h,null).pts,{a:0,b:0,c:0,d:0});                       // no votes
const all=ucVerdict({a:"X",b:"Y",c:"Z"},{a:"b",b:"a",c:"b"});
assert(all.all&&all.caught==="b");assert.deepEqual(all.pts,{a:1,b:0,c:1});
// Mr. White: wins like an impostor, or steals the round by guessing the civilians' card
const hw=g=>({a:"Épée",b:"Épée",c:"Épée",d:"Arc",w:"?"+g}),onW={a:"w",b:"w",c:"w",d:"w",w:"a"},onA={a:"b",b:"a",c:"a",d:"a",w:"a"};
assert.deepEqual(ucVerdict(hw(""),onW).pts,{a:1,b:1,c:1,d:0,w:0});
assert.deepEqual(ucVerdict(hw(" epee "),onW).pts,{a:0,b:0,c:0,d:0,w:3});
assert.deepEqual(ucVerdict(hw("Arc"),onA).pts,{a:0,b:0,c:0,d:2,w:2});
assert.equal(ucVerdict(hw("épée"),onA).pts.w,3);
// End of a vote: null = keep waiting, a tie = vote again between the tied players only
const room=(votes,tie)=>({phase:"play",order:["a","b","c","d"],players:{a:1,b:1,c:1,d:1},votes,...(tie?{tie}:{})});
assert.equal(ucNext(room({a:"b",b:"a",c:"b"})),null);
assert.equal(ucNext(room({a:"b",b:"a",c:"b",d:"b"})).phase,"fin");
const again=ucNext(room({a:"b",b:"a",c:"b",d:"a"}));
assert.deepEqual([again.phase,again.tie,again.votes],["play",["a","b"],null]);
assert.equal(ucVoted(room({c:"d"},["a","b"]),"c"),false);               // a vote for someone who was not tied does not count
assert.equal(ucNext(room({a:"b",b:"a",c:"d",d:"a"},["a","b"])),null);
assert.equal(ucNext(room({a:"b",b:"a",c:"a",d:"a"},["a","b"])).phase,"fin");
assert.deepEqual(ucNext(room({a:"b",b:"a",c:"b",d:"a"},["a","b"])).tie,["a","b"]); // still tied: again
assert.equal(ucNext({...room({a:"b",b:"a",c:"b"}),players:{a:1,b:1,c:1}}).phase,"fin"); // someone left: not waited for
// Unknown number of impostors: several suspects per vote, everyone judged on their own, no tie
const hm={a:"X",b:"X",c:"X",d:"X",e:"Y",f:"Y"};
const vm=ucVerdict(hm,{a:"e,f",b:"e",c:"e,a",d:"b",e:"f",f:"c"},true);
assert.deepEqual(vm.pts,{a:2,b:1,c:0,d:-1,e:1,f:1});          // e: accused by 3 of 5, found. f: by 2 of 5, hidden (+2) but one wrong accusation
assert.deepEqual([vm.found,vm.civilsWin],[["e"],false]);
assert.deepEqual(ucVerdict({a:"X",b:"Y",c:"Z"},{a:"b,c",b:"a",c:"a"},true).pts,{a:2,b:1,c:1}); // all impostors: every accusation is right
assert.deepEqual(ucVerdict(hw("epee"),{a:"w,d",b:"w",c:"w",d:"w",w:"d"},true).pts,{a:2,b:1,c:1,d:1,w:4}); // Mr. White found, right guess: +3, the others keep theirs
assert.deepEqual(ucVerdict(hm,null,true).pts,{a:0,b:0,c:0,d:0,e:0,f:0});
const rm=votes=>({...room(votes),multi:true});
assert.equal(ucNext(rm({a:"b,c",b:"a",c:"a"})),null);
assert.equal(ucNext(rm({a:"b,c",b:"a,c",c:"a,b",d:"a,b"})).phase,"fin");
// Accusing everybody must not pay off, whatever the size of the table
for(const n of[3,4,5,6,8,12]){
  let sum=0;const N=4000,t=UC_THEMES[0];
  for(let i=0;i<N;i++){const h=ucDeal(uids(n),t,"hasard"),imp=ucImpostors(h);sum+=uids(n).slice(1).reduce((s,x)=>s+(imp.includes(x)?1:-1),0);}
  assert(sum/N<0.1,n+" players: accusing everyone earns "+sum/N);
}
// Rooms: I see the one I am in, and nothing of it once I leave. Abandoned rooms are not listed.
const rooms=new Function("authUser","ucNext","const pageVer={},curTab='';"+app.match(/^const UC_STALE[\s\S]*?(?=^const ucPlayer)/m)[0]+app.match(/^const ucAt[\s\S]*?(?=^\/\/ Loads my card)/m)[0]+"return v=>{ucOnRooms(v);return{id:ucId,room:ucRoom,open:ucOpenRooms().map(([id])=>id)}}")({uid:"a"},ucNext);
const now=Date.now(),p=t=>({s:0,t}),list={x:{name:"Zoo",players:{a:p(now),b:p(now)}},y:{name:"Été",players:{c:p(now)}},old:{name:"Vieux",players:{a:p(now-7*3600e3)}},empty:{name:"Vide"}};
assert.deepEqual([rooms(list).id,rooms(list).open],["x",["y","x"]]);
delete list.x.players.a;
assert.deepEqual([rooms(list).id,rooms(list).room],[null,{}]);
assert.deepEqual(rooms(null).open,[]);
console.log("undercover: ok");
