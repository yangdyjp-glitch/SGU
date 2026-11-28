import { randomBytes, createHash } from 'node:crypto';
import { db, now, passwordHash, transaction } from './store.mjs';

const fail=(status,message)=>{throw Object.assign(new Error(message),{status});};
export async function manageTyai(identity) {
  if(identity?.kind==='directory') {
    const rows=await db.prepare('SELECT id,login,name,role FROM users ORDER BY login').all();
    return {accounts:rows.map(row=>({...row,active:true}))};
  }
  if(identity?.kind!=='provision'||!['admin','member'].includes(identity.role))fail(403,'需要平台授权');
  return transaction(async()=>{
    const id=identity.local||('tyai-'+identity.sub);
    const current=await db.prepare('SELECT id FROM users WHERE id=?').get(id);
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
  const user=await db.prepare('SELECT id,login FROM users WHERE id=?').get(identity.local);
  if(!user)fail(403,'站内账号不存在');
  return {...user,role:identity.role,csrf:createHash('sha256').update('sgu|'+identity.sid).digest('hex')};
}
