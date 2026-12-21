/* 서울 2차 실전 연습 — 면접·실연·지도안·가이드. 1차 학습 코드와 분리. */
(function(){
'use strict';
const VER=(document.querySelector('meta[name="app-version"]')||{}).content||'';
const $=(s,r)=>(r||document).querySelector(s);
const $$=(s,r)=>[...(r||document).querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const md=s=>esc(s).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/\n/g,'<br>');
const lsGet=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}};
const lsSet=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const toast=(m)=>{if(typeof window.toast==='function'){window.toast(m);return}const el=document.getElementById('toast');if(el){el.textContent=m;el.classList.remove('hide');setTimeout(()=>el.classList.add('hide'),2200)}};
function buzz(p){try{window.buzz&&buzz(p)}catch(e){}}

let DATA=null, loadP=null;
function load(){
  if(DATA) return Promise.resolve(DATA);
  if(loadP) return loadP;
  loadP=fetch('data_2cha.json'+(VER?'?v='+VER:''),{cache:'no-cache'}).then(r=>{
    if(!r.ok) throw new Error('load');
    return r.json();
  }).then(d=>{DATA=d;return d}).catch(err=>{loadP=null;throw err});
  return loadP;
}

const KEY={
  done:'gv_s2p_done', score:'gv_s2p_score', notes:'gv_s2p_notes',
  memo:n=>'gv_s2p_ivmemo_'+n, ivans:n=>'gv_s2p_ivans_'+n,
  demo:n=>'gv_s2p_demo_'+n, lp:n=>'gv_s2p_lp_'+n
};
const done=()=>lsGet(KEY.done,{iv:[],demo:[],lp:[]});
const scores=()=>lsGet(KEY.score,{});
const notes=()=>lsGet(KEY.notes,[]);
function markDone(kind,no){const d=done();if(!d[kind].includes(no))d[kind].push(no);lsSet(KEY.done,d)}
function saveScore(kind,no,map){const s=scores();s[kind+':'+no]=map;lsSet(KEY.score,s)}
function getScore(kind,no){return scores()[kind+':'+no]||{}}

/* ---- overlay helpers ---- */
function wide(on){const el=document.getElementById('plov');if(el)el.classList.toggle('s2wide',!!on)}
function open(html, backFn){
  stopAll();
  const o=window.ov(html);
  wide(true);
  const back=o.querySelector('.s2back');
  if(back) back.onclick=()=>(backFn||home)();
  return o;
}
function home(){stopAll();load().then(renderHome).catch(()=>open('<h2>서울 2차 실전 연습</h2><p>자료를 불러오지 못했습니다. 잠시 뒤 다시 시도해 주세요.</p>'))}

