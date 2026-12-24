// node --test evals/break.test.cjs   (no network, credentials or browser storage)
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const read = name => fs.readFileSync(__dirname + '/../js/' + name + '.js', 'utf8');

function setup(online, respond) {
  const saved = new Map(), requests = [], events = [];
  const window = { addEventListener() {}, dispatchEvent(e) { events.push(e.type); } };
  const ctx = { window, Event, navigator: {onLine:online},
    localStorage: {getItem:k=>saved.get(k), setItem:(k,v)=>saved.set(k,v)},
    setTimeout(){}, clearTimeout(){},
    fetch:async url => {
      requests.push(url);
      return {ok:true,json:async()=>respond(url)};
    }
  };
  vm.runInNewContext(read('live'),ctx);
  const ext = window.VK_EXT;
  ext.boot[0]({S:()=>({}), nowIST:()=>({date:'2026-12-23'}), day:()=>({}), ts:()=>1, save(){}});
  ext.live.refill();
  return {ext,requests,events};
}
const wait = () => new Promise(r=>setImmediate(r));
const pages = title => ({query:{pages:{1:{title,extract:'A short article. '.repeat(20)}}}});

test('offline starts without a request', () => {
  const {ext,requests}=setup(false);
  assert.equal(requests.length,0);
  assert.equal(ext.liveTake('wiki'),null);
});
test('preference prioritises saved articles and ignores unknown topics',()=>{
  const {ext}=setup(false);
  ext.live.cache.wq.push({tag:'Psychology'},{tag:'Science'});
  ext.live.choose(['sci','missing']);
  assert.equal(ext.live.cache.wq[0].tag,'Science');
  assert.deepEqual(Array.from(ext.live.cache.interests),['sci']);
});
test('slow news does not block fresh articles or cause duplicate fills', async () => {
  const {ext,requests,events}=setup(true,url=>url.includes('generator=categorymembers') ?
    pages('Mars') : new Promise(()=>{}));
  ext.live.refill();
  await wait();
  assert.equal(requests.filter(u=>u.includes('generator=categorymembers')).length,3);
  assert.ok(events.includes('vikram:fresh'));
  assert.equal(ext.liveTake('wiki').title,'Mars');
  assert.equal(ext.liveTake('wiki'),null);
});
test('previously read topic is not served again', async () => {
  const {ext}=setup(true,url=>url.includes('generator=random') ? pages('Venus') :
    url.includes('generator=categorymembers') ? pages('Mars') : null);
  ext.live.cache.seen['w:Mars']=1;
  await wait();
  assert.equal(ext.liveTake('wiki'),null);
});
test('source outage leaves the local fallback available',async()=>{
  const {ext}=setup(true,()=>{throw Error('source offline')});
  await wait();
  assert.equal(ext.liveTake('wiki'),null);
});
test('break falls back to reading when the quiz module is unavailable',()=>{
  const src=read('app');
  const code=src.slice(src.indexOf('const Reels ='),src.indexOf('Reels.saveSoon =')).split("window.addEventListener('vikram:fresh'")[0];
  const reels=vm.runInNewContext(code+'; Reels',{LS:{get:(k,d)=>d,set(){}},EXT:{},
    feedPool:()=>[{k:'apt'},{k:'history'}]});
  reels.html=(kind,it)=>[kind,it.k].join('/');
  for(let n=0;n<48;n++) assert.equal(reels.make(n),'card/history');
  reels.relax=false;
  assert.equal(reels.kind(3),'q');
});
