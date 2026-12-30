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

let DATA=null, loadP=null, RUBRICS=null, GRADER=null, graderP=null, LDRUBRICS=null, LDGRADER=null, ldGraderP=null;
function load(){
  if(DATA) return Promise.resolve(DATA);
  if(loadP) return loadP;
  const q=VER?'?v='+VER:'';
  loadP=Promise.all([
    fetch('data_2cha.json'+q,{cache:'no-cache'}).then(r=>{
      if(!r.ok) throw new Error('load');
      return r.json();
    }),
    fetch('data_2cha_interview_rubrics.json'+q,{cache:'no-cache'}).then(r=>r.ok?r.json():null).catch(()=>null),
    fetch('data_2cha_lesson_demo_rubrics.json'+q,{cache:'no-cache'}).then(r=>r.ok?r.json():null).catch(()=>null)
  ]).then(([d,rub,ld])=>{DATA=d;RUBRICS=rub;LDRUBRICS=ld;return d}).catch(err=>{loadP=null;throw err});
  return loadP;
}
function loadGrader(){
  if(GRADER) return Promise.resolve(GRADER);
  if(graderP) return graderP;
  graderP=import('./interview_grader.js'+(VER?'?v='+VER:'')).then(m=>{GRADER=m;return m}).catch(err=>{graderP=null;throw err});
  return graderP;
}
function loadLessonGrader(){
  if(LDGRADER) return Promise.resolve(LDGRADER);
  if(ldGraderP) return ldGraderP;
  ldGraderP=import('./lesson_demo_grader.js'+(VER?'?v='+VER:'')).then(m=>{LDGRADER=m;return m}).catch(err=>{ldGraderP=null;throw err});
  return ldGraderP;
}

const KEY={
  done:'gv_s2p_done', score:'gv_s2p_score', notes:'gv_s2p_notes',
  memo:n=>'gv_s2p_ivmemo_'+n, ivans:n=>'gv_s2p_ivans_'+n, ivgrade:n=>'gv_s2p_ivgrade_'+n,
  demo:n=>'gv_s2p_demo_'+n, lp:n=>'gv_s2p_lp_'+n,
  lpgrade:n=>'gv_s2p_lpgrade_'+n, demograde:n=>'gv_s2p_demograde_'+n
};
const IV_SUBS=[
  ['q1_1','q11','구상형 1-1'],
  ['q1_2','q12','구상형 1-2'],
  ['q2_1','q21','구상형 2-1'],
  ['q2_2','q22','구상형 2-2'],
  ['add1','add1','구상형 추가 질문'],
  ['jd','jd','즉답형'],
  ['add2','add2','즉답형 추가 질문']
];
function ivGradeStore(no){return lsGet(KEY.ivgrade(no),{items:{},summary:null})}
function ivSaveGrade(no,store){lsSet(KEY.ivgrade(no),store)}
function aiGradeEndpoint(){
  try{return String(window.GV_INTERVIEW_AI_ENDPOINT||'').trim()}catch(e){return ''}
}
function kstToday(){return new Date(Date.now()+9*3600*1000).toISOString().slice(0,10)}
function lpLoggedIn(){return !!(window.CL&&CL.user)}
function lpOpenLogin(){
  try{
    if(typeof window.login==='function'){window.login();return}
    if(typeof login==='function'){login();return}
    if(typeof window.go==='function') window.go('data');
  }catch(e){}
}
const done=()=>lsGet(KEY.done,{iv:[],demo:[],lp:[]});
const scores=()=>lsGet(KEY.score,{});
const notes=()=>lsGet(KEY.notes,[]);
function markDone(kind,no){const d=done();if(!d[kind].includes(no))d[kind].push(no);lsSet(KEY.done,d)}
function saveScore(kind,no,map){const s=scores();s[kind+':'+no]=map;lsSet(KEY.score,s)}
function getScore(kind,no){return scores()[kind+':'+no]||{}}

