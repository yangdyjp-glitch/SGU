import test from 'node:test';
import assert from 'node:assert/strict';
import { createSelectionCatalog } from '../lib/selection-catalog.mjs';
import { seedPrograms } from '../lib/seed.mjs';

test('concurrent snapshots, unchanged business versions, merges and deletions never serve an old catalog',async()=>{
 const [a,b]=seedPrograms();
 let rows=[{p:a,stamp:'11'},{p:b,stamp:'22'}],complete;
 let pause=false;
 const {load}=createSelectionCatalog({kind:'postgres',prepare:()=>({all:async input=>{
  const known=JSON.parse(input);
  const reply=rows.map(({p,stamp})=>({id:p.id,stamp,data:known[p.id]===stamp?null:JSON.stringify(p)}));
  if(pause){pause=false;await new Promise(r=>{complete=r;});}
  return reply;
 }})});
 const initial=await load();
 assert.equal(await load(),initial);
 const renamed={...a,name:'修订的项目名'};
 rows=[{p:renamed,stamp:'31'},{p:b,stamp:'22'}];
 pause=true;
 const earlier=load();
 rows=[{p:{...renamed,mergedProgramIds:[b.id]},stamp:'32'},{p:{...b,mergedInto:a.id},stamp:'32'}];
 const merged=await load();
 assert.deepEqual(merged.programs.map(p=>p.id),[a.id]);
 assert.equal(merged.forPage('program',b.id).programs[0].name,renamed.name);
 complete();
 assert.equal((await earlier).programs.length,2);
 assert.deepEqual((await load()).programs,merged.programs);
 rows=[];
 assert.deepEqual((await load()).forPage('selection').programs,[]);
});
