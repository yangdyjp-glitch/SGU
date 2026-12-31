import { randomBytes, createHash } from 'node:crypto';
import { db, enabledUserSql, event, now, passwordHash, transaction } from './store.mjs';

const fail=(status,message)=>{throw Object.assign(new Error(message),{status});};
export async function renameMember(actor,body) {
  if(actor?.role!=='admin')fail(403,'请由 SGU 管理员修改显示名');
  const name=typeof body?.name==='string'?body.name.trim():'';
  if(!name || name.length>50 || /[\u0000-\u001f\u007f]/.test(name) ||
     typeof body.id!=='string' || typeof body.previous!=='string' ||
     Object.keys(body).some(k=>!['name','previous','id'].includes(k)))fail(422,'请输入 1 至 50 个字符的 SGU 显示名');
  return transaction(async()=>{
    const row=await db.prepare("UPDATE users SET name=? WHERE id=? AND COALESCE(name,'')=? RETURNING login").get(name,body.id,body.previous);
    if(!row)fail(409,'成员信息已变化，请刷新后重试');
    await event('account',row.login,actor.login,{action:'修改 SGU 显示名'});
    return {name};
  });
}
export async function manageTyai(identity) {
  if(identity?.kind==='directory') {
    const rows=await db.prepare('SELECT id,login,name,role, '+enabledUserSql+' AS active FROM users ORDER BY login').all();
    return {accounts:rows.map(row=>({...row,active:Boolean(row.active)}))};
  }
  if(identity?.kind!=='provision'||!['admin','member'].includes(identity.role))fail(403,'需要平台授权');
  return transaction(async()=>{
    if(identity.phase==='disable'){
      const id=identity.local;
      if(typeof id!=='string'||!id.trim())fail(403,'缺少有效的绑定账号');
      await db.prepare("INSERT INTO meta(key,value) SELECT 'disabled-user:' || id,? FROM users WHERE id=? ON CONFLICT(key) DO NOTHING").run(now(),id);
      await db.prepare('DELETE FROM sessions WHERE user_id=?').run(id);
      return {id,disabled:true};
    }
    const id=identity.local||('tyai-'+identity.sub);
    const current=await db.prepare('SELECT id, '+enabledUserSql+' AS active FROM users WHERE id=?').get(id);
    if(current&&!current.active)fail(409,'所选旧账号已停用');
    if(current){if(identity.phase==='apply')await db.prepare('UPDATE users SET role=? WHERE id=?').run(identity.role,id);return {id};}
    if(identity.local)fail(404,'所选旧账号不存在');
    if(await db.prepare('SELECT id FROM users WHERE login=?').get(identity.login))fail(409,'登录名已存在，请明确绑定旧账号');
    await db.prepare('INSERT INTO users(id,login,name,password,created_at,role) VALUES(?,?,?,?,?,?)').run(
      id,identity.login,identity.name,passwordHash(randomBytes(36).toString('base64url')),now(),identity.role);
    return {id};
  });
}
export async function tyaiUser(identity) {
  if(identity.kind!=='user'||!['admin','member'].includes(identity.role)||!identity.sid)fail(403,'模块未授权');
  const user=await db.prepare('SELECT id,login FROM users WHERE id=? AND '+enabledUserSql).get(identity.local);
  if(!user)fail(403,'站内账号不存在');
  return {...user,role:identity.role,csrf:createHash('sha256').update('sgu|'+identity.sid).digest('hex')};
}
