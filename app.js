(() => {
'use strict';
const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);
const listOf = v => Array.from(new Set(v));
const ico = window.glyph;
const two = n => String(n).padStart(2,'0');
const unit = s => s==='语言培训' ? '条' : '套';
const series = p => [p.course,p.module].filter(Boolean).join(' · ');
const has = (v, other) => v===other?' selected':'';
const mathSubject = s => s==='数学'||s==='语言培训';
const blank = (icon,title,desc) => `<div class="empty">${ico(icon,36)}<h2>${esc(title)}</h2><p>${esc(desc)}</p></div>`;
const pickButton = `<button class="btn primary" data-act="pick">${ico('openFolder')}选择资料文件夹</button>`;
const drawer = `<button id="drawer" data-act="show" aria-label="选择课程" aria-expanded="false">${ico('menu',17)}<span>选课</span></button>`;
const modal=$('modal');
let source, data, subjects, exams, courses, context, visible=[], focusItem=null, assets=[], guide, helpTab='staff', timer;
const teaching=()=>context.mode==='courses';
const collection=()=>teaching()?courses.get(context.course):exams.get(context.subject);
const isSearching=()=>!!collection().query.trim();
const getCourse=()=>data.courses.find(c=>c.id===context.course);
const groupFor=(p,selection)=>mathSubject(p.subject)?p.course===selection.course:p.group===selection.group;
const messages = (s,persistent=false)=>{
  clearTimeout(timer);
  $('toast').textContent=s; $('toast').hidden=false;
  if(!persistent) timer=setTimeout(()=>{$('toast').hidden=true},3100);
};
const warn = text => text ? `<div class="note">${ico('info',17)}<span>${esc(text)}</span></div>` : '';
function install(next) {
  const model=Catalog.build(next.data);
  if(!model.papers.length && !model.courses.some(c=>c.lessons.length)) throw Error('没有可查看的课程或试卷。');
  if(modal.open) modal.close();
  stopMedia();
  source?.dispose();
  source=next; data=model;
  subjects=listOf(data.papers.map(p=>p.subject));
  exams=new Map();
  courses=new Map();
  for(const subject of subjects) {
    const all=data.papers.filter(p=>p.subject===subject);
    if(subject==='数学') {
      const order = name => '零一二三四五六七八九'.indexOf(name.match(/（([一二三四五六七八九])）$/)?.[1]);
      for(const course of listOf(all.map(p=>p.course))) {
        const numbered=all.filter(p=>p.course===course);
        if(numbered.every(p=>order(p.stage)>0)){
          const rows=numbered.slice().sort((a,b)=>order(a.stage)-order(b.stage));
          const positions=numbered.map(p=>all.indexOf(p));
          positions.forEach((pos,i)=>{all[pos]=rows[i]});
        }
      }
    }
    const p=all.find(p=>p.course==='AMC8 基础班')||all[0];
    exams.set(subject,{all,open:new Set([p.group]),current:p,query:'',hit:null});
  }
  for(const c of data.courses) courses.set(c.id,{current:c.lessons[0],query:'',hit:null});
  context={mode:exams.size?'papers':'courses',subject:subjects[0],course:data.courses[0]?.id};
  $('library').hidden=false; $('welcome').hidden=true; $('finder').hidden=false;
  const online=source.mode==='published';
  $('source').innerHTML=`${ico(online?'globe':'device',17)}<b>${online?'公开资料':'本机资料'}</b><span>${source.count} 份</span>${ico('next',14)}`;
  $('source').title=online?'资料库说明':'查看资料来源或切换资料文件夹';
  $('library').classList.remove('detail-open','drawer-open');
  render();
}
function welcome(reason='') {
  $('finder').hidden=true; $('library').hidden=true; $('welcome').hidden=false;
  if(window.RHINO_PUBLISHED){
    $('welcome').innerHTML=`<div class="start"><h1>暂时无法读取资料目录</h1>${warn(reason)}
    <p>请检查网络后刷新网页，或通过<a href="https://shihaol558-glitch.github.io/nj-library/">资料库首页</a>重新打开。</p></div>`;
    return;
  }
  $('welcome').innerHTML=`<div class="start"><img src="geometry.svg" alt="">
   <div class="overline">犀牛教育 · 南京校区</div><h1>打开本机资料库</h1>
   <p>选择老师提供的「资料」文件夹，即可查找阶段测试、讲义、作业和课堂演示。</p>
   ${warn(reason)}<div class="actions">${pickButton}<button class="btn" data-act="help">使用帮助</button></div>
   <small>${ico('lock',15)}文件只在当前浏览器中读取，网页不会上传资料。</small></div>`;
}
function topBar() {
  const t=teaching(), s=collection();
  $('navigation').innerHTML=[['papers','test','阶段测试',exams.size],['courses','book','教学资料',courses.size]].filter(a=>a[3]).map(([id,icon,text])=>
    `<button class="${has(context.mode,id)}" data-act="mode" data-value="${id}" aria-pressed="${context.mode===id}">${ico(icon,19)}${text}</button>`).join('');
  const input=$('search');
  input.placeholder=t?'搜索讲次、主题或文件名':context.subject==='语言培训'?'搜索考试、班型或专项':'搜索'+context.subject+'课程、阶段或考点';
  input.setAttribute('aria-label',input.placeholder);
  if(input.value!==s.query) input.value=s.query;
  $('clear').hidden=!s.query; $('shortcut').hidden=!!s.query;
}
function expandable(s) {
  if(!mathSubject(context.subject))return [];
  return listOf(s.all.filter(p=>p.course!==p.group).map(p=>p.group));
}
function sidebar(reset) {
  const t=teaching(), s=collection(), tree=$('tree'), scroll=tree.scrollTop;
  const close=`<button class="only-slide" data-act="hide" aria-label="关闭课程目录">${ico('close')}</button>`;
  if(t) {
    $('subjects').innerHTML=`<div class="section-label">教学课程<span>${courses.size} 门</span>${close}</div>`;
    tree.innerHTML=data.courses.map((c,i)=>`<button class="course${has(c.id,context.course)}" data-act="course" data-value="${i}" aria-pressed="${c.id===context.course}">
      ${ico('books',18)}<span>${esc(c.title)}</span><small>${c.lessons.length} 组</small></button>`).join('')+
      `<div class="all-files"><button data-act="clear" class="row${!isSearching()?' selected':''}">${ico('folder',17)}全部资料<small>${getCourse().fileCount} 份</small></button></div>`;
  } else {
    const icons={'数学':'math','化学':'flask','经济':'trend','语言培训':'globe'};
    $('subjects').innerHTML=`<div class="section-label">学科<span>共 ${data.papers.length} 条</span>${close}</div><div class="subject-grid">`+
      subjects.map((a,i)=>`<button data-act="subject" class="${has(context.subject,a)}" data-value="${i}" title="${exams.get(a).all.length} ${unit(a)}" aria-pressed="${context.subject===a}">${ico(icons[a]||'book',17)}${esc(a)}</button>`).join('')+'</div>';
    const groups=listOf(s.all.map(p=>p.group));
    if(groups.includes('袋鼠'))groups.unshift(...groups.splice(groups.indexOf('袋鼠'),1));
    const foldable=expandable(s), opened=foldable.some(g=>s.open.has(g));
    const heading=`<div class="section-label">课程目录<button ${foldable.length?"":"hidden"} class="fold" data-act="fold" title="${opened?'全部收起':'全部展开'}" aria-label="${opened?'全部收起':'全部展开'}">${ico(opened?'collapse':'expand',16)}</button></div>`;
    tree.innerHTML=heading+groups.map(g=>{
      const items=s.all.filter(p=>p.group===g);
      const direct=!foldable.includes(g);
      const expanded=s.open.has(g), active=!isSearching()&&s.current.group===g;
      const root=`<button class="row group${active&&direct?' selected':''}" data-act="${direct?'choose':'group'}" data-value="${s.all.indexOf(items[0])}" ${direct?'':'aria-expanded="'+expanded+'"'}>${ico(direct?'folder':expanded?'openFolder':'folder',17)}<span>${esc(g)}</span><small>${items.length}</small>${direct?'':ico(expanded?'down':'next',15)}</button>`;
      if(direct||!expanded) return root;
      return root+'<div class="branch">'+listOf(items.map(p=>p.course)).map(name=>{
        const part=items.filter(p=>p.course===name);
        const short=g!=='袋鼠'&&name.startsWith(g+' ')?name.slice(g.length+1):name;
        return `<button class="row leaf${active&&name===s.current.course?' selected':''}" data-act="choose" data-value="${s.all.indexOf(part[0])}" aria-pressed="${active&&name===s.current.course}"><span>${esc(short)}</span><small>${part.length}</small></button>`;
      }).join('')+'</div>';
    }).join('');
  }
  tree.scrollTop=reset?0:scroll;
  if(reset) tree.querySelector('.selected')?.scrollIntoView({block:'nearest'});
}
function results() {
  const s=collection(), t=teaching(), q=isSearching(), chosen=s.current;
  if(t) visible=getCourse().lessons.filter(l=>Catalog.matchLesson(l,s.query)!==null);
  else visible=s.all.filter(p=>q?Catalog.matchPaper(p,s.query):groupFor(p,chosen)&&p.module===chosen.module);
  const previous=q&&!t?s.hit:chosen;
  focusItem=visible.includes(previous)?previous:visible[0];
  if(t&&focusItem) s.current=focusItem;
  const name=q?'搜索结果':t?getCourse().title:mathSubject(context.subject)?chosen.course:chosen.group+' '+context.subject;
  let sub='';
  if(!q&&!t) {
    const units=listOf(s.all.filter(p=>p.course===chosen.course&&p.module).map(p=>p.module));
    if(units.length) sub='<div class="modules">'+units.map(m=>`<button data-act="choose" class="${has(chosen.module,m)}" data-value="${s.all.findIndex(p=>p.course===chosen.course&&p.module===m)}">${esc(m)}</button>`).join('')+'</div>';
  }
  $('list-head').innerHTML=`<div class="list-title">${drawer}<h1>${esc(name)}</h1><span class="count">${visible.length} ${q?'条':t?'组':unit(context.subject)}</span>${q?'<button class="link" data-act="clear">清空</button>':''}</div>${sub}`;
  const list=$('list'); list.className=t?'lessons':'papers';
  list.innerHTML=visible.map((p,i)=>{
    const printed=t?null:p.stage.match(/（([一二三四五六七八九])）$/);
    const id=t?p.code:two(printed?'零一二三四五六七八九'.indexOf(printed[1]):1+s.all.filter(a=>groupFor(a,p)&&a.module===p.module).indexOf(p));
    const full=!t&&(q||!mathSubject(p.subject));
    const title=t?p.title:!mathSubject(p.subject)?p.course:p.stage;
    const second=t?p.english:!mathSubject(p.subject)?p.stage:[p.scope,p.topics].filter(Boolean).join(' · ');
    const meta=t?'':[p.minutes>0&&(p.suggested?'建议 ':'')+p.minutes+' 分钟',p.points>0&&p.points+' 分',p.files['听力音频']?'含音频':p.files['学生卷'].kind==='docx'?'Word':p.files['学生卷'].pages+' 页'].filter(Boolean);
    return `<button class="entry${has(p,focusItem)}" aria-pressed="${p===focusItem}" data-act="item" data-value="${i}">
      <span class="number${id.length>3?' pair':''}">${esc(id)}</span><span class="summary">
      ${full&&mathSubject(p.subject)?'<small>'+esc(series(p))+'</small>':''}
      <strong>${esc(title)}</strong>${second?'<span class="sub">'+esc(second)+'</span>':''}
      ${t?'':'<span class="meta">'+meta.map(esc).join('<i></i>')+'</span>'}
      </span><span class="chev">${ico('next',16)}</span></button>`;
  }).join('')||blank('search','没有匹配的资料','换个关键词，或清空搜索后再试。');
  list.scrollTop=0;
  list.querySelector('.selected')?.scrollIntoView({block:'nearest'});
}
function fileRow(a,marked=false,caption='') {
  const n=assets.push(a)-1;
  const word=a.kind==='docx', sound=a.kind==='mp3';
  let label=caption||a.role.replace('（PDF）','');
  if(teaching()&&a.role==='教师作业'&&['pre-amc10','amc10-basic'].includes(context.course)) label='作业答案';
  const icon=sound?'audio':a.teacher?'lock':a.role.includes('讲义')?'book':a.role.includes('作业')?'pen':a.role.startsWith('课堂')?'screen':'paper';
  const info=word?'Word 原件':sound?'MP3':'PDF · '+a.pages+' 页';
  const url=esc(source.url(a));
  return `<div class="file${marked?' found':''}${a.teacher?' teacher':''}${sound?' sound':''}">
    <span class="file-icon">${ico(icon,22)}</span><div class="file-info" title="${esc(a.name)}"><strong>${esc(label)}</strong>
    ${a.badge?'<span class="badge">'+esc(a.badge)+'</span>':''}${marked?'<span class="badge hit">匹配</span>':''}<small>${esc(info)}</small></div>
    <div class="actions">
    ${a.kind==='pdf'?`<button class="btn primary" data-act="preview" data-value="${n}" aria-label="预览${esc(label)}">${ico('eye',16)}预览</button>`:''}
    <a class="btn" download="${esc(a.name)}" href="${url}" aria-label="下载${esc(label)}" title="${esc(a.name)}" target="_blank" rel="noopener noreferrer">${ico('download',16)}${word?'下载原件':'下载'}</a></div>
    ${sound?`<audio controls preload="metadata" src="${url}" aria-label="播放听力音频"></audio>`:''}</div>${warn(a.hint)}`;
}
function info(fields) {
  return '<dl>'+fields.filter(([,v])=>v).map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')+'</dl>';
}
function guideContent() {
  const staff=helpTab==='staff',g=guide;
  return `<div class="guide-tabs"><div class="tab-buttons"><button class="${staff?'selected':''}" data-act="staff">${ico('person',16)}班主任</button><button class="${staff?'':'selected'}" data-act="tutor">${ico('cap',18)}任课老师</button></div>
  <button class="link copy" data-act="copy">${ico('copy',15)}复制${staff?'考试通知':'反馈模板'}</button></div>
  ${info(staff?[['考前安排',g.timing],['发卷说明',g.issue],['考试用品',g.supplies],['考试要求',g.exam]]:[['评分方法',g.grading],['考点定位',g.mapping],['讲评建议',g.feedback],['课后复练',g.practice]])}`;
}
function stopMedia() {
  document.querySelectorAll('audio').forEach(a=>{a.pause();a.removeAttribute('src');a.load()});
}
function detail() {
  stopMedia(); assets=[]; guide=null;
  const box=$('detail'), t=teaching(), s=collection(), item=focusItem;
  if(!item){ box.innerHTML=blank('books','暂时没有可显示的资料',t?'正在搜索 '+getCourse().title:'正在搜索 '+context.subject);return; }
  const p=t?item.assessment:item;
  const filters=t?Catalog.matchLesson(item,s.query)||[]:[];
  const title=t?item.title:!mathSubject(p.subject)?p.course:p.stage;
  const course=t?getCourse().title+'   /   第 '+item.code+' 讲':mathSubject(p.subject)?series(p):p.stage;
  const stats=p?[
    p.scope&&['book',p.scope],
    p.minutes>0&&['clock',(p.suggested?'建议 ':'')+p.minutes+' 分钟'],
    p.points>0&&['flag','满分 '+p.points+' 分']].filter(Boolean):[];
  const files=Object.values(item.files).filter(a=>a.role!=='使用说明');
  const manual=!t&&p.files['使用说明'];
  const fields=p?info([['考查内容',p.topics],['主要题型',p.form]]):'';
  const assessment=t&&p?`<div class="plan"><b>本讲安排</b><p>阶段测试（${esc(p.minutes)} 分钟） · 试题讲解 · 阶段复习</p><p>请一并发放学生卷末页的答题卡，收卷后结合错题复习本阶段重点。</p></div>`:'';
  guide=!t&&p.guide;
  const lines=files.map(a=>fileRow(a,filters.includes(a.role),p?.course==='袋鼠 L1'&&a.role==='参考答案'?'部分参考答案':'')).join('');
  const extra=manual?`<button class="link" data-act="preview" data-value="${assets.push(manual)-1}">${ico('book',16)}课程说明</button>`:'';
  box.innerHTML=`<div class="detail-wrap">
    <button class="mobile-back" data-act="back">${ico('back',17)}返回${t?'讲次':'试卷'}列表</button>
    <div class="hero"><div class="overline">${esc(course)}</div><h2>${esc(title)}</h2>
     ${stats.length?'<div class="facts">'+stats.map(([icon,v])=>`<span>${ico(icon,16)}${esc(v)}</span>`).join('')+'</div>':item.english?'<p>'+esc(item.english)+'</p>':''}
    </div>${assessment}
    <div class="heading"><h3>${t?'本讲资料':'试卷资料'}</h3><small>${files.length} 份</small>${extra}</div>
    <div class="sheet files">${lines}</div>
    ${warn(p?.note)}
    ${guide?`<div class="heading"><h3>使用说明</h3></div><div class="sheet" id="guide">${guideContent()}</div>`:!t?`<div class="heading"><h3>考试信息</h3></div><div class="sheet">${fields}</div>`:''}
    ${guide?'<div class="topic">'+fields+'</div>':''}
  </div>`;
  box.scrollTop=0;
  if(filters.length && !matchMedia('(max-width: 735px)').matches)box.querySelector('.found')?.scrollIntoView({block:'nearest'});
}
function render(reset=true) {
  topBar();sidebar(reset);results();detail();
}
function dialog(title,body,viewer=false) {
  if(modal.open) modal.close();
  modal.className=viewer?'viewer':'';
  modal.innerHTML=`<div class="dialog-header"><h2 id="modal-title">${esc(title)}</h2><button aria-label="关闭" data-act="close">${ico('close',20)}</button></div>${body}`;
  modal.showModal();
}
let viewing=null, pdfModule, revision=0;
async function renderOnline(a,n,canvas) {
  const id=++revision;
  const stale=()=>id!==revision||viewing?.a!==a||!modal.open||!canvas.isConnected;
  try {
    pdfModule ||= await import('./reader/render.mjs');
    if(stale()) return;
    await pdfModule.render(source.url(a),n,canvas);
    if(stale()) return;
    $('wait').hidden=true;
    canvas.hidden=false;
    canvas.setAttribute('aria-label','第 '+n+' 页');
    $('canvas').scrollTo(0,0);
  } catch(err) {
    if(stale()||err.name==='AbortError')return;
    console.warn('改用浏览器预览',err.message);
    pdfModule?.close();
    preview(a,true);
  }
}
function preview(a, browserReader=false) {
  const url=esc(source.url(a));
  const note=a.hint||(a.teacher?a.badge+'，请单独保管。':'');
  const web=source.mode==='published';
  const local=!browserReader && (web||source.mode==='bundled' && location.protocol==='http:');
  const controls=local?`<div class="page-tools">
    <button class="btn" data-act="prev" aria-label="上一页" title="上一页（←）">${ico('back',17)}</button>
    <label><input type="number" min="1" max="${a.pages}" value="1" id="page-number" aria-label="跳到页码"> / ${a.pages}</label>
    <button class="btn" data-act="next" aria-label="下一页" title="下一页（→）">${ico('next',17)}</button>
    <button class="btn" data-act="zoom" title="切换阅读大小">适合宽度</button>
    <button class="btn" data-act="wide" aria-label="全屏预览" title="全屏预览">${ico('full',17)}</button>
  </div>`:'';
  const content=local?`<div id="canvas" aria-live="polite"><span id="wait">正在读取…</span>${web?'<canvas id="page" role="img"></canvas>':'<img id="page" alt="">'}</div>`:
    `<iframe title="PDF 预览" src="${url}#view=FitH" allowfullscreen></iframe>`;
  dialog(a.name,`<div class="pdf-tools"><span>${a.teacher?ico('lock',16):ico('paper',16)}${esc(a.role)} · ${a.pages} 页</span>
    ${controls}
    <a class="btn" target="_blank" rel="noopener noreferrer" href="${url}">${ico('open',15)}打开原件</a>
    <a class="btn primary" target="_blank" rel="noopener noreferrer" download="${esc(a.name)}" href="${url}">${ico('download',16)}下载</a></div>
    ${warn(note)}${content}<div class="pdf-hint">${local?'用 ← → 翻页。打印时请打开或下载 PDF 原件。':'使用浏览器预览工具栏打印。若无法预览，请打开或下载 PDF 原件。'}</div>`,true);
  viewing=local?{a,number:1}:null;
  if(!local)return;
  $('page-number').addEventListener('change',e=>page(Number(e.target.value)));
  if(web){page(1);return;}
  $('page').onload=()=>{if($('wait')){$('wait').hidden=true;$('page').hidden=false;}};
  $('page').onerror=()=>{if(viewing?.a===a&&modal.open)preview(a,true)};
  page(1);
}
function page(n) {
  if(!viewing) return;
  const {a}=viewing;
  viewing.number=Math.max(1,Math.min(a.pages,Math.round(n)||1));
  $('page-number').value=viewing.number;
  modal.querySelector('[data-act="prev"]').disabled=viewing.number<=1;
  modal.querySelector('[data-act="next"]').disabled=viewing.number>=a.pages;
  $('wait').hidden=false;
  const img=$('page');
  img.hidden=true;
  if(source.mode==='published'){renderOnline(a,viewing.number,img);return;}
  img.alt='第 '+viewing.number+' 页';
  img.src='./__page/'+viewing.number+'/'+source.url(a).slice(2);
  $('canvas').scrollTo(0,0);
}
function wide() {
  const canvas=$('canvas');
  if(!canvas)return;
  const change=()=>modal.classList.toggle('expanded');
  if(document.fullscreenElement) {document.exitFullscreen().catch(()=>{});return}
  if(canvas.requestFullscreen)canvas.requestFullscreen().catch(change);else change();
}
function closeViewer() {
  if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
  modal.close();
}
document.addEventListener('fullscreenchange',()=>{
  if(document.fullscreenElement) $('canvas')?.classList.remove('fit-width');
  const zoom=modal.querySelector('[data-act="zoom"]');
  if(zoom)zoom.textContent=$('canvas').classList.contains('fit-width')?'适合整页':'适合宽度';
});
function help() {
  dialog('使用帮助',`<div class="dialog-body">
    <h3>阶段测试</h3><p>选择学科和课程，点开试卷查看范围和配套文件。搜索会查找当前学科下的所有课程。班主任可复制考试通知，任课老师可复制反馈模板。</p>
    <h3>教学资料</h3><p>先选课，再搜讲号、主题或资料名称，例如「第 3 讲」或「质数 词汇表答案」。右侧保留本讲全部文件，紫色标记表示匹配。</p>
    <h3>发放与打印</h3><p>只向学生发放学生用资料。PDF 可预览和打印，Word 请下载原件，配有 MP3 的试卷可以直接播放。部分模考需要另行扫码。</p>
    ${window.RHINO_PUBLISHED?'<h3>在线使用</h3><p>无需登录或选择文件夹。预览时，可用左右方向键翻页。打印请先打开 PDF 原件。教师卷和答案也对外公开，请只将学生版文件发给学生。</p>':'<h3>在本机使用</h3><p>双击本机试用包内的 index.html，或在空白网页中选择解压后的「资料」文件夹。浏览记录只保留到刷新或关闭本页。手动选择的文件夹在刷新后需重新选择。</p>'}
    <div class="byline">由 Rishao 和 GPT-6.3 Astra Ultra 制作</div></div>`);
}
function about() {
  if(source.mode==='published'){
    dialog('资料库说明',`<div class="dialog-body"><p class="summary-line">共 ${source.count} 份独立文件，涵盖 ${data.papers.length} 条阶段测试记录和 ${data.courses.length} 门课的教学资料。共用文件只统计一次。</p>
    <h3>浏览与下载</h3><p>选择学科或课程，找到需要的文件即可在线查看或下载。刷新或关闭网页后，浏览位置会重置。</p>
    ${warn('本资料库公开访问，包含教师卷和答案。请将学生用文件单独发给学生。')}
    <div class="byline">由 Rishao 和 GPT-6.3 Astra Ultra 制作</div></div>`);
    return;
  }
  dialog('本机资料',`<div class="dialog-body"><p class="summary-line">共 ${source.count} 份独立文件，含 ${data.papers.length} 条测试记录、${data.courses.length} 门课程。共用文件仅计一次。</p>
   <h3>当前来源</h3><p>${source.mode==='bundled'?'与网页放在一起的本机资料包。':'你刚刚选择的本机文件夹。刷新后需重新选择。'}页面不会把资料传到网络。</p>
   ${warn('资料包含教师卷和答案，请勿将完整资料包发给学生。')}
   <h3>切换资料</h3><p>选择包含「馆藏.json」「试卷」「教学资料」的文件夹。浏览器可能会使用“上传”字样，本页仅在本地读取，不会改动原文件。</p>
   <div class="actions">${pickButton}${source.mode==='folder'?'<button class="btn" data-act="release">关闭当前资料</button>':''}</div></div>`);
}
async function copyText(text) {
  let ok=false;
  try {await navigator.clipboard.writeText(text);ok=true;} catch {
    const el=document.createElement('textarea');el.value=text;document.body.append(el);el.select();
    try { ok=document.execCommand('copy'); } catch {} finally {el.remove();}
  }
  if(ok) messages('已复制，可以粘贴到消息中');
  else { dialog('请手动复制',`<div class="dialog-body"><textarea readonly>${esc(text)}</textarea></div>`);modal.querySelector('textarea').select(); }
}
const hideDrawer=()=>{$('library').classList.remove('drawer-open');$('drawer')?.setAttribute('aria-expanded','false');};
const back=()=>{$('library').classList.remove('detail-open');};
function clearQuery() {
  const s=collection();
  s.query='';s.hit=null;back();render(false);
}
function showItem(idx) {
  const s=collection();
  focusItem=visible[idx];s.hit=focusItem;
  if(teaching()||!isSearching()) s.current=focusItem;
  else { s.current=focusItem; s.open.add(focusItem.group); sidebar(false); }
  $('list').querySelectorAll('.entry').forEach((btn,n)=>{
    btn.classList.toggle('selected',idx===n);
    btn.setAttribute('aria-pressed',String(idx===n));
  });
  detail();$('library').classList.add('detail-open');
  if(matchMedia('(max-width: 735px)').matches) $('detail').focus({preventScroll:true});
}
document.addEventListener('click',event=>{
  const target=event.target.closest('[data-act]');
  if(!target) return;
  const action=target.dataset.act, value=target.dataset.value, idx=Number(value);
  const s=context?collection():null;
  switch(action) {
    case 'help':help();break;
    case 'source':about();break;
    case 'release':
      modal.close();stopMedia();source.dispose();source=null;context=null;data=null;assets=[];visible=[];focusItem=null;guide=null;subjects=null;courses=null;exams=null;
      for(const id of ['tree','detail','subjects','source','navigation','list','list-head']) $(id).replaceChildren();
      $('search').value='';welcome();break;
    case 'pick':modal.close();$('folder').click();break;
    case 'prev':page(viewing.number-1);break;
    case 'next':page(viewing.number+1);break;
    case 'wide':wide();break;
    case 'zoom':target.textContent=$('canvas').classList.toggle('fit-width')?'适合整页':'适合宽度';break;
    case 'close':closeViewer();break;
    case 'show':$('library').classList.add('drawer-open');target.setAttribute('aria-expanded','true');$('sidebar').querySelector('button.only-slide').focus();break;
    case 'hide':hideDrawer();$('drawer')?.focus();break;
    case 'back':back();$('list').querySelector('.selected')?.focus();break;
    case 'mode':hideDrawer();back();context.mode=value;render();break;
    case 'subject':context.subject=subjects[idx];back();render();if(!mathSubject(context.subject))hideDrawer();break;
    case 'group':{
      const g=s.all[idx].group;
      if(s.open.has(g))s.open.delete(g);else s.open.add(g);
      sidebar(false);$('tree').querySelector('[data-act="group"][data-value="'+idx+'"]')?.focus({preventScroll:true});break;
    }
    case 'fold':{const groups=expandable(s);s.open=groups.some(g=>s.open.has(g))?new Set():new Set(groups);sidebar(true);break;}
    case 'choose':s.current=s.all[idx];s.query='';s.hit=null;hideDrawer();back();render(false);break;
    case 'course':s.query='';s.hit=null;context.course=data.courses[idx].id;hideDrawer();back();render(false);break;
    case 'item':showItem(idx);break;
    case 'clear':hideDrawer();clearQuery();break;
    case 'preview':preview(assets[idx]);break;
    case 'staff':case 'tutor':helpTab=action;$('guide').innerHTML=guideContent();break;
    case 'copy':copyText(helpTab==='staff'?guide.notice:guide.report);break;
  }
});
modal.addEventListener('close',()=>{if(!modal.open){revision++;pdfModule?.close();viewing=null;modal.replaceChildren()}});
modal.addEventListener('click',e=>{
  if(e.target!==modal)return;
  const r=modal.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close();
});
$('folder').addEventListener('change',async e=>{
  const input=e.target;if(!input.files.length) return;
  let next;
  try {
    messages('正在本机核对目录和文件…',true);
    next=await ShelfFiles.pick(input.files);install(next);
    messages('已在本机打开 '+next.count+' 份资料');
  } catch(err) {if(next&&source!==next)next.dispose();messages(err.message||'无法读取这个文件夹。');}
  finally { input.value=''; }
});
$('search').addEventListener('input',e=>{
  const s=collection(); s.query=e.target.value; s.hit=null;
  hideDrawer();back();topBar();sidebar(false);results();detail();
});
$('clear').addEventListener('click',()=>{clearQuery();$('search').focus()});
document.addEventListener('keydown',event=>{
  if(modal.open&&viewing) {
    if(event.target.id==='page-number') {
      if(event.key==='Enter'){event.preventDefault();event.target.blur()}
      return;
    }
    if(['ArrowRight','PageDown','ArrowLeft','PageUp'].includes(event.key)) {
      event.preventDefault();page(viewing.number+(['ArrowRight','PageDown'].includes(event.key)?1:-1));
    }
  }
  if(!source||modal.open||event.isComposing) return;
  if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='k'){
    event.preventDefault();hideDrawer();$('search').focus();$('search').select();return;
  }
  if(event.key==='Escape'){
    if($('library').classList.contains('drawer-open'))hideDrawer();
    else if($('library').classList.contains('detail-open')&&matchMedia('(max-width: 735px)').matches)back();
    else {clearQuery();$('search').blur();}
  } else if(event.target===$('search')&&event.key==='Enter'&&visible.length) {
    $('search').blur(); showItem(visible.indexOf(focusItem));
  } else if(event.target.closest('.entry')&&['ArrowDown','ArrowUp'].includes(event.key)){
    event.preventDefault();
    const idx=Math.min(visible.length-1,Math.max(0,Number(event.target.closest('.entry').dataset.value)+(event.key==='ArrowDown'?1:-1)));
    showItem(idx);$('list').children[idx].focus();
  }
});
document.querySelectorAll('[data-svg]').forEach(b=>{b.innerHTML=ico(b.dataset.svg,b.dataset.svg==='help'?21:17)});
$('shortcut').textContent=/Mac|iPhone|iPad/.test(navigator.platform)?'⌘ K':'Ctrl K';
try {if(window.RHINO_PUBLISHED) install(ShelfFiles.published(window.RHINO_LIBRARY));else if(window.RHINO_LIBRARY) install(ShelfFiles.bundled(window.RHINO_LIBRARY));else welcome();}
catch(error){welcome(error.message);}
})();
