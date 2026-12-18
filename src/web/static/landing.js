'use strict';

window.MetalQCLanding = (() => {
  const products = [
    ['metal_nut','金属螺母','HEX NUT','M12 2 21 7v10l-9 5-9-5V7Z M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0'],
    ['screw','金属螺丝','SCREW','m15 3 6 6 1-3-4-4z M14 5 3 16l-1 6 6-1L19 10 M12 7l1 8M9 10l1 8m-4-5 1 8'],
    ['grid','金属网格','WIRE MESH','M3 3h18v18H3z M9 3v18m6-18v18M3 9h18M3 15h18']
  ];
  const glyph = path => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.55"><path d="${path}"/></svg>`;
  const arrow = glyph('M4 12h16m-6-6 6 6-6 6');
  const brand = '<img src="/static/mq.svg" width="42" height="42" alt=""><strong>MetalQC</strong>';
  const steps = [
    ['选择工件','上传单张图像或同类批次。螺丝由系统自动匹配视角。','M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5M7 12h10m-5-5v10'],
    ['按风险分流','已建库工件先在本地评分。灰区再由视觉模型结合知识库分析。','M12 3v6m-8 6v-3q0-3 3-3h10q3 0 3 3v3M12 9v6M2 16h4v5H2zm8 0h4v5h-4zm8 0h4v5h-4z'],
    ['归档与复核','符合条件的正常件自动归档，疑似缺陷标记隔离。例外和抽查转人工。','M3 5h18v4H3zM5 9v12h14V9m-10 6 2 2 4-4'],
    ['追溯与迭代','回看原判与人工标签，导出报告。获批样本经筛选后用于候选版本评估。','M4 6v5h5M20 18v-5h-5M4 11a8 8 0 0 1 15-3M20 13a8 8 0 0 1-15 3']
  ];
  const html = `
  <section id="landing-screen" class="landing-screen" aria-label="MetalQC 系统首页">
    <header class="landing-header">
      <a class="landing-logo" href="#home" aria-label="MetalQC 系统首页">${brand}<span>金属表面智能质检</span></a>
      <nav class="landing-nav" aria-label="首页导航">
        <a class="landing-nav-enter" href="#detect">进入工作台 ${arrow}</a>
      </nav>
    </header>
    <main id="landing-main" class="landing-main" tabindex="-1">
      <section class="landing-hero" aria-labelledby="landing-title">
        <div class="hero-chamber" aria-hidden="true"></div>
        <div class="hero-scene">
          <div class="hero-text">
            <p class="hero-overline"><i></i>双链路智能质检系统</p>
            <h1 id="landing-title">洞察金属表面<br><span>让缺陷有迹可循</span></h1>
            <div class="hero-actions">
              <a class="landing-cta" href="#detect">进入检测工作台 ${arrow}</a>
              <a class="landing-secondary" href="#capabilities">${glyph('M3 5h18v14H3z M3 15l5-5 4 4 2-2 7 6 M16 8h.1')} 查看检测示例</a>
            </div>
          </div>
          <div class="optics" aria-label="工件外观示意" role="group">
            ${products.map(([key,name],i)=>`<img data-render="${key}" src="/static/landing/${key}.webp" alt="${name} · 工业扫描示意图" width="1254" height="1254" fetchpriority="${i?'low':'high'}" aria-hidden="${!!i}">`).join('')}
            <div class="beam" aria-hidden="true"></div>
            <div class="sight" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
          </div>
        </div>
        <div class="product-dock">
          <div class="product-choices" role="group" aria-label="选择工件类型">
            ${products.map(([key,name,en,path],i)=>`<button type="button" data-preview="${key}" aria-pressed="${!i}">${glyph(path)}<span>${name}<small>${en}</small></span></button>`).join('')}
          </div>
          <a href="#capabilities" class="explore">向下探索 ${glyph('M12 4v16m-6-6 6 6 6-6')}</a>
        </div>
      </section>
      <section id="capabilities" class="landing-block" aria-labelledby="capabilities-title">
        <div class="evidence-layout">
          <div class="evidence-text">
            <p class="hero-overline"><i></i>检测示例</p>
            <h2 id="capabilities-title">一张原图，一处划痕</h2>
            <p>拖动分界线，对照螺母表面的纹理和模型响应。红色较深的区域值得重点查看。</p>
            <dl>
              <div><dt>样本来源</dt><dd>MVTec AD · 金属螺母</dd></div>
              <div><dt>检测依据</dt><dd>整图异常评分与局部热力图</dd></div>
            </dl>
            <a href="#detect" class="inline-cta" data-open-nut>检测螺母 ${arrow}</a>
          </div>
          <figure class="evidence-figure">
            <div class="evidence-compare">
              <img src="/static/landing/nut-original.png" alt="螺母划痕样品原图" loading="lazy" width="1024" height="1024">
              <img src="/static/landing/nut-response.png" alt="同一螺母的异常热力图" loading="lazy" width="1024" height="1024">
              <span>工件原图</span><span>局部热图</span>
              <div class="evidence-line" aria-hidden="true"><b>${glyph('M9 8l-4 4 4 4m6-8 4 4-4 4')}</b></div>
              <input type="range" id="evidence-range" min="0" max="100" value="48" aria-label="拖动对照原图和热图">
            </div>
            <figcaption>热图辅助定位，质量结论还需结合原图与检验标准。</figcaption>
          </figure>
        </div>
      </section>
      <section id="workflow" class="landing-block" aria-labelledby="workflow-title">
        <p class="hero-overline"><i></i>检验流程</p>
        <div class="workflow-heading"><h2 id="workflow-title">从工件入检到质量追溯</h2>
          <a href="#detect" class="inline-cta">开始检验 ${arrow}</a>
        </div>
        <ol class="process-rail">${steps.map(([name,body,path],i)=>`<li><div>${glyph(path)}<span>0${i+1}</span></div><h3>${name}</h3><p>${body}</p></li>`).join('')}</ol>
      </section>
    </main>
    <footer class="landing-footer"><a href="#home" class="landing-logo">${brand}</a><a href="#home">返回顶部 ${arrow}</a></footer>
  </section>`;

  function initMotion(hero, advance){
    if(!window.matchMedia || !window.requestAnimationFrame)return;
    const preference=window.matchMedia('(prefers-reduced-motion: reduce)');
    let visible=!window.IntersectionObserver, frame=0, last=null;
    function tick(now){
      const elapsed=last===null?0:now-last;
      last=now;
      advance(elapsed);
      frame=requestAnimationFrame(tick);
    }
    function sync(){
      const running=visible && !document.hidden && !preference.matches;
      hero.classList.toggle('motion-active',running);
      if(running && !frame)frame=requestAnimationFrame(tick);
      if(!running && frame){
        cancelAnimationFrame(frame);
        frame=0;
        last=null;
      }
    }
    preference.addEventListener('change',sync);
    document.addEventListener('visibilitychange',sync);
    if(window.IntersectionObserver){
      new IntersectionObserver(([entry])=>{
        visible=entry.isIntersecting;
        sync();
      },{threshold:.25}).observe(hero);
    }
    sync();
  }

  function init(onEnter){
    const root=document.getElementById('landing-screen');
    const slider=root.querySelector('#evidence-range');
    const labels=slider.parentElement.querySelectorAll('span');
    function compare(){
      const cut=Number(slider.value);
      slider.parentElement.style.setProperty('--cut',cut+'%');
      slider.setAttribute('aria-valuetext',`原图 ${cut}%，热图 ${100-cut}%`);
      labels[0].hidden=cut<30;
      labels[1].hidden=cut>70;
    }
    slider.addEventListener('input',compare);
    compare();
    root.querySelectorAll('a[href="#home"]').forEach(link=>link.addEventListener('click',e=>{
      if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey)window.scrollTo(0,0);
    }));
    const switches=root.querySelectorAll('[data-preview]');
    const illustrations=[...root.querySelectorAll('[data-render]')];
    const interval=2000;
    const choices=root.querySelector('.product-choices');
    let current=0, elapsed=0, chosen=null, returning=false;
    function preview(key){
      current=products.findIndex(([id])=>id===key);
      elapsed=0;
      choices.style.setProperty('--progress','0');
      switches.forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.preview===key)));
      illustrations.forEach(el=>el.setAttribute('aria-hidden',String(el.dataset.render!==key)));
    }
    function pin(key){
      chosen=key;
      choices.classList.toggle('pinned',!!key);
      switches.forEach(btn=>{
        if(key && btn.dataset.preview===key)btn.title='再次点击，恢复自动轮播';
        else btn.removeAttribute('title');
      });
    }
    switches.forEach(btn=>btn.addEventListener('click',()=>{
      const key=btn.dataset.preview;
      pin(key===chosen?null:key);
      preview(key);
    }));
    initMotion(root.querySelector('.landing-hero'),delta=>{
      if(chosen || choices.matches(':focus-within, :hover'))return;
      elapsed+=delta;
      if(elapsed>=interval){
        const next=(current+1)%products.length;
        const image=illustrations[next];
        if(image.complete && image.naturalWidth){
          const overflow=elapsed-interval;
          preview(products[next][0]);
          if(overflow<interval)elapsed=overflow;
        }
      }
      choices.style.setProperty('--progress',String(Math.min(1,elapsed/interval)));
    });
    root.querySelectorAll('a[href="#detect"]').forEach(a=>a.addEventListener('click',e=>{
      if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
      // Auto-preview must never overwrite a returning user's active inspection.
      const key=a.hasAttribute('data-open-nut')?'metal_nut':chosen || (!returning && products[current][0]);
      if(key)onEnter(key);
    }));
    // On return, match the existing inspection and keep any in-progress record.
    return key=>{
      returning=true;
      pin(null);
      preview(products.some(([id])=>id===key)?key:products[0][0]);
    };
  }
  return {html,init};
})();