/* ---- timer ---- */
const TM={iv:null,left:0,run:false,free:false,i:0,phases:[],onPhase:null,box:null};
function mmss(s){s=Math.max(0,Math.round(s));return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')}
function timerStop(){clearInterval(TM.iv);TM.iv=null}
function timerMount(box,phases,onPhase){
  timerStop();
  TM.phases=phases;TM.i=0;TM.left=phases[0].sec;TM.run=false;TM.free=false;TM.onPhase=onPhase;TM.box=box;
  timerDraw();
  TM.iv=setInterval(()=>{
    if(TM.free||!TM.run)return;
    TM.left--;
    if(TM.left===60)buzz(30);
    if(TM.left<=0)timerNext();
    else{
      const c=TM.box&&TM.box.querySelector('.s2clock');
      if(c){c.textContent=mmss(TM.left);c.classList.toggle('low',TM.left<=60)}
    }
  },1000);
  onPhase&&onPhase(0);
}
function timerDraw(){
  if(!TM.box)return;
  const p=TM.phases[TM.i]||{name:'',sec:0};
  TM.box.innerHTML=`<div class="s2tmbar">
    <div class="s2clock ${!TM.free&&TM.left<=60?'low':''}">${TM.free?'자유':mmss(TM.left)}</div>
    <div class="small">${esc(p.name)}${TM.phases.length>1?' · '+(TM.i+1)+'/'+TM.phases.length:''}</div>
    <div class="s2tmbtns">
      <button type="button" class="sbtn" data-t="go">${TM.run?'일시정지':'시작'}</button>
      <button type="button" class="sbtn" data-t="rs">다시</button>
      ${TM.phases.length>1?'<button type="button" class="sbtn" data-t="nx">다음 단계</button>':''}
      <button type="button" class="sbtn ${TM.free?'pri':''}" data-t="fr">${TM.free?'시간 제한 켜기':'시간 제한 끄기'}</button>
    </div>
  </div>`;
  TM.box.querySelector('[data-t=go]').onclick=()=>{TM.run=!TM.run;timerDraw()};
  TM.box.querySelector('[data-t=rs]').onclick=()=>{TM.left=TM.phases[TM.i].sec;TM.run=false;timerDraw()};
  const nx=TM.box.querySelector('[data-t=nx]');if(nx)nx.onclick=()=>timerNext();
  TM.box.querySelector('[data-t=fr]').onclick=()=>{TM.free=!TM.free;timerDraw()};
}
function timerNext(){
  buzz([60,40,60]);
  if(TM.i+1>=TM.phases.length){
    TM.run=false;timerStop();
    if(TM.box)TM.box.innerHTML='<div class="s2clock">종료</div><div class="small">이상입니다.</div>';
    TM.onPhase&&TM.onPhase(TM.phases.length);
    return;
  }
  TM.i++;TM.left=TM.phases[TM.i].sec;TM.onPhase&&TM.onPhase(TM.i);timerDraw();
}
function timerJump(i){if(i<0||i>=TM.phases.length)return;TM.i=i;TM.left=TM.phases[i].sec;TM.onPhase&&TM.onPhase(i);timerDraw()}

/* ---- voice ---- */
const VC={sr:null,rec:null,chunks:[],url:null,t0:0,acc:0,tick:null,target:null,base:''};
function speechOK(){return !!(window.SpeechRecognition||window.webkitSpeechRecognition)}
function recOK(){return !!(navigator.mediaDevices&&window.MediaRecorder)}
function voiceStop(){
  try{if(VC.sr){VC.sr.onend=null;VC.sr.stop()}}catch(e){}
  VC.sr=null;
  try{if(VC.rec&&VC.rec.state==='recording')VC.rec.stop()}catch(e){}
  clearInterval(VC.tick);VC.tick=null;
  if(VC.t0){VC.acc+=Date.now()-VC.t0;VC.t0=0}
}
function voiceHTML(id){
  const mic=speechOK();
  return `<div class="s2voice" data-vid="${id}">
    <div class="s2tmbtns">
      <button type="button" class="sbtn ${mic?'pri':''}" data-v="mic" ${mic?'':'disabled'}>${mic?'말로 답하기':'이 브라우저는 음성 인식을 지원하지 않습니다'}</button>
      <button type="button" class="sbtn" data-v="rec" ${recOK()?'':'disabled'}>녹음</button>
      <button type="button" class="sbtn" data-v="play" disabled>내 답변 다시 듣기</button>
    </div>
    <div class="small mut s2vstat">말한 시간 00:00 · 받아쓰기는 이 기기에서만 처리됩니다.</div>
    <div class="s2vplay"></div>
  </div>`;
}
function voiceBind(root, textarea){
  const box=root.querySelector('.s2voice');if(!box||!textarea)return;
  const stat=box.querySelector('.s2vstat');
  const drawT=()=>{const ms=VC.acc+(VC.t0?Date.now()-VC.t0:0);stat.textContent='말한 시간 '+mmss(ms/1000)+' · 받아쓰기는 이 기기에서만 처리됩니다.'};
  const mic=box.querySelector('[data-v=mic]');
  const rec=box.querySelector('[data-v=rec]');
  const play=box.querySelector('[data-v=play]');
  mic&&(mic.onclick=()=>{
    if(VC.sr){voiceStop();mic.textContent='말로 답하기';drawT();return}
    const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
    if(!SR){toast('이 브라우저는 음성 인식을 지원하지 않습니다. 글로 적어 주세요.');return}
    try{
      const r=new SR();r.lang='ko-KR';r.continuous=true;r.interimResults=true;
      VC.base=textarea.value?textarea.value.replace(/\s+$/,'')+'\n':'';
      r.onresult=e=>{
        let fin='',tmp='';
        for(let i=e.resultIndex;i<e.results.length;i++){
          const t=e.results[i][0].transcript;
          if(e.results[i].isFinal)fin+=t;else tmp+=t;
        }
        if(fin)VC.base+=fin;
        textarea.value=VC.base+tmp;
        textarea.dispatchEvent(new Event('input'));
      };
      r.onerror=()=>{toast('마이크를 사용할 수 없습니다. 글로 적어 주세요.');voiceStop();mic.textContent='말로 답하기'};
      r.onend=()=>{if(VC.sr===r){VC.sr=null;mic.textContent='말로 답하기';if(VC.t0){VC.acc+=Date.now()-VC.t0;VC.t0=0}clearInterval(VC.tick)}};
      r.start();VC.sr=r;VC.t0=Date.now();mic.textContent='말하기 중지';
      clearInterval(VC.tick);VC.tick=setInterval(drawT,500);
    }catch(e){toast('음성 인식을 시작하지 못했습니다. 글로 적어 주세요.')}
  });
  rec&&(rec.onclick=async()=>{
    if(VC.rec&&VC.rec.state==='recording'){VC.rec.stop();rec.textContent='녹음';return}
    if(!recOK()){toast('이 브라우저는 녹음을 지원하지 않습니다.');return}
    try{
      const st=await navigator.mediaDevices.getUserMedia({audio:true});
      VC.chunks=[];VC.rec=new MediaRecorder(st);
      VC.rec.ondataavailable=e=>VC.chunks.push(e.data);
      VC.rec.onstop=()=>{
        st.getTracks().forEach(t=>t.stop());
        if(VC.url)URL.revokeObjectURL(VC.url);
        const bl=new Blob(VC.chunks,{type:VC.rec.mimeType||'audio/webm'});
        VC.url=URL.createObjectURL(bl);
        play.disabled=false;
        box.querySelector('.s2vplay').innerHTML=`<audio controls src="${VC.url}"></audio>`;
      };
      VC.rec.start();rec.textContent='녹음 중지';
      if(!VC.t0){VC.t0=Date.now();clearInterval(VC.tick);VC.tick=setInterval(drawT,500)}
    }catch(e){toast('마이크 권한이 필요합니다. 글 입력으로 연습할 수 있습니다.')}
  });
  play&&(play.onclick=()=>{const a=box.querySelector('audio');if(a)a.play()});
}

function stopAll(){timerStop();voiceStop()}

/* ---- scoring / notes ---- */
function scoreHTML(kind,no,points){
  const cur=getScore(kind,no);
  const rows=(points||[]).map((p,i)=>{
    const v=cur[i]||'';
    return `<div class="s2pt" data-i="${i}">
      <div class="s2ptt">${md(p)}</div>
      <div class="s2ptb">
        <button type="button" class="sbtn ${v==='ok'?'ok':''}" data-g="ok">적절</button>
        <button type="button" class="sbtn ${v==='mid'?'mid':''}" data-g="mid">보완</button>
        <button type="button" class="sbtn ${v==='miss'?'bad':''}" data-g="miss">누락</button>
      </div>
    </div>`;
  }).join('');
  return `<div class="s2score"><h3>채점 포인트 자가 점검</h3>${rows}<div class="s2sum" id="s2sum"></div></div>`;
}
function scoreBind(root,kind,no,points){
  const box=root.querySelector('.s2score');if(!box)return;
  const paint=()=>{
    const cur=getScore(kind,no);
    let ok=0,mid=0,miss=0,n=(points||[]).length;
    (points||[]).forEach((_,i)=>{const v=cur[i];if(v==='ok')ok++;else if(v==='mid')mid++;else if(v==='miss')miss++});
    const sum=box.querySelector('#s2sum');
    if(sum)sum.innerHTML=`<b>점검 요약</b> 적절 ${ok} · 보완 ${mid} · 누락 ${miss} · 미표시 ${n-ok-mid-miss} / ${n}`;
    if(ok+mid+miss===n&&n)markDone(kind,no);
  };
  box.querySelectorAll('.s2pt').forEach(row=>{
    row.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{
      const cur=getScore(kind,no);cur[row.dataset.i]=b.dataset.g;saveScore(kind,no,cur);
      row.querySelectorAll('[data-g]').forEach(x=>x.classList.remove('ok','mid','bad'));
      b.classList.add(b.dataset.g==='ok'?'ok':b.dataset.g==='mid'?'mid':'bad');
      paint();
    });
  });
  paint();
}
function noteBtn(cat,text){
  return `<button type="button" class="sbtn s2noteadd" data-cat="${esc(cat)}" data-tx="${esc(text)}">만능 노트에 담기</button>`;
}
function bindNotes(root){
  root.querySelectorAll('.s2noteadd').forEach(b=>b.onclick=()=>{
    const N=notes();N.unshift({id:Date.now(),cat:b.dataset.cat||'기타',text:b.dataset.tx||'',at:Date.now()});
    lsSet(KEY.notes,N.slice(0,200));toast('만능 노트에 담았습니다');
  });
}
function weakness(){
  const s=scores(),bag={};
  Object.values(s).forEach(map=>{
    Object.entries(map||{}).forEach(([k,v])=>{
      if(v!=='mid'&&v!=='miss')return;
      const key=k; bag[key]=(bag[key]||0)+(v==='miss'?2:1);
    });
  });
  // better: collect point texts
  const items=[];
  const add=(kind,list,ptsKey)=>{
    list.forEach(set=>{
      const map=s[kind+':'+set.no]||{};
      (set[ptsKey]||[]).forEach((p,i)=>{
        const v=map[i];if(v==='mid'||v==='miss')items.push({t:p,v,kind,no:set.no});
      });
    });
  };
  if(DATA){add('iv',DATA.interview_mocks,'points');add('demo',DATA.lesson_demo_mocks,'points');add('lp',DATA.lesson_demo_mocks,'points')}
  const cnt={};
  items.forEach(x=>{const k=x.t;cnt[k]=cnt[k]||{t:k,n:0,miss:0,mid:0};cnt[k].n++;if(x.v==='miss')cnt[k].miss++;else cnt[k].mid++});
  return Object.values(cnt).sort((a,b)=>b.miss-a.miss||b.n-a.n).slice(0,6);
}
function todayPick(){
  const d=done();
  const iv=(DATA.interview_mocks.find(x=>!d.iv.includes(x.no))||DATA.interview_mocks[0]).no;
  const day=Math.floor(Date.now()/864e5);
  const useDemo=day%2===0;
  const pool=useDemo?DATA.lesson_demo_mocks:DATA.lesson_demo_mocks;
  const kind=useDemo?'demo':'lp';
  const no=(pool.find(x=>!d[kind].includes(x.no))||pool[0]).no;
  return {iv,kind,no};
}

