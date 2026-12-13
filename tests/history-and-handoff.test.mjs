import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { matchHistory } from '../lib/match-history.mjs';
import { handoff } from '../public/handoff.js';
test('personal history spans the team limit and orders ties deterministically',async()=>{
 const db=new DatabaseSync(':memory:');
 db.exec('CREATE TABLE matches(id TEXT PRIMARY KEY,student_id TEXT,actor TEXT,created_at TEXT,data TEXT)');
 const insert=db.prepare('INSERT INTO matches VALUES(?,?,?,?,?)');
 for(let i=0;i<240;i++){
  const name=i<31?'a':'b';
  insert.run(String(i).padStart(4,'0'),name,'demo','2026',JSON.stringify({student:{name},results:[{state:'unknown'}],simulation:true}));
 }
 const [page,tail]=await Promise.all([1,2].map(n=>matchHistory(db,new URLSearchParams('studentId=a&page='+n))));
 assert.equal(page.length,30);assert.equal(tail.length,1);assert.equal(tail[0].id,'0000');
 assert.equal(page[0].counts.unknown,1);assert.ok(page[0].simulation);db.close();
});
test('handoff preserves simulation, provenance and deadline without serializing the full student',()=>{
 const snap={student:{name:'A',revision:2,private:'omit'},id:'demo',simulation:true,programs:[{id:'x',name:'program',rounds:[{id:'1',applyEnd:'2027-05-30',source:{page:3}}]}],results:[{programId:'x',roundId:'1',round:1,version:4,label:'待核实',missing:['条件甲']}]};
 const s=handoff(snap,0);
 for(const term of ['模拟','v4','条件甲','2027-05-30','第 3 页'])assert.ok(s.body.includes(term));
 assert.ok(!s.body.includes('omit'));assert.equal(handoff(snap,1),null);
});
