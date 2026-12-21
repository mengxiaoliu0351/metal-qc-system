'use strict';

// The browser only presents API results; thresholds and inference stay on the server.
const $ = id => document.getElementById(id);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths = {
  nut:'M12 2 21 7v10l-9 5-9-5V7z M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  screw:'m4 4 4-2 5 5-2 2 10 10-1 3-3-1L7 11l-2 2-4-5z M9 15l6-3m-3 6 6-3m-3 6 6-3',
  mesh:'M3 3h18v18H3z M9 3v18m6-18v18M3 9h18M3 15h18',
  scan:'M8 3H4a1 1 0 0 0-1 1v4m13-5h4a1 1 0 0 1 1 1v4M3 16v4a1 1 0 0 0 1 1h4m8 0h4a1 1 0 0 0 1-1v-4M7 12h10m-5-5v10',
  grid:'M3 3h7v7H3Zm11 0h7v7h-7ZM3 14h7v7H3Zm11 0h7v7h-7Z',
  layers:'m12 3 10 5-10 5L2 8Zm-10 9 10 5 10-5M2 17l10 5 10-5',
  clock:'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
  spark:'m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5ZM20 2v4m-2-2h4',
  upload:'M12 16V3m-5 5 5-5 5 5M4 15v5a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-5',
  arrow:'M4 12h16m-6-6 6 6-6 6', check:'m5 12 4 4L19 6',
  alert:'m10.3 4-8 14a2 2 0 0 0 1.7 3h16a2 2 0 0 0 1.7-3l-8-14a2 2 0 0 0-3.4 0ZM12 9v4m0 4h.01',
  file:'M14 2H5a1 1 0 0 0-1 1v18a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V8Zm0 0v6h6M8 13h8m-8 4h5',
  refresh:'M20 7a9 9 0 1 0 1 8M20 3v5h-5', plus:'M12 5v14M5 12h14',
  zoom:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5 6 6M7 10h6m-3-3v6',
  x:'m6 6 12 12M6 18 18 6', search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0m-2 5.5 5 5'
};
const icon = (name, small = false) => `<svg class="icon${small?' small':''}" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name] || paths.scan}"/></svg>`;
const routes = {
  low_risk:{label:'低风险 · 本地快检',short:'低风险',tone:'low',symbol:'check',hint:'未发现明显异常线索',end:'本地'},
  vlm_review:{label:'灰区 · 深度分析',short:'灰区分析',tone:'gray',symbol:'search',hint:'VLM + RAG 后自动归档或转人工',end:'云端'},
  high_risk:{label:'高风险 · 本地提示',short:'高风险',tone:'high',symbol:'alert',hint:'疑似缺陷，按策略隔离与抽查',end:'本地'},
  input_review:{label:'输入待核验',short:'输入待核验',tone:'gray'},
  family_review:{label:'产品族例外复核',short:'族内待核验',tone:'gray'},
  processing_error:{label:'处理异常',short:'处理异常',tone:'high'},
  general:{label:'通用视觉直检',short:'通用直检',tone:'general'},
  fast:{label:'本地快检（旧版）',short:'快检·旧版',tone:'neutral'},
  slow:{label:'深度分析（旧版）',short:'深度·旧版',tone:'neutral'}
};
const routeInfo = key => routes[key] || {label:'未记录路由',short:'未记录',tone:'neutral'};
const badge = key => {const r=routeInfo(key); return `<span class="badge ${r.tone}">${esc(r.short)}</span>`;};
const fmt = n => Number.isFinite(n) ? n.toFixed(4) : '—';
const imageSrc = b64 => `data:image/png;base64,${b64}`;
const assistantProbe = size => `<img class="assistant-probe" src="/static/assistant-probe.webp" alt="" width="${size}" height="${size}" decoding="async" loading="lazy">`;
const pages = {detect:['工件检验','01 / INSPECTION','选择工件类型，上传图片或使用演示试件。','scan'],batch:['批次检验','02 / BATCH','同一产品逐件检测，汇总本批次结果。','layers'],review:['人工复核','03 / REVIEW','核对最终标签与系统原始判定。','check'],history:['检验档案','04 / RECORDS','按工件、风险或处置状态查找记录，回看图像与报告。','file'],iterations:['模型迭代','05 / ITERATION','复核样本驱动的模型与阈值评估。','refresh'],dashboard:['质效分析','06 / STATISTICS','查看处理结果、复核发现和本期抽查。','grid'],assistant:['AI 辅助判读','07 / CONSULTATION','结合当前工件图像、检测记录和适用标准问答。','search']};
const heading = (key, action='') => `<div class="page-heading"><div class="heading-copy"><span class="eyebrow">${pages[key][1]}</span><h1>${pages[key][0]}</h1><p>${pages[key][2]}</p></div>${action}</div>`;
pages.products=['研发设置','08 / SETTINGS','查看当前配置、管理样本库或查阅研究资料。','plus'];
const button = (id,text,symbol='arrow',kind='secondary',disabled=false) => `<button id="${id}" class="button ${kind}"${disabled?' disabled':''}>${icon(symbol)}<span>${text}</span></button>`;
const empty = (symbol,title,text) => `<div class="empty-state">${icon(symbol)}<h3>${esc(title)}</h3><p>${esc(text)}</p></div>`;
const productSelect = id => `<div class="field"><label for="${id}">检测对象</label><select id="${id}"><option value="">正在加载检测对象…</option></select></div>`;
const imageTile = (kind,title,text,sub) => `<figure class="image-tile"><figcaption><span><b class="channel-id">${kind==='original'?'A':'B'}</b>${title}</span><span id="${kind}-meta" class="mono">${kind==='original'?'NO IMAGE':'ANOMALY MAP'}</span></figcaption><button class="image-stage" id="${kind}-stage" aria-label="放大${title}" disabled><span class="viewport-reticle" aria-hidden="true"></span><span class="image-empty" id="${kind}-empty"><span class="empty-channel">${kind==='original'?'A':'B'}</span><strong id="${kind}-placeholder">${text}</strong><small>${sub}</small></span><img id="${kind}-image" alt="${title}" hidden><span class="zoom-hint">${icon('zoom')}</span></button></figure>`;
const routeRows = Object.entries(routes).filter(([k])=>['low_risk','vlm_review','high_risk'].includes(k)).map(([k,r])=>`<div class="route-row" data-route="${k}"><span class="route-symbol ${r.tone}">${icon(r.symbol,true)}</span><div><strong>${r.label}</strong><small>${r.hint}</small></div><span class="route-end">${r.end}</span></div>`).join('');