/* ---- exam paper bits ---- */
function jesiHTML(jesi){
  return (jesi||[]).map(j=>{
    const [lab,body,src]=j;
    return `<div class="s2jesi"><div class="s2jl">${esc(lab)}</div><div class="s2jb">${String(body||'').includes('<')?safeHtml(body):md(body)}</div>${src?`<div class="s2js">${esc(src)}</div>`:''}</div>`;
  }).join('');
}
function qBlock(title,q){
  if(!q)return '';
  return `<section class="s2paper">
    <h3>${esc(title)}</h3>
    ${q.lead?`<p class="s2lead">${md(q.lead)}</p>`:''}
    ${jesiHTML(q.jesi)}
    ${(q.items||[]).map(([n,t])=>`<p class="s2qi"><b>${esc(n)}</b> ${md(t)}</p>`).join('')}
  </section>`;
}
function safeHtml(html){
  const d=document.createElement('div');
  d.innerHTML=String(html||'');
  const ok=/^(table|thead|tbody|tr|td|th|div|p|span|br|b|strong|em|ul|ol|li)$/;
  const walk=n=>{[...n.childNodes].forEach(c=>{
    if(c.nodeType!==1)return;
    if(!ok.test(c.tagName.toLowerCase())){c.replaceWith(...c.childNodes);return}
    [...c.attributes].forEach(a=>{
      if(a.name==='style'){if(/expression|url\(|javascript/i.test(a.value))c.removeAttribute('style')}
      else if(!/^(colspan|rowspan|class)$/.test(a.name))c.removeAttribute(a.name);
    });
    walk(c);
  })};
  walk(d);
  [...d.querySelectorAll('table')].forEach(t=>{
    const w=document.createElement('div');w.className='s2jwrap';t.parentNode.insertBefore(w,t);w.appendChild(t);
  });
  return d.innerHTML;
}
function jaryoHTML(jaryo){
  return (jaryo||[]).map((j,i)=>{
    const title=Array.isArray(j)?j[0]:('자료 '+(i+1));
    const body=Array.isArray(j)?j[1]:j;
    return `<figure class="s2jaryo"><figcaption>&lt;자료 ${i+1}&gt; ${esc(title)}</figcaption><div class="s2jbody">${safeHtml(body)}</div></figure>`;
  }).join('');
}
function condsHTML(conds){
  return (conds||[]).map(c=>{
    if(Array.isArray(c)){
      const [n,items]=c;
      return `<div class="s2cond"><b>조건 ${esc(n)}</b><ol>${(items||[]).map(x=>`<li>${md(x)}</li>`).join('')}</ol></div>`;
    }
    return `<div class="s2cond">${md(c)}</div>`;
  }).join('');
}
function ansHTML(ans){
  return (ans||[]).map(a=>{
    const lab=a[0], paras=a[1];
    const body=Array.isArray(paras)?paras.map(p=>`<p>${md(p)}</p>`).join(''):`<p>${md(paras)}</p>`;
    return `<div class="s2ansb"><b>${esc(lab)}</b>${body}${noteBtn(lab, Array.isArray(paras)?paras.join('\n'):String(paras||''))}</div>`;
  }).join('');
}

/* ---- home ---- */
function renderHome(){
  const d=done();
  const pick=todayPick();
  const weak=weakness();
  const N=notes();
  const o=open(`<div class="s2app">
    <h2>서울 2차 실전 연습</h2>
    <p class="small mut">지도안·수업실연, 심층면접을 실제 시험 순서대로 연습합니다.</p>
    <div class="s2today">
      <div><b>오늘의 2차 연습</b><div class="small">면접 ${pick.iv}회 · ${pick.kind==='demo'?'수업실연':'지도안'} ${pick.no}회</div></div>
      <div class="s2tmbtns">
        <button type="button" class="sbtn pri" id="s2goiv">면접 시작</button>
        <button type="button" class="sbtn" id="s2goles">${pick.kind==='demo'?'실연 시작':'지도안 시작'}</button>
      </div>
    </div>
    <div class="s2dash">
      <div class="s2kpi"><b>${d.iv.length}</b><span>면접 완료 / 20</span></div>
      <div class="s2kpi"><b>${d.demo.length}</b><span>실연 완료 / 40</span></div>
      <div class="s2kpi"><b>${d.lp.length}</b><span>지도안 완료 / 40</span></div>
      <div class="s2kpi"><b>${N.length}</b><span>만능 노트</span></div>
    </div>
    <div class="s2weak"><b>약점 요약</b>${weak.length?`<ul>${weak.map(w=>`<li>${esc(w.t)} <span class="small mut">누락 ${w.miss} · 보완 ${w.mid}</span></li>`).join('')}</ul>`:'<p class="small mut">아직 누락·보완으로 표시한 항목이 없습니다. 채점실에서 점검하면 여기에 모입니다.</p>'}</div>
    <div class="plgrid s2grid">
      <button type="button" class="sbtn" data-m="iv"><b>심층면접 실전 연습</b><br><span class="small">20회 · 구상 15분 / 답변 15분</span></button>
      <button type="button" class="sbtn" data-m="demo"><b>수업실연 실전 연습</b><br><span class="small">40회 · 구상 20분 / 실연 20분</span></button>
      <button type="button" class="sbtn" data-m="lp"><b>지도안 작성 실전 연습</b><br><span class="small">40회 · 60분</span></button>
      <button type="button" class="sbtn" data-m="guide"><b>2차 핵심 가이드</b><br><span class="small">시책 · 모형 · 판서 · 약도 · 성취기준</span></button>
      <button type="button" class="sbtn" data-m="notes"><b>나만의 만능 노트</b><br><span class="small">${N.length}개 저장</span></button>
    </div>
  </div>`);
  o.querySelector('#s2goiv').onclick=()=>ivRun(pick.iv);
  o.querySelector('#s2goles').onclick=()=>pick.kind==='demo'?demoRun(pick.no):lpRun(pick.no);
  o.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>({iv:ivMenu,demo:demoMenu,lp:lpMenu,guide:guideView,notes:notesView}[b.dataset.m]()));
}

