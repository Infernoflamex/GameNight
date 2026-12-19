// Run with: node tests/undercover.test.js
const fs=require("fs"),path=require("path"),assert=require("assert");
const code=fs.readFileSync(path.join(__dirname,"../public/assets/undercover.js"),"utf8");
const{UC_THEMES,ucDeal,ucImpostors,ucVerdict,ucMin}=new Function(code+";return{UC_THEMES,ucDeal,ucImpostors,ucVerdict,ucMin}")();
const uids=n=>Array.from({length:n},(_,i)=>"u"+i);

// Themes: every card has a usable address, and every group can supply a pair
assert.equal(new Set(UC_THEMES.map(t=>t.id)).size,UC_THEMES.length);
for(const t of UC_THEMES)for(const g of t.groups){
  assert(Object.keys(g).length>=3,t.id+" has a group under 3 cards");
  for(const[n,k]of Object.entries(g)){
    assert(n.length<=100&&new URL(t.src(k,t.start)).protocol==="https:",t.id+" / "+n);
    assert(t.credit(k)[0],t.id+" / "+n+" has no credit");
    if(t.kind==="yt")assert(/^[\w-]{11} \S/.test(k),t.id+" / "+n+" : "+k);
  }
}
// Deals: right number of impostors, similar cards, everyone served
for(const t of UC_THEMES)for(const n of[3,4,5,8,13,250])for(const mode of["1","2","tous","hasard"])for(let i=0;i<20;i++){
  if(n<ucMin(mode,t))continue;
  const h=ucDeal(uids(n),t,mode),imp=ucImpostors(h).length,cards=[...new Set(Object.values(h))];
  assert.equal(Object.keys(h).length,n);assert(Object.values(h).every(Boolean));
  if(t.kind!=="img"||mode==="1")assert.equal(imp,1,"clips and mode 1: exactly one different card");
  else if(mode==="2")assert.equal(imp,2);
  else if(mode==="tous")assert.equal(imp,n);
  else assert(imp===n||(imp>=1&&imp<n/2));
  if(imp<n)assert(cards.length===2&&t.groups.some(g=>cards.every(c=>c in g)),"both cards come from one group");
}
// Verdicts
const h={a:"X",b:"X",c:"X",d:"Y"};
assert.deepEqual(ucVerdict(h,{a:"d",b:"d",c:"a",d:"a",}).pts,{a:0,b:0,c:0,d:2}); // tie
assert.deepEqual(ucVerdict(h,{a:"d",b:"d",c:"d",d:"a"}).pts,{a:1,b:1,c:1,d:0});  // caught
assert.deepEqual(ucVerdict(h,{a:"b",b:"c",c:"b",d:"b"}).pts,{a:0,b:0,c:0,d:2});  // wrong person
assert.deepEqual(ucVerdict(h,null).pts,{a:0,b:0,c:0,d:0});                       // no votes
const all=ucVerdict({a:"X",b:"Y",c:"Z"},{a:"b",b:"a",c:"b"});
assert(all.all&&all.caught==="b");assert.deepEqual(all.pts,{a:1,b:0,c:1});
console.log("undercover: ok");