$('app').innerHTML = `${window.MetalQCLanding.html}<div id="workspace" hidden>
<header class="sidebar" aria-label="主导航">
  <a class="brand" href="#home" aria-label="返回系统首页"><img src="/static/mq.svg" alt="" width="40" height="40"><span class="brand-name">MetalQC<small>金属表面智能质检</small></span></a>
  <nav aria-label="检验功能"><div class="nav-group daily-navigation"><span class="nav-group-label">日常检验</span>${['detect','batch','review','history'].map(k=>`<button class="nav-item${k==='detect'?' active':''}" data-page="${k}" ${k==='detect'?'aria-current="page"':''}>${icon(pages[k][3],true)}<span>${pages[k][0]}</span></button>`).join('')}</div><details id="nav-advanced" class="nav-advanced"><summary>质量管理与研发</summary><div class="nav-group"><span class="nav-group-label">质量管理</span>${['dashboard','iterations'].map(k=>`<button class="nav-item" data-page="${k}">${icon(pages[k][3],true)}<span>${pages[k][0]}</span></button>`).join('')}</div><div class="nav-group" id="maintenance-nav"><span class="nav-group-label">研发维护</span></div></details></nav>
  <div class="sidebar-footer"><span class="status-dot" id="connection-dot"></span><span id="connection-text">正在连接服务</span></div>
</header>
<div class="main-shell">
  <div class="topbar"><div class="breadcrumb"><a href="#home" class="return-home">系统首页</a> <span>/</span><strong id="breadcrumb-title">工件检验</strong></div><div class="topbar-right"><button class="button secondary workspace-assistant" data-page="assistant">${assistantProbe(25)}<span>AI 助手</span></button><time id="current-date"></time></div></div>
  <main id="main" tabindex="-1">
    <section id="page-detect" class="page" aria-label="工件检验">
      ${heading('detect','<button class="text-button" id="policy-summary">正在读取作业策略…</button>')}
      <button class="text-button" id="batch-in-flight" hidden>批次处理中，查看批次进度 →</button>
      <div class="bench" id="bench" data-phase="empty">
        <section class="scope" aria-label="工件图像观察窗">
          <header><h2>${icon('scan')}<span id="scope-title">工件图像</span></h2>
            <div class="view-tools" role="group" aria-label="观察窗布局" hidden>
              <button data-view="compare" aria-pressed="true">并排</button><button data-view="blend" aria-pressed="false">滑动对比</button><button data-view="original" aria-pressed="false">原图</button><button data-view="heatmap" aria-pressed="false">热图</button>
            </div><span id="scope-id"></span>
          </header>
          <input type="file" id="file-input" accept="image/png,image/jpeg,image/webp,image/bmp" hidden>
          <button class="intake" id="drop-zone">
            <span class="drawing"><img id="blueprint" alt="" src="/static/landing/metal_nut.webp"></span>
            <strong>${icon('upload')} 上传工件图像</strong>
            <small>或拖入单张 PNG、JPG、WebP、BMP 图片 · 最大 10 MB</small>
          </button>
          <div class="image-comparison" id="image-comparison" data-view="original" hidden>
            ${imageTile('original','工件原图','未载入工件','') }
            ${imageTile('heatmap','局部异常响应','尚无检测结果','')}
            <input type="range" id="split" min="0" max="100" value="50" aria-label="拖动分界线对比原图与热图" hidden>
          </div>
          <div id="scope-footer"><span id="scope-note"></span><button id="replace-file" hidden>${icon('upload',true)} 更换图像</button></div>
        </section>
        <aside class="panel intake-options" id="intake-options">
          <div class="choice-heading"><h2>工件类型</h2><button id="other-target" aria-controls="target-menu" aria-expanded="false" hidden>更多类型</button></div>
          <div id="readiness-note" class="panel-footnote" role="status" hidden></div>
          <div id="type-switch" role="group" aria-label="工件类型"></div>
          <div id="target-menu">${productSelect('product-select')}</div>
          <p id="target-note"></p>
          <div class="choice-heading" id="sample-title"><h2>演示试件</h2><span>点击载入</span></div>
          <div class="sample-options"></div>
          <div id="file-selected" class="selected-file" hidden><img id="file-thumb" class="file-thumb" alt=""><div><strong id="file-name"></strong><small id="file-size"></small></div><button class="icon-button" id="clear-file" aria-label="清除所选图片">${icon('x')}</button></div>
          <div id="detect-error" class="inline-error" role="alert" hidden></div>
          <div id="detect-progress" class="progress-message" role="status" hidden><span class="spinner"></span><strong>正在分析工件</strong><span id="elapsed-time" class="mono">0 s</span></div>
          ${button('detect-button','开始检测','scan','primary',true)}
          <details class="recipe-details"><summary>检测配置与阈值</summary><div class="threshold-info" id="threshold-info">正在读取产品配置…</div></details>
        </aside>
        <aside class="panel result-panel" id="outcome" aria-label="检测结果" hidden>
          <div class="panel-heading"><h2>检验结果</h2><span id="result-state" class="badge neutral">等待检测</span></div>
          <div id="station-result-pane">
          <div id="analysis-content" hidden>
            <section id="disposition-card" class="disposition-card" aria-live="polite"><span id="processing-state" class="badge neutral"></span><p id="processing-reason"></p></section>
            <div class="result-actions">${button('review-button','处理复核任务','check','primary')}${button('next-file','检验下一件','arrow','primary')}${button('report-button','导出 PDF','file','secondary')}${button('explain-button','询问 AI','spark')}</div>
            <section id="family-routing-result" class="family-routing-result" hidden></section>
            <div class="reading"><h3 id="result-verdict"></h3><p id="result-description" class="analysis-text"></p></div>
            <details class="score-details"><summary>评分与风险依据</summary>
          <div class="score-summary"><div><span class="field-label">整图异常评分</span><div id="result-score" class="score-value mono">—<small> / SCORE</small></div></div><div class="time-summary">${icon('clock',true)}<span id="result-time">尚未检测</span></div></div>
          <div class="risk-meter" id="risk-meter"><div class="risk-track"><span></span><span></span><span></span><i id="score-marker" hidden></i></div><div class="risk-ticks"><span>低风险</span><span>灰区</span><span>高风险</span></div><div class="risk-thresholds mono" id="result-thresholds">t_low — <span>t_high —</span></div></div>
            <details class="route-explanation"><summary>查看风险分流规则</summary><div class="route-list" id="route-list">${routeRows}</div></details>
            </details>
            <details class="suggestion"><summary>处置建议</summary><p id="result-suggestion"></p></details>
            <details id="classification-section" class="result-disclosure" hidden><summary>缺陷类型线索</summary><div class="analysis-heading"><span class="field-label">缺陷归因</span><span id="classification-source" class="caption"></span></div><div id="classification-list"></div></details>
            <details id="reference-section" class="result-disclosure" hidden><summary>知识检索依据</summary><div class="analysis-heading"><span class="field-label">知识卡 / 来源目录</span><span class="caption">来源与适用性需核对</span></div><div id="reference-list"></div></details>
          </div>
          </div>
          <button class="text-button" id="back-to-input">← 返回选件</button>
        </aside>
      </div>
    </section>
    <section id="page-batch" class="page" aria-label="批次检验" hidden>${heading('batch',button('export-batch','导出本批 CSV','file','secondary',true))}<section class="panel batch-input-panel"><div class="input-controls">${productSelect('batch-product-select')}${button('batch-button','执行批次检验','layers','primary',true)}</div><input type="file" id="batch-input" accept="image/png,image/jpeg,image/webp,image/bmp" multiple hidden><button class="drop-zone compact" id="batch-drop">${icon('upload')}<strong>载入同批次工件图像</strong><small>同一产品配置，逐件分析与记录</small></button><div id="batch-file-list" class="batch-file-list"></div><button id="batch-clear" class="text-button" hidden>清空所选图片</button><div id="batch-progress" class="progress-message" role="status" hidden></div></section><div class="section-heading"><h2>本批次结果<span id="batch-count" class="count-label">0</span></h2><span class="caption"><span id="batch-action-summary">自动处理与例外分流</span></span></div><div id="batch-results" class="batch-grid">${empty('layers','本批次尚无记录','载入工件后执行检验，逐件结果将在这里显示。')}</div></section>
    <section id="page-history" class="page" aria-label="检验档案" hidden>${heading('history',button('refresh-history','刷新档案','refresh'))}<section class="panel" id="history-list-panel"><div class="history-toolbar"><div class="search-field">${icon('search')}<input id="history-search" type="search" placeholder="按工件或产品检索" aria-label="搜索检测记录"></div><select id="history-route" aria-label="按路由筛选"><option value="">全部风险分流</option><option value="low_risk">低风险</option><option value="vlm_review">灰区复核</option><option value="high_risk">高风险</option><option value="family_review">族内待核验</option><option value="input_review">输入待核验</option><option value="general">通用直检</option><option value="processing_error">处理异常</option></select><select id="history-disposition" aria-label="按处理状态筛选"><option value="">全部处理状态</option><option value="auto_normal">系统正常归档</option><option value="auto_isolated">疑似缺陷隔离</option><option value="needs_review">待人工处理</option><option value="sampled_review">抽查待核验</option><option value="human_confirmed">人工已确认</option><option value="legacy">历史未分流</option></select><button class="text-button" id="history-reset" hidden>清空筛选</button><span class="caption" id="history-count"></span></div><div class="table-scroll"><table><thead><tr><th>检验时间</th><th>工件 / 产品</th><th>异常评分</th><th>风险分流</th><th>处置与结论</th><th></th></tr></thead><tbody id="history-table"></tbody></table></div><button class="button secondary" id="more-history" hidden>查看更多记录</button></section><section id="history-detail" class="panel history-detail" aria-live="polite" hidden></section></section>
    <section id="page-dashboard" class="page" aria-label="质效分析" hidden></section>
    <section id="page-assistant" class="page" aria-label="辅助判读" hidden>${heading('assistant','<div class="assistant-page-actions">'+button('assistant-back','返回工件检验','arrow')+button('clear-chat','新建对话','plus')+'</div>')}<section class="panel chat-panel"><div class="chat-panel-header"><div class="assistant-identity"><span class="assistant-avatar">${assistantProbe(40)}</span><strong>工件判读助手</strong></div></div><div id="chat-messages" class="chat-messages" role="log" aria-label="助手对话" aria-live="polite"></div><div class="chat-composer"><div id="chat-context" class="chat-context" hidden></div><form id="chat-form"><textarea id="chat-input" rows="1" aria-label="输入问题" placeholder="输入检测或复核问题…"></textarea><button class="button primary" id="chat-send" type="submit" aria-label="发送问题">${icon('arrow')}</button></form><small>判读意见供参考；具体质量要求需核对适用标准。</small></div></section></section>
    ${window.ReviewUI.html}
    <footer class="workspace-footer"><span>METALQC <b>/</b> 金属表面缺陷检验</span><span>智能分流 <b>·</b> 例外复核 <b>·</b> 数据迭代</span></footer>
  </main>
</div></div>`;

