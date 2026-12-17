import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
const pages=['index','customer','shop','superadmin','mobile-customer','app','services','towing'];
assert.ok(!existsSync('admin.html')&&!existsSync('entries/admin.html')&&!existsSync('dist/admin.html'),'retired admin page must not exist');
const scripts=new Set(),styles=new Set();
const worker=readFileSync('dist/sw.js','utf8');
assert.match(worker,/partflow-shell-/,'versioned service worker cache');
assert.match(worker,/cache\.addAll\(PRECACHE\)/,'precache app shell assets');
assert.match(worker,/request\.mode==='navigate'/,'offline navigation fallback');
assert.ok(worker.includes("new URL('admin.html',self.registration.scope).pathname"),'retired admin must not be served from a stale navigation cache');
assert.match(worker,/url\.origin!==self\.location\.origin/,'skip cross-origin API requests');
for(const page of pages){
 const path='dist/'+page+'.html',html=readFileSync(path,'utf8');
 assert.match(html,/serviceWorker\.register\(new URL\("\.\/sw\.js"/,'register cache worker for '+page);
 for(const match of html.matchAll(/\b(?:src|href)="([^"]+)"/g)){
  const url=match[1];if(/^(https?:|data:|#|mailto:)/.test(url))continue;
  assert.ok(!url.startsWith('/')&&!url.startsWith('../'),'non-portable '+page+': '+url);
  assert.ok(existsSync(resolve(dirname(path),url.split('?')[0])),'missing asset '+page+': '+url);
  if(url.endsWith('.js'))scripts.add(url);if(url.endsWith('.css'))styles.add(url);
 }
}
assert.ok(scripts.size>0&&scripts.size<8,'pages reuse shared script assets');assert.ok(styles.size>0);
assert.ok(scripts.size===new Set(JSON.parse(worker.match(/const PRECACHE=(\[[^;]*\])/)[1]).filter(url=>url.endsWith('.js'))).size,'precache the shared app script');
assert.ok(existsSync('dist-mobile/index.html'));for(const url of scripts)assert.ok(existsSync(resolve('dist-mobile',url)));
console.log('PASS: shared JS/CSS, service worker cache and offline navigation fallback, eight portable HTML entries and mobile asset packaging');