/* ---- interview ---- */
function ivMenu(){
  const d=done();
  const o=open(`<button type="button" class="sbtn s2back">← 2차 메뉴</button>
    <h2>심층면접 실전 연습</h2>
    <p class="small mut">구상실에서 구상형 1·2를 한 화면에 보고 15분 동안 메모한 뒤, 평가실에서 15분 동안 답합니다.</p>
    <div class="s2list">${DATA.interview_mocks.map(s=>`<button type="button" class="sbtn s2row" data-n="${s.no}">
      <b>${s.no}회</b> <span class="small">${esc((s.areas||[]).join(' · '))}</span>
      ${d.iv.includes(s.no)?'<span class="s2done">완료</span>':''}
    </button>`).join('')}</div>`, home);
  o.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>ivRun(+b.dataset.n));
}
function ivSheet(s){
  return `<article class="s2exam">
    <header class="s2eh"><div>심층면접 문제지</div><div>${s.no}회</div></header>
    ${qBlock('구상형 1', s.q1)}
    ${qBlock('구상형 2', s.q2)}
  </article>`;
}
function ivRun(no){
  const s=DATA.interview_mocks.find(x=>x.no===no);if(!s)return ivMenu();
  ivPlan(s);
}
function ivPlan(s){
  const memo=lsGet(KEY.memo(s.no),'');
  const o=open(`<button type="button" class="sbtn s2back">← 면접 목록</button>
    <div class="s2stage">1단계 · 구상실</div>
    <div class="s2tm"></div>
    ${ivSheet(s)}
    <label class="s2lab">구상 메모</label>
    <textarea id="s2memo" class="s2ta" placeholder="요구 개수와 키워드만 적습니다. 이 기기에 자동 저장됩니다.">${esc(memo)}</textarea>
    <div class="s2tmbtns"><button type="button" class="sbtn pri" id="s2next">구상을 마치고 평가실로</button></div>`, ivMenu);
  const ta=o.querySelector('#s2memo');
  ta.oninput=()=>lsSet(KEY.memo(s.no),ta.value);
  timerMount(o.querySelector('.s2tm'),[{name:'구상',sec:900}]);
  o.querySelector('#s2next').onclick=()=>ivAnswer(s);
}
function ivAnswer(s){
  const saved=lsGet(KEY.ivans(s.no),{});
  const fields=[...(s.q1.items||[]).map(([n])=>['q'+n.replace('-',''),'구상형 '+n]),...(s.q2.items||[]).map(([n])=>['q'+n.replace('-',''),'구상형 '+n])];
  const o=open(`<button type="button" class="sbtn s2back">← 면접 목록</button>
    <div class="s2stage">2단계 · 평가실</div>
    <div class="s2tm"></div>
    ${ivSheet(s)}
    <div id="s2follow"></div>
    <div class="s2tmbtns">
      <button type="button" class="sbtn" id="rvadd1">구상형 추가 질문 받기</button>
      <button type="button" class="sbtn" id="rvjd">즉답형 문제 받기</button>
      <button type="button" class="sbtn" id="rvadd2">즉답형 추가 질문 받기</button>
    </div>
    ${voiceHTML('iv')}
    ${fields.map(([k,l])=>`<label class="s2lab">${l}</label><textarea class="s2ta" data-k="${k}" placeholder="말로 답하거나 글로 적습니다.">${esc(saved[k]||'')}</textarea>`).join('')}
    <div id="s2moreans"></div>
    <div class="s2tmbtns"><button type="button" class="sbtn pri" id="s2score">채점실로</button></div>`, ivMenu);
  const persist=()=>{
    const obj={};
    o.querySelectorAll('textarea[data-k]').forEach(t=>obj[t.dataset.k]=t.value);
    lsSet(KEY.ivans(s.no),obj);
  };
  o.querySelectorAll('textarea[data-k]').forEach(t=>t.oninput=persist);
  const first=o.querySelector('textarea[data-k]');
  voiceBind(o, first);
  o.querySelectorAll('textarea[data-k]').forEach(t=>t.onfocus=()=>voiceBind(o,t));
  const follow=o.querySelector('#s2follow'), more=o.querySelector('#s2moreans');
  const addField=(k,l)=>{
    if(more.querySelector(`[data-k="${k}"]`))return;
    more.insertAdjacentHTML('beforeend',`<label class="s2lab">${l}</label><textarea class="s2ta" data-k="${k}">${esc(saved[k]||'')}</textarea>`);
    const t=more.querySelector(`[data-k="${k}"]`);t.oninput=persist;t.onfocus=()=>voiceBind(o,t);
  };
  o.querySelector('#rvadd1').onclick=()=>{follow.insertAdjacentHTML('beforeend',`<section class="s2paper"><h3>추가 질문</h3><p>${md(s.add1)}</p></section>`);addField('add1','구상형 추가 질문 답변');o.querySelector('#rvadd1').disabled=true};
  o.querySelector('#rvjd').onclick=()=>{follow.insertAdjacentHTML('beforeend',qBlock('즉답형',s.jd));addField('jd','즉답형 답변');o.querySelector('#rvjd').disabled=true};
  o.querySelector('#rvadd2').onclick=()=>{follow.insertAdjacentHTML('beforeend',`<section class="s2paper"><h3>추가 질문</h3><p>${md(s.add2)}</p></section>`);addField('add2','즉답형 추가 질문 답변');o.querySelector('#rvadd2').disabled=true};
  timerMount(o.querySelector('.s2tm'),[{name:'답변',sec:900}]);
  o.querySelector('#s2score').onclick=()=>{persist();ivScore(s)};
}
function ivScore(s){
  const mine=lsGet(KEY.ivans(s.no),{});
  const memo=lsGet(KEY.memo(s.no),'');
  const labels={memo:'구상 메모',add1:'추가 1',jd:'즉답',add2:'추가 2'};
  const mineTxt=[['memo',memo],...Object.entries(mine)].filter(x=>x[1]).map(([k,v])=>{
    const lab=labels[k]||k.replace(/^q/,'');
    return `<div class="s2ansb"><b>${esc(lab)}</b><p>${md(v)}</p>${noteBtn('내 답변 · '+lab,v)}</div>`;
  }).join('')||'<p class="mut">아직 적은 답변이 없습니다.</p>';
  const o=open(`<button type="button" class="sbtn s2back">← 면접 목록</button>
    <div class="s2stage">3단계 · 채점실</div>
    <div class="s2cmp">
      <div><h3>내 답변</h3>${mineTxt}</div>
      <div><h3>예시 답안</h3>${ansHTML(s.ans)}
        <details open><summary>구상 메모 예시</summary><pre class="s2pre">${esc(s.memo||'')}</pre>${noteBtn('구상 메모',s.memo||'')}</details>
      </div>
    </div>
    <div class="s2mtabs">
      <button type="button" class="sbtn on" data-tab="me">내 답변</button>
      <button type="button" class="sbtn" data-tab="ex">예시 답안</button>
    </div>
    ${scoreHTML('iv',s.no,s.points)}
    <div class="s2tmbtns"><button type="button" class="sbtn" id="s2again">같은 회차 다시</button><button type="button" class="sbtn pri" id="s2list">목록</button></div>`, ivMenu);
  scoreBind(o,'iv',s.no,s.points);bindNotes(o);
  const cmp=o.querySelector('.s2cmp');
  o.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{
    o.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('on',x===b));
    cmp.dataset.show=b.dataset.tab;
  });
  cmp.dataset.show='me';
  o.querySelector('#s2again').onclick=()=>ivPlan(s);
  o.querySelector('#s2list').onclick=()=>ivMenu();
}

