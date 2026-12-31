import http from 'node:http';
import { readTyai, oldEntry, TyaiClockError } from './lib/tyai-assertion.mjs';
import { manageTyai, renameMember, tyaiUser } from './lib/tyai-users.mjs';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { randomUUID, createHash } from 'node:crypto';
import { db,now,transaction,event,getPrograms,getProgram,getProgramVersions,listStudents,getStudent,saveStudent,saveProgram,passwordHash,passwordVerify,newSession,sessionUser,hashToken,getDocuments,getDocument,getDocumentSummaries,saveDocument } from './lib/store.mjs';
import { matchAll,checkCombination,validateProgram,validDate } from './lib/engine.mjs';
import { validateStudentEducation } from './lib/education.mjs';
import { parseQuery,queryPrograms,parseStudentText } from './lib/query.mjs';
import { interpretQuery,llmEnabled } from './lib/llm.mjs';
import { documentSummary } from './public/document-status.js';
import { documentForReview } from './lib/document-analysis.mjs';
import { prepareDocumentDraft, validateDocumentScope } from './lib/document-draft.mjs';
import { openAIStatus, saveOpenAIConfig, checkOpenAIConnection } from './lib/openai-config.mjs';
import { documentWorkflow } from './lib/document-workflow.mjs';
import { confirmDocument } from './lib/document-publish.mjs';
import { getReviewDocument, chooseDocumentAssociation, deleteUploadedDocument } from './lib/document-review-service.mjs';
import { configureNetwork } from './lib/network.mjs';
import { createRequestOrigin } from './lib/request-origin.mjs';
import { loadFile, saveFile } from './lib/file-store.mjs';
import { cloudPDFEnabled } from './lib/cloud-pdf.mjs';
import { sendJson, sendContent } from './lib/http-response.mjs';
import { matchHistory } from './lib/match-history.mjs';
import { handoff } from './public/handoff.js';
import { createSelectionCatalog } from './lib/selection-catalog.mjs';
import { createWorkspaceOverview } from './lib/workspace-overview.mjs';
const selectionCatalog = createSelectionCatalog(db);
const workspaceOverview = createWorkspaceOverview(db, selectionCatalog);
const expectedOrigin=createRequestOrigin();
const root=resolve('public');const port=Number(process.env.PORT||3210),host=process.env.HOST||'127.0.0.1';
const startupScript = await readFile(resolve(root, 'workspace-start.js'), 'utf8');
const startupHash = createHash('sha256').update(startupScript.replace(/\r\n?/g, '\n')).digest('base64');
const mime={'.woff2':'font/woff2','.webp':'image/webp','.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.pdf':'application/pdf','.txt':'text/plain; charset=utf-8','.md':'text/plain; charset=utf-8'};
const fail=(message,status=400,extra={})=>{throw Object.assign(new Error(message),{status,...extra});};
function send(res,status,obj,extra={}){return sendJson(res.req,res,status,obj,extra);}
async function publicFile(req,res,path){const file=resolve(root,'.'+(path==='/'?'/index.html':path));if(!file.startsWith(root+sep))fail('路径无效',403);const content=await readFile(file);return sendContent(req,res,200,content,{'Content-Type':mime[extname(file)]||'application/octet-stream','Cache-Control':'no-cache'},{etag:true});}
async function readBody(req){let size=0;const chunks=[];for await(const chunk of req){size+=chunk.length;if(size>35*1024*1024)fail('文件或请求过大，最大25MB文件',413);chunks.push(chunk);}try{return JSON.parse(Buffer.concat(chunks).toString()||'{}');}catch{fail('请求不是有效JSON');}}
const userCount=async()=>Number((await db.prepare('SELECT count(*) AS n FROM users').get()).n);
const workerEnabled=process.env.DOCUMENT_WORKER!=='disabled';
configureNetwork();if(workerEnabled)await documentWorkflow.resumePending({includeLegacy:true});
// Railway processes its durable queue itself, including PDF text and scans.
let polling=false;
const queuePoll=db.kind==='postgres'&&workerEnabled?setInterval(async()=>{if(polling)return;polling=true;try{await documentWorkflow.resumePending();}catch(e){console.error('Document recovery failed:',e.code||e.name);}finally{polling=false;}},15000):null;
queuePoll?.unref();
const attempts=new Map();
function rateLimit(req){const key=req.socket.remoteAddress,now=Date.now();let bucket=attempts.get(key);if(!bucket||now-bucket.start>600000){bucket={start:now,count:0};attempts.set(key,bucket);}if(++bucket.count>30)fail('尝试次数较多，请10分钟后重试',429);}
function safeUser(u){return {id:u.id,login:u.login,role:u.role};}
async function bootstrapData(view, target, documentsMode) {
  if (view === 'selection' && documentsMode === 'names') return workspaceOverview.read();
  const catalogView = ['selection','school','program'].includes(view) ? view : 'full';
  const catalog = selectionCatalog.load().then(c=>c.forPage(catalogView,target));
  const [students, programData, documents, revision, team] = await Promise.all([
    listStudents(), catalog, getDocumentSummaries(),
    db.prepare("SELECT value FROM meta WHERE key='revision'").get(),
    db.prepare('SELECT id,name,login FROM users').all(),
  ]);
  return { students, ...programData, documents, revision: revision?.value, team };
}
import { managementEvents } from './lib/overview.mjs';
const server=http.createServer(async(req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','same-origin');res.setHeader('X-Frame-Options','DENY');
 res.setHeader('Content-Security-Policy',`default-src 'self'; script-src 'self' 'sha256-${startupHash}'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; font-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'`);
 try{
  const url=new URL(req.url,'http://localhost');const path=decodeURIComponent(url.pathname);
  if(req.method==='GET'&&path==='/healthz'&&req.headers['x-tyai-identity']==null){
   return send(res,200,{status:'ok'},{'Cache-Control':'no-store','X-TYAI-Clock-Ms':String(Date.now())});
  }
  const portal=readTyai(req.headers['x-tyai-identity'],'sgu',req.method,req.url);
  if(path==='/api/tyai/identities')return send(res,200,await manageTyai(portal));
  if(portal&&portal.kind!=='user')fail('请求用途无效',403);
  if(!portal&&process.env.TYAI_ONLY==='1'){
   if(req.method==='GET'&&path==='/api/auth/state')return send(res,200,{setup:false,user:null,portal:process.env.TYAI_ORIGIN});
   if(['GET','HEAD'].includes(req.method)&&!path.startsWith('/api/')){res.writeHead(302,{Location:oldEntry('sgu',req.url),'Cache-Control':'no-store'});return res.end();}
   fail('请通过 TYAI 登录',401);
  }
  // Public code and styles do not need a database session lookup for every file.
  if(!path.startsWith('/api/')&&!path.startsWith('/uploads/')&&!path.startsWith('/sources/')){if(!['GET','HEAD'].includes(req.method))fail('请求方法不支持',405);return await publicFile(req,res,path);}
  const authStart=performance.now();
  const token=(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('sgu_session='))?.slice(12);const user=portal?await tyaiUser(portal):await sessionUser(token);const actor=user?.login||'';
  if(path.startsWith('/api/')){
   const isWrite=!['GET','HEAD'].includes(req.method);
   if(portal&&isWrite&&path.startsWith('/api/auth/'))fail('请在 TYAI 管理登录账号',403);
   if(isWrite){if(!String(req.headers['content-type']).startsWith('application/json')||req.headers['x-sgu-request']!=='1')fail('无效请求来源',403);if(req.headers.origin&&req.headers.origin!==(portal?process.env.TYAI_ORIGIN:expectedOrigin(req)))fail('不允许跨站请求',403);if(user&&!path.startsWith('/api/auth/')&&req.headers['x-csrf-token']!==user.csrf)fail('会话验证失败，请刷新页面',403);}
   const body=isWrite?await readBody(req):null;
   if(path==='/api/auth/state'&&req.method==='GET')return send(res,200,{setup:user?false:await userCount()===0,user:user?safeUser(user):null,csrf:user?.csrf});
   if(path==='/api/auth/register'&&req.method==='POST'){
    rateLimit(req);if(typeof body.login!=='string'||!/^[a-zA-Z0-9_.@-]{3,80}$/.test(body.login)||typeof body.password!=='string'||body.password.length<8||body.password.length>200)fail('请填写有效账号和至少8位密码');
    const created=await transaction(async()=>{const first=await userCount()===0;if(!first&&body.invite!==(await db.prepare("SELECT value FROM meta WHERE key='invite'").get()).value)fail('团队邀请码不正确',403);const u={id:randomUUID(),login:body.login.toLowerCase(),role:first?'admin':'member'};if((await db.prepare('SELECT id FROM users WHERE login=?').get(u.login)))fail('账号已存在');await db.prepare('INSERT INTO users(id,name,login,password,created_at,role) VALUES(?,?,?,?,?,?)').run(u.id,u.login,u.login,passwordHash(body.password),now(),u.role);await event('account',u.login,u.login,{action:first?'创建管理员账号':'加入团队',role:u.role});return u;});
    const sess=await newSession(created.id);return send(res,201,{user:created,csrf:sess.csrf},{'Set-Cookie':`sgu_session=${sess.token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=604800${process.env.COOKIE_SECURE==='true'||expectedOrigin(req)?.startsWith('https://')?'; Secure':''}`});
   }
   if(path==='/api/auth/login'&&req.method==='POST'){
    rateLimit(req);const u=(await db.prepare('SELECT * FROM users WHERE login=?').get(String(body.login||'').toLowerCase()));if(!u||!passwordVerify(String(body.password||''),u.password))fail('账号或密码不正确',401);const sess=await newSession(u.id);return send(res,200,{user:safeUser(u),csrf:sess.csrf},{'Set-Cookie':`sgu_session=${sess.token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=604800${process.env.COOKIE_SECURE==='true'||expectedOrigin(req)?.startsWith('https://')?'; Secure':''}`});
   }
   if(!user)fail('请先登录',401);
   if(path==='/api/tyai/overview'){
    if(req.method!=='GET'||!portal?.overview||user.role!=='admin')fail('需要管理总览权限',403);
    res.setHeader('Cache-Control','private, no-store');
    return send(res,200,await managementEvents(db,portal.overview));
   }
   if(path==='/api/auth/logout'&&req.method==='POST'){await db.prepare('DELETE FROM sessions WHERE token=?').run(hashToken(token));return send(res,200,{ok:true},{'Set-Cookie':'sgu_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'});}
   if(path==='/api/bootstrap'&&req.method==='GET'){
    const view=url.searchParams.get('view'), target=url.searchParams.get('target')||'';
    const readStart=performance.now();
    const workspace=await bootstrapData(view,target,url.searchParams.get('documents'));
    res.setHeader('Server-Timing',`identity;dur=${(readStart-authStart).toFixed(1)},workspace;dur=${(performance.now()-readStart).toFixed(1)}`);
    return send(res,200,{user:safeUser(user),csrf:user.csrf,...workspace,capabilities:{combinedQuery:true,model:llmEnabled(),mineru:Boolean(process.env.MINERU_BIN),pdf:cloudPDFEnabled()?'cloud':process.env.MINERU_BIN?'mineru':null}});
   }
   if(path==='/api/revision'&&req.method==='GET')return send(res,200,{userId:user.id,revision:(await db.prepare("SELECT value FROM meta WHERE key='revision'").get())?.value});
   if(path==='/api/openai'&&req.method==='GET')return send(res,200,await openAIStatus());
   if((path==='/api/openai'||path==='/api/openai/check')&&req.method==='POST'){
    if(user.role!=='admin')fail('请由管理员配置模型连接',403);
    if(path.endsWith('/check'))return send(res,200,await checkOpenAIConnection());
    const status=await saveOpenAIConfig(body);await event('settings','文档自动整理',actor,{action:'更新OpenAI连接配置',model:status.model});await documentWorkflow.resumePending({includeLegacy:true});return send(res,200,status);
   }
   if(path==='/api/team'&&req.method==='GET')return send(res,200,{users:(await db.prepare(portal && user.role==='admin' ? 'SELECT id,name,login,role FROM users':'SELECT id,login,role FROM users').all()),invite:portal?null:(await db.prepare("SELECT value FROM meta WHERE key='invite'").get()).value});
   if(path==='/api/team/display-name'&&req.method==='POST'&&portal)return send(res,200,await renameMember(user,body));
   if(path==='/api/students'&&req.method==='POST'){
    const s=body.student;if(!s||typeof s.name!=='string'||!s.name.trim()||s.name.length>80)fail('请填写学生姓名');if(s.birthDate&&!validDate(s.birthDate)||s.graduationDate&&!validDate(s.graduationDate))fail('学生日期格式无效');
    if(s.intake&&!/^20\d{2}-(04|09)$/.test(s.intake))fail('入学期格式无效');if(s.exams&&!Array.isArray(s.exams)||s.exams?.length>30)fail('成绩列表无效');
    for(const e of s.exams||[]){if(e.date&&!validDate(e.date)||e.availableDate&&!validDate(e.availableDate)||e.date&&e.availableDate&&e.availableDate<e.date)fail('考试或出分日期无效');for(const k of ['score','reading','listening','writing','speaking'])if(e[k]!==undefined&&e[k]!==null&&(!Number.isFinite(e[k])||e[k]<0))fail('成绩必须是非负数字');}
    const educationErrors=validateStudentEducation(s);if(educationErrors.length)fail(educationErrors.join('；'));
    if(s.id&&!/^[a-zA-Z0-9_-]{1,80}$/.test(s.id))fail('学生编号无效');s.id||=randomUUID();return send(res,200,await saveStudent(s,actor,body.expectedRevision));
   }
   if(path==='/api/student-text'&&req.method==='POST')return send(res,200,parseStudentText(String(body.text||'').slice(0,20000)));
   if(path==='/api/match'&&req.method==='POST'){
    const snapshot=await transaction(async()=>{const student=await getStudent(body.studentId);if(!student)fail('学生不存在',404);const programs=(await selectionCatalog.load()).programs,results=matchAll(student,programs,{simulation:Boolean(body.simulation)}),id=randomUUID();const snapshot={id,student,programs,results,actor,createdAt:now(),simulation:Boolean(body.simulation)};await db.prepare('INSERT INTO matches VALUES(?,?,?,?,?)').run(id,student.id,JSON.stringify(snapshot),actor,snapshot.createdAt);await event('match',student.name,actor,{matchId:id});return snapshot;});return send(res,200,snapshot);
   }
   if(path==='/api/matches'&&req.method==='GET')return send(res,200,await matchHistory(db,url.searchParams));
   if(path.startsWith('/api/matches/')&&req.method==='GET'){
    const row=await db.prepare('SELECT data FROM matches WHERE id=?').get(path.split('/').pop());
    if(!row)fail('匹配记录不存在',404);
    const snapshot=JSON.parse(row.data);
    if(url.searchParams.has('brief')){
      const index=Number(url.searchParams.get('brief'));
      const summary=Number.isSafeInteger(index)&&index>=0&&handoff(snapshot,index);
      if(!summary)fail('匹配项目不存在',404);
      return send(res,200,summary);
    }
    return send(res,200,snapshot);
   }
   if(path==='/api/combination'&&req.method==='POST')return send(res,200,checkCombination(body.selections||[],await getPrograms()));
   if(path==='/api/query/interpret'&&req.method==='POST'){const t=String(body.text||'').slice(0,2000);return send(res,200,await interpretQuery(t,parseQuery(t)));}
   if(path==='/api/query'&&req.method==='POST'){
    let query=body.query||{};
    if(typeof body.text==='string'){
      const text=body.text.slice(0,2000);
      query=await interpretQuery(text,parseQuery(text));
      if(query.clarification)return send(res,200,{query});
    }
    if(query.clarification)fail('请先澄清查询条件');
    if(query.unsupported?.length)return send(res,200,{query,matched:[],uncertain:[],unsupported:query.unsupported,coverage:'仅查询当前已收录项目的申请要求'});
    return send(res,200,queryPrograms(query,(await selectionCatalog.load()).programs));
   }
   if(path==='/api/programs'&&req.method==='POST'){
    const errors=validateProgram(body.program);if(errors.length)fail(errors.join('；'));if(typeof body.note!=='string'||body.note.trim().length<3)fail('请填写修改依据（至少3字）');if(!/^[A-Za-z0-9_-]{2,30}$/.test(body.program.id))fail('项目编号须为字母数字或短横线');
    const saved=await transaction(async()=>{
    let sourceDocument;
    if(body.documentId){
     sourceDocument=(await getDocuments()).find(d=>d.id===body.documentId);
     if(!sourceDocument?.projectDraft||sourceDocument.projectDraft.version!==body.expectedDraftVersion)fail('草稿已更新，请重新打开后再发布',409);
     validateDocumentScope(sourceDocument.projectDraft,body.program,sourceDocument.id);
     if(sourceDocument.projectDraft.target.mode==='create'&&await getProgram(body.program.id))fail('该项目编号已存在，请为新项目使用独立编号',409);
    }
    return saveProgram(body.program,actor,body.note.trim(),body.expectedVersion,undefined,sourceDocument);
    });return send(res,200,saved);
   }
   if(path==='/api/versions'&&req.method==='GET')return send(res,200,await getProgramVersions(url.searchParams.get('programId')));
   if(path==='/api/restore'&&req.method==='POST'){
    const row=(await db.prepare('SELECT * FROM versions WHERE program_id=? AND version=?').get(body.programId,body.version));if(!row)fail('历史版本不存在',404);const p=JSON.parse(row.data);const errors=validateProgram(p);if(errors.length)fail(errors.join('；'));return send(res,200,await saveProgram(p,actor,`回档到v${body.version}：${String(body.note||'恢复已核对版本')}`,body.expectedVersion,body.version));
   }
   if(path==='/api/events'&&req.method==='GET')return send(res,200,(await db.prepare('SELECT * FROM events ORDER BY created_at DESC LIMIT 200').all()).map(r=>({...r,detail:JSON.parse(r.detail)})));
   if(path==='/api/documents'&&req.method==='GET')return send(res,200,await getDocumentSummaries());
   if(path==='/api/documents'&&req.method==='POST'){
    if(!/\.(pdf|md|txt)$/i.test(body.filename||''))fail('支持PDF、Markdown和TXT');if(typeof body.base64!=='string')fail('未收到文件');const file=Buffer.from(body.base64,'base64');if(file.length>25*1024*1024)fail('文件最大25MB',413);if(extname(body.filename).toLowerCase()==='.pdf'&&!file.subarray(0,1024).includes(Buffer.from('%PDF-')))fail('文件不是有效PDF');
    const id=randomUUID(),storageName=id+extname(body.filename).toLowerCase();const doc={id,filename:body.filename.slice(0,200),name:body.filename.slice(0,200),storageName,fileHash:createHash('sha256').update(file).digest('hex'),uploadedBy:actor,uploadedAt:now(),status:'uploaded',size:file.length};await transaction(async()=>{await saveFile(storageName,file);await saveDocument(doc);await event('document',doc.filename,actor,{action:'上传'});});return send(res,201,documentSummary(await documentWorkflow.enqueue(id,actor)));
   }
   if(path.startsWith('/api/documents/')&&path.endsWith('/parse')&&req.method==='POST'){const doc=await documentWorkflow.enqueue(path.split('/')[3],actor,{feedback:body.feedback,expectedReviewVersion:body.expectedReviewVersion});return send(res,202,{ok:true,document:documentSummary(doc)});}
   if(path.startsWith('/api/documents/')&&path.endsWith('/confirm')&&req.method==='POST'){const result=await confirmDocument(path.split('/')[3],body,actor);return send(res,200,{...result,document:documentSummary(result.document)});}
   if(/^\/api\/documents\/[^/]+\/association$/.test(path)&&req.method==='POST')return send(res,200,await chooseDocumentAssociation(path.split('/')[3],body,actor));
   if(/^\/api\/documents\/[^/]+$/.test(path)&&req.method==='DELETE')return send(res,200,await deleteUploadedDocument(path.split('/')[3],body,actor));
   if(path.startsWith('/api/documents/')&&path.endsWith('/draft')&&req.method==='POST'){
    const draft=await transaction(async()=>{
    const doc=await getDocument(path.split('/')[3]);if(!doc||doc.builtin)fail('请选择上传文件');
    const draft=prepareDocumentDraft(doc,body,await getPrograms(),actor);
    doc.projectDraft=draft;doc.reviewScope={school:draft.target.school,year:draft.target.year};
    await saveDocument(doc);await event('document',doc.filename,actor,{action:'保存项目草稿',school:draft.target.school,year:draft.target.year});return draft;});
    return send(res,200,draft);
   }
   if(path.startsWith('/api/documents/')&&req.method==='GET'){const doc=await getReviewDocument(path.split('/').pop());return send(res,200,documentForReview(doc,doc.autoReview&&!doc.projectDraft?[]:await getPrograms()));}
   if(path==='/api/export'&&req.method==='GET')return send(res,200,{exportedAt:now(),programs:await getPrograms(),students:await listStudents(),versions:(await db.prepare('SELECT * FROM versions').all()),matches:(await db.prepare('SELECT * FROM matches').all()),events:(await db.prepare('SELECT * FROM events').all())},{'Content-Disposition':'attachment; filename="sgu-backup.json"'});
   fail('接口不存在',404);
  }
  if(!['GET','HEAD'].includes(req.method))fail('请求方法不支持',405);
  if(path.startsWith('/sources/')){if(!user)fail('请先登录',401);return await publicFile(req,res,path);}
  if(path.startsWith('/uploads/')){if(!user)fail('请先登录',401);const doc=await getDocument(path.split('/')[2]);if(!doc||doc.builtin)fail('文件不存在',404);const content=await loadFile(doc.storageName);res.writeHead(200,{'Content-Type':mime[extname(doc.filename).toLowerCase()]||'application/octet-stream','Cache-Control':'no-store'});return res.end(content);}
  fail('页面不存在',404);
 }catch(e){
  if(e instanceof TyaiClockError)res.setHeader('X-TYAI-Assertion-Rejected-At',String(Date.now()));
  send(res,e.status||(e.code==='ENOENT'?404:500),{error:e.status?e.message:e.code==='ENOENT'?'文件不存在':'服务处理失败，请检查服务器日志',current:e.current});
  if(!e.status&&e.code!=='ENOENT')console.error(e);
 }
});
let catalogPreparation = '';
if (db.kind === 'postgres') {
  const started = performance.now();
  try {
    await Promise.all([selectionCatalog.load(), workspaceOverview.prepareSources()]);
    catalogPreparation = ` · 项目和资料目录准备 ${Math.round(performance.now() - started)} ms`;
  } catch (error) {
    console.warn('Catalog preparation deferred:', error.code || error.name);
  }
}
server.listen(port,host,()=>console.log(`SGU 工作台已启动: http://${host}:${port}${catalogPreparation}`));
process.on('SIGINT',()=>server.close(async()=>{await db.close();process.exit(0);}));
process.on('SIGTERM',()=>server.close(async()=>{await db.close();process.exit(0);}));
