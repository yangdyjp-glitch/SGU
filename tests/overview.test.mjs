import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { managementEvents } from '../lib/overview.mjs';

test('overview limits dates, hides private snapshots, skips simulation and initialization',async()=>{
 const db=new DatabaseSync(':memory:');
 try{
 db.exec(`CREATE TABLE users(login,name); CREATE TABLE events(id,kind,subject,detail,actor,created_at);
 CREATE TABLE versions(id,program_id,version,data,actor,note,created_at,restored_from);
 CREATE TABLE matches(id,data,actor,created_at);
 INSERT INTO users VALUES ('a','甲');
 INSERT INTO events VALUES('0','student','学生','{"before":null,"after":{"scores":"private"}}','a','2026-12-12');
 INSERT INTO events VALUES('1','student','学生','{}','a','2026-12-13');
 INSERT INTO versions VALUES ('2','x',1,'{}','初始资料导入','','2026-12-12',null);
 INSERT INTO versions VALUES ('3','x',2,'{"school":"S","name":"P"}','a','','2026-12-12',null);
 INSERT INTO matches VALUES ('4','{"simulation":true}','a','2026-12-12');
 INSERT INTO matches VALUES ('5','{"results":[{"state":"pass","private":1}]}','a','2026-12-12');`);
 const {events}=await managementEvents(db,{start:'2026-12-12',end:'2026-12-13'});
 assert.deepEqual(events.map(r=>r.k),['rule','match','student']);
 assert.deepEqual(events.map(r=>r.change),['materialChange','candidateChange','candidateChange']);
 assert.deepEqual(events.map(r=>r.alert[0]),['更新项目 · S P','完成匹配 · 学生档案','新建学生档案 · 学生']);
 assert.equal(events[0].who,'甲');
 assert.ok(!JSON.stringify(events).includes('private'));
 }finally{db.close()}
});

test('each saved version and document operation is actionable without duplicating internal logs',async()=>{
 const rows={
  users:[],
  versions:[2,3].map(version=>({id:String(version),program_id:'p',version,created_at:'2026-12-12',
    restored_from:version===3?1:null,data:'{"school":"学校","code":"P"}'})),
  matches:[],
  events:[['document','上传'],['document','删除未入库的上传资料'],['merge','合并项目'],['student','修改']].map(([kind,action],i)=>({
    id:String(i),kind,actor:'系统',created_at:'2026-12-12',subject:'示例',
    detail:JSON.stringify({action,before:{name:'private'},after:{revision:3,scores:'private'}}),
  })),
 };
 const db={prepare:sql=>({all:()=>rows[sql.match(/FROM (\w+)/)[1]]})};
 const {events}=await managementEvents(db,{start:'2026-12-12',end:'2026-12-13'});
 assert.deepEqual(events.map(r=>r.action),['更新项目','恢复项目版本','上传招生资料','删除未入库的上传资料','合并项目','更新学生档案']);
 assert.equal(new Set(events.filter(r=>r.k==='rule').map(r=>r.unique)).size,1);
 assert.equal(events.filter(r=>r.change==='materialChange').length,5);
 assert.ok(events.every(r=>r.alert.length===2));
 assert.equal(events.at(-1).info,'选校档案 · V3');
 assert.doesNotMatch(JSON.stringify(events),/private/);
});
