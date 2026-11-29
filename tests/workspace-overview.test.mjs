import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorkspaceOverview } from '../lib/workspace-overview.mjs';
import { catalogForHash, bootstrapPath } from '../public/bootstrap-request.js';

test('entry script and app request the same bootstrap for directory and deep links', () => {
  for (const hash of ['', '#students', '#ask', '#programs']) {
    assert.equal(bootstrapPath(catalogForHash(hash)), '/bootstrap?view=selection&documents=names');
  }
  assert.equal(bootstrapPath(catalogForHash('#school/' + encodeURIComponent('法政 大学'))),
    '/bootstrap?view=school&target=%E6%B3%95%E6%94%BF+%E5%A4%A7%E5%AD%A6');
  assert.equal(bootstrapPath(catalogForHash('#program/GS/rounds')), '/bootstrap?view=program&target=GS');
  assert.equal(bootstrapPath(catalogForHash('#library')), '/bootstrap');
});

test('document names reflect the snapshot of each workspace read through overlapping renames and deletions', async () => {
  let document = { id:'guide', stamp:'1', name:'初版' };
  let hold, resume;
  const sampleCatalog = { snapshot:()=>({stamps:'{}',resolve:()=>({forPage:()=>({programs:[]})})}) };
  const {read} = createWorkspaceOverview({kind:'postgres', prepare:()=>({get:async (_rules,input)=>{
    const known = JSON.parse(input);
    const documents = document ? [{ ...document, name:known[document.id] === document.stamp ? null : document.name }] : [];
    if (hold) { hold=false; await new Promise(done=>{resume=done;}); }
    return { students:[], team:[], revision:'1', programs:[], documents };
  }})},sampleCatalog);
  assert.deepEqual((await read()).documents,[{id:'guide',name:'初版'}]);
  hold=true;
  const earlier=read();
  document={...document,stamp:'2',name:'新版'};
  assert.equal((await read()).documents[0].name,'新版');
  resume();
  assert.equal((await earlier).documents[0].name,'初版');
  assert.equal((await read()).documents[0].name,'新版');
  document=null;
  assert.deepEqual((await read()).documents,[]);
});