window.ManagementUI.init();
async function loadInspectionPolicy(){return window.ManagementUI.loadPolicy();}
$('classification-section').insertAdjacentHTML('beforeend','<p class="panel-footnote">类型概率仅辅助归因；风险路由由异常分数决定。</p>');

$('result-state').setAttribute('role','status');
const state = {products:[],targets:[],examplesLoaded:false,loadingExamples:false,sampleKey:null,chatFor:null,returnTo:'detect',familyExamples:[],familyExampleId:null,preferredTarget:null,file:null,fileUrl:null,last:null,busy:false,sampleLoading:false,batchBusy:false,batchFiles:[],batchResults:[],batchUrls:[],records:[],chat:[],chatBusy:false,context:null};
let toastTimer, historyRequest=0;
let sampleRequest=0;
const show = (id, visible=true) => {$(id).hidden=!visible;};
function toast(text){$('toast').textContent=text;show('toast');clearTimeout(toastTimer);toastTimer=setTimeout(()=>show('toast',false),4500);}
function connection(ok){$('connection-dot').className=`status-dot ${ok?'online':'offline'}`;$('connection-text').textContent=ok?'检测服务已连接':'服务连接失败';}
async function api(url,options={}){const request={...options};if(typeof request.body==='string'){const headers=new Headers(request.headers);if(!headers.has('Content-Type'))headers.set('Content-Type','application/json');request.headers=headers;}const response=await fetch(url,request);let data;try{data=await response.json();}catch(_){throw new Error(`服务未返回有效数据（HTTP ${response.status}）`);}if(!response.ok)throw new Error(typeof data.detail==='string'?data.detail:data.error||`请求失败（HTTP ${response.status}）`);if(data.ok===false)throw new Error(data.error||'服务暂不可用');return data;}
const syncLanding=window.MetalQCLanding.init(key=>{
  if(state.busy||state.batchBusy){
    toast('当前检测尚未结束，已保留原工件。');
    return;
  }
  if(!state.targets.length){state.preferredTarget=key;return;}
  if(!state.targets.some(t=>t.key===key&&t.ready!==false)){
    toast('该类型暂不可用，请在工作台选择其他类型。');
    return;
  }
  if(currentTarget()?.key!==key)selectType(key);
});
function showHome(updateHash=true){
  const returning=!$('workspace').hidden;
  if(returning)syncLanding(currentTarget()?.key);
  $('landing-screen').hidden=false;$('workspace').hidden=true;
  document.body.dataset.screen='home';
  document.title='MetalQC · 双链路智能质检';
  document.querySelector('meta[name="theme-color"]').content='#080817';
  document.querySelector('.skip-link').href='#landing-main';
  if(updateHash&&location.hash!=='#home')history.pushState(null,'','#home');
  if(returning){const section=location.hash.slice(1);if(section==='capabilities'||section==='workflow')requestAnimationFrame(()=>$(section).scrollIntoView({block:'start'}));else window.scrollTo(0,0);}
}
function goPage(key,updateHash=true){
  if(window.publicDemo && Object.hasOwn(pages,key) && !['detect','assistant'].includes(key))key='detect';
  if(key==='family'){key='detect';state.preferredTarget=state.targets.length?null:'screw';if(!state.busy&&!state.batchBusy&&state.targets.some(t=>t.key==='screw'&&t.ready!==false)&&currentTarget()?.key!=='screw')selectType('screw');history.replaceState(null,'','#detect');}
  if(!Object.hasOwn(pages,key)){showHome(updateHash);return;}
  const resumePage=!$('workspace').hidden&&!$('page-assistant').hidden&&key===state.returnTo;
  if(key==='assistant' && ($('page-assistant').hidden||$('workspace').hidden)){
    state.returnTo=$('workspace').hidden?'detect':document.querySelector('#workspace .page:not([hidden])')?.id.slice(5)||'detect';
    $('assistant-back').textContent='返回'+pages[state.returnTo][0];
  }
  const entering=$('workspace').hidden;
  $('landing-screen').hidden=true;$('workspace').hidden=false;
  document.body.dataset.screen='workspace';
  document.querySelector('meta[name="theme-color"]').content='#14172f';
  document.querySelector('.skip-link').href='#main';
  document.querySelectorAll('.page').forEach(p=>{p.hidden=p.id!==`page-${key}`;});
  document.querySelectorAll('.nav-item').forEach(b=>{const active=b.dataset.page===key;b.classList.toggle('active',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
  $('breadcrumb-title').textContent=pages[key][0];document.title=`${pages[key][0]} · MetalQC`;
  if(updateHash&&location.hash!==`#${key}`)history.pushState(null,'',`#${key}`);
  window.scrollTo(0,0);
  if(entering)$('main').focus({preventScroll:true});
  $('nav-advanced').open=['dashboard','iterations','products'].includes(key);
  if(key==='history'&&!resumePage)loadHistory();if(key==='dashboard')loadDashboard();
  if(key==='products'&&!resumePage)window.ProductUI.load();
  if(key==='batch')window.BatchUI.load();
  if(key==='review'&&!resumePage){window.ReviewUI.showQueue();window.ReviewUI.loadQueue();}if(key==='iterations')window.ReviewUI.loadRuns();
}
document.querySelectorAll('[data-page]').forEach(b=>b.addEventListener('click',()=>goPage(b.dataset.page)));
window.addEventListener('hashchange',()=>{const key=location.hash.slice(1);if(key==='main'&&!$('workspace').hidden)return;goPage(key==='family'?'family':Object.hasOwn(pages,key)?key:'home',false);});
document.querySelector('.skip-link').addEventListener('click',e=>{e.preventDefault();const target=document.body.dataset.screen==='home'?$('landing-main'):$('main');target.focus({preventScroll:true});target.scrollIntoView({block:'start'});});
$('current-date').textContent=new Intl.DateTimeFormat('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit',weekday:'short'}).format(new Date());

function currentTarget(){return window.InspectionSelection.find(state.targets,$('product-select').value);}
function currentProduct(){const target=currentTarget();return target?.mode==='family'?null:state.products.find(p=>p.key===(target?.product_key||$('product-select').value));}
const demoSamples={
  metal_nut:{name:'金属螺母',items:[['nut-good-012','正常螺母','good / 012'],['nut-scratch-020','浅划痕螺母','scratch / 020'],['nut-scratch-001','划痕螺母','scratch / 001']]},
  screw:{name:'金属螺丝',items:[['screw-good-0040','正常螺丝','good / 0040'],['screw-manipulated-front-0023','端部异常螺丝','manipulated_front / 0023'],['screw-scratch-head-0011','头部划痕螺丝','scratch_head / 0011']]},
  grid:{name:'金属网格',items:[['grid-good-0018','正常网格','good / 0018'],['grid-glue-0003','胶渍网格','glue / 0003'],['grid-bent-0009','弯曲网格','bent / 0009']]}
};
const demoSampleByKey=Object.fromEntries(Object.entries(demoSamples).flatMap(([product,{items}])=>items.map(([key,label,file])=>[key,{product,label,file}])));
async function loadExamples(){
  if(window.publicDemo||state.loadingExamples||state.examplesLoaded)return;
  state.loadingExamples=true;
  try{
    const family=await api('/api/product-families/screw/inspection');
    state.familyExamples=family.ready?(family.examples||[]):[];state.examplesLoaded=family.ready;
    if(currentTarget()?.mode==='family')renderSampleLibrary();
  }catch{state.familyExamples=[];}
  finally{state.loadingExamples=false;}
}
function selectType(key){
  if(state.busy||state.batchBusy||state.targets.some(t=>t.key===key&&t.ready===false))return;
  if(key===currentTarget()?.key){show('target-menu',false);$('other-target').setAttribute('aria-expanded','false');return;}
  $('product-select').value=key;
  $('product-select').dispatchEvent(new Event('change'));
}
function renderSampleLibrary(){
  const target=currentTarget(), group=demoSamples[target?.key];
  const icons={metal_nut:'nut',screw:'screw',grid:'mesh'};
  const standard=state.targets.filter(t=>demoSamples[t.key]);
  $('type-switch').innerHTML=standard.map(t=>`<button data-type="${esc(t.key)}" aria-pressed="${t===target}" ${t.ready===false||state.busy||state.batchBusy?'disabled':''}>${icon(icons[t.key])}${esc(t.name.replace(/^金属/,''))}</button>`).join('');
  show('other-target',standard.length>0&&standard.length<state.targets.length);
  show('target-menu',!group&&!!target);
  $('other-target').setAttribute('aria-expanded',String(!group));
  $('scope-id').textContent=group?group.name:target?.name||'';
  $('blueprint').src=group?'/static/landing/'+target.key+'.webp':'/static/parts.svg#other';
  $('target-note').textContent=target?.mode==='family'?'自动匹配视角，无法匹配时交由人工复核。':
    target?.mode==='general'?'图片将发送至云端 AI 直检，不生成本地评分或热图。':
    '本地初检后，仅灰区需要云端 AI 深度分析。';
  const unavailable=standard.filter(t=>t.ready===false);
  const notice=$('readiness-note');
  notice.hidden=!unavailable.length;
  const weightsMissing=unavailable.some(t=>t.missing?.includes('CLIP 权重'));
  notice.textContent=window.publicDemo?'部分工件暂未开放，请选择可用类型。':
    weightsMissing?'尚未安装 CLIP 权重。请按 README 的「首次检测」放置权重并建库。':
    !target?'暂无可用检测库。请在「研发设置 → 样本与建库」接入工件。':
    unavailable.map(t=>t.name+'缺少'+(t.missing?.join('、')||'配置')).join('；');
  $('drop-zone').disabled=!target||state.busy||state.batchBusy;
  if(!target)$('target-note').textContent=window.publicDemo?'检测资源暂不可用，请联系管理员。':'配置完成后刷新页面，再上传工件图片。';
  show('sample-title',!!group);
  const extras=target?.mode==='family'?state.familyExamples:[];
  document.querySelector('.sample-options').innerHTML=(group?.items||[]).map(([key,label,file])=>
    `<button class="specimen" data-sample="${key}" aria-pressed="${state.sampleKey===key}" ${state.busy||state.batchBusy?'disabled':''}>
      <img src="/static/samples/${key}.png" alt="" loading="lazy"><span>${label}<small>${file}</small></span>${icon('arrow',true)}</button>`).join('')+
    (extras.length?`<details class="extra-examples"><summary>视角匹配演示 · ${extras.length} 张</summary><p>仅演示匹配与分流，不计入日常质效。</p>${extras.map(s=>`<button class="specimen" data-family-sample="${esc(s.id)}" aria-pressed="${state.familyExampleId?.id===s.id}" ${state.busy||state.batchBusy?'disabled':''}><img src="${esc(s.image_url)}" alt="" loading="lazy"><span>${esc(s.label)}</span>${icon('arrow',true)}</button>`).join('')}</details>`:'');
}
$('type-switch').addEventListener('click',e=>{const b=e.target.closest('[data-type]');if(b)selectType(b.dataset.type);});
$('other-target').addEventListener('click',()=>{
  const open=$('target-menu').hidden;
  show('target-menu',open);$('other-target').setAttribute('aria-expanded',String(open));
  if(open)$('product-select').focus();
});
function thresholds(product){return {low:product?.threshold,high:product?.t_high};}
function updateThresholds(){const target=currentTarget(),general=target?.mode==='general',family=target?.mode==='family';const product=currentProduct();const {low,high}=thresholds(product);$('threshold-info').innerHTML=family?'上传螺丝图片即可检测；不确定或暂不支持的外观会转入人工复核。':general?'通用直检直接请求云端视觉模型，不使用产品记忆库或异常分数。':`${esc(product?.method||'本地感知')}<br>产品独立阈值：<b>t_low ${fmt(low)}</b> <span> / </span> <b>t_high ${fmt(high)}</b> · 灰区请求 VLM`;if(!state.last)$('result-thresholds').innerHTML=family?'待自动匹配检测配置':`t_low ${fmt(low)}<span>t_high ${fmt(high)}</span>`;$('detect-button').disabled=!state.file||state.busy||state.sampleLoading||state.batchBusy||!target||target.ready===false;}
async function loadProducts(){try{const data=await api('/api/products');state.products=data.products||[];state.targets=window.InspectionSelection.targets(data);const selected=state.preferredTarget||$('product-select').value,batch=$('batch-product-select').value;const options=state.targets.map(t=>`<option value="${esc(t.key)}" ${t.ready===false?'disabled':''}>${esc(t.name)}${t.ready===false?' · 准备中':''}</option>`).join('');$('product-select').innerHTML=options;$('batch-product-select').innerHTML=state.targets.filter(t=>t.mode!=='general').map(t=>`<option value="${esc(t.batch_key)}" ${t.ready===false?'disabled':''}>${esc(t.name)}</option>`).join('');if(state.targets.some(t=>t.key===selected&&t.ready!==false))$('product-select').value=selected;if(Array.from($('batch-product-select').options).some(o=>o.value===batch&&!o.disabled))$('batch-product-select').value=batch;
  if(!state.targets.some(t=>t.key===$('product-select').value&&t.ready!==false))$('product-select').selectedIndex=-1;
  if(!Array.from($('batch-product-select').options).some(o=>!o.disabled))$('batch-product-select').selectedIndex=-1;
  if(batch&&batch!==$('batch-product-select').value)clearBatchFiles();
  if(selected&&selected!==$('product-select').value)clearFile();
  state.preferredTarget=null;connection(true);updateThresholds();renderSampleLibrary();window.ReviewUI.setProducts(state.products);if(currentTarget()?.mode==='family')loadExamples();}catch(e){connection(false);show('detect-error');$('detect-error').textContent=$('threshold-info').textContent='无法加载检测对象，请确认服务后刷新页面。';toast(e.message);}}

function setView(mode){
  $('image-comparison').dataset.view=mode;
  document.querySelectorAll('.view-tools [data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===mode)));
  show('split',mode==='blend');$('heatmap-stage').tabIndex=mode==='blend'?-1:0;
  if(state.last?.heatmap)$('scope-note').textContent=mode==='original'?'点击原图可放大检查':mode==='blend'?'左侧为原图，右侧为热图。拖动分界线对照。':'红色越深，局部响应越强。点击图像可放大。';
}
$('split').addEventListener('input',e=>$('image-comparison').style.setProperty('--split',e.target.value+'%'));
function phase(mode){
  const empty=mode==='empty',result=mode==='result',heat=!!state.last?.heatmap;
  $('bench').dataset.phase=mode;
  show('intake-options',!result);show('outcome',result);show('analysis-content',result);
  show('drop-zone',empty);show('image-comparison',!empty);show('replace-file',!empty&&mode!=='busy');
  show('scope-id',!heat);
  document.querySelector('.view-tools').hidden=!heat;
  document.querySelector('#page-detect .heading-copy p').textContent=result?
    `${$('scope-id').textContent} · ${state.file?.name||'检测记录'}`:mode==='busy'?'正在分析，请等待本件结果。':empty?pages.detect[2]:'请核对工件类型与原图，确认后开始检测。';
  $('scope-title').textContent=heat?'图像对比':mode==='busy'?'正在检测':empty?'工件图像':'工件原图';
  const example=state.familyExampleId?'匹配演示，不计入日常质效':state.sampleKey?'内置试件会按普通检验记录':'点击原图可放大检查';
  $('scope-note').textContent=empty?'请使用单件、清晰、无遮挡的工件图像':heat?'红色越深，局部响应越强。点击图像可放大。':
    result?'本次未生成热图，请结合原图核对。':example;
  $('split').value=50;$('image-comparison').style.setProperty('--split','50%');
  setView(heat?'compare':'original');
}
function resetChat(){
  state.context=null;state.chat=[];state.chatFor=null;
  $('chat-input').value='';updateChatContext();chatWelcome();
}
function setImage(kind,src){const has=Boolean(src);show(`${kind}-image`,has);show(`${kind}-empty`,!has);$(`${kind}-stage`).disabled=!has;if(has)$(`${kind}-image`).src=src;else $(`${kind}-image`).removeAttribute('src');}
function resetResult(){
  $('detect-button').querySelector('span').textContent='开始检测';
  if(state.context||state.chatFor)resetChat();
  state.last=null;show('family-routing-result',false);$('family-routing-result').replaceChildren();
  show('detect-error',false);show('score-marker',false);
  $('analysis-content').querySelectorAll('details').forEach(d=>d.open=false);
  setImage('heatmap',null);updateThresholds();phase(state.file?'ready':'empty');
}
function validFile(file){return file && /\.(png|jpe?g|webp|bmp)$/i.test(file.name) && file.size>0 && file.size<=10*1024*1024;}
function markSample(key,example){
  state.sampleKey=key;state.familyExampleId=example?{id:example,file:state.file}:null;
  document.querySelectorAll('.specimen').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.sample?b.dataset.sample===key:b.dataset.familySample===example)));
}
function chooseFile(file,key=null,example=null){
  if(state.busy||state.batchBusy)return;
  if(!currentTarget()||currentTarget().ready===false){toast('请先选择可用的检测类型。');return;}
  if(!validFile(file)){toast('请选择不超过 10 MB 的 PNG、JPG、WebP 或 BMP 图片。');return;}
  ++sampleRequest;state.sampleLoading=false;
  if(state.fileUrl)URL.revokeObjectURL(state.fileUrl);
  state.file=file;state.fileUrl=URL.createObjectURL(file);
  markSample(key,example);
  $('file-name').textContent=file.name;
  $('file-size').textContent=`${(file.size/1024).toFixed(0)} KB · 已就绪`;
  $('file-thumb').src=state.fileUrl;show('file-selected');
  $('original-image').onload=()=>{$('original-meta').textContent=`${$('original-image').naturalWidth} × ${$('original-image').naturalHeight}`;};
  $('original-image').onerror=()=>{if(state.file===file&&!state.busy&&!state.last){clearFile();toast('图片无法解码，请重新选择。');}};
  setImage('original',state.fileUrl);resetResult();
  const extras=document.querySelector('.extra-examples');if(extras)extras.open=false;
  if(example)$('file-name').textContent=state.familyExamples.find(s=>s.id===example)?.label+' · 匹配演示';
  if(!$('page-detect').hidden&&window.innerWidth<800)$('bench').scrollIntoView({block:'start'});
}
function clearFile(){
  ++sampleRequest;state.sampleLoading=false;state.file=null;
  if(state.fileUrl)URL.revokeObjectURL(state.fileUrl);
  state.fileUrl=null;markSample(null,null);show('file-selected',false);$('file-thumb').removeAttribute('src');
  setImage('original',null);resetResult();
}
function bindDrop(zoneId,inputId,onFiles){const zone=$(zoneId),input=$(inputId);zone.addEventListener('click',()=>{if(!state.busy&&!state.batchBusy)input.click();});zone.addEventListener('dragover',e=>{e.preventDefault();zone.classList.add('dragover');});zone.addEventListener('dragleave',()=>zone.classList.remove('dragover'));zone.addEventListener('drop',e=>{e.preventDefault();zone.classList.remove('dragover');if(!state.busy&&!state.batchBusy)onFiles(Array.from(e.dataTransfer.files));});input.addEventListener('change',()=>{onFiles(Array.from(input.files));input.value='';});}
function single(files){
  if(files.length>1){toast('单件检验每次仅接收一张图，多张图片请使用批次检验。');return;}
  if(files[0])chooseFile(files[0]);
}
bindDrop('drop-zone','file-input',single);
$('batch-in-flight').addEventListener('click',()=>goPage('batch'));
const scope=document.querySelector('.scope');
scope.addEventListener('dragover',e=>e.preventDefault());
scope.addEventListener('drop',e=>{e.preventDefault();if(!e.target.closest('#drop-zone'))single(Array.from(e.dataTransfer.files));});
$('replace-file').addEventListener('click',()=>$('file-input').click());
$('clear-file').addEventListener('click',()=>{if(!state.busy&&!state.batchBusy)clearFile();});
$('product-select').addEventListener('change',()=>{clearFile();renderSampleLibrary();if(currentTarget()?.mode==='family')loadExamples();});
function busyInputs(busy){
  const locked=busy||state.busy||state.batchBusy;
  show('batch-in-flight',state.batchBusy);
  for(const id of ['product-select','batch-product-select','clear-file','drop-zone','batch-drop','batch-button','replace-file','batch-clear'])$(id).disabled=locked;
  document.querySelectorAll('.specimen,[data-type]').forEach(b=>b.disabled=locked||state.targets.some(t=>t.key===b.dataset.type&&t.ready===false));
  $('drop-zone').disabled=locked||!currentTarget();
  $('detect-button').disabled=locked||state.sampleLoading||!state.file||!currentTarget()||currentTarget().ready===false;
  $('batch-button').disabled=locked||!state.batchFiles.length||!$('batch-product-select').value;
}
document.querySelector('.view-tools').addEventListener('click',e=>{
  const control=e.target.closest('[data-view]');if(!control)return;
  setView(control.dataset.view);
});
async function loadSample(key){
  const sample=demoSampleByKey[key];
  if(!sample||state.busy||state.batchBusy)return;
  if(sample.product!==currentTarget()?.key||currentTarget()?.ready===false){toast('请等待产品配置加载完成后再载入演示试件。');return;}
  const request=++sampleRequest;state.sampleLoading=true;updateThresholds();$('detect-button').querySelector('span').textContent='正在载入试件…';
  try{
    const response=await fetch(`/static/samples/${key}.png`);
    if(!response.ok)throw new Error(`HTTP ${response.status}`);
    const blob=await response.blob();
    if(request!==sampleRequest||state.busy||state.batchBusy)return;
    const file=new File([blob],`${sample.product}_${sample.file.replace(' / ','_')}.png`,{type:'image/png'});
    if(!validFile(file))throw new Error('试件图像为空或大小无效');
    $('product-select').value=sample.product;
    chooseFile(file,key);
  }catch(e){if(request===sampleRequest)toast(`试件载入失败：${e.message}`);}
  finally{if(request===sampleRequest){state.sampleLoading=false;updateThresholds();$('detect-button').querySelector('span').textContent='开始检测';}}
}
async function loadFamilySample(id){
  const sample=state.familyExamples.find(s=>s.id===id);if(!sample||state.busy||state.batchBusy)return;const request=++sampleRequest;state.sampleLoading=true;updateThresholds();$('detect-button').querySelector('span').textContent='正在载入试件…';
  try{const response=await fetch(sample.image_url);if(!response.ok)throw new Error(`HTTP ${response.status}`);const blob=await response.blob();if(request!==sampleRequest||state.busy||state.batchBusy)return;const file=new File([blob],'family-demo-'+sample.id.slice(0,8)+'.png',{type:'image/png'});if(!validFile(file))throw new Error('样例为空、格式无效或超过10MB');$('product-select').value='screw';chooseFile(file,null,sample.id);}
  catch(e){if(request===sampleRequest)toast('样例载入失败：'+e.message);}finally{if(request===sampleRequest){state.sampleLoading=false;updateThresholds();$('detect-button').querySelector('span').textContent='开始检测';}}
}
document.querySelector('.sample-options').addEventListener('click',e=>{const b=e.target.closest('[data-sample]');if(b)loadSample(b.dataset.sample);const family=e.target.closest('[data-family-sample]');if(family)loadFamilySample(family.dataset.familySample);});
async function detect(){if(!state.file||state.busy||state.sampleLoading||state.batchBusy||state.last)return;state.busy=true;resetResult();busyInputs(true);show('detect-progress');phase('busy');$('result-state').textContent='正在分析';const start=performance.now();$('elapsed-time').textContent='0 s';const timer=setInterval(()=>{$('elapsed-time').textContent=`${Math.floor((performance.now()-start)/1000)} s`;},500);try{const request=window.InspectionSelection.request(currentTarget(),state.file,state.familyExampleId);const data=await api(request.url,request.options);renderResult(data,(performance.now()-start)/1000);connection(true);}catch(e){$('detect-error').textContent=`检测未完成：${e.message}。请检查服务或网络后重试。`;show('detect-error');$('result-state').textContent='检测失败';$('result-state').className='badge high';phase('ready');}finally{clearInterval(timer);show('detect-progress',false);state.busy=false;busyInputs(false);}}
$('detect-button').addEventListener('click',detect);
function probabilityHtml(probs){return Object.entries(probs||{}).filter(([,v])=>Number.isFinite(v)).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([label,value])=>{const percent=Math.max(0,Math.min(100,value*100));return `<div class="probability-row"><span title="${esc(label)}">${esc(label)}</span><div class="probability-bar"><i style="width:${percent}%"></i></div><span class="mono">${percent.toFixed(1)}%</span></div>`;}).join('');}
function renderResult(data,totalTime){
  state.last=data;
  if(data.family_routing){const routing=data.family_routing;$('family-routing-result').innerHTML=`<div><strong>${data.quality_model_bound?'螺丝检测 · 已自动匹配参考':'该外观暂不支持自动判断，已转人工复核'}</strong><details><summary>查看参考与匹配说明</summary>${routing.reference_image_url?`<img src="${esc(routing.reference_image_url)}" alt="匹配视图参考">`:''}<p>${esc(routing.view_name||'图像待核验')} · ${esc(routing.reason||'')}</p></details></div>`;show('family-routing-result');}
  const disposition=data.disposition||{};const needsReview=Boolean(disposition.requires_review);
  $('processing-state').textContent=disposition.label||'未作业分流';$('processing-state').className='badge '+(needsReview?'gray':disposition.status==='auto_isolated'?'high':'low');
  const recorded=disposition.auto_result==='normal'?'正常归档':disposition.auto_result==='defect'?'疑似缺陷隔离':'';
  $('processing-reason').textContent=(disposition.sampled&&recorded?`系统原判为${recorded}。`:'')+(disposition.reason||'');show('next-file',!needsReview);show('back-to-input',needsReview);
  $('review-button').textContent=disposition.sampled?'进入抽查核验':'处理复核任务';
  const info=routeInfo(data.route);
  $('result-state').className=`badge ${info.tone}`;
  $('result-state').textContent=info.short;
  $('result-score').innerHTML=`${data.score==null?'—':fmt(data.score)}<small> / ${data.score==null?'无本地分数':'SCORE'}</small>`;
  $('result-time').textContent=`总耗时 ${totalTime.toFixed(1)} s`;
  $('disposition-card').dataset.tone=needsReview?'gray':disposition.status==='auto_isolated'?'high':disposition.status==='auto_normal'?'low':'neutral';
  document.querySelector('.route-explanation').hidden=!Number.isFinite(data.score);
  show('risk-meter',Number.isFinite(data.score));show('route-list',Number.isFinite(data.score));
  document.querySelectorAll('.route-row').forEach(row=>row.classList.toggle('selected',row.dataset.route===data.route));
  const product=currentProduct();
  const low=data.threshold??product?.threshold,high=data.t_high??product?.t_high;
  $('result-thresholds').innerHTML=data.family_routing&&data.score==null?'未执行质量模型':`t_low ${fmt(low)}<span>t_high ${fmt(high)}</span>`;
  if(Number.isFinite(data.score)&&low>0&&high>low){
    const s=data.score;
    const pos=s<low?(s/low)*33.333:s<=high?33.333+(s-low)/(high-low)*33.333:66.666+Math.min(1,(s-high)/high)*33.334;
    $('score-marker').style.left=`${Math.max(1,Math.min(99,pos))}%`;show('score-marker');
  }
  setImage('heatmap',data.heatmap?imageSrc(data.heatmap):null);
  if(!data.heatmap)$('heatmap-placeholder').textContent=data.route==='general'?'通用直检不生成本地热力图':'本次未生成热力图';
  const c=data.cognition||{};
  const visualLabels={visible_defect:'本图可见外观异常',no_visible_defect:'本图未见明显外观异常',uncertain:'外观证据待核验'};
  $('result-verdict').textContent=c.review_version==='focus-v2'?(visualLabels[c.visual_assessment]||'外观证据待核验'):(c.conclusion||'需人工复核');
  $('result-description').textContent=c.defect_desc||c.error||'未返回分析描述，请人工复核。';
  $('result-suggestion').textContent=(c.review_version==='focus-v2'?'当前为可见外观辅助判断，标准符合性仍需核验。':'')+(c.suggestion||'请结合原图进行人工复核。');
  const supervised=data.supervised_class?.probs;
  const probs=supervised||data.classification||{};
  show('classification-section',Object.keys(probs).length>0);
  $('classification-source').textContent=supervised?'监督分类头':'零样本文本匹配';
  $('classification-list').innerHTML=probabilityHtml(probs);
  renderReferences(data.references||[],c.ref_ids||[]);
  if(c.citation_check?.ok===false){$('reference-list').insertAdjacentHTML('afterbegin','<p class="inline-error">引用校验失败：模型给出的引用 ID 不属于本次检索结果，已转人工核对。</p>');show('reference-section');}
  show('report-button',Boolean(data.session_id));
  show('review-button',Boolean(data.session_id)&&needsReview);
  show('explain-button',Boolean(data.heatmap));
  phase('result');
  if(!$('page-detect').hidden&&window.innerWidth<=800)$('bench').scrollIntoView({block:'start'});
}
function renderReferences(refs,ids){
  const items=Array.isArray(refs)?refs:[],refIds=Array.isArray(ids)?ids:[];
  show('reference-section',items.length>0||refIds.length>0);
  const legacy=items.some(r=>String(r.id).startsWith('GB34528'));
  const note=legacy?'历史引用已停用，旧标准编号及页码不能作为检测依据。':'教学知识卡不是国标原文；标准目录仅核验编号与名称，具体条文与适用性待接入核验。';
  $('reference-list').innerHTML='<p class="panel-footnote">'+esc(note)+'</p>'+(items.length?items.map(r=>`<article class="reference-item"><strong>${esc(r.section||r.id)}</strong><br><small>${esc(r.standard)}${r.page!=null?' · P'+esc(r.page):''} · ${esc(r.id)}</small><p>${esc(r.text)}</p>${String(r.source_url||'').startsWith('https://openstd.samr.gov.cn/')?`<a href="${esc(r.source_url)}" target="_blank" rel="noopener">查看官方目录 ↗</a>`:''}</article>`).join(''):`<p class="caption">模型提供的引用 ID：${esc(refIds.join('、'))}。请核对来源。</p>`);
}
function exportReport(id){if(id)window.open(`/api/report/${encodeURIComponent(id)}`,'_blank','noopener');}
for(const id of ['next-file','back-to-input'])$(id).addEventListener('click',()=>{
  clearFile();$('drop-zone').focus({preventScroll:true});$('bench').scrollIntoView({block:'nearest'});
});
$('policy-summary').addEventListener('click',()=>{window.ProductUI.open('config');$('policy-form').scrollIntoView({block:'center'});});
$('report-button').addEventListener('click',()=>exportReport(state.last?.session_id));
$('review-button').addEventListener('click',()=>{if(state.last?.session_id)window.ReviewUI.openReference({session_id:state.last.session_id});});
function showImage(src,title){$('dialog-title').textContent=title;$('dialog-image').src=src;$('image-dialog').showModal();}
for(const id of ['history-detail','review-detail']){
  $(id).addEventListener('click',e=>{
    const image=e.target.closest('figure img');
    if(image)showImage(image.src,image.alt);
  });
}
function zoom(kind,event){const img=$(`${kind}-image`);if(img.hidden)return;const rect=$('image-comparison').getBoundingClientRect();
  const actual=$('image-comparison').dataset.view==='blend'&&event.clientX>rect.left+rect.width*Number($('split').value)/100?'heatmap':kind;
  showImage($(actual+'-image').src,actual==='original'?'原始图像':'异常热力图');}
