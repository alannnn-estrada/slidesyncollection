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
 * Encode Reveal.js 2D position + fragment to a single integer.
 *
 * Scheme: (f+1)*1000000 + h*1000 + v
 *   f = -1 (no fragment shown) → (0)*1000000 + h*1000 + v = h*1000+v  ← same as old scheme
 *   f ≥ 0                      → (f+1)*1000000 + h*1000 + v
 *
 * Backward compatible: old stored values (h*1000+v) decode correctly with f=-1.
 */
export function encodeSlide(h: number, v = 0, f = -1) {
  return (f + 1) * 1000000 + h * 1000 + v
}

export function decodeSlide(encoded: number) {
  const rawF = Math.floor(encoded / 1000000)
  const f = rawF - 1                          // -1 = no fragment
  const rem = encoded % 1000000
  const h = Math.floor(rem / 1000)
  const v = rem % 1000
  return { h, v, f }
}

export function injectRevealBridge(html: string): string {
  if (html.includes('__ssb')) return html   // already injected

  const bridge = `<script>
(function(){
  if(window.__ssb)return;window.__ssb=true;
  var pending=null,ready=false;

  function encPos(h,v,f){return(f+1)*1000000+h*1000+v;}

  // Get current h,v from Reveal state (reliable; only indexf is unreliable)
  function getHV(){
    try{var s=Reveal.getState();return{h:s.indexh||0,v:s.indexv||0};}catch(x){}
    return{h:0,v:0};
  }

  // Get highest data-fragment-index among visible .fragments on a slide (-1 if none)
  function lastVisibleFragIdx(slide){
    if(!slide)return -1;
    try{
      var vis=slide.querySelectorAll('.fragment.visible');
      if(!vis.length)return -1;
      var max=-1;
      for(var i=0;i<vis.length;i++){
        var fi=parseInt(vis[i].getAttribute('data-fragment-index'),10);
        if(!isNaN(fi)&&fi>max)max=fi;
      }
      return max;
    }catch(x){return -1;}
  }

  // Navigate to absolute (h, v, f) — compatible with Reveal 3/4/5
  function goTo(h,v,f){
    try{
      if(typeof Reveal.slide==='function'){
        if(f>=0){Reveal.slide(h,v,f);}
        else{Reveal.slide(h,v);}
      } else if(typeof Reveal.navigateTo==='function'){
        Reveal.navigateTo({indexh:h,indexv:v});
      }
    }catch(x){}
  }

  window.addEventListener('message',function(e){
    if(!e.data)return;
    if(e.data.type==='slidesync-goto'){
      var h,v,f;
      if(typeof e.data.h!=='undefined'){
        h=+e.data.h;v=+(e.data.v||0);
        f=(typeof e.data.f==='number')?+e.data.f:-1;
      } else {
        var enc=+e.data.index;
        var rawF=Math.floor(enc/1000000);
        f=rawF-1;
        var rem=enc%1000000;
        h=Math.floor(rem/1000);v=rem%1000;
      }
      if(ready){goTo(h,v,f);}
      else{pending={h:h,v:v,f:f};}
    }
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
    if(pending){
      var p=pending; pending=null;
      setTimeout(function(){goTo(p.h,p.v,p.f);},80);
    }
  }

  function init(){
    if(typeof Reveal==='undefined'){setTimeout(init,100);return;}
    try{Reveal.configure({
      hash:false,history:false,
      controls:false,progress:false,mouseWheel:false
    });}catch(x){}
    if(typeof Reveal.isReady==='function'&&Reveal.isReady()){onReady();}
    else if(typeof Reveal.on==='function'){Reveal.on('ready',onReady);}
    else{setTimeout(onReady,500);}

    // Use event data directly — avoids Reveal.getState().indexf which can be stale/wrong
    try{Reveal.on('slidechanged',function(e){
      var h=e.indexh||0,v=e.indexv||0;
      var f=lastVisibleFragIdx(e.currentSlide);
      window.parent.postMessage({
        type:'slidesync-changed',h:h,v:v,f:f,
        encoded:encPos(h,v,f),total:countTotal()
      },'*');
    });}catch(x){}

    try{Reveal.on('fragmentshown',function(e){
      var hv=getHV();
      var frag=e.fragment;
      var f=frag?parseInt(frag.getAttribute('data-fragment-index'),10):-1;
      if(isNaN(f))f=-1;
      window.parent.postMessage({
        type:'slidesync-changed',h:hv.h,v:hv.v,f:f,
        encoded:encPos(hv.h,hv.v,f),total:countTotal()
      },'*');
    });}catch(x){}

    try{Reveal.on('fragmenthidden',function(e){
      var hv=getHV();
      // Find the current slide element (ancestor section)
      var slide=null;
      try{slide=e.fragment?e.fragment.closest('.slides section'):null;}catch(x){}
      if(!slide)try{slide=e.fragment?e.fragment.closest('section'):null;}catch(x){}
      var f=lastVisibleFragIdx(slide);
      window.parent.postMessage({
        type:'slidesync-changed',h:hv.h,v:hv.v,f:f,
        encoded:encPos(hv.h,hv.v,f),total:countTotal()
      },'*');
    });}catch(x){}
  }
  init();
})();
<\/script>`

  const idx = html.lastIndexOf('</body>')
  if (idx !== -1) return html.substring(0, idx) + bridge + html.substring(idx)
  return html + bridge
}
