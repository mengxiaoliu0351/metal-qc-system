'use strict';
window.BatchUI = (() => {
  let current = '', timer = null, jobs = [], loading = false, uploading=false, revision=0;
  const statusNames = {draft:'等待导入或启动',importing:'准备样本',queued:'排队中',running:'检测中',paused:'已暂停',completed:'已完成',completed_with_errors:'完成，含失败项目',failed:'准备失败',cancelled:'已终止'};

  function init() {
    const panel = document.createElement('section'); panel.className='panel catalog-work';
    panel.innerHTML=`<div class="panel-heading"><h2>后台批次任务</h2><button id="batch-jobs-refresh" class="button secondary">刷新任务</button></div>
      <label>选择批次<select id="batch-job-select"><option value="">暂无批次</option></select></label>
      <p id="batch-job-status" role="status">导入图片后创建任务，进度和结果保存在服务器。</p>
      <progress id="batch-meter" aria-label="批次已处理进度" hidden></progress><div id="batch-evaluation" hidden></div>
      <div class="catalog-row"><button id="batch-job-start" class="button primary" hidden>启动 / 继续</button>
        <button id="batch-job-pause" class="button secondary" hidden>暂停</button>
        <button id="batch-job-retry" class="button secondary" hidden>重试失败项目</button>
        <button id="batch-job-cancel" class="button secondary" hidden>终止批次，保留结果</button></div>
      <div id="batch-job-error" class="inline-error" role="alert" hidden></div>`;
    $('page-batch').querySelector('.batch-input-panel').after(panel);
    const filter=document.createElement('select');filter.id='batch-filter';filter.setAttribute('aria-label','筛选本批结果');
    filter.innerHTML='<option value="all">全部结果</option><option value="review">转人工</option><option value="auto">自动完成</option><option value="failed">检测失败</option>';
    $('batch-results').before(filter);filter.hidden=true;filter.addEventListener('change',renderItems);
    $('batch-jobs-refresh').addEventListener('click', load);
    $('batch-job-select').addEventListener('change',()=>open($('batch-job-select').value));
    for(const [id,action,body] of [['start','start',{}],['pause','pause',{}],['retry','start',{retry_failed:true}],['cancel','cancel',{}]]) {
      $('batch-job-'+id).addEventListener('click',()=>control(action,body));
    }
  }

  function renderItems(){
    const mode=$('batch-filter').value;
    const indices=[];
    state.batchResults.forEach((r,i)=>{
      const kind=r.ok===false?'failed':r.disposition?.requires_review?'review':r.disposition?.auto_result?'auto':'other';
      if(mode==='all'||mode===kind)indices.push(i);
    });
    $('batch-filter').hidden=!state.batchResults.length;
    $('batch-count').textContent=mode==='all'?String(indices.length):`${indices.length} / ${state.batchResults.length}`;
    $('batch-results').innerHTML=indices.length?'':empty('layers',mode==='all'?'等待批次结果':'暂无匹配结果',mode==='all'?'完成检测后会自动显示结果。':'请切换筛选条件。');
    indices.slice(-100).forEach(renderBatchCard);
  }
  function failure(error){$('batch-job-error').textContent=error.message;show('batch-job-error');}

  async function load() {
    if(loading||uploading)return;loading=true;$('batch-jobs-refresh').disabled=true;$('batch-job-select').disabled=true;
    try {
      const data=await api('/api/batches');jobs=data.batches||[];
      if(!jobs.some(j=>j.id===current))current=jobs[0]?.id||'';
      $('batch-job-select').innerHTML=jobs.length?jobs.map(j=>`<option value="${esc(j.id)}">${esc(j.name)} · #${j.id.slice(0,8)} · ${esc(statusNames[j.status]||j.status)} · ${j.total} 张</option>`).join(''):'<option value="">暂无批次</option>';
      $('batch-job-select').value=current;
      if(current)await open(current);
    }catch(error){failure(error);if(current)await open(current);else{state.batchBusy=false;busyInputs(false);}}finally{loading=false;$('batch-jobs-refresh').disabled=false;$('batch-job-select').disabled=false;}
  }

  async function open(key) {
    if(!key||uploading)return;
    clearTimeout(timer);const ticket=++revision;
    if(key!==current){
      $('batch-filter').value='all';state.batchResults=[];renderItems();
      $('export-batch').disabled=true;
      $('batch-job-status').textContent='正在读取所选批次…';$('batch-action-summary').textContent='';
      for(const id of ['batch-job-start','batch-job-retry','batch-job-pause','batch-job-cancel','batch-meter','batch-evaluation'])show(id,false);
    }
    current=key;
    try {
      const job=await api(`/api/batches/${key}`);if(ticket!==revision||current!==key)return;
      const active=['queued','running','importing'].includes(job.status);
      state.batchBusy=active;busyInputs(active);
      const count=job.counts, scope={production:'检验作业',evaluation:'封存评估',simulation:'核验演示'}[job.purpose]||job.purpose;
      $('batch-job-status').textContent=`${scope} · ${job.recipe?.config?.name||job.product} · 成功 ${count.completed}/${job.total} · 失败 ${count.failed}${job.message&&job.status!=='completed'?' · '+job.message:''}`;
      const progress=$('batch-meter');progress.hidden=!job.total;
      progress.max=job.total||1;progress.value=count.completed+count.failed;
      show('batch-evaluation',Boolean(job.evaluation));
      if(job.evaluation){const e=job.evaluation;$('batch-evaluation').innerHTML=`<table class="catalog-table"><tbody><tr><th>来源标签对照</th><td>正常 ${e.normal} 张 / 缺陷 ${e.defect} 张</td></tr><tr><th>本地有二分类结果</th><td>${e.local_classified} / ${e.scored}</td></tr><tr><th>本地误报 / 漏检</th><td>${e.local_false_positives} / ${e.local_false_negatives}</td></tr><tr><th>自动正常中的缺陷</th><td>${e.automatic_normal_misses}</td></tr><tr><th>自动隔离中的正常件</th><td>${e.automatic_isolation_false_positives}</td></tr></tbody></table><p class="panel-footnote">${esc(e.scope)}</p>`;}
      if(job.evaluation&&job.release_evaluation){const v=job.release_evaluation;$('batch-evaluation').insertAdjacentHTML('beforeend',`<p role="status"><strong>${v.automatic_release_vetoed?'该版本自动处置已否决 / 待核查':'本次未观察到自动判断错误'}</strong>${v.automatic_error_count!==undefined?` · ${v.automatic_error_count} 项`:''} ${esc(v.error||'封存结果只用于评价，不回流训练。')}</p>`);}
      show('batch-job-start',['draft','paused','failed'].includes(job.status));show('batch-job-pause',active);
      show('batch-job-retry',job.status==='completed_with_errors');show('batch-job-cancel',['draft','queued','running','paused','failed','importing'].includes(job.status));
      state.batchResults=job.items.filter(i=>i.result).map(i=>({...i.result,name:i.name,preview:`/api/batches/${key}/items/${i.id}/image`}));
      renderItems();
      $('batch-action-summary').textContent=`自动完成 ${count.automatic} 件 · 转人工 ${count.review} 件 · 深度分析尝试 ${count.vlm} 次 / 成功 ${state.batchResults.filter(r=>r.vlm_called&&r.cognition?.ok).length} 次${state.batchResults.length>100?' · 展示最近100件，可导出全部结果':''}`;
      $('export-batch').disabled=!state.batchResults.length;
      if(active)timer=setTimeout(()=>open(key),3000);
    }catch(error){if(ticket!==revision)return;failure(error);if(current===key)timer=setTimeout(()=>open(key),8000);}
  }

  async function control(action,body) {
    if(!current||uploading||loading||state.busy)return;show('batch-job-error',false);
    try{await api(`/api/batches/${current}/${action}`,{method:'POST',body:JSON.stringify(body)});await load();}
    catch(error){failure(error);}
  }

  async function start() {
    if(!state.batchFiles.length||state.busy||state.batchBusy||uploading)return;
    if(loading){toast('请等待当前批次加载完成。');return;}
    ++revision;clearTimeout(timer);uploading=true;$('batch-jobs-refresh').disabled=true;$('batch-job-select').disabled=true;
    $('batch-filter').value='all';
    for(const id of ['batch-job-start','batch-job-retry','batch-job-pause','batch-job-cancel'])show(id,false);
    state.batchBusy=true;busyInputs(true);show('batch-progress');show('batch-job-error',false);
    try {
      const job=await api('/api/batches',{method:'POST',body:JSON.stringify({product:$('batch-product-select').value,name:'图片检验批次'})});current=job.id;
      for(let i=0;i<state.batchFiles.length;i++) {
        $('batch-progress').textContent=`正在保存图片 ${i+1}/${state.batchFiles.length}`;
        const form=new FormData();form.append('file',state.batchFiles[i]);
        await api(`/api/batches/${current}/items`,{method:'POST',body:form});
      }
      await api(`/api/batches/${current}/start`,{method:'POST',body:'{}'});
      clearBatchFiles();$('batch-file-list').textContent='图片已保存为后台任务，刷新页面后可重新选择批次查看。';
    }catch(error){failure(error);}
    finally{
      uploading=false;show('batch-progress',false);
      await load();if(!current){state.batchBusy=false;busyInputs(false);}
    }
  }
  return {init,load,open,start};
})();