/* ---- demo ---- */
function demoMenu(){
  const d=done();
  const o=open(`<button type="button" class="sbtn s2back">← 2차 메뉴</button>
    <h2>수업실연 실전 연습</h2>
    <p class="small mut">구상 20분 뒤 실연 20분. 문제지와 자료지를 보고 판서·발문을 준비합니다.</p>
    <div class="s2list">${DATA.lesson_demo_mocks.map(s=>`<button type="button" class="sbtn s2row" data-n="${s.no}">
      <b>${s.no}회</b> <span class="small">${esc(s.grade)} · ${esc(s.topic)}</span>
      ${d.demo.includes(s.no)?'<span class="s2done">완료</span>':''}
    </button>`).join('')}</div>`, home);
  o.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>demoRun(+b.dataset.n));
}
function lessonHead(s,kind){
  return `<article class="s2exam">
    <header class="s2eh"><div>${kind==='demo'?'수업실연 문제지':'교수·학습 지도안 문제지'}</div><div>${s.no}회</div></header>
    <dl class="s2meta">
      <div><dt>학교급·학년</dt><dd>${esc(s.grade)}</dd></div>
      <div><dt>학급 인원</dt><dd>${esc(s.n)}명 · ${esc(s.groups)}</dd></div>
      <div><dt>수업 시간</dt><dd>${esc(s.time)}분</dd></div>
      <div><dt>수업 모형</dt><dd>${esc(s.model)}</dd></div>
      <div><dt>평가</dt><dd>${esc(s.eval)}</dd></div>
      <div><dt>도구</dt><dd>${esc(s.tools)}</dd></div>
    </dl>
    <p><b>단원·주제</b> ${esc(s.topic)}</p>
    <p><b>학습 목표</b></p><ol>${(s.goals||[]).map(g=>`<li>${esc(g)}</li>`).join('')}</ol>
    <p><b>학생 실태</b></p><ul>${(s.state||[]).map(g=>`<li>${esc(g)}</li>`).join('')}</ul>
    ${kind==='demo'?`<h3>수업 실연 조건</h3>${condsHTML(s.silyeon)}`:`<h3>작성 조건</h3>${condsHTML(s.conds)}`}
    <h3>자료지</h3>${jaryoHTML(s.jaryo)}
  </article>`;
}
function mapFor(code){
  const maps=DATA.guide.maps;
  const u=(maps.units||[]).find(x=>x.code===code);
  const std=(DATA.guide.standards||[]).find(x=>x.code===code);
  if(!u&&!std)return '';
  return `<details class="s2aid"><summary>이 단원 판서 약도</summary>
    ${std?`<p><b>${esc(std.title)}</b></p><p>${esc(std.std)}</p>`:''}
    ${u?`<p>${esc(u.std)}</p>${u.ask?`<p>발문: ${esc(u.ask)}</p>`:''}`:''}
    <p class="small mut">약도는 윤곽과 기준선만 먼저 그리고, 그리면서 발문합니다.</p>
  </details>`;
}
function demoRun(no){
  const s=DATA.lesson_demo_mocks.find(x=>x.no===no);if(!s)return demoMenu();
  const saved=lsGet(KEY.demo(s.no),{board:'',say:''});
  const o=open(`<button type="button" class="sbtn s2back">← 실연 목록</button>
    <div class="s2stage" id="s2dst">1단계 · 구상</div>
    <div class="s2tm"></div>
    ${lessonHead(s,'demo')}
    ${mapFor(s.code)}
    <label class="s2lab">판서 계획</label>
    <textarea id="s2board" class="s2ta" placeholder="상단 단원명, 학습목표, 본문, 모둠 활동">${esc(saved.board||'')}</textarea>
    ${voiceHTML('demo')}
    <label class="s2lab">실연 말하기 연습</label>
    <textarea id="s2say" class="s2ta" placeholder="도입 인사부터 이상입니다까지 말해 보거나 적습니다.">${esc(saved.say||'')}</textarea>
    <div class="s2aids">
      <button type="button" class="sbtn" data-a="balmun">핵심 발문 보기</button>
      <button type="button" class="sbtn" data-a="pan">판서 계획 보기</button>
      <button type="button" class="sbtn" data-a="dnote">순회지도·유의점 보기</button>
      <button type="button" class="sbtn" data-a="ans">예시 답안 보기</button>
    </div>
    <div id="s2aidbox"></div>
    ${scoreHTML('demo',s.no,s.points)}
    <div class="s2tmbtns"><button type="button" class="sbtn pri" id="s2fin">실연 마치기</button></div>`, demoMenu);
  const persist=()=>lsSet(KEY.demo(s.no),{board:o.querySelector('#s2board').value,say:o.querySelector('#s2say').value});
  o.querySelector('#s2board').oninput=persist;o.querySelector('#s2say').oninput=persist;
  voiceBind(o,o.querySelector('#s2say'));
  const box=o.querySelector('#s2aidbox');
  o.querySelector('[data-a=balmun]').onclick=()=>{box.innerHTML=`<div class="s2aid"><b>핵심 발문</b><ol>${(s.balmun||[]).map(x=>`<li>${esc(x)}</li>`).join('')}</ol></div>`};
  o.querySelector('[data-a=pan]').onclick=()=>{box.innerHTML=`<div class="s2aid"><b>판서 계획</b><pre class="s2pre">${esc(s.pan||'')}</pre>${noteBtn('판서',s.pan||'')}</div>`;bindNotes(box)};
  o.querySelector('[data-a=dnote]').onclick=()=>{box.innerHTML=`<div class="s2aid"><b>순회지도·실연 유의점</b><ul>${(s.dnote||[]).map(x=>`<li>${md(x)}</li>`).join('')}</ul></div>`};
  o.querySelector('[data-a=ans]').onclick=()=>{box.innerHTML=`<div class="s2aid"><b>예시 답안</b>${ansHTML(s.ans)}</div>`;bindNotes(box)};
  timerMount(o.querySelector('.s2tm'),[{name:'구상',sec:1200},{name:'실연',sec:1200}],i=>{
    const st=o.querySelector('#s2dst');if(st)st.textContent=i===0?'1단계 · 구상':i===1?'2단계 · 실연':'실연 종료';
    if(i===1)toast('실연을 시작합니다. 관리번호를 말한 뒤 수업을 진행하세요.');
  });
  scoreBind(o,'demo',s.no,s.points);
  o.querySelector('#s2fin').onclick=()=>{persist();markDone('demo',s.no);toast('실연 연습을 저장했습니다');demoMenu()};
}

