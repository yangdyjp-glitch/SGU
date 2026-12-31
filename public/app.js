import { mountDensity, mountPreview, clearPreview, toggleMarkup, previewButton } from './preview.js';
import { renderProjectDetail, setupDetailHints } from './project-detail.js';
import { logoutTyai, openTyaiLogin, sguPath, usesTyai } from './portal.js';
import { catalogForHash, bootstrapPath } from './bootstrap-request.js';
import { handoff } from './handoff.js';
import { schoolYearPrograms, groupSchools, createSchoolOverview, schoolHref } from './school-detail.js';
import { offeringCountText } from './catalog-offerings.js';
import { mountSchoolOverview } from './school-overview.js';
import { setupTableScrolling } from './table-scroll.js';
import { conciseText, renderReadableText, setupReadableCopy } from './plain-language.js';
import { buildProgramTitles, buildProgramLabels, programTitle, programRequirementName, programFullName, programEntryLabel, programOriginalTitle } from './program-presentation.js';
import { createProjectDrawer } from './project-drawer.js';
import { buildQualificationCatalog, buildQualificationRows } from './qualification-matrix.js';
import { renderDocumentReview, renderDocumentStatus, matchingDocumentPrograms, documentUrl } from './document-review.js';
import { documentSummary, mergeDocumentSnapshot, documentStatusKey, renderDocumentBadge } from './document-status.js';
import { createDocumentLoader } from './document-loader.js';
import { renderOpenAISettings } from './openai-settings.js';
import { minimumScoreText } from './score-table.js';
import { tuitionText } from './tuition.js';
import { renderEducationForm, gatherEducation, updateEducationForm } from './education-form.js';
import { qualificationSummary, studentQualifications } from './education-model.js';
import { getProgramMajors, matchesMajors, rememberPresentedMajors } from './program-majors.js';
import { majorOptions, majorQueryOptions, renderMajors, renderMajorEditor, gatherMajors } from './program-majors-ui.js';
import { installFilterMenus } from './filter-menu.js';

let editDocumentContext = null, reviewingDocument = null, documentSyncPromise = null;
let editFieldValues = new Map();
const schoolFilters = new Map();
const programFilters = {text:'',intake:'',major:''};
let schoolController = null, schoolOverview = null;
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const copy=value=>renderReadableText(value,esc);
const icons={students:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M16 3a4 4 0 0 1 0 8M22 21v-2a4 4 0 0 0-3-3.87M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',ask:'M21 11.5a8.5 8.5 0 0 1-8.5 8.5H3l2-5a8.5 8.5 0 1 1 16-3.5M8 10h8M8 14h5',school:'m3 9 9-6 9 6M4 10v10h16V10M9 20v-6h6v6M8 10h0M16 10h0',file:'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h5',history:'M3 11a9 9 0 1 1 2.3 7M3 4v7h7M12 7v5l3 2',settings:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2',plus:'M12 5v14M5 12h14',search:'M21 21l-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',arrow:'M5 12h14m-5-5 5 5-5 5',chevron:'m9 5 7 7-7 7',close:'m6 6 12 12M6 18 18 6',check:'m5 12 4 4L19 6',alert:'M12 3 2 21h20ZM12 9v4M12 17h0',clock:'M12 8v4l3 2M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',graduation:'m2 9 10-5 10 5-10 5zM6 12v6c4 3 8 3 12 0v-6M22 9v8',edit:'m16 3 5 5-12 12-6 1 1-6zM14 5l5 5',upload:'M12 16V3m-5 5 5-5 5 5M3 15v6h18v-6',download:'M12 3v13m-5-5 5 5 5-5M3 16v5h18v-5',refresh:'M20 7v5h-5M4 17v-5h5M5.5 6a8 8 0 0 1 13 0L20 12M4 12l1.5 6a8 8 0 0 0 13 0',eye:'M2 12s3-7 10-7 10 7 10 7-3 7-10 7S2 12 2 12M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',logout:'M9 3H3v18h6M10 12h12m-5-5 5 5-5 5',compare:'M7 3v18M17 3v18M3 7h8M13 17h8M3 17h8M13 7h8',spark:'m12 3 2 6 7 3-7 3-2 6-2-6-7-3 7-3z'};
const icon=name=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[name]||icons.file}"/></svg>`;
const badge=(text,state='')=>`<span class="badge ${esc(state)}"><span class="dot"></span>${esc(text)}</span>`;
const tag=text=>`<span class="tag">${esc(text)}</span>`;
const button=(label,act,extra='',cls='')=>`<button type="button" class="btn ${cls}" data-act="${act}" ${extra}>${label}</button>`;
const fmt=t=>t?new Date(t).toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}):'—';
const stateName={pass:'符合已收录条件',conditional:'满足指定条件后可申请',unknown:'待核实',fail:'当前不满足'};
const preparationName={ready:'已准备',todo:'待准备',unknown:'状态未知'};
let data=null,csrf='',auth=null,queryDraft=null,queryResult=null,match=null,studentDraft=null,editDraft=null,modalReturn=null,selectedCompare=new Set(),routeEpoch=0,showDetailedSources=false;
const exams=['TOEFL iBT','IELTS Academic Module','Duolingo English Test','TOEIC L&R','PTE Academic','Cambridge B2 First','Cambridge C1 Advanced','Cambridge C2 Proficiency','SAT EBRW','ACT English'];
function program(id) {
 const matches = p => p.id===id || p.mergedProgramIds?.includes(id);
 return data.programs.find(matches) || data.unlistedPrograms?.find(matches);
}
const programLabel=p=>displayTitle(p);
const titleCache=new WeakMap();
function displayTitle(p,programs=data.programs){if(!titleCache.has(programs))titleCache.set(programs,buildProgramTitles(programs));return titleCache.get(programs).get(p.id)||programTitle(p);}
function displayName(p,programs=data.programs){return displayTitle(p,programs);}
const student=id=>data.students.find(s=>s.id===id);
const pathValue=(o,p)=>p.split('.').reduce((v,k)=>v?.[k],o);
function setValue(o,p,v){const a=p.split('.');let t=o;for(const k of a.slice(0,-1))t=t[k]??={};t[a.at(-1)]=v;}
function teamAccessControls(team) {
  if (usesTyai()) {
    return '<div class="panel-body"><a class="btn" href="/account">TYAI 个人账号</a></div>';
  }
  return `<div class="panel-body"><h3>团队邀请码</h3>
    <p class="muted small section">同事在登录页选择“加入团队”，使用此码创建自己的账号。</p>
    <div class="flex"><input aria-label="团队邀请码" readonly value="${esc(team.invite)}" style="max-width:100%;padding:10px;border:1px solid var(--line);border-radius:6px;flex:1">
    ${button('复制', 'copy-invite', `data-value="${esc(team.invite)}"`, 'sm')}</div></div>`;
}
async function api(path, body, method, signal) {
  const response = await fetch(sguPath('/api' + path), {
    method: method || (body ? 'POST' : 'GET'),
    headers: { 'Content-Type': 'application/json', 'X-SGU-Request': '1', 'X-CSRF-Token': csrf },
    body: body ? JSON.stringify(body) : undefined,
    signal,
  });
  return readApiResponse(response);
}
async function readApiResponse(response) {
  if (response.status === 401 && usesTyai()) openTyaiLogin();
  const result = await response.json();
  if (!response.ok) {
    const error = new Error(result.error || result.message || '请求失败');
    error.current = result.current;
    error.status = response.status;
    throw error;
  }
  return result;
}
function toast(message){$('#toast').innerHTML=`<div class="toast">${esc(message)}</div>`;setTimeout(()=>$('#toast').innerHTML='',4500);}

