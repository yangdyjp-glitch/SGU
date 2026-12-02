import test from 'node:test';
import assert from 'node:assert/strict';
import { createSelectionCatalog } from '../lib/selection-catalog.mjs';
import { seedPrograms } from '../lib/seed.mjs';
import { groupSchools, createSchoolOverview } from '../public/school-detail.js';

test('catalogue counts projects once and preserves separate entry routes and unlisted history', async () => {
 const [seed] = seedPrograms();
 const named = {name:'生命与环境科学（TILES）',englishName:'Life and Environmental Sciences'};
 const rules = [
  {...seed,id:'biology',channel:'一年级入学',catalogOffering:{...named,track:'生物科学'}},
  {...seed,id:'geoscience',channel:'一年级入学',catalogOffering:{...named,track:'地球科学'}},
  {...seed,id:'transfer',channel:'二、三年级编入',catalogOffering:{...named,track:'生物科学'}},
  {...seed,id:'medical',channel:'三年级编入',catalogOffering:{name:'医学科学'}},
  {...seed,id:'japanese',catalogOffering:{listed:false}},
 ];
 const rows = rules.map(p => ({id:p.id,data:JSON.stringify(p)}));
 const catalog = await createSelectionCatalog({kind:'sqlite',prepare:()=>({all:async()=>rows})}).load();
 const summaries = catalog.forPage('selection').programs;
 assert.deepEqual(catalog.programs.map(p=>p.id), ['biology','geoscience','transfer','medical']);
 assert.equal(groupSchools(summaries)[0].offerings.length, 2);
 assert.deepEqual(groupSchools(summaries.slice(1,3))[0].offerings.map(o=>o.title), [named.name]);
 assert.deepEqual(catalog.forPage('program','japanese').unlistedPrograms.map(p=>p.id), ['japanese']);
 assert.deepEqual(catalog.forPage('full').unlistedPrograms.map(p=>p.id), ['japanese']);
 const full = catalog.forPage('school',seed.school).programs;
 const ui = {esc:String,icon:()=>'',button:()=>'',deferSections:true};
 const school = createSchoolOverview(seed.school, full, ui);
 assert.match(school.html,/共 2 个项目 · 申请项目 1 个/);
 assert.equal((school.html.match(/<tr data-school-project=/g)||[]).length,1);
 assert.match(school.html,/href="#program\/geoscience"/);
 assert.match(school.html,/data-compare="biology"/);
 const transfer = createSchoolOverview(seed.school,full,ui,{entryGroup:'transfer'});
 assert.equal(transfer.offeringCount,2);
 assert.match(transfer.html,/href="#program\/medical"/);
 assert.doesNotMatch(transfer.html,/href="#program\/biology"/);
});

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