/* ---- lesson plan ---- */
function lpMenu(){
  const d=done();
  const o=open(`<button type="button" class="sbtn s2back">← 2차 메뉴</button>
    <h2>지도안 작성 실전 연습</h2>
    <p class="small mut">60분 동안 도입·전개1·전개2·정리 칸을 작성합니다. 초안은 이 기기에 자동 저장됩니다.</p>
    <div class="s2list">${DATA.lesson_demo_mocks.map(s=>`<button type="button" class="sbtn s2row" data-n="${s.no}">
      <b>${s.no}회</b> <span class="small">${esc(s.grade)} · ${esc(s.topic)}</span>
      ${d.lp.includes(s.no)?'<span class="s2done">완료</span>':''}
    </button>`).join('')}</div>`, home);
  o.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>lpRun(+b.dataset.n));
}
function stageOrder(s){
  const seen=[], groups={};
  (s.rows||[]).forEach(r=>{
    const st=r[0]||'전개';
    if(!groups[st]){groups[st]=[];seen.push(st)}
    groups[st].push(r);
  });
  ['도입','전개','전개1','전개2','정리'].forEach(st=>{if(groups[st]&&!seen.includes(st))seen.push(st)});
  return {seen:seen.filter(st=>groups[st]), groups};
}
function lpRun(no){
  const s=DATA.lesson_demo_mocks.find(x=>x.no===no);if(!s)return lpMenu();
  const saved=lsGet(KEY.lp(s.no),{});
  const {seen,groups}=stageOrder(s);
  const field=(st)=>{
    const rows=groups[st]||[];
    const hint=rows.map(r=>`${r[1]}${r[3]?' · '+r[3]:''}`).join(' / ');
    const slot=rows.map(r=>r[2]).find(x=>typeof x==='number');
    const lines=slot&&s.wlines?s.wlines[String(slot)]:6;
    return `<label class="s2lab">${st}${hint?` <span class="small mut">${esc(hint)}</span>`:''}</label>
      <textarea class="s2ta" data-st="${st}" style="min-height:${Math.max(120,lines*28)}px" placeholder="${st} 교수·학습 활동을 내용+행동으로 씁니다.">${esc(saved[st]||'')}</textarea>`;
  };
  const o=open(`<button type="button" class="sbtn s2back">← 지도안 목록</button>
    <div class="s2stage">지도안 작성</div>
    <div class="s2tm"></div>
    ${lessonHead(s,'lp')}
    <div class="s2write">
      ${seen.map(field).join('')}
    </div>
    <div class="s2tmbtns"><button type="button" class="sbtn pri" id="s2rev">작성 마치고 검토</button></div>`, lpMenu);
  const persist=()=>{
    const obj={};o.querySelectorAll('textarea[data-st]').forEach(t=>obj[t.dataset.st]=t.value);lsSet(KEY.lp(s.no),obj);
  };
  o.querySelectorAll('textarea[data-st]').forEach(t=>t.oninput=persist);
  timerMount(o.querySelector('.s2tm'),[{name:'지도안 작성',sec:3600}]);
  o.querySelector('#s2rev').onclick=()=>{persist();lpReview(s)};
}
function lpReview(s){
  const mine=lsGet(KEY.lp(s.no),{});
  const mineHTML=stageOrder(s).seen.map(st=>`<div class="s2ansb"><b>${esc(st)}</b><p>${md(mine[st]||'(비어 있음)')}</p></div>`).join('');
  const o=open(`<button type="button" class="sbtn s2back">← 지도안 목록</button>
    <div class="s2stage">지도안 검토</div>
    <div class="s2cmp">
      <div><h3>내 지도안</h3>${mineHTML}</div>
      <div><h3>예시 답안</h3>${ansHTML(s.ans)}</div>
    </div>
    <div class="s2mtabs">
      <button type="button" class="sbtn on" data-tab="me">내 지도안</button>
      <button type="button" class="sbtn" data-tab="ex">예시 답안</button>
    </div>
    ${scoreHTML('lp',s.no,s.points)}
    <div class="s2tmbtns"><button type="button" class="sbtn" id="s2edit">다시 쓰기</button><button type="button" class="sbtn pri" id="s2list">목록</button></div>`, lpMenu);
  scoreBind(o,'lp',s.no,s.points);bindNotes(o);
  const cmp=o.querySelector('.s2cmp');cmp.dataset.show='me';
  o.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{
    o.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('on',x===b));
    cmp.dataset.show=b.dataset.tab;
  });
  o.querySelector('#s2edit').onclick=()=>lpRun(s.no);
  o.querySelector('#s2list').onclick=()=>lpMenu();
}