// Resolve the affected block after rendering, never from a toast or a click alone.
function showSaved(resolveTarget) {
 const routeAtSave = location.hash;
 if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
 requestAnimationFrame(() => {
  if (routeAtSave !== location.hash) return;
  const target = resolveTarget();
  if (!target?.isConnected) return;
  target.classList.add('desk-saved');
  window.setTimeout(() => target.classList.remove('desk-saved'), 800);
 });
}
function empty(title,detail=''){return `<div class="empty">${icon('search')}<strong>${esc(title)}</strong><p>${esc(detail)}</p></div>`;}
function evidence(src){return src?`<button class="evidence-btn" data-act="evidence" data-source="${esc(JSON.stringify(src))}">原文 p.${esc(src.page)}</button>`:'';}
function field(label,name,value='',type='text',help=''){return `<div class="field"><label for="f-${esc(name)}">${esc(label)}</label><input id="f-${esc(name)}" name="${esc(name)}" type="${type}" value="${esc(value)}" ${type==='number'?'step="any" min="0"':''}>${help?`<small>${esc(help)}</small>`:''}</div>`;}
function select(label,name,value,options,help='',filter=false){return `<div class="field"><label for="f-${esc(name)}">${esc(label)}</label><select id="f-${esc(name)}" name="${esc(name)}"${filter?` data-filter-menu="${esc(label)}"`:''}>${options.map(o=>{const [v,l]=Array.isArray(o)?o:[o,o];return `<option value="${esc(v)}" ${String(value??'')===String(v)?'selected':''}>${esc(l)}</option>`;}).join('')}</select>${help?`<small>${esc(help)}</small>`:''}</div>`;}
const filterSelect=(label,name,value,options)=>select(label,name,value,options,'',true);
const triField=(label,name,value,help='')=>select(label,name,value,[['','待核实'],['true','是'],['false','否']],help);
function textArea(label,name,value,rows=4){return `<div class="field"><label for="f-${esc(name)}">${esc(label)}</label><textarea id="f-${esc(name)}" name="${esc(name)}" rows="${rows}">${esc(value)}</textarea></div>`;}
function showModal(title,body,wide=false){const entryGroup=$('.project-drawer [data-entry-group]')?.dataset.entryGroup||$('.school-detail')?.dataset.entryGroup||$('.project-detail')?.dataset.entryGroup||'application';documentLoader.cancel();reviewingDocument=null;modalReturn=document.activeElement;$('#modal-root').innerHTML=`<div class="modal-backdrop"><section class="modal ${wide?'wide':''}" data-entry-group="${entryGroup}" role="dialog" aria-modal="true" aria-labelledby="modal-title"><div class="modal-head"><h2 id="modal-title">${esc(title)}</h2><button class="icon-btn" data-act="close" aria-label="关闭">${icon('close')}</button></div><div class="modal-body">${body}</div></section></div>`;document.body.style.overflow='hidden';$('#app').inert=true;if(projectDrawer.element)projectDrawer.element.inert=true;setTimeout(()=>$('.modal input,.modal textarea,.modal select,.modal button')?.focus(),30);}
function closeModal(){if($('.modal [data-dirty="true"]')&&!confirm('关闭会丢弃尚未保存的修改。继续关闭？'))return;documentLoader.cancel();reviewingDocument=null;$('#modal-root').innerHTML='';document.body.style.overflow=projectDrawer.element?'hidden':'';$('#app').inert=Boolean(projectDrawer.element);if(projectDrawer.element)projectDrawer.element.inert=false;modalReturn?.focus({preventScroll:true});studentDraft=null;editDraft=null;}
function formError(form,message){let el=form.querySelector('.error-box');if(!el){el=document.createElement('div');el.className='error-box';el.setAttribute('role','alert');form.prepend(el);}el.textContent=message;el.scrollIntoView({block:'nearest'});}
function routeCatalog() {
 return catalogForHash(location.hash);
}
function hasCatalog({view,target}) {
 if(!data)return false;
 if(!data.catalogView||view==='selection')return true;
 if(view===data.catalogView&&target===data.catalogTarget)return true;
 return view==='program'&&Array.isArray(program(target)?.language);
}
let dataRequest=0, profileRequest=0, nextMatchId='';
const recentSchools=new Map();
function currentProfile(id){
 return !!id && $('#profile-content')?.dataset.student===id && location.hash==='#student/'+id;
}
function profileGuard(id){
 const node=$('#profile-content'), seq=++profileRequest, epoch=routeEpoch;
 return ()=>seq===profileRequest && epoch===routeEpoch && node===$('#profile-content') && currentProfile(id);
}
function validMatch(){return match&&currentProfile(match.student.id)}
async function restoreSchool(scope,current){
 const saved=recentSchools.get(scope.target);
 if(!saved||saved.until<Date.now())return false;
 const check=await api('/revision');
 if(!current())return true;
 if(check.userId!==auth?.id||check.revision!==saved.revision||data.revision!==saved.revision){
   recentSchools.clear();return false;
 }
 data={...data,...saved.fields};return true;
}
async function refreshData(scope={view:'full'},current=()=>true) {
 const request=++dataRequest;
 const path=bootstrapPath(scope), initial=window.sguInitialBootstrap;
 delete window.sguInitialBootstrap;
 const started=initial?.path===sguPath('/api'+path)?await initial.response:null;
 const fresh=started?await readApiResponse(started):await api(path);
 if(request!==dataRequest||!current())return false;
 fresh.documents=fresh.documents.map(d=>mergeDocumentSnapshot(data?.documents.find(old=>old.id===d.id),d));
 rememberPresentedMajors(fresh.programs);
 if(auth?.id!==fresh.user?.id || data?.revision!==fresh.revision)recentSchools.clear();
 if(scope.view==='school' && fresh.catalogView==='school'){
   const {programs,catalogView,catalogTarget,catalogReferences,unlistedPrograms}=fresh;
   recentSchools.set(scope.target,{revision:fresh.revision,until:Date.now()+180000,fields:{programs,catalogView,catalogTarget,catalogReferences,unlistedPrograms}});
   if(recentSchools.size>5)recentSchools.delete(recentSchools.keys().next().value);
 }
 data=fresh;csrf=data.csrf;auth=data.user;applyDocumentSnapshots(data.documents);
 return true;
}
function shell(){const r=location.hash.slice(1).split('/')[0]||'students';const active=r==='student'?'students':['program','school'].includes(r)?'programs':r;const menu=[['students','students','学生与匹配'],['ask','ask','条件问答'],['programs','school','学校与项目'],['library','file','资料维护'],['history','history','修改记录']];const current=menu.find(m=>m[0]===active)?.[2]||(active==='settings'?'团队设置':'工作台');
 const schoolName=r==='school'?decodeURIComponent(location.hash.split('/')[1]||''):'';
 const displayName=data?.team?.find(person=>person.id===auth.id)?.name || auth.login;
 const roleLabel=auth.role==='admin'?'管理员':auth.role==='member'?'员工':auth.role;
 const accountMeta=[roleLabel,auth.login!==displayName?auth.login:''].filter(Boolean).join(' · ');
 $('#app').innerHTML=`<div class="shell"><aside class="sidebar">
   <div class="ty-group-brand"><img src="${sguPath('/ui/brand.svg')}" alt="途洋集团"></div>
   <a href="#students" class="ty-badge"><div><strong>SGU</strong><span>项目选校</span></div><img src="${sguPath('/ui/module.webp')}" alt=""></a>
   <div class="nav-title">业务导航</div><nav class="nav" aria-label="主导航">${menu.map(([id,ic,name])=>`<a href="#${id}" class="${active===id?'active':''}" ${active===id?'aria-current="page"':''} title="${name}">${icon(ic)}<span>${name}</span></a>`).join('')}</nav>
   <div class="ty-management"><p class="ty-nav-heading">管理</p><a class="ty-settings" href="#settings" ${active==='settings'?'aria-current="page"':''}>${icon('settings')}<span>团队设置</span></a></div>
   <section class="ty-account" aria-label="当前账号">
     <div class="ty-account__identity">
       <span class="ty-account__avatar" aria-hidden="true">${esc(Array.from(displayName)[0])}</span>
       <span class="ty-account__copy"><strong class="ty-account__name" title="${esc(displayName)}">${esc(displayName)}</strong>
       <span class="ty-account__meta" title="${esc(accountMeta)}">${esc(accountMeta)}</span></span>
     </div>
     <div class="ty-account__tools" role="group" aria-label="账号操作">
       ${usesTyai()?'<a class="ty-account__action" href="/?view=workspace" aria-label="返回 TYAI 工作台" title="返回 TYAI 工作台"><span class="ty-account__icon" data-icon="home" aria-hidden="true"></span>工作台</a>':''}
       ${usesTyai()?'<a class="ty-account__action" href="/account" aria-label="个人账号" title="个人账号"><span class="ty-account__icon" data-icon="user" aria-hidden="true"></span>账号</a>':''}
       <button type="button" class="ty-account__action" data-action="logout" data-act="logout" aria-label="退出登录" title="退出登录"><span class="ty-account__icon" data-icon="logout" aria-hidden="true"></span>退出</button>
     </div>
   </section>
 </aside><div class="workspace"><header class="topbar ty-topbar"><div class="breadcrumbs ty-crumb">${icon('school')}<span>集团工作台</span>${icon('chevron')}<tyai-module>SGU</tyai-module>${icon('chevron')}${schoolName?`<a href="#programs">学校与项目</a>${icon('chevron')}<strong>${esc(schoolName)}</strong>`:`<strong>${esc(current)}</strong>`}</div>${auth.role==='admin'?'<div class="ty-density" role="group" aria-label="列表密度"></div>':''}<span class="ty-day">${new Date().toLocaleDateString('zh-CN',{year:'numeric',month:'long',day:'numeric',weekday:'long'})}</span></header><div id="update-banner"></div><main id="main" class="main" tabindex="-1"></main></div></div>`;
 mountDensity($('.ty-density'),auth.id);
}
function pageHead(title,subtitle,actions='',count='',countId=''){
  return `<div class="pagehead desk-head">
    <div class="desk-heading"><h1>${esc(title)}</h1>
      ${count||countId?`<strong class="desk-count" ${countId?`id="${esc(countId)}" aria-live="polite"`:''}>${esc(count)}</strong>`:''}
      <p>${esc(subtitle)}</p>
    </div>
    ${actions?`<div class="flex desk-actions">${actions}</div>`:''}
  </div>`;
}
function dashboardOfferingLinks(schools) {
 return schools.flatMap(school => school.offerings.map(offering => {
  const p = offering.programs[0], grouped = offering.programs.length > 1;
  const href = grouped ? schoolHref(school.name) : '#program/' + p.id;
  const subtitle = grouped ? offering.entry : p.direction;
  return `<a href="${esc(href)}" class="project-mini"><span class="monogram program-code" aria-hidden="true">${icon('graduation')}</span><div><strong title="${esc(p.catalogOffering?.englishName || programOriginalTitle(p))}">${esc(offering.title)}</strong><div class="muted">${esc(subtitle)}</div></div>${icon('chevron')}</a>`;
 })).join('');
}
function dashboard(){const schools=groupSchools(data.programs);$('#main').innerHTML=pageHead('学生与匹配','按学生情况查找可申请项目。',button(icon('plus')+' 新建学生','new-student','','primary'),data.students.length+' 位学生','student-count')+`<div class="stats"><div class="stat"><span>团队学生</span><strong>${data.students.length}</strong><small>位</small></div><div class="stat"><span>已收录项目</span><strong>${schools.reduce((count,s)=>count+s.offerings.length,0)}</strong><small>个</small></div><div class="stat"><span>语言考试门槛</span><strong>${data.programs.reduce((a,p)=>a+(p.languageCount??p.language.length),0)}</strong><small>条</small></div><div class="stat"><span>招生轮次</span><strong>${data.programs.reduce((a,p)=>a+p.rounds.length,0)}</strong><small>组</small></div></div><div class="workspace-columns"><div><section class="panel section"><div class="panel-head"><h2>学生档案</h2><span class="muted small">团队共享 · 修改可追溯</span></div><div class="toolbar student-filters"><span class="muted small">共 ${data.students.length} 位学生</span><label class="search">${icon('search')}<input id="student-search" aria-label="搜索学生" placeholder="搜索姓名、学校或课程"></label>${toggleMarkup}</div><div id="student-list"></div></section><div class="note">匹配结果分别展示申请资格、申请窗口、材料待办和个人偏好。</div></div><aside class="right-rail"><section class="panel mini section"><h3>当前项目库</h3><p>${schools.length} 所学校 · ${schools.reduce((count,s)=>count+s.offerings.length,0)} 个项目</p>${dashboardOfferingLinks(schools)}</section><section class="panel mini section"><h3>先问一个问题</h3><p style="margin-bottom:13px">不确定从哪里找？把筛选条件直接写出来。</p>${['不需要SAT或ACT的项目','哪些项目不需要面试？','雅思6分能考虑哪些项目？'].map(q=>`<button class="quick-question" data-act="ask-preset" data-question="${esc(q)}">${esc(q)}${icon('arrow')}</button>`).join('')}</section></aside></div>`;renderStudentRows();}
function renderStudentRows(){const term=($('#student-search')?.value||'').toLowerCase();const ss=data.students.filter(s=>[s.name,s.school,s.curriculum].join(' ').toLowerCase().includes(term));$('#student-count').textContent=ss.length+' 位学生';$('#student-list').innerHTML=ss.length?`<div class="table-wrap"><table class="student-table"><thead><tr><th>学生 / 就读学校</th><th>课程与成绩</th><th>目标入学</th><th>操作</th></tr></thead><tbody>${ss.map(s=>`<tr data-peek-key="${esc(s.id)}"><td><div class="peek-student">${previewButton(s.name,esc)}<a href="#student/${s.id}" class="student-name"><span class="avatar">${esc(s.name.slice(0,1))}</span><span><strong>${esc(s.name)}</strong><small>${esc(s.school||'学校待补充')}</small></span></a></div></td><td><div>${esc(s.curriculum||'课程待补充')}</div><small class="muted">${esc(s.exams?.length?s.exams.map(e=>`${e.exam==='IELTS Academic Module'?'IELTS':e.exam} ${e.score??'—'}`).join(' / '):'语言成绩待补充')}</small></td><td>${esc(s.intake||'待确定')}<small class="muted" style="display:block">${esc(s.educationStatus==='expected'?'预计毕业':s.educationStatus==='completed'?'已取得资格':'毕业状态待核实')}</small></td><td><a class="btn sm" href="#student/${s.id}">查看档案 ${icon('chevron')}</a></td></tr>`).join('')}</tbody></table></div>`:empty('没有找到学生','新建档案，或调整搜索条件。');
 const frame=$('#student-list');
 frame.classList.remove('is-open');
 mountPreview({frame,toggle:$('.student-filters .peek-toggle'),heading:'学生详情',esc,describe:id=>{
   const s=ss.find(row=>String(row.id)===id);
   if(!s)return;
   return {title:s.name,subtitle:s.school||'学校待补充',badge:s.intake,href:'#student/'+s.id,action:'查看完整档案',tabs:[
     {label:'学生概况',facts:[['就读学校',s.school],['课程',s.curriculum],['目标入学',s.intake],['毕业状态',s.educationStatus==='expected'?'预计毕业':s.educationStatus==='completed'?'已取得资格':'待核实']]},
     {label:'考试成绩',notes:s.exams?.length?s.exams.map(x=>[x.exam,String(x.score??'—')]):[['语言考试','暂无考试成绩']]},
   ]};
 }});
}
async function profile(id){const s=student(id);if(!s){$('#main').innerHTML=empty('学生不存在');return;}$('#main').innerHTML=pageHead(s.name+'的选校档案','资料未填写的部分保持待核实，目标分数仅用于模拟。',button(icon('edit')+' 编辑资料','edit-student',`data-id="${id}"`)+button(icon('refresh')+' 开始匹配','match',`data-id="${id}"`,'primary'),s.intake?s.intake+' 入学':'入学期待定')+`<section class="panel section profile-summary"><div class="profile-hero"><div class="avatar">${esc(s.name[0])}</div><div><div class="flex"><h2>${esc(s.name)}</h2></div><p class="muted">${esc(s.school||'学校未填写')}　${esc(s.curriculum||'课程待核实')}</p></div></div><div class="profile-grid">${[['资格类型',qualificationSummary(s)||'未填写'],['资格取得',s.graduationDate||'日期待核实'],['国籍',(s.nationalities||[]).join(' / ')||'未填写'],['语言成绩',s.exams?.map(e=>`${e.exam} ${e.score??'—'}`).join(' / ')||'未填写']].map(([l,v])=>`<div class="info-cell"><small>${l}</small><strong>${esc(v)}</strong></div>`).join('')}</div></section><div class="tabs section profile-tabs"><button class="tab active" data-act="profile-tab" data-tab="results">项目匹配</button><button class="tab" data-act="profile-tab" data-tab="materials">材料准备</button><button class="tab" data-act="profile-tab" data-tab="candidates">候选清单 <span class="small">${s.candidates?.length||0}</span></button><button class="tab" data-act="profile-tab" data-tab="history">匹配历史</button></div><div id="profile-content" data-student="${id}">${empty('开始一次有依据的匹配','点击“开始匹配”，逐项检查学历、语言和身份条件。')}</div>`;match=null;}
let resultFilter='all';
function checkRows(checks){return checks.map(c=>`<div class="check ${esc(c.state)}">${icon(c.state==='pass'?'check':c.state==='fail'?'close':c.state==='conditional'?'clock':'alert')}<div><strong>${esc(c.label)}</strong>${c.reason?`<p class="muted small">${copy(c.reason)}</p>`:''}</div>${evidence(c.source)}</div>`).join('');}
function renderMatches(){if(!validMatch())return;const results=match.results.filter(r=>resultFilter==='all'||r.state===resultFilter);const stale=match.programs.some(p=>program(p.id)?.version!==p.version);const s=match.student;$('#profile-content').innerHTML=`${match.simulation?'<div class="note warning section">模拟匹配包含目标分数，不代表学生已经取得对应成绩。</div>':''}${stale?'<div class="note warning section">部分项目规则已有更新。这份结果保留原版本，可重新匹配比较。</div>':''}<div class="between section wrap"><div><h2>匹配结果 · ${esc(s.name)} <span class="muted small">${match.results.length} 个项目轮次</span></h2><p class="muted small">${fmt(match.createdAt)} · ${esc(match.actor)} · 学生资料 v${s.revision}</p></div><div class="flex">${button('用目标成绩模拟','simulate',`data-id="${s.id}"`,'sm')}${button(icon('download')+' 导出结果','export-match','','sm')}</div></div><div class="tabs section">${[['all','全部'],['pass','符合条件'],['conditional','附条件'],['unknown','待核实'],['fail','当前不满足']].map(([k,n])=>`<button class="tab ${resultFilter===k?'active':''}" data-act="result-filter" data-filter="${k}">${n} <small>${k==='all'?match.results.length:match.results.filter(r=>r.state===k).length}</small></button>`).join('')}</div><section class="panel">${results.length?results.map((r,i)=>{const p=match.programs.find(p=>p.id===r.programId);const key=`${r.programId}:${r.roundId}`;return `<article class="result"><div class="result-summary"><span class="monogram program-code" aria-hidden="true">${icon('graduation')}</span><div class="grow"><h3><a href="#program/${r.programId}" title="${esc(programOriginalTitle(p))}">${esc(displayName(p,match.programs))}</a></h3><p>${esc(r.intake)} 入学 · 第${r.round}轮 · 规则 v${r.version}${r.path?` · 适用资格：${esc(p.paths.find(path=>path.id===r.path)?.label||'待核实')}`:''}</p></div>${badge(stateName[r.state],r.state)}${badge(r.window.label,r.window.status)}<button class="icon-btn" data-act="toggle-result" data-index="${match.results.indexOf(r)}" aria-label="展开${esc(r.programName)}判断依据" aria-expanded="false">${icon('chevron')}</button></div><div class="result-details hidden" id="result-${match.results.indexOf(r)}"><div class="grid2 section"><div class="check-group">${r.generalEducation?`<h4>日本大学一般入学资格 ${badge(stateName[r.generalEducation.state],r.generalEducation.state)}</h4><details><summary>查看一般入学资格路径与待核实项</summary>${r.generalEducation.paths.map(path=>`<details ${path.state==='pass'||path.state==='conditional'?'open':''}><summary>${esc(path.label)} ${badge(stateName[path.state],path.state)}</summary>${checkRows(path.checks)}</details>`).join('')}<a href="${esc(r.generalEducation.source.url)}" target="_blank" rel="noopener">MEXT 依据</a></details>`:''}<h4>项目学历资格 ${badge(stateName[r.education.state],r.education.state)}</h4>${r.education.paths.map(path=>`<details ${path.state==='pass'||path.state==='conditional'?'open':''}><summary>${esc(path.label)} ${badge(stateName[path.state],path.state)}</summary>${path.attempts?.length>1?path.attempts.map(a=>`<details><summary>${esc(a.qualificationName||'未填写资格')} ${badge(stateName[a.state],a.state)}</summary>${checkRows(a.checks)}</details>`).join(''):checkRows(path.checks)}</details>`).join('')}</div><div class="check-group"><h4>英语证明 ${badge(stateName[r.language.state],r.language.state)}</h4>${r.language.attempts.length?r.language.attempts.map(a=>`<div class="check ${a.state}">${icon(a.state==='pass'?'check':'alert')}<div><strong>${esc(a.label)}</strong><p class="muted small">${copy(a.reason)}</p>${checkRows(a.checks||[])}</div>${evidence(a.source)}</div>`).join(''):'<p class="muted small">未提供可用的实际考试成绩</p>'}${r.language.waivers.map(w=>`<details><summary>${esc(w.label)} ${badge(stateName[w.state],w.state)}</summary>${checkRows(w.checks)}</details>`).join('')}</div></div>${r.hard.length?`<div class="check-group section"><h4>其他适用条件</h4>${checkRows(r.hard)}</div>`:''}${r.conditions.length?`<div class="note section">${r.conditions.map(esc).join('<br>')}</div>`:''}${r.missing.length?`<div class="note warning section">待核实：${r.missing.map(esc).join('；')}</div>`:''}<div class="grid2 section"><div><h4>申请窗口</h4><p class="muted small">${p.rounds.find(x=>x.id===r.roundId)?.applyStart} 10:00 至 ${p.rounds.find(x=>x.id===r.roundId)?.applyEnd} 23:00（日本时间）</p></div><div><h4>材料与偏好</h4><p class="muted small">必需材料待准备 ${r.materials.filter(m=>m.required&&m.preparation!=='ready'&&m.stage==='申请').length} 项；不改变资格结论。</p>${r.preferences.map(pr=>`<p class="small">${esc(pr.label)}：${badge(pr.state==='pass'?'符合偏好':pr.state==='fail'?'不符偏好':'待核实',pr.state)} ${esc(pr.reason)}</p>`).join('')}</div></div><div class="between wrap"><a class="link" href="#program/${r.programId}">查看完整项目要求</a>${button('交接摘要','handoff',`data-index="${match.results.indexOf(r)}"`,'sm')}${button((student(s.id).candidates||[]).includes(key)?'移出候选清单':'加入候选清单','candidate',`data-key="${key}" data-student="${s.id}"`,'sm')}</div></div></article>`;}).join(''):empty('这一组没有结果','可切换其他分组；未收录的入学期不会自动套用旧年份要求。')}</section><p class="feedback-line">结论仅判断已收录的公开申请条件，录取由学校评审决定。材料准备状态和申请窗口单独显示。</p>`;}
async function profileTab(tab,page=1){const id=$('#profile-content').dataset.student,s=student(id),current=profileGuard(id);if(!current())return;$$('[data-act="profile-tab"]').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));if(tab==='results'){if(match)renderMatches();else $('#profile-content').innerHTML=empty('尚未进行匹配','点击上方“开始匹配”查看条件与证据。');}
if(tab==='materials'){const all=new Map();data.programs.forEach(p=>p.materials.forEach(m=>{if(!all.has(m.id))all.set(m.id,{...m,programs:[]});all.get(m.id).programs.push(p.id);}));$('#profile-content').innerHTML=`<section class="panel"><div class="panel-head"><h2>材料准备</h2><span class="muted small">准备状态与实质资格分开记录</span></div><div class="panel-body"><div class="note section">这里记录材料是否已准备；推荐信数量、文书篇数及适用对象仍以项目详情为准。历史匹配中的材料状态保持原样。</div><form id="materials-form" data-id="${id}"><div class="form-grid">${[...all.values()].map(m=>select(m.label,'material.'+m.id,s.materials?.[m.id]||'unknown',Object.entries(preparationName),`${m.stage} · ${m.required?'按适用条件必需':'可选'} · ${m.programs.join(' / ')}`)).join('')}</div><div class="form-actions"><button class="btn primary" type="submit">保存准备状态</button></div></form></div></section>`;}
if(tab==='candidates'){const checks=await api('/combination',{selections:s.candidates||[]});if(!current())return;$('#profile-content').innerHTML=`<section class="panel section"><div class="panel-head"><h2>候选清单</h2><span class="muted small">单项目匹配后，再核对申请组合</span></div>${s.candidates?.length?s.candidates.map(key=>{const [pid,rid]=key.split(':'),p=program(pid),r=p?.rounds.find(r=>r.id===rid);return p&&r?`<div class="file-row"><span class="monogram program-code" aria-hidden="true">${icon('graduation')}</span><div class="grow"><a href="#program/${pid}"><strong title="${esc(programOriginalTitle(p))}">${esc(displayName(p))}</strong></a><p class="muted small">${r.intake}入学 · 第${r.period}轮</p></div>${button('移除','candidate',`data-key="${key}" data-student="${id}"`,'sm')}</div>`:'';}).join(''):empty('还没有候选项目','从匹配结果或项目详情加入清单。')}</section><section class="panel"><div class="panel-head"><h2>组合规则检查</h2></div><div class="panel-body">${checks.length?checks.map(c=>`<div class="check ${c.state}">${icon(c.state==='pass'?'check':'alert')}<div><strong>${esc(c.label)}</strong><p class="muted">${copy(c.detail)}</p></div>${evidence(c.source)}</div>`).join(''):'<p class="muted">加入项目后自动检查并申及跨轮规则。</p>'}</div></section>`;}
if(tab==='history'){const hs=await api('/matches?studentId='+encodeURIComponent(id)+'&page='+page);if(!current())return;$('#profile-content').innerHTML=`<section class="panel">${hs.length?hs.map(h=>`<div class="timeline-row"><small class="muted">${fmt(h.createdAt)}</small><div><strong>${h.simulation?'模拟':'实际成绩'}匹配</strong><p>${esc(h.actor)} · 符合 ${h.counts.pass} / 附条件 ${h.counts.conditional} / 待核实 ${h.counts.unknown} / 不满足 ${h.counts.fail}</p></div><div class="flex">${button('查看快照','load-match',`data-id="${h.id}"`,'sm')}${button('与最新规则比较','compare-match',`data-id="${h.id}"`,'sm')}</div></div>`).join(''):empty(page>1?'已到最后一页':'尚无匹配历史')}<div class="flex">${page>1?button('上一页','history-page','data-page="'+(page-1)+'"','sm'):''}${hs.length===30?button('下一页','history-page','data-page="'+(page+1)+'"','sm'):''}</div></section>`;}}
let catalogMode='list';
function programFee(p){
 const fee=p.tuition;
 if(!fee||fee.status!=='published')return '未注明';
 if(!Number.isFinite(fee.amount))return '按适用条件核对';
 return [fee.amount.toLocaleString('zh-CN'),fee.currency,fee.period && '/ '+fee.period].filter(Boolean).join(' ');
}
function roundLabel(r){
 return [r.intake,r.period!=null?'第'+r.period+'轮':''].filter(Boolean).join(' · ') || '轮次待核对';
}
function projectPreview(id){
 const p=program(id);
 if(!p)return;
 return {title:displayTitle(p),subtitle:p.school,badge:p.year?p.year+' 入学':'',href:'#program/'+p.id,action:'查看完整项目',tabs:[
   {label:'项目概况',facts:[['学校',p.school],['申请类型',programEntryLabel(p)],['学费',programFee(p)],['入学期',[...new Set(p.rounds.map(r=>r.intake))].join(' / ')]],
     notes:[['项目全称',programFullName(p)],['专业',getProgramMajors(p).join('、')||'详见项目原文'],...(p.tuition?.detail?[['收费说明',p.tuition.detail]]:[])]},
   {label:'申请轮次',notes:p.rounds.length?p.rounds.map(r=>[roundLabel(r),(r.applyStart||'待核对')+' 至 '+(r.applyEnd||'待核对')]):[['申请轮次','详情请核对招生简章']]},
 ]};
}
function programsPage(){
 const intakes=[...new Set(data.programs.flatMap(p=>p.rounds.map(r=>r.intake)))].sort();
 $('#main').innerHTML=pageHead('学校与项目','按专业和入学期筛选，再查看学校及项目的申请要求。','','','program-count')+`<section class="catalog-workspace"><div class="toolbar"><label class="search">${icon('search')}<input id="program-search" aria-label="搜索学校或项目" placeholder="搜索学校、项目或专业" value="${esc(programFilters.text)}"></label><div class="flex program-filter-controls">${filterSelect('专业','program-major',programFilters.major,majorOptions(data.programs))}${filterSelect('入学期','program-intake',programFilters.intake,[['','全部入学期'],...intakes])}</div><div class="peek-options"><button type="button" class="btn sm" data-mode="list">列表</button><button type="button" class="btn sm" data-mode="cards">卡片</button>${toggleMarkup}</div></div><div id="program-list"></div></section>`;
 for(const b of $$('.peek-options [data-mode]'))b.onclick=()=>{catalogMode=b.dataset.mode;renderProgramRows()};
 renderProgramRows();
}
function renderProgramRows(){
 const text=$('#program-search')?.value||'',q=text.trim().toLowerCase(),intake=$('[name="program-intake"]')?.value||'',major=$('[name="program-major"]')?.value||'';
 Object.assign(programFilters,{text,intake,major});
 const schools=groupSchools(data.programs.filter(p=>(!intake||p.rounds.some(r=>r.intake===intake))&&(!major||matchesMajors(p,major))&&(!q||[p.school,p.catalogOffering?.name,p.catalogOffering?.englishName,p.catalogOffering?.track,displayTitle(p),programFullName(p),programEntryLabel(p),p.code,p.id,p.name,p.englishName,p.direction,p.channel,...getProgramMajors(p)].join(' ').toLowerCase().includes(q))));
 for(const s of schools)schoolFilters.set(s.name,{...(schoolFilters.get(s.name)||{}),major});
 $('#program-count').textContent=`${schools.length} 所学校 · ${schools.reduce((count,s)=>count+s.offerings.length,0)} 个项目`;
 const frame=$('#program-list'),toggle=$('.peek-options .peek-toggle');
 frame.classList.remove('is-open');
 for(const b of $$('.peek-options [data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===catalogMode));
 clearPreview();
 toggle.hidden=catalogMode==='cards';
 if(catalogMode==='cards'){
   frame.classList.remove('peek-frame');
   $('#program-list').innerHTML=schools.length?schools.map(s=>`<article class="school-card"><div class="school-card-title"><div class="school-emblem">${icon('school')}</div><div><h2><a href="${schoolHref(s.name)}">${esc(s.name)}</a></h2><p>${[...new Set(s.programs.map(p=>p.year))].sort().map(esc).join(' / ')} 入学 · ${s.offerings.length} 个符合条件的项目</p></div><a class="btn primary sm" href="${schoolHref(s.name)}">查看学校 ${icon('chevron')}</a></div><div class="school-card-programs">${s.offerings.slice(0,8).map(p=>`<span title="${esc(p.programs[0].catalogOffering?.englishName || programOriginalTitle(p.programs[0]))}"><strong>${esc(p.title)}</strong><small class="school-program-channels">${esc(p.entry)}</small>${renderMajors(p.programs,esc)}</span>`).join('')}${s.offerings.length>8?`<a href="${schoolHref(s.name)}">查看全部 ${s.offerings.length} 个项目 ${icon('chevron')}</a>`:''}</div><p class="school-card-foot">学历资格 · 语言与豁免 · 申请材料 · 申请轮次 · 项目特殊要求</p></article>`).join(''):empty('没有符合筛选条件的学校','可选择全部专业、全部入学期，或清空搜索。');
   return;
 }
 const records=schools.flatMap(s=>s.programs);
 frame.innerHTML=records.length?`<div class="panel peek-scroll"><table aria-label="项目与申请轮次">
   <thead><tr><th>学校</th><th>项目</th><th>申请类型</th><th>入学期 / 轮次</th><th>申请截止日</th><th>学费</th><th>操作</th></tr></thead>
   <tbody>${records.map(p=>{
     const rounds=p.rounds.filter(r=>!intake||r.intake===intake);
     return `<tr data-peek-key="${esc(p.id)}"><td>${previewButton(displayTitle(p),esc)}<a href="${schoolHref(p.school)}">${esc(p.school)}</a></td>
       <td class="offer-title"><a href="#program/${esc(p.id)}" title="${esc(programOriginalTitle(p))}">${esc(displayTitle(p))}</a>
         <small>${esc(getProgramMajors(p).join('、'))}</small></td>
       <td>${esc(programEntryLabel(p))}</td><td>${rounds.map(r=>esc(roundLabel(r))).join('<br>')||'待核对'}</td>
       <td>${rounds.map(r=>esc(r.applyEnd||'待核对')).join('<br>')||'待核对'}</td>
       <td>${esc(programFee(p))}</td><td><a class="btn sm" href="${schoolHref(p.school)}">查看学校 ${icon('chevron')}</a></td></tr>`;
   }).join('')}</tbody></table></div>`:empty('没有符合筛选条件的学校','可选择全部专业、全部入学期，或清空搜索。');
 mountPreview({frame,toggle,heading:'项目详情',esc,describe:projectPreview});
}
const compareGroups=new Map();
let scopeOnly=false;
function schoolPage(name,keepSearch=false){
 const filters=schoolFilters.get(name)||{};
 const group=schoolYearPrograms(name,data.programs,{...filters,major:''});
 const groupKey=JSON.stringify([name,group.year,group.entryGroup]);
 const search=keepSearch?($('[data-school-project-search]')?.value||''):'';
 selectedCompare=compareGroups.get(groupKey)||new Set();
 compareGroups.set(groupKey,selectedCompare);
 const allIds=new Set(group.programs.map(p=>p.id));
 for(const id of selectedCompare)if(!allIds.has(id))selectedCompare.delete(id);
 if(!keepSearch||!selectedCompare.size)scopeOnly=false;
 schoolController?.dispose();
 projectDrawer.close({restoreFocus:false});
 const options={esc,icon,tag,button,evidence,showSources:showDetailedSources,documents:data.documents,catalogReferences:data.catalogReferences,selectedCompare,deferSections:true};
 // Keep the searchable list independent of the selected requirements and their sources.
 if(scopeOnly)options.requirementPrograms=group.programs.filter(p=>selectedCompare.has(p.id));
 schoolOverview=createSchoolOverview(name,data.programs,options,filters);
 $('#main').innerHTML=schoolOverview.html;
 const root=$('.school-detail');if(!root)return;
 schoolController=mountSchoolOverview(root,schoolOverview,{openProject:openSchoolProject,onEntryChange:entryGroup=>{
  schoolFilters.set(name,{...(schoolFilters.get(name)||{}),entryGroup});
  schoolPage(name);
  schoolController.reveal('projects');
  $('[data-school-entry="'+entryGroup+'"]').focus({preventScroll:true});
 },onError:error=>toast(error.message)});
 const bar=document.createElement('div');bar.className='flex wrap';bar.id='comparison-list';
 root.querySelector('.school-entry-bar')?.append(bar);
 const input=root.querySelector('[data-school-project-search]');
 if(input){
  root.addEventListener('input',event=>{if(event.target===input)updateCompareCount()});
  if(search){input.value=search;input.dispatchEvent(new Event('input',{bubbles:true}));}
 }
 const projects=root.querySelector('.school-project-scroll');
 if(projects){
  const frame=document.createElement('div');
  projects.before(frame);
  frame.append(projects);
  for(const link of projects.querySelectorAll('.school-project-link')){
   const row=link.closest('tr');
   row.dataset.peekKey=link.getAttribute('href').split('/')[1];
   row.tabIndex=0;
  }
  const toolbar=root.querySelector('.school-projects .toolbar');
  toolbar.insertAdjacentHTML('beforeend',toggleMarkup);
  const refreshPreview=mountPreview({frame,toggle:toolbar.querySelector('.peek-toggle'),heading:'项目详情',esc,describe:projectPreview});
  root.addEventListener('input',event=>{if(event.target===input)refreshPreview()});
  projects.addEventListener('toggle',refreshPreview,true);
 }else clearPreview();
 updateCompareCount();
 const section=location.hash.split('/')[2];if(section)schoolController.reveal(section);
}
const projectDrawer=createProjectDrawer({esc,icon,hasModal:()=>Boolean($('.modal')),render:p=>renderProjectDetail(p,{esc,icon,tag,button,evidence,showSources:showDetailedSources,allPrograms:data.programs,catalogReferences:data.catalogReferences,documents:data.documents,programLabel:p=>schoolOverview?.labels.get(p.id)||programRequirementName(p),programTitle:p=>schoolOverview?.titles.get(p.id)||displayTitle(p)})});
function openSchoolProject(id,trigger){const p=program(id);if(p)projectDrawer.open(p,schoolOverview?.titles.get(p.id)||displayTitle(p),trigger);}
function updateCompareCount(){
 $$('[data-compare-count]').forEach(el=>el.textContent=selectedCompare.size);
 const bar=$('#comparison-list');
 if(!bar)return;
 const visible=new Set($$('[data-compare]').filter(el=>!el.closest('[hidden]')).map(el=>el.dataset.compare));
 const hidden=[...selectedCompare].filter(id=>!visible.has(id)).length;
 const labels=buildProgramLabels([...selectedCompare].map(program).filter(Boolean));
 bar.innerHTML=selectedCompare.size?
  '<span class="selection-total">已选 '+selectedCompare.size+' 项</span>'+
  [...selectedCompare].map(id=>{
    const label=esc(labels.get(id)||program(id)?.code||id);
    return button(label+' ×','remove-compare','aria-label="移除 '+label+'" data-id="'+esc(id)+'"','ghost sm');
  }).join('')+
  (hidden?'<span class="selection-total">筛选外 '+hidden+' 项</span>':'')+
  button(scopeOnly?'恢复全部要求':'仅看已选要求','scope-compare','','sm')+
  (!($('[data-act="compare-programs"]'))?button('比较所选项目','compare-programs','','sm'):''):'';
}
function compareChanged(){
 if(scopeOnly){schoolPage($('.school-detail').dataset.schoolName,true);return;}
 $$('[data-compare]').forEach(el=>el.checked=selectedCompare.has(el.dataset.compare));updateCompareCount();
}
function requirementsRows(rows){return rows.map(r=>`<div class="requirement"><div class="between"><h3>${esc(r.topic)}</h3><span>${tag(r.stage)} ${evidence({sourceId:'aohb27',page:r.page,quote:r.evidence,ruleId:r.id})}</span></div><p>${copy(r.detail)}</p>${r.nature==='建议'?badge('建议，不作硬性排除','conditional'):''}</div>`).join('');}
function projectPage(id){const p=program(id);if(!p){$('#main').innerHTML=empty('项目不存在');return;}$('#main').innerHTML=renderProjectDetail(p,{esc,icon,tag,button,evidence,requirementsRows,showSources:showDetailedSources,allPrograms:data.programs,catalogReferences:data.catalogReferences,documents:data.documents});const section=location.hash.split('/')[2];if(section)setTimeout(()=>$('#detail-'+section)?.scrollIntoView({block:'start'}),30);}

let queryRequest=0;
async function showQuery(body) {
 const request=++queryRequest, user=auth?.id;
 let result;
 if(body.text&&!data.capabilities.combinedQuery){
  const query=await api('/query/interpret',body);
  result=query.clarification?{query}:await api('/query',{query});
 }else result=await api('/query',body);
 if(request!==queryRequest||user!==auth?.id)return;
 queryDraft=result.query;
 queryResult=result.query.clarification?null:result;
 if(!$('#query-results'))return;
 if(body.text)renderQueryConditions();
 if(queryResult)renderQueryResults();else $('#query-results').replaceChildren();
}

function askPage(){ $('#main').innerHTML=pageHead('条件问答','输入条件，查找符合要求的项目。','',offeringCountText(data.programs))+`<div class="content-width query-workspace"><form id="ask-form" class="query-box section"><label for="question" class="sr-only">你的选校问题</label><textarea id="question" class="query-input" placeholder="例如：不需要 SAT 或 ACT，雅思 6 分可以申请哪些项目？">${esc(queryDraft?.text||'')}</textarea><div class="query-tools"><span class="muted small flex">${icon('search')}${data.capabilities.model?'语言模型辅助理解 · 依据已核对规则回答':'本地条件检索 · 支持考试、分数、入学期、面试等'}</span><button class="btn primary" type="submit">查询项目 ${icon('arrow')}</button></div></form><div class="flex wrap section">${['只有托福成绩就能申请的学校','2027年9月不需要面试的项目','哪些项目接受多邻国？','各项目的学费是多少？'].map(q=>`<button class="suggestion" data-act="ask-preset" data-question="${q}">${q}</button>`).join('')}</div><div id="query-conditions"></div><div id="query-results"></div></div>`;if(queryDraft)renderQueryConditions();if(queryResult)renderQueryResults();}
function renderQueryConditions(){if(!queryDraft)return;const q=queryDraft;$('#query-conditions').innerHTML=`${q.clarification?`<div class="note warning section"><strong>${esc(q.clarification)}</strong><p>请选择你的意思，避免把不同条件混为一谈。</p><div class="flex wrap" style="margin-top:12px">${button('英语证明只提交这一种考试','clarify',`data-choice="language"`,'sm')}${button('不另交SAT／ACT等学术考试','clarify',`data-choice="academic"`,'sm')}</div></div>`:''}<section class="query-conditions"><div class="between" style="margin-bottom:14px"><h3>我理解的筛选条件</h3><span class="muted small">可直接修正</span></div><form id="query-filter-form">${filterSelect('语言考试','exam',q.exam||'',[['','不限定'],...exams])}${field('考试成绩','maxScore',q.maxScore??'','number')}${filterSelect('目标入学','intake',q.intake||'',[['','全部已收录入学期'],['2027-04','2027年4月'],['2027-09','2027年9月']])}${filterSelect('专业','majors',(q.majors||[]).join('|'),majorQueryOptions(data.programs,q.majors||[]))}${filterSelect('学术考试','academic',q.academic,[['any','不限定'],['not-required','无须提交SAT／ACT']])}${filterSelect('面试','interview',q.interview,[['any','不限定'],['not-required','明确不需要面试']])}<button class="btn" type="submit" ${q.clarification?'disabled':''}>更新结果</button></form><p class="feedback-line">${esc(q.parserNote||'分数筛选仅比较对应总分／指定单项；有效期、考试形式及单项须结合学生核对。')}</p></section>`;}
function renderQueryResults(){const r=queryResult;if(!r)return;$('#query-results').innerHTML=`<div class="query-results"><div class="between section"><div><h2>${r.unsupported?.length?'资料范围不足':r.matched.length?`找到 ${offeringCountText(r.matched.map(x=>program(x.id)||x))} 符合查询条件`:'没有已确认符合的项目'}</h2><p class="muted small">${esc(r.coverage)}</p></div></div>${r.unsupported?.length?`<div class="note warning">${r.unsupported.map(esc).join('<br>')}</div>`:''}${r.matched.length?`<section class="panel section">${r.matched.map(x=>queryCard(x,false)).join('')}</section>`:''}${r.uncertain?.length?`<h3 class="section">${offeringCountText(r.uncertain.map(x=>program(x.id)||x))} 需要核实</h3><section class="panel section">${r.uncertain.map(x=>queryCard(x,true)).join('')}</section>`:''}${!r.matched.length&&!r.uncertain?.length&&!r.unsupported?.length?empty('没有符合本次条件的已收录项目','可以放宽筛选条件；本结果不代表其他学校或未收录年份。'):''}<div class="note">学历、文书、推荐信等其他要求仍需满足。“未注明”不等于“不需要”。如需判断具体学生，请关联学生档案。</div></div>`;}
function queryCard(x,uncertain){return `<article class="query-result"><div class="between"><div class="flex"><span class="monogram program-code" aria-hidden="true">${icon('graduation')}</span><div><h3><a href="#program/${x.id}" title="${esc(programOriginalTitle(program(x.id)||x))}">${esc(displayName(program(x.id)||x))}</a></h3><span class="muted small">${esc(x.school)} · 规则 v${x.version}</span></div></div>${badge(uncertain?'待核实':'符合查询条件',uncertain?'unknown':'pass')}</div><ul>${x.reasons.map(t=>`<li>${copy(t)}</li>`).join('')}</ul><div class="flex wrap">${x.sources.filter((s,i,a)=>a.findIndex(v=>String(v.page)===String(s.page))===i).slice(0,6).map(evidence).join('')}<a class="btn sm" style="margin-left:auto" href="#program/${x.id}">查看完整要求</a>${button('关联学生','select-student',`data-id="${x.id}"`,'sm')}</div></article>`;}

function studentForm(s){studentDraft=structuredClone(s||{name:'',intake:'2027-09',exams:[],materials:{},waiver:{},candidates:[]});const d=studentDraft;showModal(s?'编辑学生档案':'新建学生档案',`<form id="student-form"><div class="form-tabs">${['基本信息','学历与资格','语言与考试','其他信息'].map((t,i)=>`<button type="button" class="tab ${i===0?'active':''}" data-act="student-step" data-step="${i}">${i+1}. ${t}</button>`).join('')}</div><section data-step-panel="0"><details><summary>从一段文字整理信息</summary><div>${textArea('粘贴学生情况','studentText','','3')}${button(icon('spark')+' 整理到表单','parse-student','','sm')}<div id="parse-notes"></div></div></details><div class="form-grid">${field('学生姓名 *','name',d.name)}${field('出生日期','birthDate',d.birthDate,'date')}${field('就读学校','school',d.school)}${select('目标入学期','intake',d.intake,[['','待确定'],['2027-04','2027年4月'],['2027-09','2027年9月']])}${field('国籍（多国籍用逗号分隔）','nationalities',(d.nationalities||[]).join('，'))}${field('当前居住地 / 居留身份','residence',d.residence)}${triField('持有效日本居留身份','inJapanResident',d.inJapanResident)}${triField('是否属于澳大利亚国内学生类别','australianDomestic',d.australianDomestic,'GLA专用：澳洲公民、永居、人道签证及指定新西兰身份；不确定时保留待核实。')}</div></section><section class="hidden" data-step-panel="1">${renderEducationForm(d,data.programs,{esc,field,select,triField,textArea})}</section><section class="hidden" data-step-panel="2"><div class="between"><h3>每次考试单独记录</h3>${button(icon('plus')+' 添加成绩','add-exam','','sm')}</div><p class="muted small">保留考试日期、量表、总分和单项，不自动组合最高分。</p><div id="exam-blocks">${examBlocks(d.exams)}</div><details><summary>英语成绩豁免条件</summary><div class="form-grid">${triField('入学日前最近6年正式教育仅英语','waiver.sixYears',d.waiver?.sixYears,'GS / CRPS / ISSE；需核对整个6年期间。')}${triField('IB教学和考核全英语','waiver.ibEnglish',d.waiver?.ibEnglish,'GLA；除专门语言课程外。')}${triField('GLA Group A 国籍已核对','waiver.groupACitizen',d.waiver?.groupACitizen)}${triField('GLA指定体系至少1年Year 11/12英语教育','waiver.groupAEducation',d.waiver?.groupAEducation)}${triField('JDP指定体系Grade 9–12四年仅英语','waiver.jdpFourYears',d.waiver?.jdpFourYears)}${triField('JDP期间未修读ESL','waiver.noESL',d.waiver?.noESL)}</div></details></section><section class="hidden" data-step-panel="3"><div class="form-grid">${select('专业偏好','direction',d.direction,[['','不限定'],'人文与综合','国际关系','社会与政策','计算机与工程'])}${field('每学年学费预算（日元，可选）','budget',d.budget,'number')}${triField('可满足赴美财力要求（适用时）','financeSufficient',d.financeSufficient,'实质条件与财力证明是否已开具分别记录；不作当前申请门槛。')}<div class="span2">${textArea('顾问备注','notes',d.notes||'',4)}</div></div><div class="note" style="margin-top:20px">学校未注明的金额或门槛不会被自动补齐。预算及专业偏好单独筛选。</div></section><div class="form-actions"><span class="muted small" style="margin-right:auto">保存后团队可见</span>${button('取消','close')}<button class="btn primary" type="submit">保存学生档案</button></div></form>`,true);}
function examBlocks(list){return list.length?list.map((e,i)=>`<div class="exam-block"><div class="between"><h3>第 ${i+1} 次考试</h3>${button('移除','remove-exam',`data-index="${i}"`,'sm ghost')}</div><div class="exam-grid">${select('考试','exam.'+i+'.exam',e.exam||'TOEFL iBT',exams)}${select('成绩状态','exam.'+i+'.status',e.status||'actual',[['actual','实际取得'],['target','目标分数（模拟）']])}${field('总分／指定单项','exam.'+i+'.score',e.score,'number')}${select('TOEFL量表','exam.'+i+'.scale',e.scale,[['','待核实／不适用'],['0–120','0–120'],['1–6','1–6']])}${field('考试日期','exam.'+i+'.date',e.date,'date')}${field('成绩可取得日期','exam.'+i+'.availableDate',e.availableDate,'date')}${select('考试形式','exam.'+i+'.format',e.format,[['','待核实'],['center','常规官方考试（含DET）'],['home','TOEFL Home Edition'],['essentials','TOEFL Essentials'],['online','IELTS Online'],['one-skill','IELTS单科重考'],['institutional','机构考试 / TOEIC IP']])}${select('是否跨次拼分','exam.'+i+'.superscore',e.superscore??false,[['false','否，单次考试'],['true','是']])}${['reading','listening','writing','speaking'].map((k,j)=>field(['阅读','听力','写作','口语'][j],'exam.'+i+'.'+k,e[k],'number')).join('')}</div></div>`).join(''):`<div class="empty" style="padding:25px">还没有考试记录；可添加成绩，或填写下方豁免条件。</div>`;}
function gatherStudent(){const f=$('#student-form'),d=structuredClone(studentDraft),values=new FormData(f),booleans=['inJapanResident','australianDomestic','standard12','japanVocationalOnly','international12','japanDesignated12','designated11','shortSchool','preparatory','equivalency','japanEquivalency','individualReview','financeSufficient'];for(const [k,v] of values){if(k==='studentText'||k.startsWith('edu.'))continue;if(k.startsWith('exam.')){const [,i,key]=k.split('.');d.exams[i]??={id:crypto.randomUUID()};d.exams[i][key]=['score','reading','listening','writing','speaking'].includes(key)?(v===''?null:Number(v)):key==='superscore'?v==='true':v;}else if(k==='nationalities')d.nationalities=v.split(/[,，、]/).map(s=>s.trim()).filter(Boolean);else if(booleans.includes(k)||k.startsWith('waiver.'))setValue(d,k,v===''?null:v==='true');else if(['budget','academic.gpa','academic.scale'].includes(k))setValue(d,k,v===''?null:Number(v));else setValue(d,k,v.trim());}return gatherEducation(f,d,data.programs);}
function editor(p,copy=false,documentContext=null){editDocumentContext=documentContext;editDraft=structuredClone(p);if(copy){editDraft.id='';editDraft.version=0;editDraft.school='';editDraft.name='';editDraft.reviewNote='';}const d=editDraft;showModal(documentContext?'整理项目草稿 · '+p.school:copy?'复制为新项目':'编辑项目规则 · '+displayTitle(p),`<form id="program-form"><div class="note section">${documentContext?'可先保存草稿。请按本文件补全学历、成绩、轮次及来源页码，核对完成后再发布。':copy?'所有复制条件都需按新项目原文重新核对。':'保存后立即影响新的查询和匹配；历史结果保留原规则。'} 请填写原文依据，其他员工可查看修改记录。</div><div class="form-grid">${field('项目编号','id',d.id)}${field('项目名称','name',d.name)}${field('学校','school',d.school)}${field('英文全称','englishName',d.englishName)}${field('入学年份','year',d.year,'number')}${field('专业方向说明','direction',d.direction)}${field('招生通道','channel',d.channel)}${field('学位类型','degree',d.degree)}</div>${renderMajorEditor(d,esc)}<details open><summary>学费、筛选与组合申请</summary><div class="form-grid">${select('学费公布状态','tuition.status',d.tuition.status,[['unspecified','未注明'],['published','已公布']])}${field('学费金额','tuition.amount',d.tuition.amount,'number')}${select('币种','tuition.currency',d.tuition.currency,[['','待确认'],'JPY','USD','AUD','CNY'])}${select('计费周期','tuition.period',d.tuition.period,[['','待确认'],'学年','学期','全程'])}${select('面试','interview.status',d.interview.status,[['not-required','明确不要求'],['conditional','必要时要求'],['required','入围者必须参加'],['unspecified','未注明']])}${field('筛选说明','interview.detail',d.interview.detail)}${select('学术标准化考试','academicTests.status',d.academicTests.status,[['optional','可选'],['not-required','明确不要求'],['required','必需'],['unspecified','未注明']])}${select('允许多项目并申','combination.parallel',d.combination.parallel,[['allowed','允许'],['forbidden','不允许'],['unspecified','未注明']])}${select('允许跨轮重申','combination.reapply',d.combination.reapply,[['allowed','允许'],['forbidden','不允许'],['unspecified','未注明']])}${field('推荐信复用说明','combination.referenceReuse',d.combination.referenceReuse)}${field('材料复用说明','combination.materials',d.combination.materials)}</div></details><details><summary>语言考试门槛（${d.language.length}条）</summary><div><div class="form-grid section">${field('成绩有效年数','languagePolicy.validYears',d.languagePolicy.validYears,'number')}${triField('校方明确允许跨次拼分','languagePolicy.allowSuperscore',d.languagePolicy.allowSuperscore)}</div><div class="table-wrap"><table class="score-table"><thead><tr><th>考试</th><th>总分</th><th>读</th><th>听</th><th>写</th><th>说</th><th>来源页码</th></tr></thead><tbody>${d.language.map((l,i)=>`<tr><td>${esc(l.exam)}<br><small>${esc(l.scale==='未注明'?'':l.scale)}</small></td>${['score','reading','listening','writing','speaking'].map(k=>`<td><input class="small-input" aria-label="${esc(l.exam+' '+l.scale+' '+k)}" name="language.${i}.${k}" type="number" min="0" step="any" value="${typeof l[k]==='number'?l[k]:''}"></td>`).join('')}<td><input class="small-input" aria-label="来源页码" name="language.${i}.source.page" value="${esc(l.source.page)}"></td></tr>`).join('')}</tbody></table></div><p class="feedback-line">空白单项保留为“未注明”；总分必须填写。计分版本按考试日期使用。</p></div></details><details><summary>学历资格与豁免条件</summary><div><p class="muted small section">每组内的条件须同时满足。学历资格满足其中一组即可；申请英语豁免时，也须满足一组完整豁免条件。</p>${[['paths','学历资格'],['waivers','豁免条件']].map(([type,title])=>d[type].map((path,i)=>`<h3>${title} · ${esc(path.label)}</h3>${path.all.map((r,j)=>`<div class="rule-value"><label>${esc(r.label)}</label><span class="muted">${({eq:'等于',neq:'不等于',in:'其中之一',gte:'不低于',lte:'不高于',contains:'包含'})[r.op]}</span>${typeof r.value==='boolean'?`<select name="condition.${type}.${i}.${j}" aria-label="${esc(r.label)}"><option value="true" ${r.value?'selected':''}>是</option><option value="false" ${!r.value?'selected':''}>否</option></select>`:`<input name="condition.${type}.${i}.${j}" aria-label="${esc(r.label)}" value="${esc(Array.isArray(r.value)?r.value.join(' | '):r.value)}">`}</div>`).join('')}`).join('')).join('')}<p class="feedback-line">列表值使用 | 分隔。新增条件字段和运算关系需在规则结构中定义，不能只改说明文字。</p></div></details><details><summary>申请轮次与日期</summary><div class="stack">${d.rounds.map((r,i)=>`<div class="exam-block"><h3>${r.intake} · 第${r.period}轮</h3><div class="form-grid">${field('入学期','rounds.'+i+'.intake',r.intake)}${field('轮次','rounds.'+i+'.period',r.period,'number')}${field('申请开始','rounds.'+i+'.applyStart',r.applyStart,'date')}${field('申请截止','rounds.'+i+'.applyEnd',r.applyEnd,'date')}${field('入学日','rounds.'+i+'.enrollmentDate',r.enrollmentDate,'date')}${field('结果公布','rounds.'+i+'.final',r.final,'date')}</div></div>`).join('')}</div></details><details><summary>其他证明材料</summary><div id="editor-materials">${d.materials.map((m,i)=>`<div class="editor-row">${field('材料名称','materials.'+i+'.label',m.label)}${select('必要性','materials.'+i+'.required',m.required,[['true','必需（按适用范围）'],['false','可选']])}${select('适用阶段','materials.'+i+'.stage',m.stage,['申请','录取后','入学前','入学后','赴AU前'])}</div>`).join('')}${button(icon('plus')+' 增加材料条目','add-material','','sm')}</div></details><details><summary>完整规则结构（高级维护）</summary><div><p class="muted small section">用于新增学校、课程、考试、适用条件或来源。开启后以此结构替代上面的表单值，保存前仍执行校验。</p><label class="checkbox-label section"><input type="checkbox" name="useStructure">使用完整结构作为本次保存内容</label>${textArea('完整规则','structure',JSON.stringify(d,null,2),18)}</div></details><div class="form-section"><h3>修改依据</h3>${textArea('请记录来源文件、页码及修改原因 *','note','',3)}</div><div class="form-actions"><span class="muted small" style="margin-right:auto">${documentContext?'草稿 · 不参与匹配':copy?'新项目':'正在编辑 v'+p.version}</span>${button('取消','close')}${documentContext?button('保存草稿','save-document-draft','','primary'):''}<button class="btn ${documentContext?'':'primary'}" type="submit">${documentContext?'核对完成并发布':'保存并立即生效'}</button></div></form>`,true);editFieldValues=new Map(new FormData($('#program-form')));if(!copy&&(!documentContext||documentContext.target.mode==='update'))$('[name="id"]').readOnly=true;if(documentContext){$('[name="school"]').readOnly=true;$('[name="year"]').readOnly=true;}}
function gatherProgram(){const d=structuredClone(editDraft),fd=new FormData($('#program-form'));if(fd.get('useStructure'))return {program:JSON.parse(fd.get('structure')),note:fd.get('note')};d.majors=gatherMajors(fd);d.majorsInferred=false;for(const [k,v] of fd){if(['structure','note','useStructure','majorTag','majorOther'].includes(k)||editFieldValues.get(k)===v)continue;if(k.startsWith('condition.')){const [,type,i,j]=k.split('.'),r=d[type][i].all[j];r.value=Array.isArray(r.value)?v.split('|').map(s=>s.trim()).filter(Boolean):typeof r.value==='boolean'?v==='true':typeof r.value==='number'?Number(v):v;}else if(k.startsWith('language.')&&['score','reading','listening','writing','speaking'].includes(k.split('.').at(-1)))setValue(d,k,v===''?(d.semanticVersion===1||k.endsWith('.score')?null:'未注明'):Number(v));else if(['year','tuition.amount','languagePolicy.validYears'].includes(k)||/^rounds\.\d+\.period$/.test(k))setValue(d,k,v===''?null:Number(v));else if(k==='languagePolicy.allowSuperscore')setValue(d,k,v===''?null:v==='true');else if(/^materials\.\d+\.required$/.test(k))setValue(d,k,v==='true');else setValue(d,k,v);}if(d.tuition.status==='unspecified')d.tuition.amount=null;return {program:d,note:fd.get('note')};}
function libraryPage(){ $('#main').innerHTML=pageHead('资料维护','上传资料、核对疑点、确认入库。',button(icon('plus')+' 新增项目','new-project','','primary'),data.documents.length+' 份资料')+`<div class="workspace-columns"><div><section class="panel section"><div class="panel-head"><h2>招生资料</h2><span class="muted small">上传即自动整理 · 整体确认后入库</span></div>${data.documents.map(d=>`<div class="file-row">${icon('file')}<div class="grow"><strong>${esc(d.name)}</strong><p class="muted small">${d.builtin?'2027入学 · 23页 · 已核对资料':`${esc(d.uploadedBy)} · ${fmt(d.uploadedAt)}`}</p></div>${renderDocumentBadge(d,documentUI())}${d.builtin?`<a class="btn sm" href="${documentUrl('aohb27')}" target="_blank" rel="noopener">原文</a>`:button('查看','document',`data-id="${d.id}"`,'sm')}</div>`).join('')}<div class="panel-body"><form id="upload-form" class="dropzone">${icon('upload')}<h3>添加新的招生文件</h3><p>PDF、TXT 或 Markdown，最大25MB。原始文件保留在团队服务器。</p><input type="file" id="upload-file" accept=".pdf,.txt,.md" required aria-label="选择招生文件"><div style="margin-top:18px"><button class="btn" type="submit">上传资料</button></div></form></div></section><section class="panel"><div class="panel-head"><h2>项目规则</h2><span class="muted small">员工保存后立即生效</span></div>${data.programs.map(p=>`<div class="file-row"><span class="monogram program-code" aria-hidden="true">${icon('graduation')}</span><div class="grow"><strong title="${esc(programOriginalTitle(p))}">${esc(displayName(p))}</strong><p class="muted small">${p.year} · ${esc(p.school)} · 当前 v${p.version}</p></div>${button('修改记录','program-history',`data-id="${p.id}"`,'ghost sm')}${button('编辑规则','edit-program',`data-id="${p.id}"`,'sm')}</div>`).join('')}</section></div><aside class="right-rail"><section class="panel mini section"><h3>核对流程</h3><div class="stack"><p><strong>1. 上传文件</strong><br>自动识别学校、年份和项目，整理申请要求。</p><p><strong>2. 核对疑点</strong><br>查看高亮疑点，需要修正时填写意见。</p><p><strong>3. 整体确认入库</strong><br>一次确认全部项目，保留原文和历史版本。</p></div></section><div class="note">自动提取结果只作为建议。资料冲突由员工核对后处理，无管理员审批步骤。</div></aside></div>`;}
const documentUI=()=>({esc,badge,button,field,select,tag,empty});
function applyDocumentSnapshots(snapshots){
 if(!data)return;
 for(const incoming of snapshots){
  const index=data.documents.findIndex(d=>d.id===incoming.id),current=data.documents[index];
  const latest=mergeDocumentSnapshot(current,documentSummary(incoming));
  if(index<0)data.documents.push(latest);else data.documents[index]=latest;
  for(const node of $$('[data-document-status]'))if(node.dataset.documentStatus===latest.id)node.outerHTML=renderDocumentBadge(latest,documentUI());
  const view=$('.document-review');
  if(!reviewingDocument||view?.dataset.documentId!==latest.id)continue;
  const previous=documentStatusKey(reviewingDocument);
  reviewingDocument=mergeDocumentSnapshot(reviewingDocument,latest);
  if(documentStatusKey(reviewingDocument)!==previous){
   view.querySelector('.document-state').outerHTML=renderDocumentStatus(reviewingDocument,documentUI());
   if(!['review','published','needs_configuration'].includes(reviewingDocument.status))view.querySelector('.document-content').innerHTML='';
  }
 }
}
function documentLoadFeedback(html){
 $('.document-load-feedback')?.remove();
 if(html)$('.modal-body')?.insertAdjacentHTML('afterbegin',`<div class="document-load-feedback section">${html}</div>`);
}
const documentLoader=createDocumentLoader({
 read:(id,signal)=>api('/documents/'+encodeURIComponent(id),undefined,'GET',signal),
 latest:id=>data.documents.find(d=>d.id===id),
 apply:incoming=>applyDocumentSnapshots([incoming]),
 start(id,{background}){
  if(background)return;
  if($('.document-review')?.dataset.documentId!==id)showModal(data.documents.find(d=>d.id===id)?.name||'招生资料','',true);
  documentLoadFeedback('<div class="loading desk-loading" role="status" aria-live="polite" aria-busy="true">正在加载资料，请稍候…</div>');
 },
 success(incoming){
  const view=$('.document-review');
  if(view?.dataset.documentId!==incoming.id||view.dataset.contentStatus!==documentStatusKey(incoming))$('.modal-body').innerHTML=renderDocumentReview(incoming,data.programs,documentUI());
  reviewingDocument=incoming;
  documentLoadFeedback('');
  updateDocumentTargets();
 },
 failure(id,error){
  const detail=error.status===401?'登录已失效，请刷新页面后重新登录。':['TypeError','SyntaxError'].includes(error.name)?'网络连接异常，请重试加载。':error.message||'请重试加载。';
  documentLoadFeedback(`<div class="error-box" role="alert"><strong>资料暂时无法加载</strong><p>${esc(detail)}</p></div><div class="flex wrap">${button('重试加载','document',`data-id="${esc(id)}"`,'primary sm')}<a class="btn sm" href="${documentUrl(id)}" target="_blank" rel="noopener">查看原文件</a></div>`);
 }
});
function documentDialog(id,background=false){
 if(background&&$('.document-review')?.dataset.documentId!==id)return Promise.resolve();
 return documentLoader.open(id,{background});
}
function syncDocumentStates(){
 if(!data||!auth||document.hidden||(!$('.document-review')&&location.hash!=='#library'))return Promise.resolve();
 if(documentSyncPromise)return documentSyncPromise;
 documentSyncPromise=(async()=>{
  applyDocumentSnapshots(await api('/documents'));
  const view=$('.document-review');
  if(view&&['review','published','needs_configuration','error'].includes(reviewingDocument?.status)&&view.dataset.contentStatus!==documentStatusKey(reviewingDocument))await documentDialog(reviewingDocument.id,true);
 })().finally(()=>{documentSyncPromise=null;});
 return documentSyncPromise;
}
function updateDocumentTargets(){
 const form=$('#document-target-form');if(!form)return;
 const school=form.elements['document-school'],year=form.elements['document-year'];school.required=true;year.required=true;
 const updating=form.elements['document-mode'].value==='update';
 const choices=matchingDocumentPrograms(data.programs,school.value,year.value),target=form.elements['document-project'],previous=target.value;
 target.innerHTML=[['','请选择项目'],...choices.map(p=>[p.id,displayTitle(p)])].map(([id,label])=>`<option value="${esc(id)}">${esc(label)}</option>`).join('');
 target.value=choices.some(p=>p.id===previous)?previous:'';target.required=updating;target.disabled=!updating||!choices.length;
 $('#document-project-choice').hidden=!updating;
 $('#document-target-note').textContent=updating?(choices.length?'只列出同校、同年份项目，请核对招生通道后选择。':'该学校与年份尚无已收录项目，请选择“新建项目草稿”。'):(choices.length?'新项目从空白规则开始；如要修改已收录项目，请切换处理方式。':'该学校与年份尚无已收录项目，将建立空白草稿。');
 form.querySelector('[type="submit"]').disabled=updating&&!choices.length;
}
function openDocumentDraft(id,draft){
 editor(draft.program,false,{documentId:id,draftVersion:draft.version,target:draft.target});
 $('[name="note"]').value=draft.note||'';
}
async function historyPage(){const [events,versions]=await Promise.all([api('/events'),api('/versions')]);$('#main').innerHTML=pageHead('修改记录','查看谁修改了什么，按项目完整版本回档。','',events.length+' 条记录')+`<div class="workspace-columns"><section class="panel"><div class="panel-head"><h2>团队操作记录</h2><span class="muted small">最近200条</span></div>${events.length?events.map(e=>`<div class="timeline-row"><span class="muted small">${fmt(e.created_at)}</span><div><strong>${esc(e.actor)}</strong> <span>${({rule:'修改了项目',restore:'回档了项目',student:'更新了学生',match:'执行了匹配',document:'处理了文件',account:'创建了账号',initialize:'初始化了'})[e.kind]||e.kind} <strong>${esc(e.subject)}</strong></span><p>${esc(e.detail.note||e.detail.action||'')}${e.detail.from?' · v'+e.detail.from+' → v'+e.detail.to:''}</p></div>${e.kind==='rule'||e.kind==='restore'?button('查看版本','program-history',`data-id="${e.subject}"`,'sm'):e.kind==='student'?button('查看差异','event-detail',`data-id="${e.id}"`,'sm'):''}</div>`).join(''):empty('还没有修改记录')}</section><aside class="right-rail"><section class="panel mini section"><h3>项目版本</h3>${data.programs.map(p=>`<div class="project-mini"><span class="monogram program-code" aria-hidden="true">${icon('graduation')}</span><div><strong title="${esc(programOriginalTitle(p))}">${esc(displayName(p))}</strong><p class="muted small">当前 v${p.version} · ${versions.filter(v=>v.program_id===p.id||p.mergedProgramIds?.includes(v.program_id)).length}个历史版本</p></div>${button('查看','program-history',`data-id="${p.id}"`,'ghost sm')}</div>`).join('')}</section><div class="note">回档会生成一个新版本，中间版本及原操作记录均保留。已保存的匹配不会被静默改写。</div></aside></div>`;}
async function versionsDialog(id){const vs=await api('/versions?programId='+id),p=program(id);showModal(displayTitle(p)+' · 规则版本',`<div class="note section">当前使用 v${p.version}。回档以该项目的完整规则为单位。${p.mergedProgramIds?.length?'合并前各记录的版本也已保留；回档仍更新当前项目。':''}</div>${vs.map(v=>{const current=v.program_id===p.id&&v.version===p.version;return `<section class="version-box section"><div class="between wrap"><strong>${v.program_id!==p.id?'合并前记录 · ':''}v${v.version} ${current?tag('当前'):''}</strong><span class="muted small">${fmt(v.created_at)} · ${esc(v.actor)}</span></div><p class="muted small" style="margin:9px 0">${esc(v.note)}</p><div class="flex">${button('查看变更','version-diff',`data-id="${esc(p.id)}" data-record="${esc(v.id)}"`,'sm')}${!current?button('回档到此版本','restore',`data-id="${esc(v.program_id)}" data-version="${v.version}" data-current="${p.version}"`,'sm'):''}</div></section>`;}).join('')}`,true);}
async function settingsPage(){const [team,openai]=await Promise.all([api('/team'),api('/openai')]);$('#main').innerHTML=pageHead('团队设置','员工账号与共享工作空间。','',team.users.length+' 位成员')+`<div class="grid2"><section class="panel"><div class="panel-head"><h2>团队成员</h2></div>${team.users.map(u=>`<div class="file-row"><div class="avatar">${esc(u.login[0])}</div><div class="grow"><strong>${esc(u.name||u.login)}</strong><p class="muted small">${u.name && u.name!==u.login ? esc(u.login)+" · " : ""}${u.role==='admin'?'管理员':'员工'}</p></div>${usesTyai() && auth.role==='admin'?button('改显示名','rename-member','data-id="'+esc(u.id)+'" data-name="'+esc(u.name||'')+'"','sm'):tag('可编辑规则')}</div>`).join('')}${teamAccessControls(team)}</section><div class="stack">${renderOpenAISettings(openai,auth.role==='admin',{esc})}<section class="panel panel-body"><h2>数据备份</h2><p class="muted" style="margin:12px 0 20px">导出学生、项目规则、版本、匹配快照和操作记录。备份包含学生信息，请在公司内部保存。</p><a class="btn" href="${sguPath('/api/export')}">${icon('download')}导出数据备份</a></section><section class="panel panel-body"><h2>连接状态</h2><div class="check">${icon('check')}团队数据库已连接</div><div class="check">${icon(data.capabilities.pdf?'check':'alert')}文件解析：${data.capabilities.pdf==='cloud'?'线上已就绪':data.capabilities.pdf==='mineru'?'已配置MinerU':'尚未配置'}</div><div class="check">${icon(data.capabilities.model?'check':'search')}问题理解：${data.capabilities.model?'语言模型辅助':'本地条件解析'}</div><p class="muted small">未连接模型时，按已有条件检索项目。</p></section></div></div>`;}
function authPage(setup=false,join=false){
  if (usesTyai()) { openTyaiLogin(); return; }
  $('#app').innerHTML=`<div class="auth-page"><section class="auth-intro"><a class="brand" href="#"><span class="brand-mark">${icon('graduation')}</span><span class="brand-text"><strong>SGU</strong><small>项目选校工作台</small></span></a><div><h1>从学生出发，<br>让选校有据可依。</h1><p>整理招生要求，匹配学生条件。<br>每项结论均可查看依据。</p><div class="auth-visual"><div class="auth-path">${icon('students')}学生情况与项目要求逐项匹配</div><div class="auth-path">${icon('ask')}用一个问题，找到具体项目</div><div class="auth-path">${icon('file')}每条条件，回到招生原文</div></div></div><small style="color:#b8d0c1">团队共享 · 即时更新 · 历史可追溯</small></section><section class="auth-form"><form id="auth-form" data-register="${setup||join}"><h2>${setup?'创建团队工作空间':join?'加入团队':'欢迎回到工作台'}</h2><p>${setup?'设置管理员账号，开始维护选校资料。':join?'填写同事提供的邀请码，使用个人账号协作。':'登录后查看团队学生、项目与匹配记录。'}</p>${field('账号','login','','text','使用字母、数字或邮箱，至少3个字符')}${field('密码','password','','password',setup||join?'至少8位字符':'')}${join?field('团队邀请码','invite',''):''}<button type="submit" class="btn primary">${setup?'创建工作空间':join?'创建员工账号':'登录工作台'} ${icon('arrow')}</button>${!setup?`<div class="split-note">${join?'已有账号？':'第一次使用？'}</div>${button(join?'返回登录':'加入已有团队',join?'login-view':'join-view','','ghost')}`:''}<p class="muted small" style="margin-top:28px">所有员工可编辑项目规则，系统记录修改人和版本。</p></form></section></div>`;}
async function route(){
 if(!data)return;
 schoolController?.dispose();schoolController=null;schoolOverview=null;projectDrawer.close({restoreFocus:false});
 const epoch=++routeEpoch;profileRequest++;match=null;
 shell();$('#main').innerHTML='<div class="loading desk-loading" role="status">正在加载…</div>';
 const [key='students',id]=location.hash.slice(1).split('/');
 try{
  const scope=routeCatalog();
  if(!hasCatalog(scope)){
   const current=()=>epoch===routeEpoch;
   if(!(scope.view==='school'&&await restoreSchool(scope,current))&&!await refreshData(scope,current))return;
   if(!current())return;
  }
  if(key==='students'||!key)dashboard();else if(key==='student'){
    await profile(id);
    if(nextMatchId===id&&epoch===routeEpoch){nextMatchId='';await runMatch(id);}
  }else if(key==='programs')programsPage();
  else if(key==='school')schoolPage(decodeURIComponent(id||''));else if(key==='program')projectPage(id);else if(key==='ask')askPage();
  else if(key==='library'){libraryPage();syncDocumentStates().catch(()=>{});}else if(key==='history')await historyPage();else if(key==='settings')await settingsPage();else dashboard();
 }catch(e){if(epoch===routeEpoch)$('#main').innerHTML=empty('页面暂时无法加载',e.message);}
}

async function runMatch(id,simulation=false,snapshotId=''){
 if(!currentProfile(id))return;
 const current=profileGuard(id);
 const next=snapshotId?await api('/matches/'+encodeURIComponent(snapshotId)):await api('/match',{studentId:id,simulation});
 if(!current())return;
 if(next.student?.id!==id)throw new Error('匹配归属不一致，请重新打开学生档案');
 match=next; resultFilter='all';
 $$('[data-act="profile-tab"]').forEach(b=>b.classList.toggle('active',b.dataset.tab==='results'));
 renderMatches();
 if(!snapshotId){
  showSaved(()=>$('#profile-content .between'));
  toast(simulation?'模拟结果已保存':'匹配完成，已保留本次快照');
 }
}
function download(filename,content,type='application/json'){const url=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function diffValues(a,b,path=''){const rows=[];if(JSON.stringify(a)===JSON.stringify(b))return rows;if(a&&b&&typeof a==='object'&&typeof b==='object'){for(const k of new Set([...Object.keys(a),...Object.keys(b)]))rows.push(...diffValues(a[k],b[k],path?path+'.'+k:k));}else rows.push({path,before:a,after:b});return rows;}
function diffTable(rows){return `<div class="table-wrap"><table><thead><tr><th>字段</th><th>修改前</th><th>修改后</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.path)}</td><td style="overflow-wrap:anywhere;max-width:340px">${esc(typeof r.before==='object'?JSON.stringify(r.before):r.before??'未设置')}</td><td style="overflow-wrap:anywhere;max-width:340px">${esc(typeof r.after==='object'?JSON.stringify(r.after):r.after??'未设置')}</td></tr>`).join('')}</tbody></table></div>`;}

document.addEventListener('click',async e=>{const b=e.target.closest('[data-act]');if(!b)return;const act=b.dataset.act;try{
if(act==='close')return closeModal();
if(act==='clear-compare'){selectedCompare.clear();return compareChanged();}
if(act==='remove-compare'){selectedCompare.delete(b.dataset.id);return compareChanged();}
if(act==='scope-compare'){scopeOnly=!scopeOnly;return schoolPage($('.school-detail').dataset.schoolName,true);}
if (act === 'logout') {
  if (usesTyai()) { await logoutTyai(); return; }
  await api('/auth/logout', {});
  recentSchools.clear();compareGroups.clear();profileRequest++;match=null;data = null; auth = null; csrf = '';
  return authPage();
}
if(act==='join-view')return authPage(false,true);if(act==='login-view')return authPage();
if(['new-student','edit-student','open-and-match'].includes(act)&&!hasCatalog({view:'full'})){
 b.disabled=true;
 if(!await refreshData({view:'full'},()=>b.isConnected))return;
}
if(act==='new-student')return studentForm();if(act==='edit-student')return studentForm(student(b.dataset.id));
if(act==='student-step'){$$('[data-step-panel]').forEach(x=>x.classList.toggle('hidden',x.dataset.stepPanel!==b.dataset.step));$$('[data-act="student-step"]').forEach(x=>x.classList.toggle('active',x===b));return;}
if(act==='add-exam'){studentDraft=gatherStudent();studentDraft.exams.push({id:crypto.randomUUID(),exam:'TOEFL iBT',status:'actual'});$('#exam-blocks').innerHTML=examBlocks(studentDraft.exams);return;}
if(act==='remove-exam'){studentDraft=gatherStudent();studentDraft.exams.splice(Number(b.dataset.index),1);$('#exam-blocks').innerHTML=examBlocks(studentDraft.exams);return;}
if(act==='parse-student'){const current=gatherStudent(),r=await api('/student-text',{text:$('[name="studentText"]').value});studentForm({...current,...r.fields,qualifications:r.fields.qualification?[...studentQualifications(current).filter(q=>q.name!==r.fields.qualification),...studentQualifications(r.fields)]:current.qualifications,exams:[...(current.exams||[]),...(r.fields.exams||[])]});$('#parse-notes').innerHTML=`<div class="note warning" style="margin-top:15px">${r.notes.map(esc).join('<br>')}</div>`;$('.modal details').open=true;toast('已整理，请核对表单后保存');return;}
if(['simulate','export-match','result-filter','handoff','toggle-result'].includes(act)&&!validMatch())return toast('学生已切换，请重新打开匹配结果');
if(act==='history-page')return await profileTab('history',Number(b.dataset.page));
if(act==='handoff'){
 const i=Number(b.dataset.index),v=handoff(match,i);
 if(!v)return toast('请重新打开匹配结果');
 const link='/s-profile/#sgu-handoff/'+encodeURIComponent(match.id)+'/'+i;
 showModal('选校交接摘要',`<div class="note">仅生成出愿跟进草稿，接收时需核对学生与服务。</div><pre style="white-space:pre-wrap" id="handoff-text">${esc(v.body)}</pre><div class="flex">${button('复制摘要','copy-brief','','sm')}${usesTyai()?'<a class="btn sm" href="'+link+'" target="_blank" rel="noopener">在 S-Profile 核对</a>':''}</div>`);return;
}
if(act==='copy-brief'){await navigator.clipboard.writeText($('#handoff-text').textContent);return toast('交接摘要已复制');}
if(act==='match'||act==='simulate'){b.disabled=true;await runMatch(b.dataset.id,act==='simulate');return;}
if(act==='profile-tab')return await profileTab(b.dataset.tab);
if(act==='result-filter'){resultFilter=b.dataset.filter;return renderMatches();}
if(act==='toggle-result'){const el=$('#result-'+b.dataset.index);el.classList.toggle('hidden');b.setAttribute('aria-expanded',String(!el.classList.contains('hidden')));return;}
if(act==='candidate'){if(!currentProfile(b.dataset.student))return;
const current=profileGuard(b.dataset.student);
const s=structuredClone(student(b.dataset.student)),key=b.dataset.key;s.candidates||=[];s.candidates=s.candidates.includes(key)?s.candidates.filter(k=>k!==key):[...s.candidates,key];await api('/students',{student:s,expectedRevision:s.revision});if(!current()||!await refreshData({view:'full'},current)||!current())return;const badge=$('[data-act="profile-tab"][data-tab="candidates"] .small');if(badge)badge.textContent=String(student(s.id)?.candidates?.length||0);if($('[data-act="profile-tab"].active')?.dataset.tab==='candidates')await profileTab('candidates');else if(match)renderMatches();showSaved(()=>$('#profile-content [data-key="'+CSS.escape(key)+'"]')?.closest('.result')||$('[data-tab="candidates"]'));toast('候选清单已更新');return;}
if(act==='load-match')return await runMatch($('#profile-content')?.dataset.student,false,b.dataset.id);
if(act==='compare-match'){const id=$('#profile-content')?.dataset.student,current=profileGuard(id);
const old=await api('/matches/'+b.dataset.id);
if(!current()||old.student?.id!==id)return;
const latest=await api('/match',{studentId:id,simulation:old.simulation});
if(!current()||latest.student?.id!==id)return;const rows=latest.results.map(r=>{const o=old.results.find(x=>x.programId===r.programId&&x.roundId===r.roundId);return {path:`${r.programId} ${r.intake} 第${r.round}轮`,before:o?`${stateName[o.state]} / 规则v${o.version}`:'无历史结果',after:`${stateName[r.state]} / 规则v${r.version}`};});showModal('历史与最新结果对比',`<div class="note section">历史：${fmt(old.createdAt)}，学生v${old.student.revision}；最新：学生v${latest.student.revision}。两份快照均已保留。</div>${diffTable(rows)}`,true);return;}
if(act==='export-match')return download(`${match.student.name}_选校匹配.json`,JSON.stringify(match,null,2));
if(act==='toggle-sources'){showDetailedSources=!showDetailedSources;document.body.classList.toggle('show-detailed-sources',showDetailedSources);$$('[data-act=toggle-sources]').forEach(toggle=>toggle.setAttribute('aria-checked',String(showDetailedSources)));return;}
if(act==='evidence'){const s=JSON.parse(b.dataset.source),doc=data.documents.find(x=>x.id===s.sourceId),url=documentUrl(s.sourceId);showModal('原文依据',`<p class="muted">${esc(doc?.name||s.sourceId||'来源待核实')} · 第 ${esc(s.page)} 页 · ${esc(s.ruleId||'')}</p>${s.quote?`<blockquote class="source-quote">${esc(s.quote)}</blockquote>`:'<p style="margin:20px 0">请打开原文件核对该页完整条款和上下文。</p>'}<a class="btn primary" href="${url}#page=${parseInt(s.page)||1}" target="_blank" rel="noopener">打开原文 ${icon('eye')}</a>`);return;}
if(act==='ask-preset'){queryDraft={text:b.dataset.question};queryResult=null;if(location.hash!=='#ask')location.hash='#ask';else askPage();setTimeout(()=>$('#ask-form')?.requestSubmit(),80);return;}
if(act==='clarify'){queryDraft.clarification=null;if(b.dataset.choice==='academic')queryDraft.academic='not-required';renderQueryConditions();return await showQuery({query:queryDraft});}
if(act==='select-student'){showModal('选择学生',`<div class="stack">${data.students.map(s=>`<div class="between"><div><strong>${esc(s.name)}</strong><p class="muted small">${esc(s.curriculum)} · ${esc(s.intake)}</p></div>${button('打开并匹配','open-and-match',`data-id="${s.id}"`,'sm')}</div>`).join('')||empty('请先新建学生档案')}</div>`);return;}
if(act==='open-and-match'){const id=b.dataset.id;closeModal();if(currentProfile(id))return await runMatch(id);nextMatchId=id;location.hash='#student/'+id;return;}
if(act==='edit-program')return editor(program(b.dataset.id));
if(act==='new-project'){showModal('新增项目',`<div class="note section">选择接近的项目作为起点，复制后需按新项目招生原文逐项核对并保存。复制不会自动生效。</div>${select('参考项目','copy-template',data.programs[0].id,data.programs.map(p=>[p.id,p.school+' · '+displayTitle(p)+' · '+p.year]))}<div style="margin-top:20px">${button('建立待核对副本','copy-project','','primary')}</div>`);return;}
if(act==='copy-project')return editor(program($('[name="copy-template"]').value),true);
if(act==='add-material'){const current=gatherProgram();editDraft=current.program;editDraft.materials.push({id:'extra-'+crypto.randomUUID().slice(0,8),label:'新的证明材料',required:false,stage:'申请',source:{sourceId:editDocumentContext?.documentId||editDraft.sourceIds?.[0],page:''}});editor(editDraft,false,editDocumentContext);$('[name="note"]').value=current.note;$('#program-form').dataset.dirty='true';toast('已增加条目，请填写名称、条件并核对来源');return;}
if(act==='program-history')return await versionsDialog(b.dataset.id);
if(act==='version-diff'){const vs=await api('/versions?programId='+b.dataset.id),v=vs.find(x=>x.id===b.dataset.record),prev=vs.find(x=>x.program_id===v.program_id&&x.version===v.version-1);showModal(`${programLabel(program(b.dataset.id))} v${v.version} 的变更`,prev?diffTable(diffValues(prev.data,v.data)):`<p class="note">初始版本</p><pre style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(JSON.stringify(v.data,null,2))}</pre>`,true);return;}
if(act==='restore'){if(!confirm(`将${b.dataset.id}完整规则恢复为v${b.dataset.version}内容，并生成新版本？`))return;await api('/restore',{programId:b.dataset.id,version:Number(b.dataset.version),expectedVersion:Number(b.dataset.current)});await refreshData();toast('已回档并生成新版本');return versionsDialog(b.dataset.id);}
if(act==='event-detail'){const events=await api('/events'),ev=events.find(x=>x.id===b.dataset.id);return showModal('学生资料修改差异',diffTable(diffValues(ev.detail.before||{},ev.detail.after||{})),true);}
if(act==='compare-programs'){
 const pp=[...selectedCompare].map(program).filter(Boolean);
 if(pp.length<2)return toast('请先勾选至少两个项目');
 const labels=buildProgramLabels(pp);
 const sections=[['入学期',p=>[...new Set(p.rounds.map(r=>r.intake))].join(' / ')],['学历资格',p=>buildQualificationRows([p],data.programs,data.catalogReferences?.qualifications).filter(row=>row.cells[0].accepted).map(row=>row.label).join(' / ')],['IELTS',p=>minimumScoreText(p.language.find(l=>l.exam==='IELTS Academic Module'))],['TOEFL（1–6）',p=>minimumScoreText(p.language.find(l=>l.exam==='TOEFL iBT'&&l.scale==='1–6'))],['英语豁免',p=>p.waivers.map(w=>w.label).join('；')],['筛选',p=>p.interview.detail],['材料',p=>p.materials.map(m=>m.label+(m.required===false?'（选交）':'')).join('；')||'未列明'],['学费',p=>tuitionText(p.tuition,p.year)]];
 const rows=sections.map(([n,fn])=>{
   const values=pp.map(fn);
   return `<tr data-identical="${new Set(values).size===1}"><th>${n}</th>${values.map(value=>'<td>'+esc(value)+'</td>').join('')}</tr>`;
 });
 showModal('项目要求对比',`<div class="comparison-controls">
   <button type="button" class="btn ghost sm" aria-pressed="false" data-act="compare-differences">只看差异</button>
   <span class="muted small" role="status" data-compare-status>全部 ${rows.length} 项要求</span>
   ${button('返回完整要求','close','','ghost sm')}
   ${$('.school-projects .source-panel')?button('查看原文与版本','compare-sources','','ghost sm'):''}
 </div><div class="compare-grid" role="region" aria-label="项目要求对比表" tabindex="0"><table><thead><tr><th>要求</th>${pp.map(p=>`<th title="${esc(programOriginalTitle(p))}">${esc(labels.get(p.id))}<small class="compare-project-context">${esc(p.school)} · ${esc(p.year)} · ${esc(programEntryLabel(p))}</small></th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`,true);
 return;
}
if(act==='compare-differences'){
 const only=b.getAttribute('aria-pressed')!=='true';
 const rows=$$('.compare-grid [data-identical]');
 rows.forEach(row=>row.hidden=only&&row.dataset.identical==='true');
 b.setAttribute('aria-pressed',String(only));b.textContent=only?'显示全部要求':'只看差异';
 const count=rows.filter(row=>!row.hidden).length;
 $('[data-compare-status]').textContent=only?(count?count+' 项要求存在差异':'所列要求相同'):'全部 '+count+' 项要求';
 return;
}
if(act==='compare-sources'){
 closeModal();
 const panel=$('.school-projects .source-panel');
 panel?.scrollIntoView({block:'center'});
 panel?.querySelector('a,summary,.source-switch')?.focus({preventScroll:true});
 return;
}
if(act==='document')return await documentDialog(b.dataset.id);
if(act==='open-settings'||act==='open-published-program'){closeModal();return;}
if(act==='confirm-document'){b.disabled=true;try{const result=await api('/documents/'+b.dataset.id+'/confirm',{expectedReviewVersion:Number(b.dataset.version),confirmed:true,action:b.dataset.action});applyDocumentSnapshots([result.document]);await refreshData();if(location.hash==='#library')libraryPage();await documentDialog(b.dataset.id,true);showSaved(()=>$('.modal-head'));toast('已整体确认入库，完整规则与版本已保存');}catch(error){if(error.status===409)await documentDialog(b.dataset.id,true);throw error;}return;}
if(act==='delete-document'){if(!confirm('删除本次上传的文件及其待确认整理结果？现有项目和历史版本不会被删除。'))return;b.disabled=true;await api('/documents/'+b.dataset.id,{expectedStatusVersion:Number(b.dataset.statusVersion)},'DELETE');closeModal();reviewingDocument=null;await refreshData();if(location.hash==='#library')libraryPage();toast('已删除本次上传资料，现有项目保持不变');return;}
if(act==='test-openai'){b.disabled=true;try{const status=await api('/openai/check',{});$('#openai-config-feedback').textContent='连接成功 · '+status.model;}finally{b.disabled=false;}return;}
if(act==='parse-document'){b.disabled=true;try{const result=await api('/documents/'+b.dataset.id+'/parse',{});applyDocumentSnapshots([result.document]);toast('已加入自动整理队列');await documentDialog(b.dataset.id,true);}finally{b.disabled=false;}return;}
if(act==='resume-document-draft'){const doc=await api('/documents/'+b.dataset.id);if(!doc.projectDraft)throw new Error('草稿已发布，请刷新资料');openDocumentDraft(doc.id,doc.projectDraft);return;}
if(act==='save-document-draft'){
 if(!editDocumentContext)throw new Error('请从上传资料打开草稿');
 const current=gatherProgram(),context=editDocumentContext;
 const saved=await api('/documents/'+context.documentId+'/draft',{...current,expectedDraftVersion:context.draftVersion});
 editDraft=saved.program;editDocumentContext.draftVersion=saved.version;$('#program-form').dataset.dirty='false';showSaved(()=>$('.modal-head'));toast('草稿已保存，尚未加入正式项目库');return;
}
if(act==='rename-member'){
 showModal('修改 SGU 显示名',`<form id="member-name" data-id="${esc(b.dataset.id)}"><label>SGU 显示名<input name="name" required maxlength="50" value="${esc(b.dataset.name)}"></label><p class="muted small">仅在 SGU 内生效，TYAI 账号和权限保持不变。</p><button type="submit" class="btn primary">保存</button></form>`);
 return;
}
if(act==='copy-invite'){await navigator.clipboard.writeText(b.dataset.value);toast('邀请码已复制');return;}
if(act==='refresh'){await refreshData(routeCatalog());return route();}
}catch(err){toast(err.message);if(err.current&&$('.modal form'))formError($('.modal form'),'同事已保存新版本，请保留你的修改并对比后重新编辑。\n'+JSON.stringify(err.current,null,2));}finally{if(b.isConnected)b.disabled=false;}});