$('original-stage').addEventListener('click',e=>zoom('original',e));$('heatmap-stage').addEventListener('click',e=>zoom('heatmap',e));$('close-dialog').addEventListener('click',()=>$('image-dialog').close());$('image-dialog').addEventListener('click',e=>{if(e.target===$('image-dialog'))$('image-dialog').close();});

bindDrop('batch-drop','batch-input',files=>{const valid=files.filter(validFile);if(valid.length!==files.length)toast('已跳过格式不支持、为空或超过 10 MB 的图片。');if(!valid.length)return;state.batchFiles=valid;$('batch-file-list').innerHTML=`已选择 ${valid.length} 张图片<br>${valid.map(f=>`<span class="file-chip" title="${esc(f.name)}">${esc(f.name)}</span>`).join('')}`;$('batch-button').disabled=!$('batch-product-select').value;show('batch-clear');});
function clearBatchFiles(){
  state.batchFiles=[];$('batch-file-list').replaceChildren();$('batch-button').disabled=true;show('batch-clear',false);
}
$('batch-product-select').addEventListener('change',()=>{if(state.batchFiles.length){clearBatchFiles();toast('已切换产品，请重新载入同类图片。');}});
$('batch-clear').addEventListener('click',clearBatchFiles);
async function runBatch(){await window.BatchUI.start();}
function renderBatchCard(index){const r=state.batchResults[index];const src=r.heatmap?imageSrc(r.heatmap):r.preview;const failed=r.ok===false;const article=document.createElement('article');article.className='panel batch-card';article.innerHTML=`<div class="batch-image"><img src="${src}" alt="${esc(r.name)}检测结果" loading="lazy"></div><div class="batch-card-body"><div class="batch-card-title"><strong title="${esc(r.name)}">${esc(r.name)}</strong>${failed?'<span class="badge high">检测失败</span>':badge(r.route)}</div><span class="score mono">${fmt(r.score)}</span><p><strong>${esc(failed?r.error:r.disposition?.label||'未作业分流')}</strong></p><p>${esc(r.disposition?.reason||'')}</p><p>${esc(r.cognition?.defect_desc||'')}</p>${!failed&&r.session_id&&r.disposition?.requires_review?`<button class="button primary" data-review-index="${index}">处理复核任务</button>`:''}${!failed&&r.session_id?`<button class="button secondary" data-report-index="${index}">${icon('file')}导出报告</button>`:''}</div>`;$('batch-results').appendChild(article);}
$('batch-button').addEventListener('click',runBatch);$('batch-results').addEventListener('click',e=>{const review=e.target.closest('[data-review-index]');if(review){window.ReviewUI.openReference({session_id:state.batchResults[Number(review.dataset.reviewIndex)]?.session_id});return;}const b=e.target.closest('[data-report-index]');if(b)exportReport(state.batchResults[Number(b.dataset.reportIndex)]?.session_id);});
function csvCell(value){let str=String(value??'');if(/^[=+@\-\t\r]/.test(str))str="'"+str;return '"'+str.replace(/"/g,'""')+'"';}
function exportCSV(){if(!state.batchResults.length)return;const rows=[['图片','异常分数','风险路由','处理状态','转人工原因','是否抽查','AI建议','描述','错误'],...state.batchResults.map(r=>[r.name,Number.isFinite(r.score)?r.score.toFixed(4):'',routeInfo(r.route).label,r.disposition?.label||'',r.disposition?.reason||'',r.disposition?.sampled?'是':'否',r.cognition?.conclusion||'',r.cognition?.defect_desc||'',r.error||''])];const blob=new Blob(['\ufeff'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download=`MetalQC_批量检测_${new Date().toISOString().slice(0,10)}.csv`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
$('export-batch').addEventListener('click',exportCSV);

let historyLimit=50;
async function loadHistory(){++detailRequest;show('more-history',false);state.records=[];show('history-list-panel');show('refresh-history');const request=++historyRequest;$('refresh-history').disabled=true;$('history-table').innerHTML='<tr><td colspan="6">正在读取检测记录…</td></tr>';$('history-detail').hidden=true;try{const data=await api('/api/history?limit='+historyLimit);if(request!==historyRequest)return;state.records=data.records||[];renderHistory();show('more-history',state.records.length===historyLimit&&historyLimit<500);}catch(e){if(request===historyRequest){$('history-table').innerHTML=`<tr><td colspan="6">${esc(e.message)}，请点击刷新重试。</td></tr>`;$('history-count').textContent='读取失败';}}finally{if(request===historyRequest)$('refresh-history').disabled=false;}}
$('more-history').addEventListener('click',()=>{historyLimit=Math.min(historyLimit+50,500);loadHistory();});
$('history-reset').addEventListener('click',()=>{for(const id of ['history-search','history-route','history-disposition'])$(id).value='';renderHistory();});
function labelRows(id){
  const table=$(id).closest('table'), labels=Array.from(table.querySelectorAll('th'),th=>th.textContent);
  for(const row of $(id).rows)Array.from(row.cells).forEach((cell,i)=>{if(cell.colSpan===1)cell.dataset.label=labels[i]||'';});
}
function renderHistory(){const query=$('history-search').value.trim().toLowerCase(),route=$('history-route').value,processing=$('history-disposition').value;show('history-reset',Boolean(query||route||processing));const matches=state.records.map((rec,index)=>({rec,index})).filter(({rec})=>(!query||`${rec.sample_name||''} ${rec.product_name||''}`.toLowerCase().includes(query))&&(!route||rec.gate?.route===route)&&(!processing||(processing==='needs_review'?(rec.current_disposition||{}).requires_review:(rec.current_disposition||{}).status===processing)));$('history-count').textContent=`${matches.length} 条 / 最近 ${state.records.length} 条`;$('history-table').innerHTML=matches.length?matches.map(({rec:r,index})=>`<tr><td class="mono">${esc((r.timestamp||'').slice(0,19).replace('T',' '))}</td><td><strong>${esc(r.sample_name||'未命名样品')}</strong><small>${esc(r.product_name||r.product_key||'未记录产品')}</small></td><td class="mono">${fmt(r.score)}</td><td>${badge(r.gate?.route)}</td><td><strong>${esc(r.current_disposition?.label||'历史未分流')}</strong><small>${r.current_disposition?.status==='human_confirmed'?'最终标签 · '+(r.human_verdict?.verdict==='ok'?'正常':'缺陷'):esc(r.cognition?.conclusion||'未记录AI意见')}</small></td><td><button class="text-button" data-history-index="${index}">查看详情 →</button></td></tr>`).join(''):'<tr><td colspan="6">暂无匹配的检测记录。</td></tr>';labelRows('history-table');}
const historyBack='<div class="review-detail-toolbar"><button class="button secondary" id="history-back" type="button">← 返回检验档案</button><span>历史详情 · 图像、检测结果与报告</span></div>';
$('history-detail').addEventListener('click',e=>{if(e.target.closest('#history-back')){++detailRequest;show('history-detail',false);show('history-list-panel');show('refresh-history');document.querySelector('[data-history-index="'+state.historyIndex+'"]')?.focus();}});
let detailRequest=0;
async function historyDetail(index){const record=state.records[index];if(!record)return;state.historyIndex=index;const request=++detailRequest;show('history-list-panel',false);show('refresh-history',false);show('history-detail');$('history-detail').innerHTML=historyBack+'<span class="spinner"></span> 正在加载图像与分析…';try{const data=await api(`/api/history/detail?day=${encodeURIComponent(record._day||'')}&key=${encodeURIComponent(record._file||'')}`);if(request!==detailRequest)return;const r=data.record||{},c=r.cognition||{};$('history-detail').innerHTML=historyBack+`<div class="panel-heading"><h2>${esc(r.sample_name||'检测详情')}</h2>${badge(r.gate?.route)}</div><div class="detail-images">${[['input_img','原始图像'],['heatmap_img','异常热力图']].filter(([k])=>data[k]).map(([k,title])=>`<figure><figcaption>${title}</figcaption><img src="${imageSrc(data[k])}" alt="${title}"></figure>`).join('')}</div><div class="detail-meta"><span>产品<strong>${esc(r.product_name||'未记录')}</strong></span><span>异常分数<strong class="mono">${fmt(r.score)}</strong></span><span>下阈值<strong class="mono">${fmt(r.gate?.threshold)}</strong></span><span>上阈值<strong class="mono">${fmt(r.gate?.t_high)}</strong></span><span>AI 建议<strong>${esc(c.conclusion||'需人工复核')}</strong></span></div><p class="detail-analysis">${esc(c.defect_desc||'暂无描述')}\n${esc(c.suggestion||'')}</p><p class="panel-footnote">${esc(r.current_disposition?.label||'历史未分流')}：${r.current_disposition?.status==='human_confirmed'?'最终标签为'+(r.human_verdict?.verdict==='ok'?'正常':'缺陷')+'，上方为原始分析。':esc(r.current_disposition?.reason||'系统判断与人工标签分别保存')}</p>`;$('history-detail').insertAdjacentHTML('beforeend',`<div class="review-link-row"><a class="button primary" href="/api/history/report?${new URLSearchParams({day:record._day,key:record._file})}" target="_blank" rel="noopener">导出 PDF 报告</a><button class="button secondary" id="history-open-review">人工最终复核</button></div>`);$('history-open-review').addEventListener('click',()=>window.ReviewUI.openReference({day:record._day,key:record._file}));$('history-detail').scrollIntoView({behavior:'smooth',block:'nearest'});}catch(e){if(request===detailRequest)$('history-detail').innerHTML=historyBack+`<div class="inline-error">详情加载失败：${esc(e.message)}</div>`;}}
$('refresh-history').addEventListener('click',loadHistory);$('history-search').addEventListener('input',renderHistory);$('history-route').addEventListener('change',renderHistory);$('history-disposition').addEventListener('change',renderHistory);$('history-table').addEventListener('click',e=>{const b=e.target.closest('[data-history-index]');if(b)historyDetail(Number(b.dataset.historyIndex));});

async function loadDashboard(){return window.ManagementUI.load();}

function chatWelcome(){
  const prompts=[
    ['clock','查询今日检验记录','今天检测了多少张图片？'],
    ['scan','核对各产品检测阈值','目前支持哪些产品，各自阈值是多少？'],
    ['grid','查看近期检验情况','最近各产品的检测情况如何？']
  ];
  $('chat-messages').innerHTML=`
    <div class="assistant-welcome">
      <div class="assistant-portrait" aria-hidden="true">${assistantProbe(216)}</div>
      <div class="assistant-welcome-copy">
        <h2>需要核对哪些检测信息？</h2>
        <p>查询检验记录和产品阈值，或从检测结果带上热图继续问。</p>
      </div>
      <div class="prompt-suggestions">${prompts.map(([symbol,label,prompt])=>`
        <button type="button" data-prompt="${prompt}">
          ${icon(symbol)}<span>${label}</span>${icon('arrow',true)}
        </button>`).join('')}</div>
    </div>`;
}
function appendMessage(role,text,loading=false){
  const log=$('chat-messages');
  log.querySelector('.assistant-welcome')?.remove();
  const el=document.createElement('div');
  el.className=`chat-message ${role}`;
  const label=role==='user'?'你':`${assistantProbe(28)}<span>工件判读助手</span>`;
  el.innerHTML=`<span class="message-label">${label}</span><div class="message-content"></div>`;
  const content=el.querySelector('.message-content');
  if(loading)content.innerHTML='<span class="assistant-analyzing"><span class="spinner" aria-hidden="true"></span>正在分析…</span>';
  else content.textContent=text;
  log.appendChild(el);
  log.scrollTop=log.scrollHeight;
  return content;
}
function updateChatContext(){show('chat-context',Boolean(state.context));$('chat-context').innerHTML=state.context?`<img src="${imageSrc(state.context.image_b64)}" alt="附带热力图"><span>已附带当前检测热力图与分析结果</span><button id="remove-context" aria-label="移除附图">×</button>`:'';}
async function sendChat(question){const q=(question??$('chat-input').value).trim();if(!q||state.chatBusy)return;state.chatBusy=true;$('chat-input').value='';$('chat-send').disabled=true;$('clear-chat').disabled=true;$('explain-button').disabled=true;appendMessage('user',q);const content=appendMessage('assistant','',true);const messages=[...state.chat,{role:'user',content:q}];const context=state.context,thread=state.chat;try{const data=await api('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages:window.publicDemo?messages.slice(-7):messages,...(context||{})})});const answer=data.answer||'未返回回答，请稍后重试。';content.textContent=answer;thread.push({role:'user',content:q},{role:'assistant',content:answer});}catch(e){content.textContent=`请求未完成：${e.message}。请重新发送问题。`;}finally{state.chatBusy=false;$('chat-send').disabled=false;$('clear-chat').disabled=false;$('explain-button').disabled=false;$('chat-messages').scrollTop=$('chat-messages').scrollHeight;}}
$('chat-form').addEventListener('submit',e=>{e.preventDefault();sendChat();});$('chat-input').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();sendChat();}});$('chat-messages').addEventListener('click',e=>{const b=e.target.closest('[data-prompt]');if(b)sendChat(b.dataset.prompt);});$('clear-chat').addEventListener('click',()=>{if(!state.chatBusy)resetChat();});$('chat-context').addEventListener('click',e=>{if(e.target.closest('#remove-context')){state.context=null;updateChatContext();}});
$('assistant-back').addEventListener('click',()=>goPage(state.returnTo||'detect'));
function reflectReview(session,verdict){
  if(!session||session!==state.last?.session_id)return;
  $('processing-state').textContent='人工已确认 · '+(verdict==='ok'?'正常':'缺陷');
  $('processing-state').className='badge '+(verdict==='ok'?'low':'high');
  $('disposition-card').dataset.tone=verdict==='ok'?'low':'high';
  $('processing-reason').textContent='下方保留系统原始分析，最终标签已写入档案。';
  show('next-file');show('review-button',false);show('back-to-input',false);
}
$('explain-button').addEventListener('click',()=>{if(!state.last?.heatmap||state.chatBusy)return;const r=state.last,c=r.cognition||{};if(state.chatFor!==r){resetChat();state.chatFor=r;}state.context={image_b64:r.heatmap,det_ctx:`产品：${r.product||''}；异常分数：${fmt(r.score)}；路由：${routeInfo(r.route).label}；建议：${c.conclusion||''}；描述：${c.defect_desc||''}`};updateChatContext();goPage('assistant');$('chat-input').value='请结合当前工件图像，解释异常位置与判断依据。';$('chat-input').focus();});

phase('empty');window.ReviewUI.init();window.ProductUI.init();$('main').appendChild(document.querySelector('.workspace-footer'));window.BatchUI.init();chatWelcome();if(!window.publicDemo)loadInspectionPolicy();goPage(location.hash.slice(1)||'home',false);loadProducts();
