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
/**
 * Encode Reveal.js 2D position to a single integer.
 * Supports up to 999 vertical sub-slides per horizontal section.
 */
export function encodeSlide(h: number, v = 0) { return h * 1000 + v }
export function decodeSlide(encoded: number) {
  return { h: Math.floor(encoded / 1000), v: encoded % 1000 }
}

export function injectRevealBridge(html: string): string {
  if (html.includes('__ssb')) return html   // already injected

  const bridge = `<script>
(function(){
  if(window.__ssb)return;window.__ssb=true;
  var pending=null,ready=false;
  window.addEventListener('message',function(e){
    if(!e.data)return;
    // Explicit 2-D goto: {h, v} or legacy flat {index} encoded as h*1000+v
    if(e.data.type==='slidesync-goto'){
      var h,v;
      if(typeof e.data.h!=='undefined'){h=e.data.h;v=e.data.v||0;}
      else{h=Math.floor(e.data.index/1000);v=e.data.index%1000;}
      if(ready){try{Reveal.slide(h,v,0);}catch(x){}}
      else{pending={h:h,v:v};}
    }
    // Logical next / prev — Reveal handles 2-D traversal
    if(e.data.type==='slidesync-next'){if(ready){try{Reveal.next();}catch(x){}}}
    if(e.data.type==='slidesync-prev'){if(ready){try{Reveal.prev();}catch(x){}}}
  });
  function countTotal(){
    try{
      if(typeof Reveal.getTotalSlides==='function') return Reveal.getTotalSlides();
      var hs=Reveal.getHorizontalSlides?Reveal.getHorizontalSlides():[];
      var n=0;
      for(var i=0;i<hs.length;i++){
        var vs=hs[i].querySelectorAll(':scope > section');
        n+=vs.length>0?vs.length:1;
      }
      return n||1;
    }catch(x){return 1;}
  }
  function onReady(){
    ready=true;
    var total=countTotal();
    window.parent.postMessage({type:'slidesync-ready',total:total},'*');
    if(pending){try{Reveal.slide(pending.h,pending.v,0);}catch(x){}}
  }
  function init(){
    if(typeof Reveal==='undefined'){setTimeout(init,100);return;}
    try{Reveal.configure({
      hash:false,history:false,
      keyboard:false,touch:false,controls:false,
      progress:false,mouseWheel:false
    });}catch(x){}
    if(typeof Reveal.isReady==='function'&&Reveal.isReady()){onReady();}
    else{Reveal.on('ready',onReady);}
    Reveal.on('slidechanged',function(ev){
      var h=ev.indexh||0,v=ev.indexv||0;
      try{window.parent.postMessage({
        type:'slidesync-changed',
        h:h, v:v,
        encoded:h*1000+v,
        total:countTotal()
      },'*');}catch(x){}
    });
  }
  init();
})();
<\/script>`

  const idx = html.lastIndexOf('</body>')
  if (idx !== -1) return html.substring(0, idx) + bridge + html.substring(idx)
  return html + bridge
}