document.addEventListener('submit',async e=>{e.preventDefault();const form=e.target,submit=form.querySelector('[type="submit"]');if(submit)submit.disabled=true;try{
if(form.id==='member-name'){
 const input=form.elements.namedItem('name');
 await api('/team/display-name',{id:form.dataset.id,previous:input.defaultValue,name:input.value.trim()});
 form.dataset.dirty='false';closeModal();await refreshData();await settingsPage();toast('SGU 显示名已保存');return;
}
if(form.matches('[data-association-form]')){const values=new FormData(form);await api('/documents/'+form.dataset.id+'/association',{expectedReviewVersion:Number(form.dataset.version),entryIndex:Number(form.dataset.index),targetId:values.get('targetId')==='new'?null:values.get('targetId'),independentReason:values.get('independentReason')});await documentDialog(form.dataset.id,true);showSaved(()=>$('.modal-head'));toast('归属已保存，请核对变更后整体确认');return;}
if(form.getAttribute('id')==='auth-form'){const fields=Object.fromEntries(new FormData(form));const r=await api(form.dataset.register==='true'?'/auth/register':'/auth/login',fields);csrf=r.csrf;auth=r.user;await refreshData(routeCatalog());return route();}
if(form.getAttribute('id')==='openai-config-form'){const status=await api('/openai',Object.fromEntries(new FormData(form)));form.elements.apiKey.value='';form.elements.apiKey.placeholder='已保存，密钥不回显';$('#openai-config-feedback').textContent='配置已保存 · '+status.model+'；等待配置的文件会自动继续整理。';showSaved(()=>$('#openai-config-feedback'));toast('OpenAI配置已保存');return;}
if(form.getAttribute('id')==='document-feedback-form'){const feedback=new FormData(form).get('feedback').trim();if(!feedback)throw new Error('请填写需要更正或补充的内容');const result=await api('/documents/'+form.dataset.id+'/parse',{feedback,expectedReviewVersion:Number(form.dataset.version)});applyDocumentSnapshots([result.document]);await documentDialog(form.dataset.id,true);toast('已收到核对意见，正在重新整理');return;}
if(form.getAttribute('id')==='student-form'){const d=gatherStudent();const saved=await api('/students',{student:d,expectedRevision:studentDraft.revision});form.dataset.dirty='false';closeModal();await refreshData();location.hash='#student/'+saved.id;await route();showSaved(()=>$('.profile-summary'));toast('学生档案已保存');return;}
if(form.getAttribute('id')==='materials-form'){const s=structuredClone(student(form.dataset.id));for(const [k,v] of new FormData(form))s.materials[k.slice(9)]=v;await api('/students',{student:s,expectedRevision:s.revision});await refreshData();showSaved(()=>form);toast('材料准备状态已保存');return;}
if(form.getAttribute('id')==='ask-form'){const text=$('#question').value.trim();if(!text)return;return await showQuery({text});}
if(form.getAttribute('id')==='query-filter-form'){const f=Object.fromEntries(new FormData(form)),majors=f.majors?f.majors.split('|'):[];if(majors.join('|')!==(queryDraft.majors||[]).join('|'))queryDraft.unsupported=(queryDraft.unsupported||[]).filter(s=>!/^(专业名称无法可靠识别|模型提出的专业条件|专业排除条件|同时涵盖多个专业的要求)/.test(s));queryDraft={...queryDraft,...f,majors,direction:null,exam:f.exam||null,intake:f.intake||null,maxScore:f.maxScore===''?null:Number(f.maxScore)};return await showQuery({query:queryDraft});}
if(form.getAttribute('id')==='document-target-form'){const fields=new FormData(form);const draft=await api('/documents/'+form.dataset.id+'/draft',{target:{school:fields.get('document-school'),year:Number(fields.get('document-year')),mode:fields.get('document-mode'),programId:fields.get('document-project')}});openDocumentDraft(form.dataset.id,draft);return;}
if(form.getAttribute('id')==='program-form'){const prepared=gatherProgram();const saved=await api('/programs',{...prepared,expectedVersion:editDraft.version||undefined,...(editDocumentContext?{documentId:editDocumentContext.documentId,expectedDraftVersion:editDocumentContext.draftVersion}:{})});form.dataset.dirty='false';closeModal();await refreshData();location.hash='#program/'+saved.id;await route();showSaved(()=>$('.project-heading-panel'));toast(`已保存为v${saved.version}，立即生效`);return;}
if(form.getAttribute('id')==='upload-form'){const file=$('#upload-file').files[0];if(!file)return;if(file.size>25*1024*1024)throw new Error('文件最大25MB');const base64=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=reject;reader.readAsDataURL(file);});const doc=await api('/documents',{filename:file.name,base64});await refreshData();libraryPage();showSaved(()=>$('.modal-head'));toast('文件已上传');return documentDialog(doc.id);}
}catch(err){formError(form,err.message);if(err.current){const prior=document.createElement('details');prior.innerHTML=`<summary>查看服务器当前版本与本次修改的差异</summary>${diffTable(diffValues(err.current,form.getAttribute('id')==='program-form'?gatherProgram().program:gatherStudent()))}<p class="note warning">请复制保留你的修改，关闭编辑后刷新，再基于最新版本重新修改；系统不会覆盖同事的内容。</p>`;form.prepend(prior);}}finally{if(submit?.isConnected)submit.disabled=false;}});
document.addEventListener('input',e=>{if(e.target.matches('[name="document-school"],[name="document-year"]'))updateDocumentTargets();if(e.target.matches('[data-qualification-search]')){const section=e.target.closest('.detail-section'),term=e.target.value.trim().toLowerCase();let visible=0;section.querySelectorAll('[data-qualification]').forEach(row=>{row.hidden=!row.dataset.qualificationLabel.includes(term);if(!row.hidden)visible++;});section.querySelectorAll('[data-qualification-group]').forEach(group=>{group.hidden=![...group.querySelectorAll('[data-qualification]')].some(row=>!row.hidden);});section.querySelector('.qualification-empty').classList.toggle('hidden',visible>0);}
if(e.target.id==='student-search')renderStudentRows();if(e.target.id==='program-search')renderProgramRows();const form=e.target.closest('#student-form,#program-form');if(form)form.dataset.dirty='true';});
document.addEventListener('change',e=>{if(e.target.name==='document-mode')updateDocumentTargets();if(e.target.matches('[data-school-year],[data-school-major]')){const name=decodeURIComponent(location.hash.slice(1).split('/')[1]),key=e.target.matches('[data-school-major]')?'major':'year';schoolFilters.set(name,{...(schoolFilters.get(name)||{}),[key]:e.target.value});schoolPage(name);$('[data-school-'+key+']')?.focus({preventScroll:true});return;}
if(['program-intake','program-major'].includes(e.target.name))renderProgramRows();if(e.target.dataset.compare){e.target.checked?selectedCompare.add(e.target.dataset.compare):selectedCompare.delete(e.target.dataset.compare);compareChanged();}const form=e.target.closest('#student-form,#program-form');if(form)form.dataset.dirty='true';});
document.addEventListener('keydown',e=>{const modal=$('.modal')||projectDrawer.element;if(!modal)return;if(e.key==='Escape'){$('.modal')?closeModal():projectDrawer.close();e.preventDefault();}if(e.key==='Tab'){const focusable=[...modal.querySelectorAll('button,input,select,textarea,a[href],summary,[tabindex="0"]')].filter(x=>!x.disabled&&x.offsetParent!==null),first=focusable[0],last=focusable.at(-1);if(!first)return;if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}});
window.addEventListener('hashchange',route);
setInterval(()=>syncDocumentStates().catch(()=>{}),3000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncDocumentStates().catch(()=>{});});
window.addEventListener('focus',()=>syncDocumentStates().catch(()=>{}));
setInterval(async()=>{if(!data||document.hidden)return;try{const r=await api('/revision');if(r.revision!==data.revision&&$('#update-banner'))$('#update-banner').innerHTML=`<div class="update-banner"><span>团队资料已有更新，刷新后查看最新内容。当前编辑和历史结果已保留。</span>${button('刷新资料','refresh','','sm')}</div>`;}catch{}},15000);
try{
 if(usesTyai()){await refreshData(routeCatalog());await route();}
 else{const r=await api('/auth/state');auth=r.user;csrf=r.csrf||'';if(auth){await refreshData(routeCatalog());await route();}else authPage(r.setup);}
}catch(e){$('#app').innerHTML=empty('无法连接工作台',e.message);}

