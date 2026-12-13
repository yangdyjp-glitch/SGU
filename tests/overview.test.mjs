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
 assert.equal(events[0].who,'甲');
 assert.ok(!JSON.stringify(events).includes('private'));
 }finally{db.close()}
});
