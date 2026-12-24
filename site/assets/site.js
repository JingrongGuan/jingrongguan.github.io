(() => {
  'use strict';
  const root = document.documentElement;
  const themeKey = 'jingrong-appearance';
  const param = new URL(location.href).searchParams.get('theme');
  let theme = 'light';
  try { theme = localStorage.getItem(themeKey) || theme; } catch {}
  if (param === 'light' || param === 'dark') theme = param;
  if (history.state?.appearance) theme=history.state.appearance;
  root.dataset.theme = theme;
  const local = location.protocol === 'file:';
  // The tab icon follows the system's light or dark setting. Browsers differ in honouring the media query inside
  // favicon.svg or on <link media>, so the matching PNG is set here, and set again when the setting changes.
  const darkOS = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
  const setIcon = () => {
    const href = 'assets/favicon-' + (darkOS && darkOS.matches ? 'dark' : 'light') + '.png';
    document.querySelectorAll('link[rel~="icon"]').forEach(l => l.remove());
    const l = document.createElement('link'); l.rel = 'icon'; l.type = 'image/png'; l.href = href;
    document.head.appendChild(l);
  };
  setIcon();
  if (darkOS) (darkOS.addEventListener ? darkOS.addEventListener('change', setIcon) : darkOS.addListener(setIcon));
  document.addEventListener('DOMContentLoaded', () => {
    const $ = id => document.getElementById(id);
    // The pages link to clean addresses ("research", "./"), which GitHub Pages serves; on disk, point them at the files.
    if (local) document.querySelectorAll('a[href]').forEach(a => {
      const raw = a.getAttribute('href'), m = raw.match(/^(\.\/|[a-z0-9-]+)(#.*)?$/);
      if (m) a.setAttribute('href', (m[1] === './' ? 'index' : m[1]) + '.html' + (m[2] || ''));
    });
    const themeButton = $('theme');
    function applyMode(mode) {
      root.dataset.theme = mode;
      const dark = mode === 'dark';
      themeButton.setAttribute('aria-pressed', String(dark));
      themeButton.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
      try { localStorage.setItem(themeKey, mode); } catch {}
      try { history.replaceState({appearance:mode},''); } catch {}
      // Opened from disk only: some browsers scope file storage to each document, so the choice rides along in the link.
      if (local) document.querySelectorAll('a[href]').forEach(a => {
        const raw = a.getAttribute('href');
        if (!/^[a-z0-9-]+\.html(?:\?|#|$)/.test(raw)) return;
        const [base, hash = ''] = raw.split('#');
        a.setAttribute('href', base.split('?')[0] + '?theme=' + mode + (hash ? '#' + hash : ''));
      });
    }
    applyMode(theme);
    themeButton.addEventListener('click', () => applyMode(root.dataset.theme === 'dark' ? 'light' : 'dark'));

    const menu = $('nav'), toggle = $('toggle');
    function setNav(open) {
      menu.classList.toggle('open', open);
      toggle.setAttribute('aria-expanded', String(open));
    }
    toggle.addEventListener('click', () => {
      const show = !menu.classList.contains('open');
      setNav(show);
      if (show && matchMedia('(max-width:820px)').matches) menu.querySelector('a').focus({preventScroll:true});
    });
    document.addEventListener('click', event => {
      if (!event.target.closest('#toggle') && !event.target.closest('#nav')) setNav(false);
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && menu.classList.contains('open')) {setNav(false); toggle.focus();}
    });
    matchMedia('(max-width:820px)').addEventListener('change', () => setNav(false));
    document.querySelectorAll('[data-dialog]').forEach(b => {
      const panel = $(b.dataset.dialog);
      b.addEventListener('click', () => {
        if (menu.classList.contains('open')) {setNav(false);toggle.focus();}
        panel.showModal();
      });
      panel.querySelector('[data-close]').addEventListener('click', () => panel.close());
      panel.addEventListener('click', event => {
        if (event.target !== panel) return;
        const {left,top,right,bottom}=panel.getBoundingClientRect();
        if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) panel.close();
      });
    });

    const copyButton = $('copy');
    if (copyButton) {
      const bib = $('bib'), status = copyButton.querySelector('span'), help = $('copy-help');
      let timer;
      function restore() {
        clearTimeout(timer);
        status.textContent='Copy BibTeX';
        help.textContent='';
        copyButton.classList.remove('copied');
      }
      $('cite').addEventListener('close',restore);
      copyButton.addEventListener('click', async () => {
        restore();
        try {
          await navigator.clipboard.writeText(bib.textContent);
        } catch {
          const selection=window.getSelection(), range=document.createRange();
          range.selectNodeContents(bib);
          selection.removeAllRanges();
          selection.addRange(range);
          let ok = false;
          try {ok = document.execCommand('copy');} catch {}
          if (!ok) {
            help.textContent='The entry is selected. Press Ctrl+C (Windows) or ⌘C (Mac) to copy it.';
            return;
          }
          selection.removeAllRanges();
        }
        status.textContent='Copied';
        copyButton.classList.add('copied');
        timer=setTimeout(restore,2100);
      });
    }

    // The portrait: the bunny peeks out on the side opposite to where the pointer entered.
    document.querySelectorAll('.picture').forEach(pic=>{
      const peek={left:'right',right:'left',top:'bottom',bottom:'top'};
      pic.addEventListener('pointerenter',e=>{
        const r=pic.getBoundingClientRect(), d={left:e.clientX-r.left,right:r.right-e.clientX,top:e.clientY-r.top,bottom:r.bottom-e.clientY};
        const side=Object.keys(d).reduce((a,b)=>d[a]<=d[b]?a:b);
        // from the top it would come out over the name below, so it takes the side away from the pointer instead
        pic.dataset.peek=side==='top' ? (d.left<d.right?'right':'left') : peek[side];
      });
      // On a touch screen there is no pointer to follow: a tap on one half sends it out of the other side for two seconds.
      let hide;
      pic.addEventListener('pointerup',e=>{
        if (e.pointerType==='mouse') return;
        const r=pic.getBoundingClientRect();
        pic.dataset.tap=e.clientX-r.left<r.width/2 ? 'right' : 'left';
        pic.classList.add('peeking');
        clearTimeout(hide);
        hide=setTimeout(()=>pic.classList.remove('peeking'),2000);
      });
    });

    // Recent News: the list is as tall as its first five items; the rest scroll inside it.
    const newsList=$('news-list');
    if (newsList) {
      const limit=Number(newsList.dataset.visible)||5;
      const fit=()=>{
        const items=newsList.children;
        if (items.length<=limit) { newsList.classList.remove('scrolls'); newsList.style.removeProperty('max-height'); return; }
        newsList.classList.add('scrolls');
        newsList.style.maxHeight=(items[limit].offsetTop-newsList.offsetTop)+'px';
      };
      fit();
      if ('ResizeObserver' in window) new ResizeObserver(fit).observe(newsList.parentElement); else addEventListener('resize',fit);
    }

    // Photo Gallery: one slideshow per place, rows that rise into view, and a viewer on each place's page.
    const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Each place plays its photos with a cross-fade. The numbered bar under the photo on show fills as it
    // plays; when it is full, the next photo comes (and after the last, the first). The bar's animation is
    // the clock, so pausing it pauses the show: on hover or keyboard focus, off screen, or in a hidden tab.
    // Under reduced motion nothing plays by itself.
    document.querySelectorAll('.g-show').forEach((show,n)=>{
      const place=show.closest('.g-place'), slides=[...show.querySelectorAll('.g-slide')];
      const dots=[...place.querySelectorAll('.g-dots button')];
      let at=0;
      const go=i=>{
        at=(i+slides.length)%slides.length;
        slides.forEach((s,k)=>{const on=k===at;s.classList.toggle('active',on);
          if(on){s.removeAttribute('tabindex');s.removeAttribute('aria-hidden');}else{s.setAttribute('tabindex','-1');s.setAttribute('aria-hidden','true');}});
        dots.forEach((d,k)=>{d.setAttribute('aria-pressed',String(k===at));d.classList.toggle('done',k<at);
          const bar=d.querySelector('i');if(k===at)bar.replaceWith(bar.cloneNode());});   // restart its fill
        show.dataset.at=String(at+1);
      };
      show.dataset.at='1';
      show.querySelector('.prev').addEventListener('click',()=>go(at-1));
      show.querySelector('.next').addEventListener('click',()=>go(at+1));
      dots.forEach((d,k)=>d.addEventListener('click',()=>go(k)));
      if (reduce || slides.length<2) return;
      place.style.setProperty('--g-time',(3.6+(n%3)*0.25)+'s');   // slightly different paces, so places do not turn together
      place.addEventListener('animationend',e=>{if(e.animationName==='g-fill')go(at+1);});
      const hold=v=>()=>place.classList.toggle('held',v);
      place.addEventListener('pointerenter',hold(true));place.addEventListener('pointerleave',hold(false));
      place.addEventListener('focusin',hold(true));place.addEventListener('focusout',hold(false));
      if ('IntersectionObserver' in window) new IntersectionObserver(es=>{
        // Back in view after being away: start again from the best photo, so every visit opens with it.
        const e=es[0], on=e.isIntersecting&&e.intersectionRatio>=0.39;
        if (!e.isIntersecting) place.dataset.away='1';
        else if (on && place.dataset.away) {go(0);delete place.dataset.away;}
        place.classList.toggle('playing',on);
      },{threshold:[0,0.4]}).observe(show);
      else place.classList.add('playing');
    });
    const places=[...document.querySelectorAll('.g-place')];
    if (places.length && 'IntersectionObserver' in window && !reduce) {
      root.classList.add('js');
      const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target);}}),{threshold:0.12});
      places.forEach(r=>io.observe(r));
    }
    // A place's page: photos in rows of one height each. A row takes photos in order while it has room: on a wide
    // screen up to three, of which at most two landscape (and only two if both are); on a phone a landscape photo
    // stands alone and portraits go in pairs. No row is taller than maxH, so a lone last photo is not blown up.
    document.querySelectorAll('.pl-grid').forEach(grid=>{
      const items=[...grid.querySelectorAll('.photo')].map(el=>{
        const img=el.querySelector('img');
        return {el, ar:img ? img.width/img.height : 1.5};
      });
      const layout=()=>{
        grid.querySelectorAll('.pl-break').forEach(b=>b.remove());
        const W=grid.clientWidth, gap=parseFloat(getComputedStyle(grid).columnGap)||0;
        if (!W) return;
        const phone=W<560, maxN=phone?2:W<760?2:3, maxLand=phone?1:2, maxSum=phone?1.6:3.0, maxH=phone?520:Math.min(560,W*0.62);
        const land=x=>x.ar>1.05, rows=[];
        for (const it of items) {
          const row=rows[rows.length-1];
          if (row) {
            const next=[...row,it], nLand=next.filter(land).length, sum=next.reduce((s,x)=>s+x.ar,0);
            const twoWide=next.length===2&&nLand===2&&!phone;
            if (next.length<=maxN && nLand<=maxLand && (sum<=maxSum||twoWide) && !(nLand===2&&next.length>2)) {row.push(it);continue;}
          }
          rows.push([it]);
        }
        rows.forEach((row,r)=>{
          const sum=row.reduce((s,x)=>s+x.ar,0), h=Math.min(maxH,(W-gap*(row.length-1))/sum);
          row.forEach(x=>{x.el.style.width=Math.floor(x.ar*h)+'px';});
          if (r<rows.length-1) {const b=document.createElement('span');b.className='pl-break';b.setAttribute('aria-hidden','true');row[row.length-1].el.after(b);}
        });
      };
      layout();
      if ('ResizeObserver' in window) {let w=grid.clientWidth;new ResizeObserver(()=>{if(grid.clientWidth!==w){w=grid.clientWidth;layout();}}).observe(grid);}
    });
    const box=$('lightbox'), head=document.querySelector('.pl-head');
    if (box && head) {
      const view=$('lb-view'), place=$('lb-place'), count=$('lb-count'), stage=box.querySelector('.lb-stage');
      const list=[...document.querySelectorAll('.pl-grid .photo')].map(btn=>({btn,card:btn.querySelector('.card')}));
      let at=0, opener=null;
      const art=card=>{
        const img=card.querySelector('img');
        if (img) {const big=document.createElement('img');big.src=card.dataset.src;big.alt=img.alt;return big;}
        const copy=card.cloneNode(true);copy.setAttribute('aria-hidden','true');return copy;
      };
      const region=head.dataset.region, here=head.dataset.name+(region&&region!=='Here and there'?', '+region:'');
      const showPhoto=(i,dir=1)=>{
        at=(i+list.length)%list.length;
        const slide=art(list[at].card);
        slide.classList.add('slide'); if (dir<0) slide.classList.add('back');
        view.replaceChildren(slide);
        count.textContent='Photo '+(at+1)+' of '+list.length;
        place.textContent=list[at].card.dataset.place||here;   // photos of 'Other places' carry their own place
        const d=list[at].card.dataset.date;
        $('lb-date').textContent=d||'';   // an undated photo shows its place alone
      };
      list.forEach((x,k)=>x.btn.addEventListener('click',()=>{opener=x.btn;showPhoto(k);box.showModal();}));
      $('lb-prev').addEventListener('click',()=>showPhoto(at-1,-1));
      $('lb-next').addEventListener('click',()=>showPhoto(at+1,1));
      box.querySelector('[data-close]').addEventListener('click',()=>box.close());
      box.addEventListener('keydown',e=>{if(e.key==='ArrowLeft')showPhoto(at-1,-1);if(e.key==='ArrowRight')showPhoto(at+1,1);});
      box.addEventListener('click',e=>{if(e.target===box||e.target===stage)box.close();});   // a click on the dark around the photo closes it
      box.addEventListener('close',()=>{view.replaceChildren();if(opener)opener.focus();});
    }

    // Floating Back to top: shows after some scrolling; the rabbit hops when clicked.
    const up=document.querySelector('.float-top');
    if (up) {
      let ticking=false;
      const foot=document.querySelector('.site-footer');
      const check=()=>{
        up.classList.toggle('show',scrollY>400);
        // Rise above the footer so the button never covers its icons.
        const over=foot?innerHeight-foot.getBoundingClientRect().top:0;
        up.classList.toggle('lift',over>0); up.style.setProperty('--lift',Math.max(0,over)+'px');
        ticking=false;
      };
      addEventListener('scroll',()=>{if(!ticking){ticking=true;requestAnimationFrame(check);}},{passive:true});
      up.addEventListener('click',()=>{up.classList.remove('hop');void up.offsetWidth;up.classList.add('hop');});
      check();
    }

    const progress=document.querySelector('.progress');
    if (progress) {
      let pending=false;
      const paint=() => {
        const remaining = root.scrollHeight-innerHeight;
        const fraction = Math.min(1,Math.max(0,scrollY/Math.max(1,remaining)));
        progress.classList.toggle('active',remaining>50 && scrollY>75);
        const amount = Math.min(innerWidth-16,Math.max(16,innerWidth*fraction));
        progress.firstElementChild.style.width=amount+'px';
        pending=false;
      };
      const queue=()=>{ if (!pending) {pending=true;requestAnimationFrame(paint);} };
      addEventListener('scroll',queue,{passive:true});
      addEventListener('resize',queue);
      queue();
    }
  });
})();
