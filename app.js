(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const all = selector => [...document.querySelectorAll(selector)];
  const icons = {
    book:'<path d="M12 6C8 3 5 4 2 4v15c3 0 6-1 10 2 4-3 7-2 10-2V4c-3 0-6-1-10 2v15"/>',
    github:'<path stroke="none" fill="currentColor" d="M12 1a11 11 0 0 0-3.47 21.44c.55.1.75-.24.75-.53v-2.06c-3.06.67-3.71-1.3-3.71-1.3-.5-1.27-1.22-1.61-1.22-1.61-.99-.69.08-.68.08-.68 1.1.08 1.68 1.13 1.68 1.13.98 1.68 2.57 1.2 3.2.92.1-.71.39-1.2.7-1.47-2.44-.28-5.01-1.22-5.01-5.44 0-1.21.43-2.2 1.13-2.97-.11-.28-.49-1.4.11-2.93 0 0 .92-.3 3.03 1.13a10.4 10.4 0 0 1 5.5 0c2.1-1.43 3.02-1.13 3.02-1.13.6 1.53.23 2.65.12 2.93.7.77 1.12 1.76 1.12 2.97 0 4.23-2.57 5.16-5.02 5.43.4.34.74 1 .74 2.03v3.04c0 .29.2.64.76.53A11 11 0 0 0 12 1Z"/>',
    external:'<path d="M5 19 19 5M6 5h13v13"/>',
    orbit:'<ellipse cx="12" cy="12" rx="11" ry="5.5" transform="rotate(-36 12 12)"/><circle cx="12" cy="12" r="2"/><circle cx="6" cy="5" r="1.4"/><path d="M9 3a9 9 0 0 1 11 12M15 21A9 9 0 0 1 4 10"/>',
    expand:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
    collapse:'<path d="M9 4v5H4m11-5v5h5M9 20v-5H4m11 5v-5h5"/>',
    pause:'<path stroke="none" fill="currentColor" d="M6 5h4v14H6zM14 5h4v14h-4z"/>',
    play:'<path fill="currentColor" stroke="none" d="M6 4.9c0-1.2 1.2-1.8 2.3-1.2l12 7.1a1.4 1.4 0 0 1 0 2.4l-12 7.1c-1.1.6-2.3 0-2.3-1.2z"/>',
    skip:'<path d="M19 5v14M5 5v14l10-7z" fill="currentColor"/>',
    tune:'<path d="M3 6h4m4 0h10M3 12h10m4 0h4M3 18h6m4 0h8"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="11" cy="18" r="2"/>',
    reset:'<path d="M3 11a9 9 0 1 1 2.4 7M3 4v7h7"/>',
    replay:'<path d="M3 11a9 9 0 1 1 2.4 7M3 4v7h7"/>',
    minus:'<path d="M5 12h14"/>',plus:'<path d="M5 12h14M12 5v14"/>',
    settings:'<circle cx="12" cy="12" r="3.5"/><path d="m10 2-.5 2.4-2.2 1.3L5 5 2.8 9l1.8 1.7v2.6L2.8 15 5 19l2.3-.7 2.2 1.3L10 22h4l.5-2.4 2.2-1.3 2.3.7 2.2-4-1.8-1.7v-2.6L21.2 9 19 5l-2.3.7-2.2-1.3L14 2Z"/>',
    next:'<path d="m9 5 7 7-7 7"/>', back:'<path d="m15 5-7 7 7 7"/>',
    curve:'<path d="M3 3v18h18M6 6c4 0 4 11 15 11M6 11c3 0 4 9 15-5"/>',
    network:'<circle cx="5" cy="6" r="2.4"/><circle cx="5" cy="18" r="2.4"/><circle cx="19" cy="12" r="2.4"/><path d="M5 8.5v7m2-9L17 11M7 17l10-4"/>',
    bars:'<path d="M4 20V10h3v10zm7 0V4h3v16zm7 0v-7h3v7z"/>',
    compare:'<path d="M3 8h17l-4-4m5 12H4l4 4"/>',
    download:'<path d="M12 3v12m-5-5 5 5 5-5M3 15v5h18v-5"/>',
    close:'<path d="m5 5 14 14M19 5 5 19"/>',
    link:'<path d="m10 13 4-4m-5 1-4 4a4 4 0 1 0 5 5l4-4m-4-6 4-4a4 4 0 1 1 5 5l-4 4"/>',
    shuffle:'<path d="M3 6h3c5 0 7 12 12 12h3m-3 3 3-3-3-3M3 18h3c5 0 7-12 12-12h3m-3-3 3 3-3 3"/>'
  };
  const icon = key => '<svg aria-hidden="true" viewBox="0 0 24 24">'+icons[key]+'</svg>';
  all('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon));
  function symbol(id,key,title) {
    const el=$(id);
    el.innerHTML=icon(key);el.title=title;el.setAttribute('aria-label',title);
  }
  const { R, fields } = Physics, { methods, M } = Inverse;
  const names={mlp:'MLP · Adam',fourier:'Fourier · Adam',physics:'物理制約 · Adam',boost:'勾配ブースティング',ridge:'RBF · 共役勾配法',direct:'Firsov 反転'};
  const countText=n=>n.toLocaleString('ja-JP');
  const sci=n=>n.toExponential(2);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const state={
    view:'paths',config:null,truth:null,data:null,frame:null,frames:null,points:null,scores:null,
    phase:'idle',index:0,reverse:true,showTruth:true,showEstimate:true,delta:false,
    elapsed:0,clock:0,speed:1,paused:reduced,hover:null,seen:0,threshold:30
  };
  const defaults={key:'gaussian',energy:1,count:1000,seed:42,noise:0,stratified:false,mode:'angles',method:'mlp',epochs:200};
  let extras, generation=0;
  const setText=(id,text)=>{$(id).textContent=text;};
  function range(el) {
    el.style.setProperty('--pos',100*(+el.value-el.min)/Math.max(1,el.max-el.min)+'%');
  }
  for(const key in fields) $('field').add(new Option(fields[key].name,key));
  for(const key in methods) $('method').add(new Option(methods[key],key));
  function sliderPosition(n) {
    return n<=1000?Math.log10(n/10)*250:500+500*Math.log(n/1000)/Math.log(50);
  }
  function sliderCount(pos) {
    const n=pos<=500?10**(1+pos/250):1000*50**((pos-500)/500);
    const step=n<100?1:n<1000?10:n<10000?100:500;
    return Math.round(n/step)*step;
  }
  function refreshCount() {
    $('countSlider').value=sliderPosition(Math.max(10,+$('count').value));
    range($('countSlider'));
  }
  function fillForm(c) {
    $('field').value=c.key;$('count').value=c.count;$('mode').value=c.mode;$('method').value=c.method;
    extras={energy:c.energy,noise:c.noise,seed:c.seed,stratified:c.stratified,epochs:c.epochs};
    refreshCount();
    setText('summary','E = '+c.energy.toFixed(1)+'  ·  σ = '+c.noise+'°');
  }
  function readForm() {
    return {...extras,key:$('field').value,count:+$('count').value,mode:$('mode').value,method:$('method').value};
  }
  function linkConfig() {
    const p=new URLSearchParams(location.hash.slice(1)), c={...defaults};
    for(const key of Object.keys(c)) {
      if(!p.has(key))continue;
      const v=p.get(key);
      if(key==='key' && Object.hasOwn(fields,v))c.key=v;
      if(key==='method' && Object.hasOwn(methods,v))c.method=v;
      if(key==='mode' && ['angles','paired'].includes(v))c.mode=v;
      if(key==='energy' && [.5,1,1.5,2].includes(+v))c.energy=+v;
      if(key==='epochs' && [50,200,500,1000].includes(+v))c.epochs=+v;
      if(key==='count' && Number.isInteger(+v) && +v>=10 && +v<=50000)c.count=+v;
      if(key==='noise' && +v>=0 && +v<=10)c.noise=Math.round(+v*10)/10;
      if(key==='seed' && Number.isInteger(+v) && +v>=0 && +v<=999999999)c.seed=+v;
      if(key==='stratified')c.stratified=v==='true';
    }
    return c;
  }
  function job(op,...args) {
    // Opening index.html from a saved folder also works without a web server.
    const local=()=>op==='experiment'?Physics.experiment(...args):op==='burst'?Physics.burst(...args):Inverse.solve(...args);
    if (location.protocol==='file:' || !window.Worker) return Promise.resolve(local());
    return new Promise((resolve,reject)=>{
      const worker=new Worker('worker.js');
      worker.onmessage=({data})=>{
        worker.terminate();
        if(data.error)reject(new Error(data.error));else resolve(data.value);
      };
      worker.onerror=err=>{
        err.preventDefault();worker.terminate();
        try{resolve(local());}catch(e){reject(e);}
      };
      worker.postMessage({op,args});
    });
  }
  function working() { return ['scatter','training','busy','compare'].includes(state.phase); }
  function setPhase(phase) {
    state.phase=phase;
    const busy=working(),playing=phase==='scatter'||phase==='training';
    const titles={idle:'待機中',sample:'実行例',busy:'計算中',scatter:'散乱中',training:state.config.method==='direct'?'反転中':'学習中',done:'完了',review:'一時停止',compare:'比較中'};
    setText('status',titles[phase]);
    $('status').classList.toggle('busy',busy);
    $('fields').disabled=busy&&phase!=='training';
    $('launch').disabled=busy&&!playing;
    $('launch').classList.toggle('skip',playing);
    $('launch').innerHTML=playing?icon('skip')+'結果まで進む':icon('play')+(busy?'計算中…':'散乱を開始');
    $('compare').disabled=busy||!state.frame;
    $('save').disabled=busy||!state.frame;
    $('share').disabled=busy;
    $('rows').querySelectorAll('button').forEach(b=>b.disabled=busy);
    $('runBar').style.width='0%';
    updatePlayback();
  }
  function updatePlayback() {
    symbol('pause',state.paused?'play':'pause',state.paused?'再生':'一時停止');
    const train=['training','review'].includes(state.phase);
    symbol('replay',train&&!state.paused?'pause':train?'play':'replay',train&&!state.paused?'学習を一時停止':train?'学習を再開':'学習を再生');
    for(const id of ['replay','epoch','inspect']) $(id).disabled=!state.frame || ['busy','compare'].includes(state.phase);
    $('plotMode').disabled=!state.frame;
  }
  function fail(error) {
    console.error(error);
    setPhase('idle');
    setText('error','計算を完了できませんでした。条件を確認して再実行してください。 '+error.message);
    $('error').hidden=false;
  }
  const dataForFit=()=>[state.data.measured,state.config.mode==='paired'?state.data.x:null];
  function resetData(cfg,keep=false) {
    $('error').hidden=true;
    const updateTracks=!state.config||state.config.key!==cfg.key||state.config.energy!==cfg.energy||state.data;
    state.config=cfg;
    state.truth=Physics.truth(cfg.key,cfg.energy,M);
    state.frames=state.frame=null;
    state.index=0;state.seen=0;state.elapsed=0;
    state.delta=false;
    setText('plotMode','差を表示');
    if(!keep) {
      state.resultRadius=null;
      state.scores=null;
      $('comparison').hidden=true;
      setText('compareHint','同じ散乱データで全6手法を検証');
      setText('rows','');
      state.data=state.points=state.burst=null;
      if(updateTracks) Plots.prepare(cfg,null);
      setText('angleVal',(Physics.deflection(cfg.key,cfg.energy,+$('impact').value)*180/Math.PI).toFixed(2)+'°');
    } else state.seen=cfg.count;
    setPhase('idle');render();
  }
  async function run({sample=false,reuse=false,instant=false}={}) {
    if(!$('conditions').reportValidity()) return;
    const token=++generation;
    const cfg=readForm();
    resetData(cfg,reuse);
    setPhase('busy');
    try {
      if(!reuse) {
        const data=await job('experiment',cfg);
        if(token!==generation)return;
        state.data=data;
        Plots.prepare(cfg,data);
      }
      state.points=Inverse.observations(...dataForFit());
      const [frames,burst]=await Promise.all([
        job('solve',...dataForFit(),cfg.method,cfg.epochs),
        !sample&&!instant&&!reuse&&!reduced?job('burst',cfg,state.data):null
      ]);
      if(token!==generation)return;
      state.burst=burst;
      state.frames=frames;
      state.frames.forEach(f=>f.score=Inverse.score(f,state.truth));
      state.paused=reduced;
      if (sample||instant||reduced) finish(sample);
      else if(reuse) train();
      else {
        setPhase('scatter');state.elapsed=0;state.seen=0;render();
      }
    } catch(e) { if(token===generation)fail(e); }
  }
  function finish(sample=false) {
    state.seen=state.config.count;
    state.index=state.frames.length-1;state.frame=state.frames[state.index];
    setPhase(sample?'sample':'done');
    if(state.scores)renderTable();
    render();
    setText('announcement','推定完了。相対 L² 誤差 '+state.frame.score.relative.toFixed(2)+' パーセント');
    if(!sample && !document.querySelector('dialog[open],.chamber.expanded')){
      $('finalResult').scrollIntoView({block:'nearest',behavior:reduced?'instant':'smooth'});
    }
  }
  function train() {
    state.elapsed=0;state.seen=state.config.count;state.index=0;state.frame=state.frames[0];
    state.paused=false;setPhase('training');render();
  }
  function scene() {
    const {view,config,seen,phase}=state;
    const caption=phase==='scatter'&&view==='paths'&&config.count>1500?'　（代表 1,500 発）':'';
    const count=countText(seen)+' / '+countText(config.count)+caption;
    if($('counter').dataset.value!==phase+count){
      $('counter').dataset.value=phase+count;
      $('counter').innerHTML=phase==='idle'?'':('<b>'+countText(seen)+'</b> / '+countText(config.count)+' 発'+caption);
    }
    $('emptyScene').hidden=view==='paths'||seen>0;
    $('probe').hidden=view!=='paths';
    $('cutoff').hidden=view!=='hist';
    $('beam').classList.toggle('interactive',view==='hist');
    $('sceneNote').hidden=view!=='angles';
    $('beam').setAttribute('aria-label',{paths:'代表軌道と金色の試験粒子',hist:'5度ごとの測定粒子数',angles:'衝突径数と散乱角の関係'}[view]);
    if(view==='paths') Plots.drawBeam($('beam'),state.clock,phase==='scatter'?state.burst:null,state.elapsed/3600);
    else {
      const known=config.mode==='paired';
      setText('sceneNote',view==='hist'?'散乱角を 5° ごとに集計':
        (known?'各粒子の b を使用':'角度の順位から b を推定')+(seen>4000?'（点は間引き表示）':''));
      const selected=Plots.drawData($('beam'),state,seen);
      if(view==='hist'){
        setText('areaVal',selected?selected.sigma.toFixed(2):'—');
        setText('bVal',selected?selected.b.toFixed(2):'—');
      }
    }
  }
  let radiusForPixel;
  function drawCurve() {
    radiusForPixel=Plots.drawCurve($('curve'),state,state.hover,$('curveTip'));
  }
  // Use the physical energy units here. Values clipped to E in the score
  // outside the recovered domain must never appear as measured estimates.
  function potentialPair(r) {
    const {frame,config}=state;
    const actual=Physics.fieldAt(config.key,r);
    const estimate=r/R<frame.radius[0]?null:config.energy*Inverse.atRadius(frame,r/R);
    return {actual,estimate,difference:estimate===null?null:estimate-actual};
  }
  function formatU(v,signed=false) {
    if(v===null)return '—';
    if(Math.abs(v)<1e-14)return '0.000000';
    const magnitude=Math.abs(v);
    return (v<0?'−':signed?'+':'')+(magnitude<1e-5?magnitude.toExponential(3):magnitude.toFixed(6));
  }
  function showAtRadius(r) {
    const {frame,config}=state;
    const {actual,estimate,difference}=potentialPair(r);
    state.resultRadius=r;
    const text=r.toFixed(3);
    $('resultRadius').value=text;
    $('radiusSlider').value=text;
    range($('radiusSlider'));
    setText('trueAt','U('+text+')');
    setText('estimatedAt','Û('+text+')');
    setText('trueU',formatU(actual));
    setText('estimatedU',estimate===null?'推定範囲外':formatU(estimate));
    setText('finalDifference',formatU(difference,true));
    const start=frame.radius[0]*R;
    let expression, note;
    if(estimate===null){
      expression='r < '+start.toFixed(6);
      note='推定した到達限界より内側は復元できません。';
    } else if(r===R){
      expression='Û(r) = 0';
      note='r ≥ 4 では相互作用がないという設定です。';
    } else if(r===start){
      expression='Û(r̂₀) = E';
      note='推定した到達限界における境界値です。';
    } else {
      const i=Inverse.interval(frame.radius,r/R);
      const lo=frame.radius[i]*R,hi=frame.radius[i+1]*R;
      const base=frame.potential[i]*config.energy;
      const slope=(frame.potential[i+1]-frame.potential[i])*config.energy/(hi-lo);
      expression='Û(r) ≈ '+formatU(base)+' '+(slope<0?'−':'+')+' '+formatU(Math.abs(slope))+' (r − '+lo.toFixed(6)+')';
      note=lo.toFixed(6)+' ≤ r < '+hi.toFixed(6)+' での線形補間式（係数は丸めて表示）';
    }
    setText('estimatedExpression',expression);
    setText('estimateDomain',note);
  }
  let renderedFrame;
  function renderFinal() {
    const {frame,index,frames,truth,config}=state;
    const ready=!!frame && index===frames.length-1;
    $('finalResult').hidden=!ready;
    $('curve').classList.toggle('interactive',ready);
    if(!ready){
      renderedFrame=null;
      return;
    }
    if(renderedFrame===frame)return;
    renderedFrame=frame;
    const rMin=Math.ceil(truth.r0*R*1000)/1000;
    $('resultRadius').min=$('radiusSlider').min=rMin;
    const initial=Math.max(2,Math.ceil((Math.max(truth.r0,frame.radius[0])*R+.05)*2)/2);
    const r=Math.max(rMin,Math.min(R,state.resultRadius??initial));
    setText('finalCondition',fields[config.key].name+'　E = '+config.energy.toFixed(1)+'　'+
      countText(config.count)+' 発　'+methods[config.method]);
    setText('trueExpression','U(r) = '+fields[config.key].formula);
    setText('trueDomain','0 < r < 4 での解析式。r ≥ 4 では U(r) = 0。');
    showAtRadius(r);
    $('profileRows').replaceChildren();
    for(let i=0;i<=8;i++){
      const radius=R*(truth.r0+(1-truth.r0)*i/8);
      const {actual,estimate,difference}=potentialPair(radius);
      const row=$('profileRows').insertRow();
      for(const item of [radius.toFixed(5),formatU(actual),formatU(estimate),formatU(difference,true)])
        row.insertCell().textContent=item;
    }
  }
  function selectRadius(value) {
    if($('finalResult').hidden)return;
    const r=Number.isFinite(value)?value:state.resultRadius;
    showAtRadius(Math.min(R,Math.max(+$('resultRadius').min,Math.round(r*1000)/1000)));
    drawCurve();
  }
  function drawModel() {
    const args=[state.frame,state.reverse,state.paused?0:state.clock,state.config.method];
    Plots.drawModel($('net'),...args);
    if($('detail').open)Plots.drawModel($('bigNet'),...args,true);
  }
  function stepName(i) {
    const m=state.config.method,n=state.frames.length-1;
    if(m==='direct')return countText(state.frames[i].trace.used)+' / '+countText(state.config.count)+' 発';
    return (m==='boost'?'木 ':m==='ridge'?'反復 ':'Epoch ')+i+' / '+n;
  }
  function render() {
    const {index,frames,frame,config,reverse,truth}=state;
    const method=config.method,trace=frame?.trace,score=frame?.score;
    renderFinal();scene();drawCurve();drawModel();Plots.drawLoss($('loss'),frames,index);
    setText('rel',score?score.relative.toFixed(2)+'%':'—');
    setText('rmse',score?score.rmse.toFixed(4):'—');
    setText('angleRmse',score?score.angle.toFixed(2)+'°':'—');
    setText('radii','到達限界 r₀　真値 '+(R*truth.r0).toFixed(3)+'　推定 '+(frame?(R*frame.radius[0]).toFixed(3):'—'));
    setText('learner',names[method]);
    $('learningTitle').innerHTML=icon('network')+(method==='direct'?'反転過程':'学習過程');
    $('emptyLearning').hidden=!!frame;
    setText('flowLabel',!frame?'':trace.dims?(reverse?'← 誤差逆伝播':'順伝播 →'):
      {ridge:'基底関数の重み',boost:'追加する回帰木',direct:'経験分布の反転'}[method]);
    $('flowLabel').style.color=trace?.dims&&reverse?'var(--purple)':'var(--teal)';
    setText('iteration',frame?stepName(index):'—');
    setText('lossNow',frame?sci(frame.loss):'—');
    $('epoch').max=frames?frames.length-1:1;$('epoch').value=index;range($('epoch'));
    $('toggleFlow').hidden=!trace?.dims;
    setText('toggleFlow',reverse?'順伝播を表示':'逆伝播を表示');
    if(trace?.dims) setText('gradient','勾配ノルム ‖∇L‖₂ = '+sci(trace.norm));
    else if(method==='ridge'&&frame)setText('gradient','残差ノルム ‖r‖₂ = '+sci(trace.norm));
    else if(method==='boost'&&frame)setText('gradient','葉の数 '+trace.leaves.length+'　学習率 0.18');
    else setText('gradient',frame?'標本を増やして反転を再計算':'');
    if($('detail').open&&frame)renderDetail();
  }
  const modelNotes={
    mlp:'衝突径数 b から χ/π を回帰します。2つの隠れ層には tanh を使い、両端の散乱角を固定します。',
    physics:'s = r√(1 − U/E) とし、D(s) = −d log(r/s) / d log s を学習します。D の散乱積分から角度を予測し、その積分も通して勾配を計算します。',
    fourier:'b/R と、1周期・2周期の正弦と余弦を入力にして、細かい変化を表す特徴量を加えます。',
    ridge:'20個のガウス基底の重みを共役勾配法で解いています。棒は各重みを現在の最大絶対値で割ったものです。緑は正、紫は負を表します。',
    boost:'負の勾配を近似する深さ3以下の回帰木を1本ずつ加えます。横軸は衝突径数で、緑の区間では予測を増やし、紫の区間では減らします。高さは最大絶対値で規格化しています。',
    direct:'学習を行わず、観測点の間を線形補間して Firsov の反転式に代入します。横軸は衝突径数です。ステップごとに使う標本を増やし、損失はその標本で計算します。'
  };
  function renderDetail() {
    const {frame,index,frames,config,reverse}=state;
    const trace=frame.trace;
    setText('detailTitle',methods[config.method]);
    setText('explain',modelNotes[config.method]+(trace.dims?
      (' 線の濃さは層ごとに規格化した'+(reverse?'重みの勾配':'重み')+'の絶対値を表します。'+(reverse?'紫':'緑')+'は正、青は負です。各点は入力座標 0.5 での活性値です。'):''));
    const slider=$('detailEpoch');
    slider.max=frames.length-1;slider.value=index;range(slider);
    $('prev').disabled=index===0;$('next').disabled=index===frames.length-1;
    setText('detailStep',stepName(index));
    let html='<p>損失 L = '+sci(frame.loss)+'　相対 L² 誤差 '+frame.score.relative.toFixed(3)+'%</p>';
    if(trace.dims){
      let k=0;
      html+='<table><thead><tr><th>層</th><th>パラメータ数</th><th>‖勾配‖₂</th><th>‖次の更新量‖₂</th></tr></thead><tbody>';
      for(let l=0;l<3;l++){
        const start=k,count=(trace.dims[l]+1)*trace.dims[l+1];
        let g=0,change=0;
        for(;k<start+count;k++){
          g+=trace.gradients[k]**2;
          if(index<frames.length-1)change+=(frames[index+1].trace.weights[k]-trace.weights[k])**2;
        }
        html+='<tr><td>'+['隠れ層 1','隠れ層 2','出力層'][l]+'</td><td>'+count+'</td><td>'+sci(Math.sqrt(g))+'</td><td>'+(index<frames.length-1?sci(Math.sqrt(change)):'—')+'</td></tr>';
      }
      html+='</tbody></table><p>表はバイアスを含みます。更新量は Adam による次のステップとの差です。</p>';
    } else if(config.method==='ridge') html+='<p>正則化係数 λ = 10⁻⁵　残差ノルム '+sci(trace.norm)+'</p>';
    else if(config.method==='boost') {
      html+='<table><thead><tr><th>葉</th><th>b の格子範囲</th><th>補正量 × 学習率</th></tr></thead><tbody>';
      trace.leaves.forEach(({lo,hi,value},i)=>{
        html+='<tr><td>'+(i+1)+'</td><td>'+(R*lo/M).toFixed(3)+' – '+(R*(hi-1)/M).toFixed(3)+'</td><td>'+sci(value*.18)+'</td></tr>';
      });
      html+='</tbody></table>';
    }
    $('stats').innerHTML=html;
  }
  function scrub(index) {
    if(!state.frames)return;
    state.index=Math.min(Math.max(0,index),state.frames.length-1);
    state.frame=state.frames[state.index];state.paused=true;
    state.elapsed=duration()*Math.sqrt(state.index/(state.frames.length-1));
    setPhase(state.index===state.frames.length-1?'done':'review');render();
  }
  function duration() {
    return state.config.method==='direct'?4300:state.frame?.trace.dims?7900:6200;
  }
  let last=0,lastScene=0;
  function animate(t) {
    requestAnimationFrame(animate);
    const elapsed=Math.min(100,t-last);
    if(elapsed<28)return;
    last=t;
    if(state.paused||!state.config||document.hidden)return;
    state.clock+=elapsed*state.speed;
    if(state.phase==='scatter') {
      state.elapsed+=elapsed*state.speed;
      const f=Math.min(1,state.elapsed/3600);
      state.seen=Math.max(0,Math.round((f-.26)/.74*state.config.count));
      $('runBar').style.width=(100*f)+'%';
      if(f>=1){
        train();
        const pane=$('learning').getBoundingClientRect();
        if(pane.bottom>innerHeight && $('chamber').getBoundingClientRect().top>-180 && !$('chamber').classList.contains('expanded')) {
          const target=innerWidth>960?$('learning'):$('curve').closest('section');
          const y=innerWidth>960?Math.min(pane.top-12,pane.bottom-innerHeight+12):target.getBoundingClientRect().top-8;
          window.scrollBy({top:y,behavior:'smooth'});
        }
      } else if(state.view==='paths'||t-lastScene>115){scene();lastScene=t;}
    } else if(state.phase==='training') {
      state.elapsed+=elapsed*state.speed;
      const f=Math.min(1,state.elapsed/duration());
      $('runBar').style.width=(100*f)+'%';
      if(f>=1){finish();return;}
      const index=Math.floor(f*f*(state.frames.length-1));
      if(index!==state.index) {
        state.index=index;state.frame=state.frames[index];render();return;
      }
      if(state.view==='paths')scene();
      drawModel();
    } else {
      if(state.view==='paths'&&$('beam').getBoundingClientRect().bottom>0)scene();
      if(state.frame?.trace.dims&&$('net').getBoundingClientRect().top<innerHeight)drawModel();
    }
  }
  async function compare() {
    const token=++generation;
    const results=[];
    setPhase('compare');
    try {
      for(const method in methods) {
        setText('compareHint','計算中　'+methods[method]);
        const frames=method===state.config.method?state.frames:await job('solve',...dataForFit(),method,state.config.epochs);
        if(token!==generation)return;
        const f=frames.at(-1);
        results.push({method,...Inverse.score(f,state.truth),r0:f.radius[0]*R});
      }
      state.scores=results.sort((a,b)=>a.relative-b.relative);
      renderTable();setPhase('done');
      $('comparison').scrollIntoView({behavior:reduced?'instant':'smooth',block:'nearest'});
    } catch(e){if(token===generation)fail(e);}
  }
  function renderTable() {
    setText('compareHint',countText(state.config.count)+' 発　相対 L² 誤差の小さい順');
    $('comparison').hidden=false;
    $('rows').replaceChildren();
    for(const row of state.scores){
      const tr=$('rows').insertRow();
      if(row.method===state.config.method)tr.classList.add('selected');
      const button=document.createElement('button');
      button.textContent=methods[row.method];
      button.onclick=()=>{
        $('method').value=row.method;run({reuse:true,instant:true});
      };
      tr.insertCell().append(button);
      const values=[row.relative.toFixed(3)+'%',row.rmse.toFixed(5),row.angle.toFixed(3)+'°',row.r0.toFixed(4)];
      values.forEach((v,i)=>{
        const cell=tr.insertCell();
        cell.textContent=v;
        cell.dataset.label=['相対 L² 誤差','U/E RMSE','角度 RMSE','推定 r₀'][i];
      });
    }
  }

  function download(kind) {
    const {config:c,data,frame,frames,truth,scores}=state;
    const rows=[];
    if(kind==='events'){
      rows.push(['shot','b_true','chi_true_deg','chi_measured_deg','b_used','display_sign']);
      const order=Array.from(data.x,(_,i)=>i).sort((a,b)=>data.measured[b]-data.measured[a]);
      const used=new Float64Array(c.count);
      order.forEach((idx,i)=>{used[idx]=c.mode==='paired'?data.x[idx]:Math.sqrt((i+.5)/c.count);});
      data.x.forEach((x,i)=>rows.push([i+1,x*R,data.angle[i]*180,data.measured[i]*180,used[i]*R,data.sign[i]]));
    } else if(kind==='cross-section'){
      rows.push(['chi_from_deg','chi_to_deg','particles','d_sigma_d_chi_per_rad','particles_at_or_above','sigma_at_or_above','b_from_tail']);
      Physics.angularBins(data.measured).forEach(v=>rows.push([v.lower,v.upper,v.count,v.density,v.tail,v.sigma,v.b]));
    } else if(kind==='knots'){
      rows.push(['step','point','r','U_estimate']);
      frame.radius.forEach((r,i)=>rows.push([state.index,i,r*R,frame.potential[i]*c.energy]));
    } else if(kind==='potential'){
      rows.push(['step','r','U_true','U_estimate','U_estimate_capped_for_score','r0_true','r0_estimate','U_estimate_minus_true']);
      truth.potential.forEach((v,i)=>{
        const r=truth.r0+(1-truth.r0)*i/M,u=Inverse.atRadius(frame,r)*c.energy;
        rows.push([state.index,r*R,v*c.energy,r<frame.radius[0]?'':u,u,truth.r0*R,frame.radius[0]*R,
          r<frame.radius[0]?'':u-v*c.energy]);
      });
    } else if(kind==='history'){
      rows.push(['step','samples','loss','gradient_norm_nn','relative_L2_pct','U_over_E_RMSE','chi_RMSE_deg','r0_estimate']);
      frames.forEach((f,i)=>rows.push([i,f.trace.used??c.count,f.loss,f.trace.dims?f.trace.norm:'',f.score.relative,f.score.rmse,f.score.angle,f.radius[0]*R]));
    } else {
      rows.push(['model','relative_L2_pct','U_over_E_RMSE','chi_RMSE_deg','r0_estimate']);
      scores.forEach(r=>rows.push([r.method,r.relative,r.rmse,r.angle,r.r0]));
    }
    const meta=['key','energy','count','noise','seed','stratified','mode','epochs'];
    if(kind!=='comparison')meta.push('method');
    const text=rows.map((row,i)=>row.concat(i?meta.map(key=>c[key]):meta).join(',')).join('\r\n');
    const url=URL.createObjectURL(new Blob(['\uFEFF'+text],{type:'text/csv;charset=utf-8'}));
    const link=document.createElement('a');
    link.href=url;link.download='scatterlab-'+kind+'-'+c.key+'-'+c.count+'-'+c.seed+'.csv';
    document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),10000);
  }
  function inputChanged() {
    if((working()&&state.phase!=='training')||!$('conditions').checkValidity())return;
    const c=readForm(),previous=state.config;
    if(Object.keys(c).every(k=>c[k]===previous[k]))return;
    if(state.data && ['key','energy','count','seed','stratified','noise'].every(k=>c[k]===previous[k])){
      if(c.mode!==previous.mode||c.epochs!==previous.epochs){
        state.scores=null;$('comparison').hidden=true;
        setText('compareHint','同じ散乱データで全6手法を検証');
      }
      run({reuse:true});
    } else resetData(c);
  }
  function togglePause() {
    state.paused=!state.paused;
    if(state.phase==='training'&&state.paused)setPhase('review');
    else if(state.phase==='review'&&!state.paused)setPhase('training');
    updatePlayback();drawModel();
  }
  function reset() {
    ++generation;
    Object.assign(state,{paused:reduced,speed:1,view:'paths',reverse:true,showTruth:true,showEstimate:true,clock:0});
    setText('speed','1×');
    $('impact').value=2.1;range($('impact'));setText('impactVal','2.10');Plots.setProbe(2.1);
    state.threshold=30;$('threshold').value=30;range($('threshold'));setText('thresholdVal','30°');
    for(const id of ['toggleTruth','toggleEstimate'])$(id).setAttribute('aria-pressed','true');
    all('[data-view]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.view==='paths')));
    fillForm(defaults);resetData({...defaults});
    if(location.hash && location.protocol!=='file:')history.replaceState(null,'',location.pathname+location.search);
  }
  function toggleExpanded() {
    const active=$('chamber').classList.toggle('expanded');
    symbol('expand',active?'collapse':'expand',active?'元の大きさに戻す':'散乱実験を拡大');
    document.querySelector('.setup').inert=active;
    document.querySelector('.analysis').inert=active;
    $('finalResult').inert=active;
    document.querySelector('.comparison').inert=active;
    document.querySelector('.site-head').inert=active;
    document.querySelector('footer').inert=active;
    scene();
  }
  $('conditions').onsubmit=e=>{
    e.preventDefault();
    if(['training','scatter'].includes(state.phase)){state.paused=reduced;finish();}
    else if(!working())run();
  };
  $('count').oninput=()=>{refreshCount();inputChanged();};
  $('count').onchange=()=>{
    $('count').value=Math.max(10,Math.min(50000,Math.round(+$('count').value||1000)));
    refreshCount();inputChanged();
  };
  const presets=[10,25,50,100,250,500,1000,2000,5000,10000,20000,50000];
  function adjustCount(up) {
    const n=+$('count').value;
    $('count').value=up?presets.find(p=>p>n)??50000:presets.slice().reverse().find(p=>p<n)??10;
    refreshCount();inputChanged();
  }
  $('plus').onclick=()=>adjustCount(true);$('minus').onclick=()=>adjustCount(false);
  $('countSlider').oninput=()=>{
    $('count').value=sliderCount(+$('countSlider').value);range($('countSlider'));inputChanged();
  };
  for(const id of ['field','method','mode'])$(id).onchange=inputChanged;
  $('impact').oninput=()=>{
    const b=+$('impact').value;range($('impact'));
    setText('impactVal',b.toFixed(2));setText('angleVal',Plots.setProbe(b).toFixed(2)+'°');scene();
  };
  function thresholdChanged() {
    state.threshold=+$('threshold').value;range($('threshold'));
    setText('thresholdVal',state.threshold+'°');scene();
  }
  $('threshold').oninput=thresholdChanged;
  $('beam').onclick=e=>{
    if(state.view!=='hist')return;
    const rect=$('beam').getBoundingClientRect();
    const bin=Math.floor(36*(e.clientX-rect.left-55)/(rect.width-91));
    $('threshold').value=5*Math.min(35,Math.max(0,bin));thresholdChanged();
  };
  $('speed').onclick=()=>{
    state.speed=({1:2,2:4,4:.25,.25:.5,.5:1})[state.speed];setText('speed',state.speed+'×');
  };
  $('reset').onclick=reset;
  $('pause').onclick=togglePause;
  $('expand').onclick=toggleExpanded;
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape' && $('chamber').classList.contains('expanded'))toggleExpanded();
  });
  $('more').onclick=()=>{
    const c=readForm();
    $('energy').value=c.energy.toFixed(1);$('noise').value=c.noise;
    $('sampling').value=c.stratified?'stratified':'random';$('seed').value=c.seed;
    $('epochs').value=c.epochs;
    setText('formula',fields[c.key].name+'　U(r) = '+fields[c.key].formula+'（r < 4）。r ≥ 4 では U = 0。');
    $('advanced').showModal();
  };
  $('shuffle').onclick=()=>{$('seed').value=Math.floor(Math.random()*1e9);};
  $('extras').onsubmit=e=>{
    e.preventDefault();
    fillForm({...readForm(),energy:+$('energy').value,noise:+$('noise').value,seed:+$('seed').value,
      stratified:$('sampling').value==='stratified',epochs:+$('epochs').value});
    $('advanced').close();inputChanged();
  };
  $('help').onclick=()=>$('guide').showModal();
  all('[data-close]').forEach(btn=>btn.onclick=()=>btn.closest('dialog').close());
  all('dialog').forEach(d=>d.addEventListener('click',e=>{
    if(e.target!==d)return;
    const rect=d.getBoundingClientRect();
    if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)d.close();
  }));
  all('[data-view]').forEach(btn=>btn.onclick=()=>{
    state.view=btn.dataset.view;
    all('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));
    scene();
  });
  for(const key of ['Truth','Estimate'])$('toggle'+key).onclick=()=>{
    state['show'+key]=!state['show'+key];
    $('toggle'+key).setAttribute('aria-pressed',String(state['show'+key]));
    if(state.delta){state.delta=false;setText('plotMode','差を表示');}
    drawCurve();scene();
  };
  $('plotMode').onclick=()=>{
    state.delta=!state.delta;setText('plotMode',state.delta?'曲線に戻る':'差を表示');drawCurve();
  };
  $('curve').onpointermove=e=>{state.hover=e.clientX-$('curve').getBoundingClientRect().left;drawCurve();};
  $('curve').onpointerleave=()=>{state.hover=null;drawCurve();};
  $('curve').onclick=e=>{
    if(radiusForPixel&&!$('finalResult').hidden)selectRadius(radiusForPixel(e.clientX-$('curve').getBoundingClientRect().left));
  };
  $('radiusSlider').oninput=()=>selectRadius(+$('radiusSlider').value);
  $('resultRadius').onchange=()=>selectRadius($('resultRadius').valueAsNumber);
  $('resultRadius').onkeydown=e=>{if(e.key==='Enter')$('resultRadius').blur();};
  $('saveProfile').onclick=()=>download('potential');
  $('saveKnots').onclick=()=>download('knots');
  $('replay').onclick=()=>['training','review'].includes(state.phase)?togglePause():train();
  $('epoch').oninput=()=>scrub(+$('epoch').value);
  $('detailEpoch').oninput=()=>scrub(+$('detailEpoch').value);
  $('prev').onclick=()=>scrub(state.index-1);$('next').onclick=()=>scrub(state.index+1);
  $('toggleFlow').onclick=()=>{state.reverse=!state.reverse;render();};
  $('inspect').onclick=()=>{
    if(state.phase==='training'&&!state.paused)togglePause();
    $('detail').showModal();renderDetail();drawModel();
  };
  $('compare').onclick=compare;
  $('save').onclick=()=>{
    document.querySelector('[data-save="comparison"]').disabled=!state.scores;
    $('exports').showModal();
  };
  all('[data-save]').forEach(btn=>btn.onclick=()=>download(btn.dataset.save));
  $('share').onclick=async()=>{
    const params=new URLSearchParams(state.config);
    const url=location.protocol==='file:'?'https://grad31415.github.io/potential-estimate/':location.href.split('#')[0];
    try {
      await navigator.clipboard.writeText(url+'#'+params);
      $('share').innerHTML=icon('link')+'リンクをコピーしました';
      setTimeout(()=>{$('share').innerHTML=icon('link')+'実験条件のリンクをコピー';},2400);
    } catch { prompt('このリンクをコピーしてください',url+'#'+params); }
  };
  new ResizeObserver(()=>{if(state.config)render();}).observe($('chamber'));
  window.addEventListener('resize',()=>{if(state.config)render();});
  function init() {
    fillForm(linkConfig());range($('impact'));range($('threshold'));
    run({sample:true});
  }
  window.addEventListener('hashchange',init);
  init();
  requestAnimationFrame(animate);
})();
