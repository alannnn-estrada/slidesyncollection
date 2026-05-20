// ── Helpers shared between server (API routes) and client components ──────────

const REVEAL_INDICATORS = ['reveal.js', 'Reveal.initialize', 'RevealJS']

export function isRevealPresentation(html: string): boolean {
  return REVEAL_INDICATORS.some((s) => html.includes(s))
}

export function isStandaloneHtmlDocument(html: string): boolean {
  const t = html.trimStart().substring(0, 50).toLowerCase()
  return t.startsWith('<!doctype') || t.startsWith('<html')
}

/** Wrap a raw HTML fragment in a minimal dark-themed document. */
export function buildIframeContent(content: string): string {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>*{box-sizing:border-box}body{margin:0;background:#0a0a10;color:#f1f5f9;font-family:system-ui,sans-serif}</style></head><body>${content}</body></html>`
}

/**
 * Inject the SlideSyncollection postMessage bridge into a Reveal.js HTML file.
 * Idempotent — guarded by window.__ssb, safe to call twice.
 *
 * Previous bug: regex `/<\/body>(?=[^<]*$)/` failed when `</html>` follows
 * `</body>` because the lookahead requires "no < until end of string".
 * Fix: use lastIndexOf instead.
 */
export function injectRevealBridge(html: string): string {
  if (html.includes('__ssb')) return html   // already injected

  const bridge = `<script>
(function(){
  if(window.__ssb)return;window.__ssb=true;
  var pending=-1,ready=false;
  window.addEventListener('message',function(e){
    if(!e.data)return;
    if(e.data.type==='slidesync-goto'){
      if(ready){try{Reveal.slide(e.data.index,0,0);}catch(x){}}
      else{pending=e.data.index;}
    }
  });
  function onReady(){
    ready=true;
    var h=1;
    try{
      h=(typeof Reveal.getHorizontalSlides==='function'&&Reveal.getHorizontalSlides().length)||
        (typeof Reveal.getTotalSlides==='function'&&Reveal.getTotalSlides())||1;
    }catch(x){}
    window.parent.postMessage({type:'slidesync-ready',total:h},'*');
    if(pending>=0){try{Reveal.slide(pending,0,0);}catch(x){}}
  }
  function init(){
    if(typeof Reveal==='undefined'){setTimeout(init,100);return;}
    // Disable ALL user navigation — slides only change via postMessage from parent
    try{Reveal.configure({
      hash:false,history:false,
      keyboard:false,touch:false,controls:false,
      progress:false,mouseWheel:false
    });}catch(x){}
    if(typeof Reveal.isReady==='function'&&Reveal.isReady()){onReady();}
    else{Reveal.on('ready',onReady);}
    Reveal.on('slidechanged',function(ev){
      try{window.parent.postMessage({type:'slidesync-changed',index:ev.indexh},'*');}catch(x){}
    });
  }
  init();
})();
<\/script>`

  const idx = html.lastIndexOf('</body>')
  if (idx !== -1) return html.substring(0, idx) + bridge + html.substring(idx)
  return html + bridge
}