/* ---- overlay helpers ---- */
function wide(on){const el=document.getElementById('plov');if(el)el.classList.toggle('s2wide',!!on)}
function lpWide(on){const el=document.getElementById('plov');if(el)el.classList.toggle('s2lpwide',!!on)}
function open(html, backFn){
  stopAll();
  const o=window.ov(html);
  wide(true);
  lpWide(false);
  const back=o.querySelector('.s2back');
  if(back) back.onclick=()=>(backFn||home)();
  return o;
}
function home(){stopAll();document.onkeydown=null;load().then(renderHome).catch(()=>open('<h2>서울 2차 실전 연습</h2><p>자료를 불러오지 못했습니다. 잠시 뒤 다시 시도해 주세요.</p>'))}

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
        ${(v==='mid'||v==='miss')?noteBtn('보완·누락', p):''}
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
      const old=row.querySelector('.s2noteadd'); if(old) old.remove();
      if(b.dataset.g==='mid'||b.dataset.g==='miss'){
        const p=(points||[])[+row.dataset.i]||'';
        row.querySelector('.s2ptb').insertAdjacentHTML('beforeend', noteBtn('보완·누락', p));
        bindNotes(row);
      }
      paint();
    });
  });
  paint();
  bindNotes(box);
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
function ldGradeKey(kind,no){return kind==='demo'?KEY.demograde(no):KEY.lpgrade(no)}
function ldGradeStore(kind,no){return lsGet(ldGradeKey(kind,no),{checked:[],confirmed:[],result:null,fingerprint:null})}
function ldSaveGrade(kind,no,store){lsSet(ldGradeKey(kind,no),store)}
function needsFix(kind,no){
  if(kind==='iv'){
    const g=ivGradeStore(no);
    if(g&&g.summary&&(g.summary.level==='보완'||(g.summary.criticalFlagCount||0)>0)) return true;
  }
  if(kind==='lp'||kind==='demo'){
    const g=ldGradeStore(kind,no);
    if(g&&g.result&&(g.result.level==='보완'||(g.result.criticalFlags||[]).length)) return true;
  }
  const map=getScore(kind,no);
  return Object.values(map||{}).some(v=>v==='mid'||v==='miss');
}
function roundBadge(kind,no,doneList){
  if(needsFix(kind,no)) return '<span class="s2need">보완 필요</span>';
  if((doneList||[]).includes(no)) return '<span class="s2done">완료</span>';
  return '';
}
function weakness(){
  const s=scores();
  const items=[];
  const add=(kind,list,label)=>{
    list.forEach(set=>{
      const map=s[kind+':'+set.no]||{};
      (set.points||[]).forEach((p,i)=>{
        const v=map[i];
        if(v==='mid'||v==='miss') items.push({t:p,v,kind,no:set.no,label});
      });
    });
  };
  if(DATA){
    DATA.interview_mocks.forEach(set=>{
      const g=ivGradeStore(set.no);
      const graded=g&&g.items||{};
      IV_SUBS.forEach(([sub, ,lab])=>{
        const r=graded[sub]&&graded[sub].result;
        if(!r)return;
        if(r.level==='보완'||(r.criticalFlags||[]).length) items.push({t:lab+' · '+(r.coachingTip||r.level),v:'miss',kind:'iv',no:set.no,label:'면접'});
        else if(r.level==='중') items.push({t:lab+' · 보완할 기준이 있습니다.',v:'mid',kind:'iv',no:set.no,label:'면접'});
      });
    });
    DATA.lesson_demo_mocks.forEach(set=>{
      [['lp','지도안'],['demo','실연']].forEach(([kind,label])=>{
        const g=ldGradeStore(kind,set.no);
        const r=g&&g.result;
        if(!r)return;
        if(r.level==='보완'||(r.criticalFlags||[]).length) items.push({t:(r.coachingTip||r.level),v:'miss',kind,no:set.no,label});
        else if(r.level==='중') items.push({t:'연습 채점에서 보완할 기준이 있습니다.',v:'mid',kind,no:set.no,label});
      });
    });
    add('iv',DATA.interview_mocks,'면접');
    add('demo',DATA.lesson_demo_mocks,'실연');
    add('lp',DATA.lesson_demo_mocks,'지도안');
  }
  return items.sort((a,b)=>(a.v==='miss'?0:1)-(b.v==='miss'?0:1)||a.no-b.no).slice(0,8);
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
    return `<div class="s2jesi"><div class="s2jl">${esc(lab)}</div><div class="s2jb">${String(body||'').includes('<')?safeHtml(body):md(body)}</div></div>`;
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
function jaryoHTML(jaryo, only){
  const allow=only&&only.length?new Set(only.map(Number)):null;
  return (jaryo||[]).map((j,i)=>{
    if(allow&&!allow.has(i+1))return '';
    const title=Array.isArray(j)?j[0]:('자료 '+(i+1));
    const body=Array.isArray(j)?j[1]:j;
    return `<figure class="s2jaryo" data-j="${i+1}"><figcaption>&lt;자료 ${i+1}&gt; ${esc(title)}</figcaption><div class="s2jbody">${safeHtml(body)}</div></figure>`;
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
        <button type="button" class="sbtn" id="s2goiv21">21회부터</button>
        <button type="button" class="sbtn" id="s2goles">${pick.kind==='demo'?'실연 시작':'지도안 시작'}</button>
      </div>
    </div>
    <div class="s2dash">
      <div class="s2kpi"><b>${d.iv.length}</b><span>면접 완료 / ${DATA.interview_mocks.length}</span></div>
      <div class="s2kpi"><b>${d.demo.length}</b><span>실연 완료 / 40</span></div>
      <div class="s2kpi"><b>${d.lp.length}</b><span>지도안 완료 / 40</span></div>
      <div class="s2kpi"><b>${N.length}</b><span>만능 노트</span></div>
    </div>
    <div class="s2weak"><b>약점 요약</b>${weak.length?`<div class="s2weaklist">${weak.map((w,i)=>`<button type="button" class="s2weakitem" data-w="${i}"><b>${esc(w.label)} ${w.no}회</b> · ${w.v==='miss'?'누락':'보완'}<span>${esc(w.t)}</span></button>`).join('')}</div>`:'<p class="small mut">아직 누락·보완으로 표시한 항목이 없습니다. 채점실에서 점검하면 여기에 모입니다.</p>'}</div>
    <div class="plgrid s2grid">
      <button type="button" class="sbtn" data-m="iv"><b>심층면접 실전 연습</b><br><span class="small">44회 · 구상 15분 / 답변 15분</span></button>
      <button type="button" class="sbtn" data-m="fc"><b>면접 필수 암기카드</b><br><span class="small">118장 · 구조 목차 · 빠른 인출</span></button>
      <button type="button" class="sbtn" data-m="demo"><b>수업실연 실전 연습</b><br><span class="small">40회 · 구상 20분 / 실연 20분</span></button>
      <button type="button" class="sbtn" data-m="lp"><b>지도안 작성 실전 연습</b><br><span class="small">40회 · 단계별 작성</span></button>
      <button type="button" class="sbtn" data-m="guide"><b>2차 핵심 가이드</b><br><span class="small">시책 · 모형 · 판서 · 약도 · 성취기준</span></button>
      <button type="button" class="sbtn" data-m="notes"><b>나만의 만능 노트</b><br><span class="small">${N.length}개 저장</span></button>
    </div>
  </div>`);
  o.querySelector('#s2goiv').onclick=()=>ivRun(pick.iv);
  o.querySelector('#s2goiv21').onclick=()=>ivRun(21);
  o.querySelector('#s2goles').onclick=()=>pick.kind==='demo'?demoRun(pick.no):lpRun(pick.no);
  o.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>({iv:ivMenu,fc:fcOpen,demo:demoMenu,lp:lpMenu,guide:guideView,notes:notesView}[b.dataset.m]()));
  o.querySelectorAll('[data-w]').forEach(b=>b.onclick=()=>{
    const w=weak[+b.dataset.w]; if(!w)return;
    if(w.kind==='iv') ivScore(DATA.interview_mocks.find(x=>x.no===w.no));
    else if(w.kind==='demo') demoReview(DATA.lesson_demo_mocks.find(x=>x.no===w.no));
    else lpReview(DATA.lesson_demo_mocks.find(x=>x.no===w.no));
  });
}

/* ---- interview ---- */
function ivRow(s,d){
  return `<button type="button" class="sbtn s2row" data-n="${s.no}">
      <b>${s.no}회</b> <span class="small">${esc((s.areas||[]).join(' · '))}</span>
      ${roundBadge('iv',s.no,d.iv)}
    </button>`;
}
function ivMenu(onlyFix){
  const d=done();
  const list=DATA.interview_mocks.filter(s=>!onlyFix||needsFix('iv',s.no));
  const groups=[
    {id:'s2ivg1', title:'1~20회', rows:list.filter(s=>s.no<=20)},
    {id:'s2ivg21', title:'21~36회', rows:list.filter(s=>s.no>=21&&s.no<=36)},
    {id:'s2ivg37', title:'37~40회', rows:list.filter(s=>s.no>=37&&s.no<=40)},
    {id:'s2ivg41', title:'41~44회', rows:list.filter(s=>s.no>=41)}
  ];
  const body=groups.map(g=>g.rows.length?`<h3 class="s2sec" id="${g.id}">${g.title}</h3><div class="s2list">${g.rows.map(s=>ivRow(s,d)).join('')}</div>`:'').join('')
    ||'<p class="mut">보완이 필요한 회차가 없습니다.</p>';
  const o=open(`<button type="button" class="sbtn s2back">← 2차 메뉴</button>
    <h2>심층면접 실전 연습</h2>
    <p class="small mut">구상실에서 구상형 1·2를 한 화면에 보고 15분 동안 메모한 뒤, 평가실에서 15분 동안 답합니다.</p>
    <div class="s2tmbtns">
      <button type="button" class="sbtn pri" id="s2start21">21회부터 시작</button>
      <button type="button" class="sbtn" id="s2jump21">21회로 이동</button>
      <button type="button" class="sbtn ${onlyFix?'pri':''}" id="s2fixonly">보완 필요 회차만 보기</button>
    </div>
    ${body}`, home);
  o.querySelector('#s2start21').onclick=()=>ivRun(21);
  o.querySelector('#s2jump21').onclick=()=>{
    const el=o.querySelector('#s2ivg21')||o.querySelector('[data-n="21"]');
    if(el) el.scrollIntoView({behavior:'smooth',block:'start'});
  };
  o.querySelector('#s2fixonly').onclick=()=>ivMenu(!onlyFix);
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
    const prev=lsGet(KEY.ivans(s.no),{});
    const obj=Object.assign({}, prev);
    o.querySelectorAll('textarea[data-k]').forEach(t=>obj[t.dataset.k]=t.value);
    lsSet(KEY.ivans(s.no),obj);
    ivInvalidateChangedAnswers(s.no, prev, obj);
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
function ivAnsOf(mine, ansKey){return String((mine||{})[ansKey]||'')}
function ivSubByAnsKey(ansKey){return (IV_SUBS.find(x=>x[1]===ansKey)||[])[0]}
function ivItemState(store, sub){
  const cur=(store.items||{})[sub]||{};
  return {checked:cur.checked||[], confirmed:cur.confirmed||[], dismissed:cur.dismissed||[], result:cur.result||null, gradedAnswer:cur.gradedAnswer};
}
function ivClearSummary(store){
  if(store&&store.summary){store.summary=null}
  return store;
}
function ivInvalidateSub(no, sub){
  const store=ivGradeStore(no);
  const st=ivItemState(store, sub);
  if(!st.result && store.summary==null) return store;
  store.items=store.items||{};
  store.items[sub]=Object.assign({}, st, {result:null});
  ivClearSummary(store);
  ivSaveGrade(no, store);
  return store;
}
function ivInvalidateChangedAnswers(no, prev, next){
  IV_SUBS.forEach(([sub, ansKey])=>{
    if(ivAnsOf(prev, ansKey)!==ivAnsOf(next, ansKey)) ivInvalidateSub(no, sub);
  });
}
function ivReconcileGrades(s){
  const mine=lsGet(KEY.ivans(s.no),{});
  const store=ivGradeStore(s.no);
  let dirty=false;
  store.items=store.items||{};
  IV_SUBS.forEach(([sub, ansKey])=>{
    const st=ivItemState(store, sub);
    if(!st.result) return;
    const ans=ivAnsOf(mine, ansKey);
    if(st.gradedAnswer==null){
      store.items[sub]=Object.assign({}, st, {gradedAnswer:ans});
      dirty=true;
      return;
    }
    if(st.gradedAnswer!==ans){
      store.items[sub]=Object.assign({}, st, {result:null});
      dirty=true;
    }
  });
  if(dirty){
    const results=IV_SUBS.map(([sub])=>store.items[sub]&&store.items[sub].result).filter(Boolean);
    if(results.length!==IV_SUBS.length) ivClearSummary(store);
    ivSaveGrade(s.no, store);
  }
  return ivGradeStore(s.no);
}
function ivRubricHTML(s){
  if(!RUBRICS||!RUBRICS.common_rubric) return '<p class="mut">채점 기준을 불러오지 못했습니다. 예시 답안과 자가 점검은 계속할 수 있습니다.</p>';
  const c=RUBRICS.common_rubric;
  const custom=RUBRICS.item_rubrics&&RUBRICS.item_rubrics[String(s.no)];
  return `<div class="s2rub">
    <p class="s2disc">${esc(c.disclaimer||'이 기준은 연습용이며 공식 채점 기준이 아닙니다.')}</p>
    <p class="small"><b>총점 ${esc(c.total_score)}점</b> · ${custom?'이 회차는 공통 기준과 문항별 세부 기준을 함께 씁니다.':'이 회차는 공통 연습 채점 기준을 적용합니다.'}</p>
    ${custom&&custom.focus?`<p class="small"><b>이 회차 초점</b> ${esc(custom.focus)}</p>`:''}
    <h3>공통 채점 기준</h3>
    <ul>${(c.criteria||[]).map(x=>`<li><b>${esc(x.name)}</b> (${esc(x.weight)}) — ${esc(x.desc)}</li>`).join('')}</ul>
    <h3>수준</h3>
    <ul>${(c.levels||[]).map(x=>`<li><b>${esc(x.label)}</b> — ${esc(x.desc)}</li>`).join('')}</ul>
    <h3>소문항 배점</h3>
    <ul>${Object.values(c.sub_item_weights||{}).map(x=>`<li>${esc(x.label)} · ${esc(x.maxScore)}점</li>`).join('')}</ul>
  </div>`;
}
function ivResultHTML(r){
  if(!r) return '';
  return `<div class="s2gres">
    <b>${esc(r.score)} / ${esc(r.maxScore)}점 · ${esc(r.level)}</b>
    <p class="small mut">${esc(r.disclaimer||'연습용 채점 결과입니다.')}</p>
    ${(r.strengths||[]).length?`<p><b>잘한 점</b></p><ul>${r.strengths.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}
    ${(r.missingPoints||[]).length?`<p><b>보완할 점</b></p><ul>${r.missingPoints.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}
    ${(r.criticalFlags||[]).length?`<p><b>확인된 중대 오류</b></p><ul>${r.criticalFlags.map(x=>`<li>${esc(x.name||x.id)} — ${esc(x.reason||'')}</li>`).join('')}</ul>`:''}
    ${r.coachingTip?`<p>${esc(r.coachingTip)}</p>`:''}
  </div>`;
}
function ivScore(s){
  if(!s) return ivMenu();
  if(!GRADER){
    loadGrader().then(()=>ivScore(s)).catch(()=>{
      toast('채점 도구를 불러오지 못했습니다. 예시 답안은 볼 수 있습니다.');
      GRADER={getItemRubric:()=>({checkItems:[],criticalFlagIds:[],maxScore:0}), detectCriticalFlags:()=>[], gradeSelf:()=>{throw new Error('no grader')}, gradeRoundSummary:()=>null, gradeWithEndpoint:async()=>{throw new Error('no grader')}};
      ivScore(s);
    });
    return;
  }
  const mine=lsGet(KEY.ivans(s.no),{});
  const memo=lsGet(KEY.memo(s.no),'');
  const store=ivReconcileGrades(s);
  const aiOn=!!aiGradeEndpoint();
  const cards=IV_SUBS.map(([sub,ansKey,lab])=>{
    const st=ivItemState(store, sub);
    const ans=ivAnsOf(mine, ansKey);
    const rubric=GRADER&&RUBRICS?GRADER.getItemRubric(RUBRICS, s.no, sub):null;
    const checks=(rubric&&rubric.checkItems)||[];
    const detected=(rubric&&GRADER)?GRADER.detectCriticalFlags(ans, RUBRICS, rubric.criticalFlagIds):[];
    const pending=detected.filter(f=>!st.confirmed.includes(f.id)&&!st.dismissed.includes(f.id));
    const decided=detected.filter(f=>st.confirmed.includes(f.id)||st.dismissed.includes(f.id));
    return `<section class="s2gsub" data-sub="${sub}">
      <h3>${esc(lab)}${rubric?` · ${esc(rubric.maxScore)}점`:''}</h3>
      <div class="s2ansb"><b>내 답변</b>${ans?`<p>${md(ans)}</p>${noteBtn('내 답변 · '+lab, ans)}`:'<p class="mut">아직 적은 답변이 없습니다.</p>'}</div>
      <p class="small mut">아래 기준은 연습용입니다. 스스로 충족했다고 보는 항목을 고른 뒤 자가 채점하세요.</p>
      <div class="s2gchk">${checks.map(c=>`<label><input type="checkbox" data-chk="${esc(c.id)}" ${st.checked.includes(c.id)?'checked':''}> ${esc(c.label)} <span class="small mut">(${esc(c.weight)}점)</span></label>`).join('')||'<p class="mut">이 문항 점검 항목을 불러오는 중입니다.</p>'}</div>
      ${pending.length?`<div class="s2gflag"><b>자동 점검 확인 요청</b>
        <p class="small">단순 표현 검사라 부정문도 걸릴 수 있습니다. 실제 오류라고 확인하기 전에는 감점하지 않습니다.</p>
        ${pending.map(f=>`<div class="s2gflagi" data-flag="${esc(f.id)}"><p>${esc(f.reason)}</p>
          <div class="s2tmbtns">
            <button type="button" class="sbtn" data-fact="yes">실제 오류로 확인</button>
            <button type="button" class="sbtn" data-fact="no">오류 아님</button>
          </div></div>`).join('')}</div>`:''}
      ${decided.length?`<div class="s2gflag"><b>확인한 자동 점검</b>
        ${decided.map(f=>`<div class="s2gflagi" data-flag="${esc(f.id)}"><p>${esc(f.name)} · ${st.confirmed.includes(f.id)?'실제 오류로 확인함':'오류 아님으로 확인함'}</p>
          <div class="s2tmbtns">
            <button type="button" class="sbtn" data-fact="yes">실제 오류로 확인</button>
            <button type="button" class="sbtn" data-fact="no">오류 아님</button>
          </div></div>`).join('')}</div>`:''}
      <div class="s2tmbtns">
        <button type="button" class="sbtn pri" data-self>자가 채점</button>
        <button type="button" class="sbtn" data-ai ${aiOn?'':'disabled'}>${aiOn?'AI 보조 채점':'AI 채점 연결 없음'}</button>
      </div>
      <div class="s2gout">${ivResultHTML(st.result)}</div>
    </section>`;
  }).join('');
  const sum=store.summary?`<div class="s2gsum"><b>회차 합산 ${esc(store.summary.totalScore)} / ${esc(store.summary.totalMax)}점 · ${esc(store.summary.level)}</b><p class="small mut">${esc(store.summary.disclaimer||'')}</p></div>`:'';
  const o=open(`<button type="button" class="sbtn s2back">← 면접 목록</button>
    <div class="s2stage">3단계 · 채점실</div>
    <p class="s2disc">${esc((RUBRICS&&RUBRICS.common_rubric&&RUBRICS.common_rubric.disclaimer)||'이 채점 기준은 연습용이며 공식 채점 기준이 아닙니다.')}</p>
    <p class="small">${aiOn?'연결된 보안 채점 경로가 있으면 AI 보조 채점을 쓸 수 있습니다. 실패하면 바로 자가 채점하세요.':'AI 보조 채점은 현재 앱에 연결된 보안 경로가 없어 사용할 수 없습니다. 자가 채점은 바로 할 수 있습니다.'}</p>
    ${memo?`<div class="s2ansb"><b>구상 메모</b><p>${md(memo)}</p></div>`:''}
    ${sum}
    <div class="s2cmp">
      <div><h3>내 답변과 채점</h3>${cards}</div>
      <div><h3>예시 답안</h3>${ansHTML(s.ans)}
        <details open><summary>구상 메모 예시</summary><pre class="s2pre">${esc(s.memo||'')}</pre>${noteBtn('구상 메모',s.memo||'')}</details>
        <details open><summary>연습용 채점 기준</summary>${ivRubricHTML(s)}</details>
      </div>
    </div>
    <div class="s2mtabs">
      <button type="button" class="sbtn on" data-tab="me">내 답변·채점</button>
      <button type="button" class="sbtn" data-tab="ex">예시 답안·기준</button>
    </div>
    <details class="s2oldpts"><summary>이전 채점 포인트 점검 기록</summary>${scoreHTML('iv',s.no,s.points)}</details>
    <div class="s2tmbtns"><button type="button" class="sbtn" id="s2again">같은 회차 다시</button><button type="button" class="sbtn pri" id="s2list">목록</button></div>`, ivMenu);
  scoreBind(o,'iv',s.no,s.points);bindNotes(o);
  const cmp=o.querySelector('.s2cmp');
  o.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{
    o.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('on',x===b));
    cmp.dataset.show=b.dataset.tab;
  });
  cmp.dataset.show='me';
  const persistItem=(sub, patch)=>{
    const cur=ivGradeStore(s.no);
    cur.items=cur.items||{};
    cur.items[sub]=Object.assign(ivItemState(cur, sub), patch);
    ivSaveGrade(s.no, cur);
    return cur;
  };
  const refreshSummary=()=>{
    if(!GRADER||!RUBRICS)return;
    const cur=ivGradeStore(s.no);
    const results=IV_SUBS.map(([sub])=>cur.items&&cur.items[sub]&&cur.items[sub].result).filter(Boolean);
    if(results.length===IV_SUBS.length){
      cur.summary=GRADER.gradeRoundSummary(results, RUBRICS);
      ivSaveGrade(s.no, cur);
      markDone('iv', s.no);
    }else if(cur.summary){
      cur.summary=null;
      ivSaveGrade(s.no, cur);
    }
  };
  const runSelf=(box, sub, ansKey)=>{
    if(!GRADER||!RUBRICS){toast('채점 도구를 아직 불러오지 못했습니다.');return}
    const checked=[...box.querySelectorAll('[data-chk]:checked')].map(x=>x.dataset.chk);
    const st=ivItemState(ivGradeStore(s.no), sub);
    const userAnswer=ivAnsOf(lsGet(KEY.ivans(s.no),{}), ansKey);
    const result=GRADER.gradeSelf({
      mock:s, subKey:sub, userAnswer,
      checkedItemIds:checked, triggeredFlagIds:st.confirmed, dismissedFlagIds:st.dismissed,
      rubricsData:RUBRICS
    });
    persistItem(sub,{checked, result, gradedAnswer:userAnswer});
    refreshSummary();
    ivScore(s);
  };
  const regradeIfNeeded=(box, sub, ansKey)=>{
    const st=ivItemState(ivGradeStore(s.no), sub);
    if(!st.result) return false;
    if(st.result.mode==='ai'){
      persistItem(sub,{result:null});
      refreshSummary();
      return false;
    }
    runSelf(box, sub, ansKey);
    return true;
  };
  o.querySelectorAll('.s2gsub').forEach(box=>{
    const sub=box.dataset.sub;
    const ansKey=(IV_SUBS.find(x=>x[0]===sub)||[])[1];
    box.querySelectorAll('[data-chk]').forEach(inp=>inp.onchange=()=>{
      const hadResult=!!ivItemState(ivGradeStore(s.no), sub).result;
      persistItem(sub,{checked:[...box.querySelectorAll('[data-chk]:checked')].map(x=>x.dataset.chk)});
      if(hadResult && !regradeIfNeeded(box, sub, ansKey)) ivScore(s);
    });
    box.querySelectorAll('[data-fact]').forEach(btn=>btn.onclick=()=>{
      const id=btn.closest('[data-flag]').dataset.flag;
      const st=ivItemState(ivGradeStore(s.no), sub);
      if(btn.dataset.fact==='yes') persistItem(sub,{confirmed:[...new Set(st.confirmed.concat(id))], dismissed:st.dismissed.filter(x=>x!==id)});
      else persistItem(sub,{dismissed:[...new Set(st.dismissed.concat(id))], confirmed:st.confirmed.filter(x=>x!==id)});
      if(!regradeIfNeeded(box, sub, ansKey)) ivScore(s);
    });
    const selfBtn=box.querySelector('[data-self]');
    if(selfBtn) selfBtn.onclick=()=>runSelf(box, sub, ansKey);
    const aiBtn=box.querySelector('[data-ai]');
    if(aiBtn) aiBtn.onclick=async()=>{
      const endpoint=aiGradeEndpoint();
      if(!endpoint||!GRADER||!RUBRICS){toast('AI 채점을 쓸 수 없어 자가 채점으로 진행합니다.');runSelf(box, sub, ansKey);return}
      aiBtn.disabled=true;aiBtn.textContent='AI 채점 중…';
      try{
        const result=await GRADER.gradeWithEndpoint({endpoint, mock:s, subKey:sub, userAnswer:ivAnsOf(mine, ansKey), rubricsData:RUBRICS});
        persistItem(sub,{result});
        refreshSummary();
        ivScore(s);
      }catch(e){
        toast('AI 채점에 실패해 자가 채점으로 전환합니다.');
        runSelf(box, sub, ansKey);
      }
    };
  });
  o.querySelector('#s2again').onclick=()=>ivPlan(s);
  o.querySelector('#s2list').onclick=()=>ivMenu();
}

/* ---- lesson/demo model answers & practice grading ---- */
function ldPartNotes(s, part){
  const notes=s&&s.part_notes;
  if(notes&&typeof notes==='object'){
    const hit=notes[part]||notes[String(part)];
    if(Array.isArray(hit)) return hit;
  }
  const key=lpKeySheet(s);
  const row=key&&Array.isArray(key.parts)?key.parts.find(p=>+p.part===+part):null;
  return (row&&row.materials_and_notes)||[];
}
function ldBlankAnswers(s){
  if(s&&s.blank_answers&&typeof s.blank_answers==='object') return s.blank_answers;
  const key=lpKeySheet(s);
  return key&&key.blank_box&&key.blank_box.answers||null;
}
function ldModelHTML(s){
  const steps=lpSteps(s);
  const blanks=ldBlankAnswers(s);
  const parts=steps.map(st=>{
    const ans=(s.ans||[])[st.k-1];
    const lines=ans?(Array.isArray(ans[1])?ans[1]:[ans[1]]):((lpKeyPart(s,st.k)||{}).lines||[]);
    const notes=ldPartNotes(s, st.k);
    const partBlank=lpBlankAnswers(s, st.k);
    return `<article class="s2ansb">
      <b>${esc((ans&&ans[0])||st.label||('작성 부분 '+st.k))}</b>
      ${(lines||[]).map(x=>`<p>${md(x)}</p>`).join('')||'<p class="mut">이 작성 부분의 모범답안이 없습니다.</p>'}
      ${notes.length?`<p><b>자료 및 유의점</b></p>${notes.map(x=>`<p>${md(x)}</p>`).join('')}`:''}
      ${partBlank?`<div class="s2lpboxans"><b>빈칸 정답</b><ul>${Object.keys(partBlank).map(lab=>`<li><b>${esc(lab)}</b>: ${esc(partBlank[lab])}</li>`).join('')}</ul></div>`:''}
    </article>`;
  }).join('');
  const guide=s.silyeon_guide||{};
  return `<div class="s2ldmodel">
    ${blanks?`<div class="s2ansb"><b>빈칸 정답</b><ul>${Object.keys(blanks).map(lab=>`<li><b>${esc(lab)}</b>: ${esc(blanks[lab])}</li>`).join('')}</ul></div>`:''}
    ${parts}
    <div class="s2ansb"><b>판서</b><pre class="s2pre">${esc(s.pan||'')}</pre>${s.pan?noteBtn('판서', s.pan):''}</div>
    <div class="s2ansb"><b>발문</b><ol>${(s.balmun||[]).map(x=>`<li>${esc(x)}</li>`).join('')}</ol></div>
    <div class="s2ansb"><b>수업실연 안내</b>
      ${guide.scope?`<p><b>실연 범위</b> ${esc(guide.scope)}</p>`:''}
      ${guide.key_condition?`<p><b>실연 조건</b> ${esc(guide.key_condition)}</p>`:''}
      ${(guide.flow||[]).length?`<ol>${guide.flow.map(x=>`<li>${md(x)}</li>`).join('')}</ol>`:''}
      ${(s.dnote||[]).length?`<p><b>순회지도·유의점</b></p><ul>${s.dnote.map(x=>`<li>${md(x)}</li>`).join('')}</ul>`:''}
    </div>
  </div>`;
}
function ldRubricHTML(){
  const c=LDRUBRICS&&LDRUBRICS.common_rubric;
  if(!c) return '<p class="mut">연습용 채점 기준을 불러오지 못했습니다. 모범답안과 자가 점검은 계속할 수 있습니다.</p>';
  return `<div class="s2rub">
    <p class="s2disc">${esc(c.disclaimer||'이 기준은 연습용이며 공식 채점 기준이 아닙니다.')}</p>
    <p class="small"><b>총점 ${esc(c.total_score)}점</b> · ${esc(c.priority_lens||'')}</p>
    ${(c.categories||[]).map(cat=>`<h3>${esc(cat.name)} · ${esc(cat.weight)}점</h3><ul>${(cat.criteria||[]).map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`).join('')}
    <h3>강점으로 인정 · 감점하지 않음</h3>
    <ul>${(c.must_credit_strengths||[]).map(x=>`<li>${esc(x)}</li>`).join('')}</ul>
    <h3>보완 신호</h3>
    <ul>${(c.deduction_red_flags||[]).map(x=>`<li>${esc(x)}</li>`).join('')}</ul>
  </div>`;
}
function ldResultHTML(r){
  if(!r) return '';
  const cats=r.categoryScores||{};
  return `<div class="s2gres">
    <b>${esc(r.score)} / ${esc(r.maxScore)}점 · ${esc(r.level)}</b>
    <p class="small mut">${esc(r.disclaimer||'연습용 채점 결과이며 공식 기준이 아닙니다.')}</p>
    ${Object.keys(cats).length?`<ul>${Object.values(cats).map(c=>`<li>${esc(c.name||'')} ${esc(c.score)} / ${esc(c.max)}</li>`).join('')}</ul>`:''}
    ${(r.strengths||[]).length?`<p><b>잘한 점</b></p><ul>${r.strengths.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}
    ${(r.missingPoints||[]).length?`<p><b>보완할 점</b></p><ul>${r.missingPoints.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}
    ${(r.criticalFlags||[]).length?`<p><b>확인한 보완 신호</b></p><ul>${r.criticalFlags.map(x=>`<li>${esc(x.label||x.id)}</li>`).join('')}</ul>`:''}
    ${r.coachingTip?`<p>${esc(r.coachingTip)}</p>`:''}
  </div>`;
}
function lpWritingFingerprint(s){
  const state=lpLoad(s);
  return lpSteps(s).map(st=>{
    const v=state.steps[st.k]||lpBlank();
    return [st.k, String(v.act||''), String(v.note||'')];
  });
}
function demoWritingFingerprint(s){
  const d=lsGet(KEY.demo(s.no),{board:'',say:''});
  return {lp:lpWritingFingerprint(s), board:String(d.board||''), say:String(d.say||'')};
}
function ldFingerprint(kind,s){
  return JSON.stringify(kind==='demo'?demoWritingFingerprint(s):lpWritingFingerprint(s));
}
function ldUserText(kind,s){
  const state=lpLoad(s);
  const lp=lpSteps(s).map(st=>{
    const v=state.steps[st.k]||lpBlank();
    return `[작성 부분 ${st.k}] ${v.act||''}${v.note?'\n자료 및 유의점: '+v.note:''}`;
  }).join('\n\n');
  if(kind!=='demo') return lp;
  const d=lsGet(KEY.demo(s.no),{board:'',say:''});
  return `${lp}\n\n[판서·발문 계획]\n${d.board||''}\n\n[실연 말하기]\n${d.say||''}`;
}
function ldInvalidateKind(kind,s){
  const store=ldGradeStore(kind,s.no);
  if(!store.result && !store.fingerprint) return store;
  const fp=ldFingerprint(kind,s);
  if(store.fingerprint && store.fingerprint!==fp){
    store.result=null;
    ldSaveGrade(kind,s.no,store);
  }
  return ldGradeStore(kind,s.no);
}
function ldInvalidateWriting(s){
  ldInvalidateKind('lp', s);
  ldInvalidateKind('demo', s);
}
function ldReconcile(kind,s){
  const store=ldGradeStore(kind,s.no);
  const fp=ldFingerprint(kind,s);
  if(store.result && store.fingerprint && store.fingerprint!==fp){
    store.result=null;
    ldSaveGrade(kind,s.no,store);
  }
  return ldGradeStore(kind,s.no);
}
function ldCheckHTML(store){
  const c=LDRUBRICS&&LDRUBRICS.common_rubric;
  const items=(LDGRADER&&LDRUBRICS)?LDGRADER.getCheckItems(LDRUBRICS):((c&&c.checkItems)||[]);
  const cats=(c&&c.categories)||[];
  if(!items.length) return '<p class="mut">점검 항목을 불러오는 중입니다.</p>';
  return cats.map(cat=>{
    const rows=(cat.checkItems||items.filter(x=>x.category===cat.id));
    return `<div class="s2ldcat"><b>${esc(cat.name)}</b>
      <div class="s2gchk">${rows.map(it=>`<label><input type="checkbox" data-ldchk="${esc(it.id)}" ${(store.checked||[]).includes(it.id)?'checked':''}> ${esc(it.label)} <span class="small mut">(${esc(it.weight)}점)</span></label>`).join('')}</div>
    </div>`;
  }).join('');
}
function ldFlagHTML(store){
  const flags=((LDRUBRICS&&LDRUBRICS.common_rubric&&LDRUBRICS.common_rubric.deduction_red_flags)||[]).map((label,i)=>({id:'rf_'+(i+1), label}));
  if(!flags.length) return '';
  return `<div class="s2gflag"><b>보완 신호 확인</b>
    <p class="small">해당하는 항목만 직접 확인하세요. 창의적 활동명과 서울 교육 시책 활용은 감점하지 않습니다.</p>
    <div class="s2gchk">${flags.map(f=>`<label><input type="checkbox" data-ldflag="${esc(f.id)}" ${(store.confirmed||[]).includes(f.id)?'checked':''}> ${esc(f.label)}</label>`).join('')}</div>
  </div>`;
}
function ldBindGrade(o, kind, s, redraw){
  const persistSel=()=>{
    const store=ldGradeStore(kind,s.no);
    store.checked=[...o.querySelectorAll('[data-ldchk]:checked')].map(x=>x.dataset.ldchk);
    store.confirmed=[...o.querySelectorAll('[data-ldflag]:checked')].map(x=>x.dataset.ldflag);
    ldSaveGrade(kind,s.no,store);
    return store;
  };
  const runSelf=()=>{
    if(!LDGRADER||!LDRUBRICS){toast('채점 도구를 아직 불러오지 못했습니다.');return}
    const store=persistSel();
    const userText=ldUserText(kind,s);
    store.result=LDGRADER.gradeSelf({
      mock:s, kind, userText,
      checkedItemIds:store.checked, confirmedFlagIds:store.confirmed,
      rubricsData:LDRUBRICS
    });
    store.fingerprint=ldFingerprint(kind,s);
    ldSaveGrade(kind,s.no,store);
    markDone(kind,s.no);
    redraw();
  };
  o.querySelectorAll('[data-ldchk],[data-ldflag]').forEach(inp=>inp.onchange=()=>{
    const had=!!ldGradeStore(kind,s.no).result;
    persistSel();
    if(had) runSelf();
  });
  const btn=o.querySelector('[data-ldself]');
  if(btn) btn.onclick=runSelf;
}
function ldReviewShell(kind,s, mineHTML, extraTop){
  const store=ldReconcile(kind,s);
  const disc=(LDRUBRICS&&LDRUBRICS.common_rubric&&LDRUBRICS.common_rubric.disclaimer)||'이 채점 기준은 연습용이며 공식 채점 기준이 아닙니다.';
  return `${extraTop||''}
    <p class="s2disc">${esc(disc)}</p>
    <p class="small">AI 보조 채점은 현재 앱에 연결된 보안 경로가 없어 사용할 수 없습니다. 자가 채점은 바로 할 수 있습니다. 창의적인 활동명과 서울 교육 시책 활용은 감점하지 않습니다.</p>
    <div class="s2cmp">
      <div>
        <h3>내 작성과 연습 채점</h3>
        ${mineHTML}
        <p class="small mut">아래 기준은 연습용입니다. 스스로 충족했다고 보는 항목을 고른 뒤 자가 채점하세요.</p>
        ${ldCheckHTML(store)}
        ${ldFlagHTML(store)}
        <div class="s2tmbtns">
          <button type="button" class="sbtn pri" data-ldself>자가 채점</button>
          <button type="button" class="sbtn" disabled>AI 채점 연결 없음</button>
        </div>
        <div class="s2gout">${ldResultHTML(store.result)}</div>
      </div>
      <div>
        <details class="s2ldreveal">
          <summary>모범답안·판서·발문·실연 안내 보기</summary>
          ${ldModelHTML(s)}
        </details>
        <details>
          <summary>연습용 채점 기준</summary>
          ${ldRubricHTML()}
        </details>
      </div>
    </div>
    <div class="s2mtabs">
      <button type="button" class="sbtn on" data-tab="me">내 작성·채점</button>
      <button type="button" class="sbtn" data-tab="ex">모범답안·기준</button>
    </div>
    <details class="s2oldpts"><summary>이전 채점 포인트 점검 기록</summary>${scoreHTML(kind,s.no,s.points)}</details>`;
}
function ldBindReviewTabs(o){
  const cmp=o.querySelector('.s2cmp');
  if(!cmp) return;
  o.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{
    o.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('on',x===b));
    cmp.dataset.show=b.dataset.tab;
    const reveal=o.querySelector('.s2ldreveal');
    if(reveal && b.dataset.tab==='ex') reveal.open=true;
  });
  cmp.dataset.show='me';
}

/* ---- demo ---- */
function demoMenu(onlyFix){
  const d=done();
  const list=DATA.lesson_demo_mocks.filter(s=>!onlyFix||needsFix('demo',s.no));
  const o=open(`<button type="button" class="sbtn s2back">← 2차 메뉴</button>
    <h2>수업실연 실전 연습</h2>
    <p class="small mut">구상 20분 뒤 실연 20분. 이 회차에 작성한 지도안을 보면서 판서·발문을 준비합니다.</p>
    <div class="s2tmbtns"><button type="button" class="sbtn ${onlyFix?'pri':''}" id="s2fixonly">보완 필요 회차만 보기</button></div>
    <div class="s2list">${list.map(s=>`<button type="button" class="sbtn s2row" data-n="${s.no}">
      <b>${s.no}회</b> <span class="small">${esc(s.grade)} · ${esc(s.topic)}</span>
      ${roundBadge('demo',s.no,d.demo)}
    </button>`).join('')||'<p class="mut">보완이 필요한 회차가 없습니다.</p>'}</div>`, home);
  o.querySelector('#s2fixonly').onclick=()=>demoMenu(!onlyFix);
  o.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>demoRun(+b.dataset.n));
}
function lessonHead(s,kind){
  const cs=s.exam_form&&s.exam_form.condition_sheet;
  const env=cs&&cs.environment;
  const std=cs&&cs.standard;
  const goals=(cs&&cs.goals)||s.goals||[];
  const state=(env&&env.student_state)||s.state||[];
  const topic=(cs&&cs.topic)||s.topic;
  return `<article class="s2exam">
    <header class="s2eh"><div>${kind==='demo'?'수업실연 문제지':'교수·학습 지도안 문제지'}</div><div>${s.no}회</div></header>
    ${env&&env.items?`<dl class="s2meta">${env.items.map(it=>`<div><dt>${esc(it.label)}</dt><dd>${esc(it.value)}</dd></div>`).join('')}</dl>`
    :`<dl class="s2meta">
      <div><dt>학교급·학년</dt><dd>${esc(s.grade)}</dd></div>
      <div><dt>학급 인원</dt><dd>${esc(s.n)}명 · ${esc(s.groups)}</dd></div>
      <div><dt>수업 시간</dt><dd>${esc(s.time)}분</dd></div>
      <div><dt>수업 모형</dt><dd>${esc(s.model)}</dd></div>
      <div><dt>평가</dt><dd>${esc(s.eval)}</dd></div>
      <div><dt>도구</dt><dd>${esc(s.tools)}</dd></div>
    </dl>`}
    <div class="s2lpunitrow">${lpUnitBox(s)}${lpSessionsHTML(s)}</div>
    <p><b>주제</b> ${esc(topic)}</p>
    ${std?`<p><b>${esc(std.label||'<성취기준>')}</b> ${esc([std.code,std.text].filter(Boolean).join(' '))}</p>`:''}
    <p><b>학습 목표</b></p><ol>${goals.map(g=>`<li>${esc(g)}</li>`).join('')}</ol>
    <p><b>학생 실태</b></p><ul>${state.map(g=>`<li>${esc(g)}</li>`).join('')}</ul>
    ${kind==='demo'?`<h3>수업 실연 조건</h3>${condsHTML(s.silyeon)}`:`<h3>작성 조건</h3>${condsHTML(s.conds)}`}
    <h3>자료지</h3>${lpMatsHTML(s)}
  </article>`;
}
function mapFor(code){
  const maps=(DATA.guide&&DATA.guide.maps)||{};
  const u=(maps.units||[]).find(x=>x.code===code);
  const std=((DATA.guide&&DATA.guide.standards)||[]).find(x=>x.code===code);
  if(!u&&!std)return '';
  return `<details class="s2aid"><summary>이 단원 판서 약도</summary>
    ${std?`<p><b>${esc(std.title)}</b></p><p>${esc(std.std)}</p>`:''}
    ${u?`<p>${esc(u.std)}</p>${u.ask?`<p>발문: ${esc(u.ask)}</p>`:''}`:''}
    <p class="small mut">약도는 윤곽과 기준선만 먼저 그리고, 그리면서 발문합니다.</p>
  </details>`;
}
function lpRawSteps(raw){
  raw=raw&&typeof raw==='object'?raw:{};
  if(Array.isArray(raw.steps)) return raw.steps;
  const bag=raw.steps&&typeof raw.steps==='object'?raw.steps:{};
  return Object.keys(bag).map(k=>+k).filter(k=>k>=1).sort((a,b)=>a-b).map(k=>{
    const v=bag[k]||bag[String(k)]||{};
    if(typeof v==='string') return {k, stage:'', elem:'', text:v, notes:''};
    return {k, stage:v.stage||'', elem:v.elem||'', text:String(v.act||v.text||''), notes:String(v.note||v.notes||'')};
  });
}
function lpRawHasText(raw){
  return lpRawSteps(raw).some(st=>String(st.text||'').trim()||String(st.notes||'').trim());
}
function lpCloudHasText(rec){
  if(!rec||typeof rec!=='object') return false;
  if(Array.isArray(rec.steps)) return rec.steps.some(st=>String(st&&(st.text||st.act)||'').trim()||String(st&&(st.notes||st.note)||'').trim());
  return lpRawHasText(rec);
}
function lpApplyCloudRec(s, rec){
  const raw=lsGet(KEY.lp(s.no), {});
  const src=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{};
  const byK={};
  const incoming=Array.isArray(rec.steps)?rec.steps:lpRawSteps(rec);
  incoming.forEach(st=>{if(st&&+st.k>=1) byK[+st.k]=st});
  const steps={};
  lpSteps(s).forEach(st=>{
    const hit=byK[st.k]||{};
    steps[st.k]={
      act:String(hit.text||hit.act||''),
      note:String(hit.notes||hit.note||''),
      stage:st.stage||hit.stage||'',
      elem:st.elem||hit.elem||''
    };
  });
  const out=Object.assign({}, src, {
    steps,
    topic:rec.topic||src.topic||'',
    unit:rec.unit||src.unit||'',
    day:rec.day||src.day||kstToday(),
    updatedAt:+rec.updatedAt||Date.now()
  });
  lsSet(KEY.lp(s.no), out);
}
function demoMineHTML(s){
  const raw=lsGet(KEY.lp(s.no), {});
  const state=lpLoad(s);
  const steps=lpSteps(s);
  const has=lpRawHasText(raw)||steps.some(st=>lpHasDraft(state, st.k));
  if(!has){
    return `<div class="s2demoempty">
      <h3>내가 작성한 지도안</h3>
      <p>이 회차에 작성된 지도안이 아직 없습니다.</p>
      <button type="button" class="sbtn pri" id="s2lpfirst">이 회차 지도안 먼저 작성하기</button>
    </div>`;
  }
  const parts=steps.map(st=>{
    const v=state.steps[st.k]||lpBlank();
    const stage=st.stage||'';
    const elem=st.elem||'';
    return `<article class="s2demopart">
      <div class="s2lpbadge">&lt;응시자 작성 부분 ${st.k}&gt;</div>
      <div class="s2demometa">${esc(stage)}${stage&&elem?' · ':''}${esc(elem)}</div>
      <div class="s2democols">
        <div><b>교수·학습 활동</b><p>${md(v.act||'(비어 있음)')}</p></div>
        <div><b>자료 및 유의점</b><p>${md(v.note||'(비어 있음)')}</p></div>
      </div>
    </article>`;
  }).join('');
  return `<div class="s2demomineh">
      <h3>내가 작성한 지도안</h3>
      <button type="button" class="sbtn" id="s2lpedit">지도안 수정</button>
    </div>
    <div class="s2demoparts">${parts}</div>`;
}
function demoBindMine(s, o, persist){
  const first=o.querySelector('#s2lpfirst');
  if(first) first.onclick=()=>{try{persist&&persist()}catch(e){} lpRun(s.no)};
  const edit=o.querySelector('#s2lpedit');
  if(edit) edit.onclick=()=>{try{persist&&persist()}catch(e){} lpRun(s.no)};
}
function demoPaintMine(s, o, persist){
  const box=o.querySelector('#s2demomine');
  if(!box) return;
  box.innerHTML=demoMineHTML(s);
  demoBindMine(s, o, persist);
}
function demoApplyTab(o, tab){
  const desk=window.innerWidth>=1024;
  o.querySelectorAll('[data-dtab]').forEach(b=>b.classList.toggle('on', b.dataset.dtab===tab));
  const mine=o.querySelector('#s2demomine');
  const exam=o.querySelector('#s2demoexam');
  if(desk){
    if(mine) mine.hidden=false;
    if(exam){exam.hidden=false; if(tab==='exam') exam.open=true}
  }else{
    if(mine) mine.hidden=tab!=='mine';
    if(exam){exam.hidden=tab!=='exam'; exam.open=true}
  }
}
function demoBindTabs(o){
  o.querySelectorAll('[data-dtab]').forEach(b=>b.onclick=()=>demoApplyTab(o, b.dataset.dtab));
  demoApplyTab(o, 'mine');
  if(!o._s2demoResize){
    o._s2demoResize=true;
    window.addEventListener('resize', ()=>{
      if(!document.body.contains(o)) return;
      const on=o.querySelector('[data-dtab].on');
      demoApplyTab(o, on?on.dataset.dtab:'mine');
    });
  }
}
async function demoHydrateLp(s, o, persist){
  const local=lsGet(KEY.lp(s.no), {});
  const localEmpty=!lpRawHasText(local);
  const localAt=+((local&&local.updatedAt)||0);
  if(typeof window.gvFetchLatestS2pLp!=='function') return;
  let rec=null;
  try{rec=await window.gvFetchLatestS2pLp(s.no)}catch(e){rec=null}
  if(!rec && localStorage.getItem('gv_fb')==='1'){
    await new Promise(r=>setTimeout(r,700));
    try{rec=await window.gvFetchLatestS2pLp(s.no)}catch(e){rec=null}
  }
  if(!rec||!lpCloudHasText(rec)) return;
  const cloudAt=+rec.updatedAt||0;
  if(!(localEmpty || cloudAt>localAt)) return;
  if(!document.body.contains(o) || !o.querySelector('#s2demomine')) return;
  lpApplyCloudRec(s, rec);
  demoPaintMine(s, o, persist);
}
function demoRun(no){
  const s=DATA.lesson_demo_mocks.find(x=>x.no===no);if(!s)return demoMenu();
  const saved=lsGet(KEY.demo(s.no),{board:'',say:''});
  const o=open(`<button type="button" class="sbtn s2back">← 실연 목록</button>
    <div class="s2stage" id="s2dst">${s.no}회 · 1단계 · 구상</div>
    <div class="s2demosplit">
      <div class="s2demoleft">
        <div class="seg s2demotabs">
          <button type="button" data-dtab="mine" class="on">내 지도안</button>
          <button type="button" data-dtab="exam">문제·자료</button>
        </div>
        <section id="s2demomine" class="s2demomine">${demoMineHTML(s)}</section>
        <details class="s2demoexam" id="s2demoexam" open>
          <summary>문제·자료·조건</summary>
          ${lessonHead(s,'demo')}
          ${mapFor(s.code)}
        </details>
      </div>
      <div class="s2demoright">
        <div class="s2tm"></div>
        <label class="s2lab">구상 메모 / 판서·발문 계획</label>
        <textarea id="s2board" class="s2ta" placeholder="상단 단원명, 학습목표, 본문, 모둠 활동, 핵심 발문">${esc(saved.board||'')}</textarea>
        ${voiceHTML('demo')}
        <label class="s2lab">실연 말하기 연습</label>
        <textarea id="s2say" class="s2ta" placeholder="도입 인사부터 이상입니다까지 말해 보거나 적습니다.">${esc(saved.say||'')}</textarea>
        <div class="s2tmbtns">
          <button type="button" class="sbtn" id="s2drev">검토·채점으로</button>
          <button type="button" class="sbtn pri" id="s2fin">실연 마치기</button>
        </div>
      </div>
    </div>`, demoMenu);
  lpWide(true);
  const persist=()=>{
    lsSet(KEY.demo(s.no),{board:o.querySelector('#s2board').value,say:o.querySelector('#s2say').value});
    ldInvalidateKind('demo', s);
  };
  o.querySelector('#s2board').oninput=persist;o.querySelector('#s2say').oninput=persist;
  voiceBind(o,o.querySelector('#s2say'));
  demoBindMine(s, o, persist);
  demoBindTabs(o);
  demoHydrateLp(s, o, persist);
  timerMount(o.querySelector('.s2tm'),[{name:'구상',sec:1200},{name:'실연',sec:1200}],i=>{
    const st=o.querySelector('#s2dst');if(st)st.textContent=i===0?`${s.no}회 · 1단계 · 구상`:i===1?`${s.no}회 · 2단계 · 실연`:`${s.no}회 · 실연 종료`;
    if(i===1)toast('실연을 시작합니다. 관리번호를 말한 뒤 수업을 진행하세요.');
  });
  o.querySelector('#s2drev').onclick=()=>{persist();demoReview(s)};
  o.querySelector('#s2fin').onclick=()=>{persist();markDone('demo',s.no);toast('실연 연습을 저장했습니다');demoReview(s)};
}
function demoReview(s){
  if(!s) return demoMenu();
  if(!LDGRADER){
    loadLessonGrader().then(()=>demoReview(s)).catch(()=>{
      toast('채점 도구를 불러오지 못했습니다. 모범답안은 볼 수 있습니다.');
      LDGRADER={getCheckItems:()=>[], gradeSelf:()=>{throw new Error('no grader')}};
      demoReview(s);
    });
    return;
  }
  const saved=lsGet(KEY.demo(s.no),{board:'',say:''});
  const mine=`${demoMineHTML(s)}
    <div class="s2ansb"><b>내 판서·발문 계획</b><p>${md(saved.board||'(비어 있음)')}</p></div>
    <div class="s2ansb"><b>내 실연 말하기</b><p>${md(saved.say||'(비어 있음)')}</p></div>`;
  const o=open(`<button type="button" class="sbtn s2back">← 실연 목록</button>
    <div class="s2stage">${s.no}회 · 3단계 · 검토·채점</div>
    ${ldReviewShell('demo', s, mine, lessonHead(s,'demo'))}`, demoMenu);
  lpWide(true);
  scoreBind(o,'demo',s.no,s.points);bindNotes(o);
  demoBindMine(s, o, ()=>{});
  ldBindReviewTabs(o);
  ldBindGrade(o, 'demo', s, ()=>demoReview(s));
}

/* ---- lesson plan ---- */
function lpMenu(onlyFix){
  const d=done();
  const list=DATA.lesson_demo_mocks.filter(s=>!onlyFix||needsFix('lp',s.no));
  const o=open(`<button type="button" class="sbtn s2back">← 2차 메뉴</button>
    <h2>지도안 작성 실전 연습</h2>
    <p class="small mut">작성 부분 1부터 차례로 이어 씁니다. 기본은 60분 실전이고, 단계당 15분 또는 빠른 연습(5분/단계)으로도 연습할 수 있으며, 초안은 이 기기에 자동 저장됩니다.</p>
    <div class="s2tmbtns"><button type="button" class="sbtn ${onlyFix?'pri':''}" id="s2fixonly">보완 필요 회차만 보기</button></div>
    <div class="s2list">${list.map(s=>`<button type="button" class="sbtn s2row" data-n="${s.no}">
      <b>${s.no}회</b> <span class="small">${esc(s.grade)} · ${esc(s.topic)}</span>
      ${roundBadge('lp',s.no,d.lp)}
    </button>`).join('')||'<p class="mut">보완이 필요한 회차가 없습니다.</p>'}</div>`, home);
  o.querySelector('#s2fixonly').onclick=()=>lpMenu(!onlyFix);
  o.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>lpRun(+b.dataset.n));
}
function lpRowParts(r){
  if(Array.isArray(r)){
    const extra=r[4];
    const extraObj=extra&&typeof extra==='object'&&!Array.isArray(extra)?extra:null;
    return {
      stage:r[0]||'', elem:r[1]||'', k:r[2], matsText:r[3]||'',
      blank_box:(extraObj&& (extraObj.blank_box||extraObj.printed_box)) || (typeof extra==='string'?extra:null),
      printed_box:extraObj&&extraObj.printed_box,
      raw:r
    };
  }
  if(r&&typeof r==='object'){
    const k=r.k!=null?r.k:(r.write!=null?r.write:(r.no!=null&&r.elem?r.no:r[2]));
    return {
      stage:r.stage||r[0]||'', elem:r.elem||r.element||r[1]||'', k,
      matsText:r.matsText||r.mats||r.jaryo||r[3]||'',
      blank_box:r.blank_box||null, printed_box:r.printed_box||null, raw:r
    };
  }
  return {stage:'', elem:String(r||''), k:null, matsText:'', blank_box:null, printed_box:null, raw:r};
}
function lpIsWriteK(k){return typeof k==='number' || (typeof k==='string' && /^\d+$/.test(k))}
function stageOrder(s){
  const seen=[], groups={};
  (s.rows||[]).forEach(r=>{
    const st=lpRowParts(r).stage||'전개';
    if(!groups[st]){groups[st]=[];seen.push(st)}
    groups[st].push(r);
  });
  ['도입','전개','전개1','전개2','정리'].forEach(st=>{if(groups[st]&&!seen.includes(st))seen.push(st)});
  return {seen:seen.filter(st=>groups[st]), groups};
}
function lpMats(text){
  const out=[], re=/자료\s*(\d+)/g; let m;
  while((m=re.exec(String(text||'')))){const n=+m[1];if(n&&!out.includes(n))out.push(n)}
  return out;
}
function lpCondMap(s){
  const byK={}, general=[];
  (s.conds||[]).forEach(c=>{
    if(Array.isArray(c)&&Array.isArray(c[1])){
      const head=String(c[0]||'').trim();
      if(head && !/^\d+\.?$/.test(head) && !/작성란별 조건$/.test(head) && !/작성란\s*\d+\s*에서는/.test(head)) general.push(head);
      c[1].forEach(item=>{
        const t=String(item||'');
        const m=t.match(/작성란\s*(\d+)/);
        if(m) byK[+m[1]]=t; else general.push(t);
      });
      return;
    }
    const t=Array.isArray(c)?c.map(x=>Array.isArray(x)?x.join(' '):x).join(' '):String(c||'');
    const m=t.match(/작성란\s*(\d+)(?!\s*[~～-])/);
    if(m && /작성란\s*\d+\s*에서는/.test(t)) byK[+m[1]]=t;
    else if(t) general.push(t);
  });
  return {byK, general};
}
function lpPlain(html){
  return String(html||'').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
}
function lpMatWide(body){
  const html=String(body||'');
  if(lpPlain(html).length>180) return true;
  if(/<table[\s>]/i.test(html)){
    if(/width\s*[:=]\s*["']?100%/i.test(html)) return true;
    const first=(html.match(/<tr[\s\S]*?<\/tr>/i)||[''])[0];
    if(((first.match(/<t[dh][\s>]/gi)||[]).length)>=4) return true;
  }
  return false;
}
function lpMatSheet(s){return s&&s.exam_form&&s.exam_form.materials_sheet||null}
function lpCondSheet(s){return s&&s.exam_form&&s.exam_form.condition_sheet||null}
function lpAnsSheet(s){return s&&s.exam_form&&s.exam_form.answer_sheet||null}
function lpKeySheet(s){return s&&s.exam_form&&s.exam_form.answer_key_sheet||null}
function lpNormMat(it, i, place){
  if(!it) return null;
  if(Array.isArray(it)) return {n:i+1, label:'<자료 '+(i+1)+'>', title:it[0]||'', html:it[1]||'', caption:'', footnotes:[], place:place||'grid'};
  return {
    n:+(it.no||i+1),
    label:it.label||('<자료 '+(it.no||i+1)+'>'),
    title:it.title||'',
    html:it.html||it.body||it.text||'',
    caption:it.caption|| (it.source?('자료: '+it.source):''),
    footnotes:Array.isArray(it.footnotes)?it.footnotes:[],
    place:it.placement==='bottom'||place==='bottom'?'bottom':'grid'
  };
}
function lpMatItems(s){
  const ms=lpMatSheet(s);
  if(ms && ((ms.grid_items&&ms.grid_items.length)||(ms.bottom_full_width&&ms.bottom_full_width.length))){
    return [
      ...(ms.grid_items||[]).map((it,i)=>lpNormMat(it,i,'grid')),
      ...(ms.bottom_full_width||[]).map((it,i)=>lpNormMat(it,i,'bottom'))
    ].filter(Boolean);
  }
  return (s.jaryo||[]).map((j,i)=>lpNormMat(j,i, lpMatWide(Array.isArray(j)?j[1]:j)?'bottom':'grid'));
}
function lpMatCount(s){return lpMatItems(s).length}
function lpMatCell(it, span){
  return `<figure class="s2jcell ${span?'s2jspan':''}" data-j="${it.n}">
    <figcaption class="s2jcap">${esc(it.label)}</figcaption>
    ${it.title?`<div class="s2jttl">${esc(it.title)}</div>`:''}
    <div class="s2jbody">${safeHtml(it.html)}</div>
    ${(it.footnotes||[]).map(f=>`<div class="s2jfn">${esc(f)}</div>`).join('')}
    ${it.caption?`<div class="s2jcite">${esc(it.caption)}</div>`:''}
  </figure>`;
}
function lpMatsHTML(s, only){
  const allow=only&&only.length?new Set(only.map(Number)):null;
  const items=lpMatItems(s).filter(it=>!allow||allow.has(it.n));
  if(!items.length) return '<p class="small mut">이 작성 부분에 지정된 자료가 없습니다.</p>';
  const grid=items.filter(it=>it.place!=='bottom');
  const bottom=items.filter(it=>it.place==='bottom');
  const multi=items.length>=2;
  const spanLast=multi && grid.length%2===1;
  return `<div class="s2jsheet ${multi?'s2jmulti':''}">
    ${grid.map((it,idx)=>lpMatCell(it, spanLast && idx===grid.length-1)).join('')}
    ${bottom.map(it=>lpMatCell(it, true)).join('')}
  </div>`;
}
function jaryoSheetHTML(jaryo, only){
  return lpMatsHTML({jaryo:jaryo||[]}, only);
}
function lpUnitObj(s){
  const cs=lpCondSheet(s);
  if(cs&&cs.unit) return cs.unit;
  const ss=s&&s.exam_form&&s.exam_form.silyeon_sheet;
  if(ss&&ss.unit) return ss.unit;
  return s&&s.unit||null;
}
function lpUnitText(s){
  const u=lpUnitObj(s);
  if(!u) return '';
  if(typeof u==='string') return u.trim();
  if(typeof u==='object') return [u.dae,u.jung,u.major,u.minor,u.title,u.name].filter(Boolean).join(' · ');
  return String(u);
}
function lpUnitBox(s){
  const u=lpUnitObj(s);
  if(u&&typeof u==='object'&&(u.dae||u.jung)){
    return `<div class="s2lpunit"><b>${esc(u.label||'<단원명>')}</b>
      ${u.dae?`<div class="s2lpdae">${esc(u.dae)}</div>`:''}
      ${u.jung?`<div>${esc(u.jung)}</div>`:''}
    </div>`;
  }
  const text=lpUnitText(s)|| (s&&s.topic) || '';
  return `<div class="s2lpunit"><b>&lt;단원명&gt;</b><div>${esc(text)}</div></div>`;
}
function lpSessionsHTML(s){
  const cs=lpCondSheet(s);
  const chasi=cs&&cs.chasi;
  let rows=[];
  if(chasi&&Array.isArray(chasi.items)&&chasi.items.length){
    rows=chasi.items.map((it,i)=>({
      label:it.chasi||((it.no||i+1)+'차시'),
      title:it.title||'',
      current:!!it.current
    }));
  }else if(Array.isArray(s&&s.sessions)&&s.sessions.length){
    rows=s.sessions.map((it,i)=>{
      if(it&&typeof it==='object') return {label:it.chasi||((it.no||it.n||i+1)+'차시'), title:it.title||it.name||it.topic||'', current:!!it.current};
      const t=String(it||'');
      const m=t.match(/^(\d+)\s*차시\s*[:.\-]?\s*(.*)$/);
      return {label:m?m[1]+'차시':t, title:m?(m[2]||t):t, current:false};
    });
  }
  if(!rows.length) return '';
  const lab=(chasi&&chasi.label)||'<차시 구성>';
  return `<div class="s2lpsess"><b>${esc(lab)}</b><table class="s2lpsesstab"><thead><tr><th>차시</th><th>학습 내용</th></tr></thead><tbody>
    ${rows.map(r=>`<tr class="${r.current?'cur':''}"><td>${esc(r.label)}</td><td>${esc(r.title)}${r.current?' · 본시':''}</td></tr>`).join('')}
  </tbody></table></div>`;
}
function lpBoxNorm(box){
  if(!box) return null;
  if(typeof box==='string') return {title:'', html:box, blanks:[]};
  if(Array.isArray(box)) return {title:'', html:box.join('\n'), blanks:[]};
  if(typeof box==='object'){
    const blanks=Array.isArray(box.blanks)?box.blanks.map(x=>typeof x==='string'?{l:x}:x):(Array.isArray(box.answers)?box.answers:[]);
    return {
      title:box.title||box.label||'',
      html:box.html||box.body||box.text||box.content||(Array.isArray(box.lines)?box.lines.join('\n'):''),
      blanks
    };
  }
  return null;
}
function lpLooksLikeBox(box){
  if(!box) return false;
  if(typeof box==='string'||Array.isArray(box)) return true;
  if(typeof box!=='object') return false;
  return !!(box.html||box.body||box.text||box.content||box.blanks||box.answers||box.title);
}
function lpBoxLookup(box, k){
  if(!box) return null;
  if(typeof box==='object' && !Array.isArray(box) && (box[k]!=null || box[String(k)]!=null) && !lpLooksLikeBox(box))
    return box[k]||box[String(k)];
  return box;
}
function lpBlankAnswers(s, part){
  const key=lpKeySheet(s);
  if(!key) return null;
  if(key.blank_box && (!key.blank_box.part || +key.blank_box.part===+part)) return key.blank_box.answers||null;
  const hit=(key.parts||[]).find(p=>+p.part===+part);
  return hit&&hit.blank_box_answers||null;
}
function lpStepBox(s, st){
  return lpBoxNorm(st.blank_box||st.printed_box||lpBoxLookup(s.blank_box, st.k)||lpBoxLookup(s.printed_box, st.k));
}
function lpBoxHTML(box, reveal, answers){
  const b=lpBoxNorm(box); if(!b) return '';
  let body=String(b.html||'');
  const blanks=b.blanks||[];
  const ansMap=answers&&typeof answers==='object'&&!Array.isArray(answers)?answers:null;
  if(!reveal){
    blanks.forEach(x=>{
      const ans=x&& (x.a||x.ans||x.answer);
      const lab=x&& (x.l||x.lab||x.blank);
      if(ans && body.includes(String(ans))) body=body.split(String(ans)).join(lab?`( ${lab} )`:'(    )');
    });
  }
  const rendered=String(body).includes('<')?safeHtml(body):md(body);
  const ansList=reveal?(ansMap?Object.keys(ansMap).map(lab=>({l:lab,a:ansMap[lab]})):blanks.filter(x=>x&&(x.a||x.ans||x.answer))):[];
  const ansHTML=ansList.length?`<ul class="s2lpboxans">${ansList.map(x=>{
    const lab=x&& (x.l||x.lab||x.blank)||'';
    const ans=x&& (x.a||x.ans||x.answer)||'';
    return `<li>${lab?`<b>${esc(lab)}</b>: `:''}${esc(ans)}</li>`;
  }).join('')}</ul>`:'';
  return `<div class="s2lpbox"><div class="s2lpboxh">${esc(b.title||'<응시자 작성 부분>')}</div><div class="s2lpboxb">${rendered}${ansHTML}</div></div>`;
}
function lpCtxOpen(state){
  if(state && state.ctxOpen!=null) return !!state.ctxOpen;
  if(typeof window==='undefined') return false;
  return window.innerWidth>=760 && window.innerWidth<1024;
}
function lpFixedRows(s){
  const extra=Array.isArray(s.fixed_rows)?s.fixed_rows:[];
  return extra.map(r=>lpRowParts(r));
}
function lpSteps(s){
  const sheet=lpAnsSheet(s);
  if(sheet&&Array.isArray(sheet.rows)&&sheet.rows.some(r=>r&&r.kind==='examinee')){
    return sheet.rows.filter(r=>r&&r.kind==='examinee').map(r=>{
      const k=+r.part;
      const cond=(r.conditions||[]).join(' ');
      const mats=[...new Set([...lpMats(cond), ...lpMats(r.materials)])].sort((a,b)=>a-b);
      return {k, stage:r.stage||'전개', elem:r.element||'', mats, matsText:r.materials||'', cond, lines:r.lines||6, blank_box:r.blank_box||null, min:r.suggested_time_min||5, label:r.label||''};
    });
  }
  const {byK}=lpCondMap(s);
  const raw=(s.rows||[]).map(lpRowParts).filter(r=>lpIsWriteK(r.k)).map(r=>{
    const k=+r.k, cond=byK[k]||'';
    const mats=[...new Set([...lpMats(cond), ...lpMats(r.matsText)])].sort((a,b)=>a-b);
    return {k, stage:r.stage||'전개', elem:r.elem||'', mats, matsText:r.matsText||'', cond, lines:(s.wlines&&s.wlines[String(k)])||6, blank_box:r.blank_box, printed_box:r.printed_box};
  });
  const total=+s.time||45, intro=5, close=5;
  const nDev=raw.filter(x=>/전개/.test(x.stage)).length||1;
  const each=Math.max(5, Math.round((total-intro-close)/nDev));
  return raw.map(st=>{
    let min=each;
    if(st.stage==='도입') min=5;
    else if(st.stage==='정리') min=5;
    return {...st, min};
  });
}
function lpGeneralConds(s){
  const cs=lpCondSheet(s);
  if(cs&&cs.conditions&&Array.isArray(cs.conditions.common)&&cs.conditions.common.length) return cs.conditions.common;
  return lpCondMap(s).general;
}
function lpStepLabel(st){
  if(st.stage==='도입') return /동기/.test(st.elem)?`${st.k}. 도입(동기유발)`:`${st.k}. 도입`;
  if(st.stage==='정리') return `${st.k}. 정리/활동`;
  return `${st.k}. ${st.stage}`;
}
function lpStdText(s){
  const cs=lpCondSheet(s);
  if(cs&&cs.standard) return [cs.standard.code, cs.standard.text].filter(Boolean).join(' ');
  const st=((DATA.guide&&DATA.guide.standards)||[]).find(x=>x.code===s.code);
  if(st) return String(st.std||st.title||st.code||'').trim();
  return s.code||'';
}
function lpBlank(){return {act:'', note:''}}
function lpLoad(s){
  const raw=lsGet(KEY.lp(s.no), {});
  const steps=lpSteps(s);
  const state={steps:{}, cur:1, view:'step', tmode:'exam', showAllJ:false, ctxOpen:null};
  const src=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{};
  if(src.view==='all'||src.view==='step') state.view=src.view;
  if(src.tmode==='fast'||src.tmode==='exam'||src.tmode==='free'||src.tmode==='step') state.tmode=src.tmode;
  if(src.cur==='review') state.cur='review';
  else if(+src.cur>=1) state.cur=+src.cur;
  const bag=src.steps&&typeof src.steps==='object'?src.steps:null;
  const used={};
  steps.forEach(st=>{
    const hit=bag?(bag[st.k]||bag[String(st.k)]):null;
    if(hit&&typeof hit==='object'){
      state.steps[st.k]={act:String(hit.act||hit.text||''), note:String(hit.note||hit.notes||'')};
    }else if(typeof hit==='string'){
      state.steps[st.k]={act:hit, note:''};
    }else{
      const old=typeof src[st.stage]==='string'?src[st.stage]:'';
      if(old && !used[st.stage]){state.steps[st.k]={act:old, note:''}; used[st.stage]=1}
      else state.steps[st.k]=lpBlank();
    }
  });
  if(state.cur!=='review'){
    const n=steps.length||1;
    if(!(state.cur>=1 && state.cur<=n)) state.cur=1;
  }
  return state;
}
function lpPayload(s, state){
  const list=lpSteps(s);
  const steps=list.map(st=>{
    const v=state.steps[st.k]||lpBlank();
    return {k:st.k, stage:st.stage||'', elem:st.elem||'', text:v.act||'', notes:v.note||''};
  });
  const rawText=list.map(st=>{
    const v=state.steps[st.k]||lpBlank();
    return `[작성 부분 ${st.k} · ${st.stage} · ${st.elem}]\n${v.act||''}${v.note?'\n자료 및 유의점: '+v.note:''}`;
  }).join('\n\n');
  const cs=lpCondSheet(s);
  return {mockNo:s.no, topic:(cs&&cs.topic)||s.topic||'', unit:lpUnitText(s)||'', steps, rawText};
}
function lpPayloadFromStore(mockNo, raw){
  const s=DATA&&DATA.lesson_demo_mocks?DATA.lesson_demo_mocks.find(x=>x.no===+mockNo):null;
  if(s){
    const state=lpLoad(s);
    return lpPayload(s, state);
  }
  raw=raw&&typeof raw==='object'?raw:{};
  const bag=raw.steps&&typeof raw.steps==='object'?raw.steps:{};
  const steps=Object.keys(bag).map(k=>+k).filter(k=>k>=1).sort((a,b)=>a-b).map(k=>{
    const v=bag[k]||bag[String(k)]||{};
    const text=typeof v==='string'?v:String((v&&(v.act||v.text))||'');
    const notes=v&&typeof v==='object'?String(v.note||v.notes||''):'';
    return {k, stage:v&&v.stage||'', elem:v&&v.elem||'', text, notes};
  });
  const rawText=steps.map(st=>{
    const chunk=[st.text, st.notes?('자료 및 유의점: '+st.notes):''].filter(Boolean).join('\n');
    return chunk?`[작성 부분 ${st.k}${st.stage?' · '+st.stage:''}${st.elem?' · '+st.elem:''}]\n${chunk}`:'';
  }).filter(Boolean).join('\n\n');
  return {mockNo:+mockNo||0, topic:raw.topic||'', unit:raw.unit||'', steps, rawText};
}
window.gvS2pLpPayloadFromStore=lpPayloadFromStore;
let lpSyncTimer=null, lpSyncJob=null, lpSyncState='idle', lpLivePersist=null, lpVisBound=false;
function lpBindVis(){
  if(lpVisBound) return;
  lpVisBound=true;
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden) return;
    try{if(typeof lpLivePersist==='function') lpLivePersist()}catch(e){}
    try{lpFlushSync()}catch(e){}
  });
}
function lpSyncBadgeText(){
  if(!lpLoggedIn()) return '로그인하면 자정 자동 첨삭 연동';
  if(lpSyncState==='saving') return '☁️ 저장 중…';
  return '☁️ 자정 첨삭 자동 저장됨';
}
function lpSyncPaint(){
  const el=document.getElementById('s2lpsync');
  if(!el) return;
  el.textContent=lpSyncBadgeText();
  el.classList.toggle('need', !lpLoggedIn());
  el.onclick=()=>{if(!lpLoggedIn()) lpOpenLogin()};
}
function lpQueueSync(s, state, flush){
  lpSyncJob={s, state};
  clearTimeout(lpSyncTimer);
  if(flush){lpFlushSync();return}
  lpSyncTimer=setTimeout(lpFlushSync, 3000);
}
async function lpFlushSync(){
  clearTimeout(lpSyncTimer); lpSyncTimer=null;
  const job=lpSyncJob; if(!job) return;
  lpSyncJob=null;
  const payload=lpPayload(job.s, job.state);
  const empty=!(payload.steps||[]).some(st=>String(st.text||'').trim()||String(st.notes||'').trim());
  if(empty){lpSyncState='idle';lpSyncPaint();return}
  if(!lpLoggedIn()){lpSyncState='needlogin';lpSyncPaint();return}
  lpSyncState='saving'; lpSyncPaint();
  try{
    if(typeof window.gvPushS2pLp==='function') await window.gvPushS2pLp(job.s.no, payload);
    lpSyncState='ok';
  }catch(e){lpSyncState='ok'}
  lpSyncPaint();
}
function lpSave(s, state){
  const steps=lpSteps(s);
  const out={steps:{}, cur:state.cur, view:state.view, tmode:state.tmode};
  const byStage={};
  steps.forEach(st=>{
    const v=state.steps[st.k]||lpBlank();
    out.steps[st.k]={act:v.act||'', note:v.note||'', stage:st.stage||'', elem:st.elem||''};
    const chunk=[v.act, v.note?('자료 및 유의점: '+v.note):''].filter(Boolean).join('\n');
    if(chunk) byStage[st.stage]=(byStage[st.stage]?byStage[st.stage]+'\n\n':'')+chunk;
  });
  Object.assign(out, byStage);
  const cs=lpCondSheet(s);
  out.topic=(cs&&cs.topic)||s.topic||'';
  out.unit=lpUnitText(s)||'';
  out.day=kstToday();
  out.updatedAt=Date.now();
  lsSet(KEY.lp(s.no), out);
  ldInvalidateWriting(s);
  lpQueueSync(s, state, false);
}
function lpHasDraft(state, k){
  const v=state.steps[k]||{};
  return !!(String(v.act||'').trim()||String(v.note||'').trim());
}
function lpCtxHTML(s, openNow){
  const cs=lpCondSheet(s);
  const env=cs&&cs.environment;
  const std=lpStdText(s);
  const unit=lpUnitText(s);
  const topic=(cs&&cs.topic)||s.topic;
  const goals=(cs&&cs.goals)||s.goals||[];
  const state=(env&&env.student_state)||s.state||[];
  const sum=`${s.grade} · ${s.n}명 · ${s.time}분 · ${unit||topic}`;
  const meta=env&&env.items
    ? `<dl class="s2meta">${env.items.map(it=>`<div><dt>${esc(it.label)}</dt><dd>${esc(it.value)}</dd></div>`).join('')}</dl>`
    : `<dl class="s2meta">
        <div><dt>학년</dt><dd>${esc(s.grade)}</dd></div>
        <div><dt>학생 수</dt><dd>${esc(s.n)}명</dd></div>
        <div><dt>모둠</dt><dd>${esc(s.groups)}</dd></div>
        <div><dt>수업 시간</dt><dd>${esc(s.time)}분</dd></div>
        <div><dt>수업 모형</dt><dd>${esc(s.model)}</dd></div>
        <div><dt>평가 방법</dt><dd>${esc(s.eval)}</dd></div>
        <div><dt>기자재</dt><dd>${esc(s.tools)}</dd></div>
      </dl>`;
  return `<details class="s2lpctx" ${openNow?'open':''}>
    <summary><span class="s2lpctxk">&lt;교수·학습 환경&gt; · 단원</span><span class="s2lpsum">${esc(sum)}</span></summary>
    <div class="s2lpctxb">
      ${meta}
      <p><b>학생 실태</b></p><ul>${state.map(g=>`<li>${esc(g)}</li>`).join('')}</ul>
      <div class="s2lpunitrow">${lpUnitBox(s)}${lpSessionsHTML(s)}</div>
      ${topic?`<p><b>주제</b> ${esc(topic)}</p>`:''}
      ${std?`<p><b>&lt;성취기준&gt;</b> ${esc(std)}</p>`:''}
      <p><b>&lt;학습 목표&gt;</b></p><ol>${goals.map(g=>`<li>${esc(g)}</li>`).join('')}</ol>
    </div>
  </details>`;
}
function lpWriteHTML(st, val, boxHTML){
  const v=val||lpBlank();
  return `<div class="s2lpwrite" data-k="${st.k}">
    <div class="s2lpbadge">${esc(st.stage)} · ${esc(st.elem)} · ${st.min}분</div>
    ${boxHTML||''}
    <div class="s2lpcols">
      <div>
        <label class="s2lab">교수·학습 활동</label>
        <textarea class="s2ta s2lpact" data-k="${st.k}" style="min-height:${Math.max(220, st.lines*28)}px" placeholder="교사와 학생의 활동을 내용+행동으로 씁니다.">${esc(v.act||'')}</textarea>
      </div>
      <div>
        <label class="s2lab">자료 및 유의점</label>
        <textarea class="s2ta s2lpnote" data-k="${st.k}" placeholder="자료, 발문 유의점, 순회 지도">${esc(v.note||'')}</textarea>
      </div>
    </div>
  </div>`;
}
function lpStepBody(s, state, st, steps){
  const general=lpGeneralConds(s);
  const nJ=lpMatCount(s);
  const showAll=!!state.showAllJ;
  const mats=showAll?null:st.mats;
  const jhtml=showAll?lpMatsHTML(s): (st.mats.length?lpMatsHTML(s, st.mats):'<p class="small mut">이 작성 부분에 지정된 자료가 없습니다.</p>');
  const box=lpStepBox(s, st);
  const left=`${lpCtxHTML(s, lpCtxOpen(state))}
    <div class="s2lpcond">
      <div class="s2lpbadge">${esc(st.label||('작성 부분 '+st.k))}</div>
      <p class="s2lpkicker">&lt;지도안 작성 조건&gt;</p>
      <p>${md(st.cond||'이 작성 부분의 조건을 확인하고 교수·학습 활동을 씁니다.')}</p>
      ${general.length?`<details class="s2lpgen"><summary>공통 조건</summary><ul>${general.map(x=>`<li>${md(x)}</li>`).join('')}</ul></details>`:''}
    </div>
    <div class="s2lpjhead">
      <b>&lt;자료&gt;</b>
      ${nJ?`<button type="button" class="sbtn" id="s2lpjall">${showAll?'이 부분 자료만 보기':`전체 자료 보기 (${nJ}개)`}</button>`:''}
    </div>
    <div class="s2lpjbox" data-mats="${esc((mats||[]).join(','))}">${jhtml}</div>`;
  const right=`${lpWriteHTML(st, state.steps[st.k], box?lpBoxHTML(box, false):'')}
    <div class="s2lpnav">
      <button type="button" class="sbtn" id="s2lpprev" ${st.k<=1?'disabled':''}>← 이전 부분</button>
      ${st.k<steps.length
        ?`<button type="button" class="sbtn pri" id="s2lpnext">다음 부분 (${st.k+1}/${steps.length}) →</button>`
        :`<button type="button" class="sbtn pri" id="s2lpnext">작성 완료 · 전체 검토 →</button>`}
    </div>`;
  return `<div class="s2lpsplit"><div class="s2lpleft">${left}</div><div class="s2lpright">${right}</div></div>`;
}
function lpAllBody(s, state, steps){
  const common=lpBoxNorm(lpLooksLikeBox(s.blank_box)?s.blank_box:null)||lpBoxNorm(lpLooksLikeBox(s.printed_box)?s.printed_box:null);
  return `${lpCtxHTML(s, true)}
    <div class="s2lpcond"><b>작성 조건</b>${condsHTML(s.conds)}</div>
    ${common?lpBoxHTML(common, false):''}
    <div class="s2lpjhead"><b>자료지</b></div>
    <div class="s2lpjbox">${lpMatsHTML(s)}</div>
    ${steps.map(st=>lpWriteHTML(st, state.steps[st.k], lpStepBox(s,st)?lpBoxHTML(lpStepBox(s,st), false):'')).join('')}
    <div class="s2lpnav"><button type="button" class="sbtn pri" id="s2lprevall">작성 완료 · 전체 검토 →</button></div>`;
}
function lpStepTimer(tmode){return tmode==='fast'||tmode==='step'}
function lpPhases(steps, tmode){
  if(tmode==='fast') return steps.map(st=>({name:lpStepLabel(st), sec:300}));
  if(tmode==='step') return steps.map(st=>({name:lpStepLabel(st), sec:900}));
  return [{name:'지도안 작성', sec:3600}];
}
function lpMountTimer(box, s, state, steps){
  timerMount(box, lpPhases(steps, state.tmode));
  if(state.tmode==='free'){TM.free=true;TM.run=false;timerDraw()}
  else if(lpStepTimer(state.tmode) && state.cur!=='review'){
    const i=Math.max(0, Math.min(steps.length-1, (+state.cur||1)-1));
    timerJump(i);
  }
}
function lpRun(no){
  const s=DATA.lesson_demo_mocks.find(x=>x.no===no);if(!s)return lpMenu();
  const steps=lpSteps(s);
  const state=lpLoad(s);
  if(state.cur==='review') return lpReview(s);
  const o=open(`<div class="s2lphead">
    <button type="button" class="sbtn s2back">← 지도안 목록</button>
    <div class="s2stage">${s.no}회 · 지도안 작성</div>
    <button type="button" class="s2lpsync" id="s2lpsync"></button>
    <div class="s2lptools">
      <div class="seg s2lpview">
        <button type="button" data-view="step" class="${state.view==='step'?'on':''}">단계별 풀기</button>
        <button type="button" data-view="all" class="${state.view==='all'?'on':''}">전체 한 화면</button>
      </div>
      <div class="s2lppreset">
        <button type="button" class="sbtn ${state.tmode==='exam'?'pri':''}" data-tm="exam">60분 실전</button>
        <button type="button" class="sbtn ${state.tmode==='step'?'pri':''}" data-tm="step">단계당 15분</button>
        <button type="button" class="sbtn ${state.tmode==='fast'?'pri':''}" data-tm="fast">빠른 연습(5분/단계)</button>
        <button type="button" class="sbtn ${state.tmode==='free'?'pri':''}" data-tm="free">타이머 끄기</button>
      </div>
    </div>
    <div class="s2tm"></div>
    <div class="s2lpsteps" id="s2lpsteps"></div>
    </div>
    <div id="s2lpbody"></div>`, lpMenu);
  lpWide(true);
  const persistFields=()=>{
    o.querySelectorAll('textarea.s2lpact').forEach(t=>{
      const k=+t.dataset.k; state.steps[k]=state.steps[k]||lpBlank(); state.steps[k].act=t.value;
    });
    o.querySelectorAll('textarea.s2lpnote').forEach(t=>{
      const k=+t.dataset.k; state.steps[k]=state.steps[k]||lpBlank(); state.steps[k].note=t.value;
    });
    const ctx=o.querySelector('.s2lpctx'); if(ctx) state.ctxOpen=ctx.open;
    lpSave(s, state);
  };
  const drawSteps=()=>{
    const bar=o.querySelector('#s2lpsteps');
    bar.innerHTML=steps.map(st=>{
      const on=state.view==='step' && +state.cur===st.k;
      const ck=lpHasDraft(state, st.k)?'✓ ':'';
      return `<button type="button" class="sbtn ${on?'pri':''}" data-go="${st.k}">${ck}${esc(lpStepLabel(st))}</button>`;
    }).join('')+`<button type="button" class="sbtn" data-go="review">전체 검토</button>`
      +`<button type="button" class="sbtn pri" id="s2godemo">내 지도안 보며 실연 구상하기 →</button>`;
    bar.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>{
      persistFields();
      if(b.dataset.go==='review'){state.cur='review';lpSave(s,state);lpFlushSync();lpReview(s);return}
      state.cur=+b.dataset.go; state.view='step'; lpSave(s,state); draw();
      if(lpStepTimer(state.tmode)) timerJump(state.cur-1);
    });
    const goDemo=bar.querySelector('#s2godemo');
    if(goDemo) goDemo.onclick=()=>{persistFields();lpFlushSync();demoRun(s.no)};
  };
  const bindBody=()=>{
    o.querySelectorAll('textarea.s2lpact, textarea.s2lpnote').forEach(t=>t.oninput=()=>{persistFields();drawSteps()});
    const ctx=o.querySelector('.s2lpctx');
    if(ctx) ctx.ontoggle=()=>{state.ctxOpen=ctx.open;lpSave(s,state)};
    const all=o.querySelector('#s2lpjall');
    if(all) all.onclick=()=>{persistFields();state.showAllJ=!state.showAllJ;draw()};
    const prev=o.querySelector('#s2lpprev');
    if(prev) prev.onclick=()=>{persistFields();state.cur=Math.max(1,(+state.cur||1)-1);lpSave(s,state);draw();if(lpStepTimer(state.tmode))timerJump(state.cur-1)};
    const next=o.querySelector('#s2lpnext');
    if(next) next.onclick=()=>{
      persistFields();
      if((+state.cur||1)>=steps.length){state.cur='review';lpSave(s,state);lpFlushSync();lpReview(s);return}
      state.cur=(+state.cur||1)+1; lpSave(s,state); lpFlushSync(); draw();
      if(lpStepTimer(state.tmode)) timerJump(state.cur-1);
    };
    const rev=o.querySelector('#s2lprevall');
    if(rev) rev.onclick=()=>{persistFields();state.cur='review';lpSave(s,state);lpFlushSync();lpReview(s)};
  };
  const draw=()=>{
    persistFields();
    o.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('on', b.dataset.view===state.view));
    o.querySelectorAll('[data-tm]').forEach(b=>b.classList.toggle('pri', b.dataset.tm===state.tmode));
    drawSteps();
    const body=o.querySelector('#s2lpbody');
    if(state.view==='all') body.innerHTML=lpAllBody(s, state, steps);
    else{
      const st=steps.find(x=>x.k===+state.cur)||steps[0];
      state.cur=st.k;
      body.innerHTML=lpStepBody(s, state, st, steps);
    }
    bindBody();
  };
  o.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{persistFields();state.view=b.dataset.view;lpSave(s,state);draw()});
  o.querySelectorAll('[data-tm]').forEach(b=>b.onclick=()=>{
    persistFields();state.tmode=b.dataset.tm;lpSave(s,state);
    lpMountTimer(o.querySelector('.s2tm'), s, state, steps);
    o.querySelectorAll('[data-tm]').forEach(x=>x.classList.toggle('pri', x.dataset.tm===state.tmode));
  });
  lpMountTimer(o.querySelector('.s2tm'), s, state, steps);
  lpLivePersist=persistFields;
  lpBindVis();
  lpSyncPaint();
  draw();
}
function lpKeyPart(s, part){
  const key=lpKeySheet(s);
  return key&&Array.isArray(key.parts)?key.parts.find(p=>+p.part===+part):null;
}
function lpMineTable(s, state){
  const steps=lpSteps(s);
  const byK={}; steps.forEach(st=>byK[st.k]=st);
  const sheet=lpAnsSheet(s);
  if(sheet&&Array.isArray(sheet.rows)&&sheet.rows.length){
    const rows=sheet.rows.map(r=>{
      if(r.kind==='fixed'){
        const printed=(r.printed||[]).map(x=>`<p>${esc(x)}</p>`).join('')||'<p class="mut">인쇄된 안내</p>';
        return `<tr class="s2lpfixed">
          <td>${esc(r.stage||'')}${r.suggested_time_min?`<div class="small mut">${r.suggested_time_min}분</div>`:''}</td>
          <td>${esc(r.element||'')}</td>
          <td>${printed}</td>
        </tr>`;
      }
      const k=+r.part;
      const st=byK[k]||{k, stage:r.stage, elem:r.element, min:r.suggested_time_min||''};
      const v=state.steps[k]||lpBlank();
      const box=lpStepBox(s, Object.assign({}, st, {blank_box:r.blank_box}));
      const mine=`${box?lpBoxHTML(box, false):''}<div><b>교수·학습 활동</b><p>${md(v.act||'(비어 있음)')}</p></div>
        <div><b>자료 및 유의점</b><p>${md(v.note||'(비어 있음)')}</p></div>`;
      return `<tr>
        <td>${esc(r.stage||st.stage||'')}<div class="small mut">${st.min?st.min+'분':''}</div></td>
        <td>${esc(r.element||st.elem||'')}<div class="small mut">${esc(r.label||('작성 부분 '+k))}</div></td>
        <td>${mine}</td>
      </tr>`;
    }).join('');
    return `<div class="s2jwrap"><table class="s2lptable">
      <thead><tr><th>단계</th><th>학습 요소</th><th>내 작성 내용</th></tr></thead>
      <tbody>${rows}</tbody>
    </table></div>`;
  }
  const seenFixed=new Set();
  const rowHTML=r=>{
    const p=lpRowParts(r);
    const stage=p.stage||'', elem=p.elem||'';
    if(lpIsWriteK(p.k)){
      const k=+p.k;
      const st=byK[k]||{k, stage, elem, min:''};
      const v=state.steps[k]||lpBlank();
      const box=lpStepBox(s, Object.assign({}, st, p));
      const mine=`${box?lpBoxHTML(box, false):''}<div><b>교수·학습 활동</b><p>${md(v.act||'(비어 있음)')}</p></div>
        <div><b>자료 및 유의점</b><p>${md(v.note||'(비어 있음)')}</p></div>`;
      return `<tr>
        <td>${esc(stage)}<div class="small mut">${st.min?st.min+'분':''}</div></td>
        <td>${esc(elem)}<div class="small mut">작성 부분 ${k}</div></td>
        <td>${mine}</td>
      </tr>`;
    }
    const printed=typeof p.k==='string'?p.k:(p.matsText||'');
    seenFixed.add(stage+'|'+elem+'|'+printed);
    const box=lpBoxNorm(p.blank_box||p.printed_box);
    return `<tr class="s2lpfixed">
      <td>${esc(stage)}</td>
      <td>${esc(elem)}</td>
      <td class="mut">${box?lpBoxHTML(box, false):esc(printed)}</td>
    </tr>`;
  };
  const rows=(s.rows||[]).map(rowHTML).join('')+lpFixedRows(s).filter(p=>{
    const printed=typeof p.k==='string'?p.k:(p.matsText||p.elem||'');
    return !seenFixed.has((p.stage||'')+'|'+(p.elem||'')+'|'+printed);
  }).map(p=>rowHTML(p.raw||p)).join('');
  const common=lpBoxNorm(lpLooksLikeBox(s.blank_box)?s.blank_box:null)||lpBoxNorm(lpLooksLikeBox(s.printed_box)?s.printed_box:null);
  return `${common?lpBoxHTML(common, false):''}<div class="s2jwrap"><table class="s2lptable">
    <thead><tr><th>단계</th><th>학습 요소</th><th>내 작성 내용</th></tr></thead>
    <tbody>${rows}</tbody>
  </table></div>`;
}
function lpReview(s){
  if(!s) return lpMenu();
  if(!LDGRADER){
    loadLessonGrader().then(()=>lpReview(s)).catch(()=>{
      toast('채점 도구를 불러오지 못했습니다. 모범답안은 볼 수 있습니다.');
      LDGRADER={getCheckItems:()=>[], gradeSelf:()=>{throw new Error('no grader')}};
      lpReview(s);
    });
    return;
  }
  const state=lpLoad(s);
  state.cur='review'; lpSave(s, state); lpFlushSync();
  const full=lpSteps(s).map(st=>{
    const v=state.steps[st.k]||lpBlank();
    return `[작성 부분 ${st.k} · ${st.stage} · ${st.elem}]\n${v.act||''}${v.note?'\n자료 및 유의점: '+v.note:''}`;
  }).join('\n\n');
  const mine=`<h3>지도안 전체</h3>
    ${lpMineTable(s, state)}
    ${noteBtn('내 지도안 · '+s.no+'회', full)}`;
  const o=open(`<button type="button" class="sbtn s2back">← 지도안 목록</button>
    <div class="s2stage">전체 검토 · 연습 채점</div>
    ${lpCtxHTML(s, window.innerWidth>=760)}
    ${ldReviewShell('lp', s, mine)}
    <div class="s2tmbtns"><button type="button" class="sbtn" id="s2edit">다시 쓰기</button><button type="button" class="sbtn pri" id="s2godemo">내 지도안 보며 실연 구상하기 →</button><button type="button" class="sbtn" id="s2list">목록</button></div>`, lpMenu);
  lpWide(true);
  scoreBind(o,'lp',s.no,s.points);bindNotes(o);
  ldBindReviewTabs(o);
  ldBindGrade(o, 'lp', s, ()=>lpReview(s));
  o.querySelector('#s2edit').onclick=()=>{
    const st=lpLoad(s); st.cur=1; lpSave(s, st); lpRun(s.no);
  };
  o.querySelector('#s2godemo').onclick=()=>{lpFlushSync();demoRun(s.no)};
  o.querySelector('#s2list').onclick=()=>lpMenu();
}

/* ---- interview flashcards ---- */
let CARDS=null, cardP=null;
function loadCards(){
  if(CARDS) return Promise.resolve(CARDS);
  if(cardP) return cardP;
  cardP=fetch('data_2cha_flashcards.json'+(VER?'?v='+VER:''),{cache:'no-cache'}).then(r=>{
    if(!r.ok) throw new Error('cards');
    return r.json();
  }).then(d=>{CARDS=Array.isArray(d)?d:[];return CARDS}).catch(err=>{cardP=null;throw err});
  return cardP;
}
const FC={view:'tree', cat:'전체', group:'전체', filt:'전체', q:'', i:0, flip:false, hint:false, peek:{}, openCat:{}, openGrp:{}};
const FC_SESS='gv_s2p_fc_sess';
const FC_OLD97=['iv-card-001','iv-card-002','iv-card-003','iv-card-004','iv-card-005','iv-card-006','iv-card-013','iv-card-088','iv-card-010','iv-card-011','iv-card-012','iv-card-014','iv-card-015','iv-card-016','iv-card-017','iv-card-018','iv-card-007','iv-card-089','iv-card-090','iv-card-008','iv-card-009','iv-card-029','iv-card-030','iv-card-019','iv-card-020','iv-card-091','iv-card-021','iv-card-022','iv-card-023','iv-card-024','iv-card-026','iv-card-027','iv-card-028','iv-card-031','iv-card-040','iv-card-041','iv-card-042','iv-card-043','iv-card-039','iv-card-034','iv-card-035','iv-card-036','iv-card-037','iv-card-038','iv-card-044','iv-card-045','iv-card-046','iv-card-047','iv-card-050','iv-card-032','iv-card-033','iv-card-048','iv-card-092','iv-card-049','iv-card-059','iv-card-058','iv-card-025','iv-card-061','iv-card-093','iv-card-094','iv-card-060','iv-card-062','iv-card-051','iv-card-053','iv-card-054','iv-card-055','iv-card-095','iv-card-056','iv-card-057','iv-card-052','iv-card-096','iv-card-063','iv-card-064','iv-card-069','iv-card-097','iv-card-070','iv-card-071','iv-card-065','iv-card-066','iv-card-067','iv-card-068','iv-card-072','iv-card-073','iv-card-086','iv-card-074','iv-card-075','iv-card-076','iv-card-077','iv-card-078','iv-card-079','iv-card-080','iv-card-081','iv-card-082','iv-card-083','iv-card-084','iv-card-085','iv-card-087'];
function fcState(){return lsGet('gv_s2p_fc',{})}
function fcSave(id,v){const s=fcState(); if(v) s[id]=v; else delete s[id]; lsSet('gv_s2p_fc',s)}
function fcStatus(id){const v=fcState()[id]||''; return v==='focus'?'miss':v}
function fcMastered(id){return fcStatus(id)==='done'}
function fcPriClass(p){return p==='필수'?'ok':p==='핵심'?'warn':'mut'}
function fcSessSave(){
  const L=fcPool();
  const c=L[FC.i]||null;
  lsSet(FC_SESS,{view:FC.view,cat:FC.cat,group:FC.group,filt:FC.filt,q:FC.q,i:FC.i,id:c?c.id:null,n:(CARDS||[]).length,flip:!!FC.flip,hint:!!FC.hint});
}
function fcSessMatch(c,s){
  if(s.group && s.group!=='전체' && c.group!==s.group) return false;
  if(s.cat && s.cat!=='전체' && c.category!==s.cat) return false;
  if(s.filt==='필수만' && c.priority!=='필수') return false;
  if(s.filt==='미암기만' && fcMastered(c.id)) return false;
  if(s.q){
    const blob=[c.term,c.front_question,c.front_hint,c.back_one_liner,(c.back_bullets||[]).join(' '),(c.back_keywords||[]).join(' '),c.category,c.group].join(' ').toLowerCase();
    if(!blob.includes(String(s.q).toLowerCase())) return false;
  }
  return true;
}
function fcPlaceId(id){
  if(!id) return false;
  let L=fcPool();
  let idx=L.findIndex(x=>x.id===id);
  if(idx<0){
    const card=(CARDS||[]).find(c=>c.id===id);
    if(!card) return false;
    if(FC.cat!=='전체' && card.category) FC.cat=card.category;
    if(FC.group!=='전체' && card.group) FC.group=card.group;
    FC.filt='전체'; FC.q='';
    L=fcPool();
    idx=L.findIndex(x=>x.id===id);
  }
  if(idx<0) return false;
  FC.i=idx;
  return true;
}
function fcSessRestore(){
  const raw=lsGet(FC_SESS,null);
  const s=(raw&&typeof raw==='object')?raw:(Number.isInteger(raw)?{i:raw,n:97}:null);
  if(!s) return;
  if(s.view==='tree'||s.view==='cards') FC.view=s.view;
  if(typeof s.cat==='string' && s.cat) FC.cat=s.cat;
  if(typeof s.group==='string' && s.group) FC.group=s.group;
  if(typeof s.filt==='string' && s.filt) FC.filt=s.filt;
  if(typeof s.q==='string') FC.q=s.q;
  FC.flip=!!s.flip; FC.hint=!!s.hint;
  if(s.id && fcPlaceId(s.id)) return;
  const i=Number.isInteger(s.i)?s.i:parseInt(s.i,10);
  if(!Number.isInteger(i) || i<0){FC.i=0;return}
  const legacy=!s.id && (s.n==null || s.n===97 || s.n==='97');
  if(legacy){
    const byId={};
    (CARDS||[]).forEach(c=>{byId[c.id]=c});
    const oldPool=FC_OLD97.map(id=>byId[id]).filter(c=>c && fcSessMatch(c,s));
    const oldCard=oldPool[i] || ((s.cat==null||s.cat==='전체') && (s.group==null||s.group==='전체') && (s.filt==null||s.filt==='전체') && !s.q ? byId[FC_OLD97[i]] : null);
    if(oldCard && fcPlaceId(oldCard.id)) return;
  }
  const L=fcPool();
  FC.i=L.length?Math.max(0,Math.min(i,L.length-1)):0;
}
function fcOpen(){
  loadCards().then(()=>{fcSessRestore();fcView()}).catch(()=>open('<button type="button" class="sbtn s2back">← 2차 메뉴</button><h2>면접 필수 암기카드</h2><p>카드를 불러오지 못했습니다.</p>', home));
}
function fcCats(){
  const seen=[];
  (CARDS||[]).forEach(c=>{if(c.category && !seen.includes(c.category)) seen.push(c.category)});
  return seen;
}
function fcGroups(cat){
  const seen=[];
  (CARDS||[]).forEach(c=>{
    if(cat && cat!=='전체' && c.category!==cat) return;
    if(c.group && !seen.includes(c.group)) seen.push(c.group);
  });
  return seen;
}
function fcMatch(c, opt){
  const o=opt||{};
  if(!o.ignoreGroup && FC.group!=='전체' && c.group!==FC.group) return false;
  if(FC.cat!=='전체' && c.category!==FC.cat) return false;
  if(FC.filt==='필수만' && c.priority!=='필수') return false;
  if(FC.filt==='미암기만' && fcMastered(c.id)) return false;
  if(FC.q){
    const blob=[c.term,c.front_question,c.front_hint,c.back_one_liner,(c.back_bullets||[]).join(' '),(c.back_keywords||[]).join(' '),c.category,c.group].join(' ').toLowerCase();
    if(!blob.includes(FC.q)) return false;
  }
  return true;
}
function fcPool(){return (CARDS||[]).filter(c=>fcMatch(c))}
function fcTreePool(){return (CARDS||[]).filter(c=>fcMatch(c,{ignoreGroup:true}))}
function fcEnsureOpen(){
  fcCats().forEach(cat=>{if(FC.openCat[cat]==null) FC.openCat[cat]=true});
}
function fcJumpTo(card){
  if(!card) return;
  FC.view='cards';
  FC.cat=card.category||'전체';
  FC.group=card.group||'전체';
  FC.flip=false; FC.hint=false;
  let L=fcPool();
  let idx=L.findIndex(x=>x.id===card.id);
  if(idx<0){FC.filt='전체'; L=fcPool(); idx=L.findIndex(x=>x.id===card.id)}
  FC.i=Math.max(0, idx);
  fcView();
}
function fcStudyGroup(cat, group){
  FC.view='cards';
  FC.cat=cat||'전체';
  FC.group=group||'전체';
  FC.i=0; FC.flip=false; FC.hint=false;
  fcView();
}
function fcView(){
  fcEnsureOpen();
  const total=(CARDS||[]).length||118;
  const doneN=(CARDS||[]).filter(c=>fcMastered(c.id)).length;
  const cats=['전체',...fcCats()];
  const groups=fcGroups(FC.cat);
  const o=open(`<button type="button" class="sbtn s2back">← 2차 메뉴</button>
    <h2>면접 필수 암기카드</h2>
    <div class="s2fcprog"><div class="bar"><i style="width:${total?Math.round(doneN/total*100):0}%"></i></div><span>암기 완료 ${doneN} / ${total}</span></div>
    <div class="s2fcviews" id="s2fcviews">
      <button type="button" class="sbtn ${FC.view==='tree'?'pri':''}" data-view="tree">구조 목차</button>
      <button type="button" class="sbtn ${FC.view==='cards'?'pri':''}" data-view="cards">카드 암기</button>
    </div>
    <div class="s2fcfilt" id="s2fcfilt">
      ${['전체','미암기만','필수만'].map(f=>`<button type="button" class="sbtn ${FC.filt===f?'pri':''}" data-filt="${f}">${f}</button>`).join('')}
      <input id="s2fcq" class="s2search" placeholder="검색" value="${esc(FC.q)}" autocomplete="off">
    </div>
    <div class="s2chips s2fcscroll" id="s2fccat">${cats.map(c=>{
      const n=c==='전체'?total:(CARDS||[]).filter(x=>x.category===c).length;
      return `<button type="button" class="sbtn ${FC.cat===c?'pri':''}" data-cat="${esc(c)}">${esc(c)}(${n})</button>`;
    }).join('')}</div>
    ${FC.view==='cards'?`<div class="s2chips s2fcscroll" id="s2fcgrp">${['전체',...groups].map(g=>{
      const n=g==='전체'?fcPoolIgnoreGroup().length:(CARDS||[]).filter(x=>x.group===g && (FC.cat==='전체'||x.category===FC.cat)).length;
      return `<button type="button" class="sbtn ${FC.group===g?'pri':''}" data-grp="${esc(g)}">${esc(g)}(${n})</button>`;
    }).join('')}</div>`:''}
    <div id="s2fcbody"></div>`, home);
  o.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{FC.view=b.dataset.view;FC.flip=false;FC.hint=false;fcView()});
  o.querySelectorAll('[data-filt]').forEach(b=>b.onclick=()=>{FC.filt=b.dataset.filt;FC.i=0;FC.flip=false;FC.hint=false;fcView()});
  o.querySelectorAll('[data-cat]').forEach(b=>b.onclick=()=>{FC.cat=b.dataset.cat;FC.group='전체';FC.i=0;FC.flip=false;FC.hint=false;fcView()});
  o.querySelectorAll('[data-grp]').forEach(b=>b.onclick=()=>{FC.group=b.dataset.grp;FC.i=0;FC.flip=false;FC.hint=false;fcView()});
  o.querySelector('#s2fcq').oninput=e=>{FC.q=e.target.value.trim().toLowerCase();FC.i=0;FC.flip=false;FC.hint=false;fcPaint(o)};
  fcPaint(o);
  fcSessSave();
  document.onkeydown=e=>{
    if(e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if(FC.view!=='cards') return;
    const L=fcPool(); if(!L.length)return;
    if(e.key===' '){e.preventDefault();FC.flip=!FC.flip;FC.hint=false;fcPaint(o)}
    else if(e.key==='ArrowRight'){FC.i=(FC.i+1)%L.length;FC.flip=false;FC.hint=false;fcPaint(o)}
    else if(e.key==='ArrowLeft'){FC.i=(FC.i-1+L.length)%L.length;FC.flip=false;FC.hint=false;fcPaint(o)}
    else if(e.key==='1'||e.key==='2'||e.key==='3'){
      const c=L[FC.i]; if(!c)return;
      fcSave(c.id, e.key==='1'?'done':e.key==='2'?'review':'miss');
      FC.i=(FC.i+1)%Math.max(1,fcPool().length); FC.flip=false; FC.hint=false; fcView();
    }
  };
}
function fcPoolIgnoreGroup(){
  return (CARDS||[]).filter(c=>fcMatch(c,{ignoreGroup:true}));
}
function fcPaint(o){
  const box=o.querySelector('#s2fcbody');
  if(!box) return;
  if(FC.view==='tree') fcPaintTree(o, box);
  else fcPaintCards(o, box);
  fcSessSave();
}
function fcPaintTree(o, box){
  const L=fcTreePool();
  if(!L.length){box.innerHTML='<p class="mut">조건에 맞는 카드가 없습니다.</p>';return}
  const searching=!!FC.q || FC.filt!=='전체';
  const html=fcCats().map(cat=>{
    if(FC.cat!=='전체' && FC.cat!==cat) return '';
    const catCards=L.filter(c=>c.category===cat);
    if(!catCards.length) return '';
    const catOpen=searching || FC.openCat[cat]!==false;
    const groups=fcGroups(cat);
    const ghtml=groups.map(g=>{
      const rows=catCards.filter(c=>c.group===g);
      if(!rows.length) return '';
      const mastered=rows.filter(c=>fcMastered(c.id)).length;
      const gOpen=searching || !!FC.openGrp[g];
      return `<section class="s2fcgrp ${gOpen?'open':''}" data-gwrap="${esc(g)}">
        <div class="s2fcgrph">
          <button type="button" class="s2fcgtog" data-gtog="${esc(g)}"><span class="s2fccaret">${gOpen?'▾':'▸'}</span> <b>${esc(g)}</b> <span class="s2fcgcnt">${mastered} / ${rows.length} 암기</span></button>
          <button type="button" class="sbtn pri s2fcgstudy" data-study-cat="${esc(cat)}" data-study-grp="${esc(g)}">이 묶음만 암기</button>
        </div>
        ${gOpen?`<div class="s2fcrows">${rows.map(c=>{
          const st=fcStatus(c.id);
          const peeked=!!FC.peek[c.id];
          return `<div class="s2fcrow ${peeked?'peek':''}" data-row="${esc(c.id)}">
            <button type="button" class="s2fcrowmain" data-peek="${esc(c.id)}">
              <i class="s2fcdot ${st||''}" title="${st==='done'?'암기':st==='review'?'다시 보기':st==='miss'?'모름':'미암기'}"></i>
              <span class="s2fcterm">${esc(c.term)}</span>
              <span class="s2b ${fcPriClass(c.priority)}">${esc(c.priority)}</span>
            </button>
            <button type="button" class="sbtn s2fcjump" data-jump="${esc(c.id)}">카드</button>
          </div>
          ${peeked?`<div class="s2fcpeek" data-peekbox="${esc(c.id)}"><b>${esc(c.back_one_liner||'')}</b><ul>${(c.back_bullets||[]).map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>`:''}`;
        }).join('')}</div>`:''}
      </section>`;
    }).join('');
    return `<section class="s2fccat ${catOpen?'open':''}">
      <button type="button" class="s2fccath" data-ctog="${esc(cat)}"><span class="s2fccaret">${catOpen?'▾':'▸'}</span> ${esc(cat)} <span class="s2fcgcnt">${catCards.filter(c=>fcMastered(c.id)).length} / ${catCards.length} 암기</span></button>
      ${catOpen?ghtml:''}
    </section>`;
  }).join('');
  box.innerHTML=`<div class="s2fctree">${html||'<p class="mut">조건에 맞는 카드가 없습니다.</p>'}</div>`;
  box.querySelectorAll('[data-ctog]').forEach(b=>b.onclick=()=>{const k=b.dataset.ctog;FC.openCat[k]=FC.openCat[k]===false;fcPaint(o)});
  box.querySelectorAll('[data-gtog]').forEach(b=>b.onclick=()=>{const k=b.dataset.gtog;FC.openGrp[k]=!FC.openGrp[k];fcPaint(o)});
  box.querySelectorAll('[data-study-grp]').forEach(b=>b.onclick=e=>{e.stopPropagation();fcStudyGroup(b.dataset.studyCat, b.dataset.studyGrp)});
  box.querySelectorAll('[data-peek]').forEach(b=>b.onclick=()=>{const id=b.dataset.peek;FC.peek[id]=!FC.peek[id];fcPaint(o)});
  box.querySelectorAll('[data-jump]').forEach(b=>b.onclick=()=>{
    const card=(CARDS||[]).find(c=>c.id===b.dataset.jump);
    fcJumpTo(card);
  });
}
function fcPaintCards(o, box){
  const L=fcPool();
  if(FC.i>=L.length) FC.i=Math.max(0,L.length-1);
  if(!L.length){box.innerHTML='<p class="mut">조건에 맞는 카드가 없습니다.</p>';return}
  const c=L[FC.i], st=fcStatus(c.id);
  const geo=(c.back_geo_link||'').trim();
  const tip=(c.back_interview_tip||'').trim();
  box.innerHTML=`<div class="s2fccrumb">${esc(c.category)} › ${esc(c.group)}</div>
    <div class="s2fccnt">${FC.i+1} / ${L.length}</div>
    <article class="s2fcard ${FC.flip?'s2fcopen':''}" id="s2fcard">
      ${FC.flip?`<div class="s2fcback">
          <div class="s2fcone">${md(c.back_one_liner||c.back_core||'')}</div>
          <div class="s2fcptlab">핵심 포인트</div>
          <ul class="s2fcpts">${(c.back_bullets||[]).map(x=>`<li>${md(x)}</li>`).join('')}</ul>
          <div class="s2fckw">${(c.back_keywords||[]).map(k=>`<span>${esc(k)}</span>`).join('')}</div>
          ${(tip||geo)?`<details class="s2fcmore"><summary>면접 적용 · 지리 연계 보기</summary>
            ${tip?`<div class="s2fctip"><b>면접 한 마디</b><p>${md(tip)}</p></div>`:''}
            ${geo?`<div class="s2fcgeo"><b>지리·담임 연계</b><p>${md(geo)}</p></div>`:''}
          </details>`:''}
          ${noteBtn('암기카드', [c.front_question,c.back_one_liner,(c.back_bullets||[]).join(' / '),(c.back_keywords||[]).join(', '),tip,geo].filter(Boolean).join('\n'))}
        </div>`
      :`<div class="s2fcfront">
          <div class="s2fcq">${md(c.front_question)}</div>
          ${FC.hint&&c.front_hint?`<div class="s2fchint">${esc(c.front_hint)}</div>`:`<button type="button" class="sbtn" id="s2fchint">힌트 보기</button>`}
        </div>`}
    </article>
    <div class="s2fcnav">
      <button type="button" class="sbtn" id="s2fcprev">← 이전</button>
      <button type="button" class="sbtn" id="s2fcnext">다음 →</button>
    </div>
    <div class="s2fcchk">
      <button type="button" class="sbtn ${st==='done'?'ok':''}" data-fc="done">알고 있음</button>
      <button type="button" class="sbtn ${st==='review'?'mid':''}" data-fc="review">다시 보기</button>
      <button type="button" class="sbtn ${st==='miss'?'bad':''}" data-fc="miss">모름</button>
    </div>`;
  bindNotes(box);
  const hint=box.querySelector('#s2fchint'); if(hint) hint.onclick=e=>{e.stopPropagation();FC.hint=true;fcPaint(o)};
  box.querySelector('#s2fcard').onclick=e=>{if(e.target.closest('button,summary,details'))return; FC.flip=!FC.flip;FC.hint=false;fcPaint(o)};
  box.querySelector('#s2fcprev').onclick=()=>{FC.i=(FC.i-1+L.length)%L.length;FC.flip=false;FC.hint=false;fcPaint(o)};
  box.querySelector('#s2fcnext').onclick=()=>{FC.i=(FC.i+1)%L.length;FC.flip=false;FC.hint=false;fcPaint(o)};
  box.querySelectorAll('[data-fc]').forEach(b=>b.onclick=()=>{
    fcSave(c.id,b.dataset.fc);
    const next=fcPool();
    const still=next.findIndex(x=>x.id===c.id);
    if(still>=0) FC.i=Math.min(still+1, next.length-1);
    else if(next.length) FC.i=Math.min(FC.i, next.length-1);
    else FC.i=0;
    FC.flip=false; FC.hint=false; fcView();
  });
  let sx=null;
  const card=box.querySelector('#s2fcard');
  card.ontouchstart=e=>{sx=e.touches[0].clientX};
  card.ontouchend=e=>{
    if(sx==null)return;
    const dx=e.changedTouches[0].clientX-sx; sx=null;
    if(Math.abs(dx)<50)return;
    if(dx<0) box.querySelector('#s2fcnext').click();
    else box.querySelector('#s2fcprev').click();
  };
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
  window.ovClose=function(){stopAll();document.onkeydown=null;wide(false);lpWide(false);return _ovClose.apply(this,arguments)};
}
})();