setupDetailHints({esc,showModal,evidence,resolveInfo:key=>schoolOverview?.resolveInfo(key)});
setupTableScrolling();
installFilterMenus('sgu');
setupReadableCopy(document);

function refreshEducationSection(d,selectedProject=''){studentDraft=d;const panel=$('[data-step-panel="1"]');const open=[...panel.querySelectorAll('details')].map(x=>x.open);panel.innerHTML=renderEducationForm(d,data.programs,{esc,field,select,triField,textArea},selectedProject);panel.querySelectorAll('details').forEach((x,i)=>{if(open[i]!==undefined)x.open=open[i];});}
document.addEventListener('change',e=>{if(!e.target.closest('#student-form'))return;if(['school','edu.curriculum','edu.schoolCountry','edu.schoolType','edu.educationYears'].includes(e.target.name)){$$('[name^="edu.certification."]').forEach(input=>input.value='');}if(e.target.matches('[data-education-choice],[data-education-cert]')){const selected=$('[name="edu.project"]')?.value,d=gatherStudent();updateEducationForm(e,d,data.programs);refreshEducationSection(d,selected);}else if(e.target.name==='edu.project'){const d=gatherStudent();refreshEducationSection(d,e.target.value);}});
document.addEventListener('click',e=>{const target=e.target.closest('[data-education-remove],[data-education-review-add],[data-education-review-remove]');if(!target)return;const selected=$('[name="edu.project"]')?.value,d=gatherStudent();updateEducationForm(e,d,data.programs);refreshEducationSection(d,selected);});
document.addEventListener('input',e=>{if(!e.target.closest('#student-form'))return;const name=e.target.name||'';if((name.startsWith('edu.')&&!/^edu\.(project|projectValue\.|projectEvidence|projectConfirmed)/.test(name))||['school','birthDate','nationalities','residence'].includes(name)||e.target.matches('[data-education-choice],[data-education-cert]')){const confirmed=$('[name="edu.projectConfirmed"]');if(confirmed)confirmed.checked=false;}});
document.addEventListener('change',e=>{if(!/^edu\.review\.\d+\.programId$/.test(e.target.name||''))return;const selected=$('[name="edu.project"]')?.value,d=gatherStudent(),index=Number(e.target.name.split('.')[2]);if(d.individualReviews[index])Object.assign(d.individualReviews[index],{outcome:'pending',date:'',note:''});refreshEducationSection(d,selected);});