/* ---- guide / notes ---- */
function guideView(){
  const G=DATA.guide;
  const cards=[];
  const push=(sec,arr)=>arr.forEach(x=>cards.push({sec,title:x.title,body:x.body,q:(x.title+' '+x.body).toLowerCase()}));
  push('시책·면접', G.policy.concat(G.interview));
  push('수업·판서', G.lesson);
  (G.maps.cores||[]).forEach(c=>cards.push({sec:'약도',title:c.title,body:(c.steps||[]).join('\n')+'\n기준선: '+c.base+'\n색: '+c.color,q:(c.title+' '+(c.steps||[]).join(' ')).toLowerCase()}));
  (G.maps.units||[]).forEach(u=>cards.push({sec:'약도',title:u.code,body:u.std+(u.ask?'\n발문: '+u.ask:''),q:(u.code+' '+u.std+' '+(u.ask||'')).toLowerCase()}));
  (G.standards||[]).forEach(st=>cards.push({sec:'성취기준',title:st.code+' '+st.title,body:[st.std,st.hae,(st.tips||[]).join('\n'),st.board].filter(Boolean).join('\n\n'),q:(st.code+' '+st.title+' '+st.std+' '+(st.hae||'')).toLowerCase()}));
  const o=open(`<button type="button" class="sbtn s2back">← 2차 메뉴</button>
    <h2>2차 핵심 가이드</h2>
    <input id="s2gq" class="s2search" placeholder="시책, 모형, 단원, 성취기준 검색">
    <div class="s2chips" id="s2gchips">
      ${['전체','시책·면접','수업·판서','약도','성취기준'].map((x,i)=>`<button type="button" class="sbtn ${i?'':'pri'}" data-sec="${x}">${x}</button>`).join('')}
    </div>
    <p class="small mut" id="s2gprin">${(G.maps.principles||[]).map(esc).join(' · ')}</p>
    <div id="s2glist"></div>`, home);
  let sec='전체',q='';
  const draw=()=>{
    const L=cards.filter(c=>(sec==='전체'||c.sec===sec)&&(!q||c.q.includes(q)));
    o.querySelector('#s2glist').innerHTML=L.map(c=>`<details class="s2gcard"><summary><span class="small mut">${esc(c.sec)}</span> <b>${esc(c.title)}</b></summary><div class="s2gbody">${md(c.body)}</div></details>`).join('')||'<p class="mut">결과가 없습니다.</p>';
  };
  o.querySelector('#s2gq').oninput=e=>{q=e.target.value.trim().toLowerCase();draw()};
  o.querySelectorAll('[data-sec]').forEach(b=>b.onclick=()=>{sec=b.dataset.sec;o.querySelectorAll('[data-sec]').forEach(x=>x.classList.toggle('pri',x===b));draw()});
  draw();
}
function notesView(){
  const draw=()=>{
    const N=notes();
    const o=open(`<button type="button" class="sbtn s2back">← 2차 메뉴</button>
      <h2>나만의 만능 노트</h2>
      <p class="small mut">예시 답안이나 내 답변에서 담은 문장을 고치고 지울 수 있습니다.</p>
      <label class="s2lab">직접 추가</label>
      <input id="s2ncat" class="s2search" placeholder="분류 (예: 생활지도, 생태전환)">
      <textarea id="s2ntx" class="s2ta" placeholder="기억해 둘 문장"></textarea>
      <button type="button" class="sbtn pri" id="s2nadd">노트에 추가</button>
      <div id="s2nlist">${N.map(n=>`<div class="s2nitem" data-id="${n.id}">
        <div class="small mut">${esc(n.cat)}</div>
        <textarea class="s2ta" data-ed="${n.id}">${esc(n.text)}</textarea>
        <button type="button" class="sbtn" data-del="${n.id}">삭제</button>
      </div>`).join('')||'<p class="mut">아직 담은 문장이 없습니다.</p>'}</div>`, home);
    o.querySelector('#s2nadd').onclick=()=>{
      const cat=o.querySelector('#s2ncat').value.trim()||'기타';
      const text=o.querySelector('#s2ntx').value.trim();
      if(!text){toast('문장을 적어 주세요');return}
      const N2=notes();N2.unshift({id:Date.now(),cat,text,at:Date.now()});lsSet(KEY.notes,N2);draw();
    };
    o.querySelectorAll('[data-ed]').forEach(t=>t.onchange=()=>{
      const N2=notes();const it=N2.find(x=>String(x.id)===t.dataset.ed);if(it){it.text=t.value;lsSet(KEY.notes,N2)}
    });
    o.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{lsSet(KEY.notes,notes().filter(x=>String(x.id)!==b.dataset.del));draw()});
  };
  draw();
}

window.S2P={
  open(){home()},
  stop:stopAll
};

const _ovClose=window.ovClose;
if(typeof _ovClose==='function'){
  window.ovClose=function(){stopAll();wide(false);return _ovClose.apply(this,arguments)};
}
})();
