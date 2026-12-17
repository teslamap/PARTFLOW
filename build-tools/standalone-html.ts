import {writeFileSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import type {Plugin} from 'vite';
const names:Record<string,string>={customer:'მომხმარებელი',towing:'ევაკუატორი',shop:'ავტომაღაზია',superadmin:'სუპერადმინი','mobile-customer':'მობილური მომხმარებელი'};
export function standaloneHTML(shared=false):Plugin {
  let root='';
  return {name:'partflow-complete-html',enforce:'post',configResolved(c){root=c.root},
    configureServer(server){server.middlewares.use((req,_res,next)=>{if(req.url&&/^\/(customer|shop|superadmin|mobile-customer|services|towing|index)\.html(?:\?|$)/.test(req.url))req.url='/entries'+req.url;next();});},
    generateBundle(_options,bundle){
      const icon=readFileSync(resolve(root,'public/favicon.svg')).toString('base64');
      const shellFiles=Object.values(bundle).filter(file=>
        file.type==='chunk'||(file.type==='asset'&&/\.(?:css|woff2?|ttf|otf)$/i.test(file.fileName))
      ).map(file=>file.fileName).sort();
      const version=createHash('sha256').update(shellFiles.join('\n')).digest('hex').slice(0,12);
      const precache=shellFiles.map(file=>'./'+file);
      const worker=`const CACHE_PREFIX='partflow-shell-';\nconst CACHE_NAME=CACHE_PREFIX+'${version}';\nconst PRECACHE=${JSON.stringify(precache)};\nconst STATIC_EXT=/\\.(?:js|mjs|css|woff2?|ttf|otf|svg|png|jpe?g|webp|ico)$/i;\nconst normalizeNavigation=request=>{const url=new URL(request.url);url.search='';url.hash='';return new Request(url.href,{method:'GET',credentials:request.credentials,mode:'same-origin'});};\nself.addEventListener('install',event=>event.waitUntil((async()=>{const cache=await caches.open(CACHE_NAME);await cache.addAll(PRECACHE);await self.skipWaiting();})()));\nself.addEventListener('activate',event=>event.waitUntil((async()=>{const cache=await caches.open(CACHE_NAME);for(const name of await caches.keys()){if(name===CACHE_NAME||!name.startsWith(CACHE_PREFIX))continue;const old=await caches.open(name);for(const request of await old.keys()){if(request.mode==='navigate'){const response=await old.match(request);if(response)await cache.put(normalizeNavigation(request),response);}}await caches.delete(name);}await self.clients.claim();})()));\nself.addEventListener('fetch',event=>{const request=event.request;if(request.method!=='GET')return;const url=new URL(request.url);if(url.origin!==self.location.origin)return;if(request.mode==='navigate'&&url.pathname===new URL('admin.html',self.registration.scope).pathname){event.respondWith(new Response(null,{status:404,statusText:'Not Found'}));return;}if(request.mode==='navigate'){event.respondWith((async()=>{const cache=await caches.open(CACHE_NAME);const key=normalizeNavigation(request);try{const response=await fetch(request);if(response.ok)await cache.put(key,response.clone());return response;}catch(error){const cached=await cache.match(key);if(cached)return cached;throw error;}})());return;}if(!STATIC_EXT.test(url.pathname))return;event.respondWith((async()=>{const cache=await caches.open(CACHE_NAME);const cached=await cache.match(request);if(cached)return cached;const response=await fetch(request);if(response.ok)await cache.put(request,response.clone());return response;})());});\n`;
      this.emitFile({type:'asset',fileName:'sw.js',source:worker});
      for(const [key,asset] of Object.entries(bundle)){
        if(asset.type!=='asset'||!key.endsWith('.html'))continue;
        const filename=key.split('/').pop()!,role=filename.replace('.html','');
        let html=String(asset.source);
        if(shared){html=html.replace(/\b(src|href)="\.\.\//g,'$1="./');html=registerWorker(html);delete bundle[key];this.emitFile({type:'asset',fileName:filename,source:html});continue;}
        html=html.replace(/<script\b[^>]*src="([^"]+)"[^>]*><\/script>/g,(_tag,url)=>{
          const chunk=bundle[url.replace(/^\//,'')];
          if(!chunk||chunk.type!=='chunk')throw Error('Missing application bundle: '+url);
          if(chunk.imports.length||chunk.dynamicImports.length)throw Error('Standalone HTML requires a single complete JavaScript bundle');
          return '<!-- Complete PARTFLOW application: React, Firebase SDK and panel behavior are embedded below. -->\n<script type="module">\n'+chunk.code.replace(/<\/script/gi,'<\\/script')+'\n</script>';
        });
        html=html.replace(/<link\b[^>]*href="([^"]+\.css)"[^>]*>/g,(_tag,url)=>{
          const css=bundle[url.replace(/^\//,'')];if(!css||css.type!=='asset')throw Error('Missing stylesheet');
          return '<!-- Complete panel stylesheet -->\n<style>\n'+String(css.source).replace(/<\/style/gi,'<\\/style')+'\n</style>';
        }).replace(/<link\b[^>]*href="\/favicon\.svg"[^>]*>/,'<link rel="icon" href="data:image/svg+xml;base64,'+icon+'">');
        if(names[role])html=html.replace('<div id="root"></div>',`<!-- Visible HTML interface while the embedded application initializes. -->
<div id="root">
  <main class="auth-shell" style="margin:0;width:100%">
    <section class="auth-card" aria-busy="true">
      <a class="auth-logo" href="${role}.html">PART<span>FLOW</span></a>
      <div class="eyebrow">${names[role]} / FIREBASE</div>
      <h1>კეთილი იყოს შენი დაბრუნება</h1>
      <p class="muted">${role==='towing'?'შედი ან დარეგისტრირდი ევაკუატორის მძღოლის გვერდზე.':'შედი ან დარეგისტრირდი და იპოვე სასურველი ავტონაწილი.'}</p>
      <button class="google-button" disabled>Google-ით შესვლა <span>G</span></button>
      <div class="auth-divider">ან ელფოსტით</div>
      <form class="auth-form">
        <label>ელფოსტა<input type="email" name="email" disabled></label>
        <label>პაროლი<input type="password" name="password" disabled></label>
        <button class="primary" disabled>იტვირთება...</button>
      </form>
      <div class="auth-bottom">${names[role]} — დამოუკიდებელი პანელი</div>
      <noscript>PARTFLOW-ის გამოყენებისთვის ჩართე JavaScript.</noscript>
    </section>
  </main>
</div>`);
        html=registerWorker(html);
        delete bundle[key];
        this.emitFile({type:'asset',fileName:filename,source:html});
      }
    },
    writeBundle(options,bundle){if(shared)return;for(const asset of Object.values(bundle)){if(asset.type==='asset'&&asset.fileName.endsWith('.html'))writeFileSync(resolve(root,asset.fileName),String(asset.source));}},
  };
}
function registerWorker(html:string){
  const registration='<script>if("serviceWorker" in navigator){window.addEventListener("load",()=>navigator.serviceWorker.register(new URL("./sw.js",location.href),{scope:new URL("./",location.href).pathname,updateViaCache:"none"}).catch(()=>{}));}</script>';
  return html.includes('</body>')?html.replace('</body>',registration+'</body>'):html+registration;
}
