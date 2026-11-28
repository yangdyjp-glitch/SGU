import test from 'node:test';
import assert from 'node:assert/strict';
import { documentUrl, sourceUrl } from '../public/source-url.js';
import { sourceLink } from '../public/admissions-content.js';

test('university HTTPS originals and page references work alongside stored documents', () => {
  const url='https://www.meiji.ac.jp/cip/english/undergraduate/nippon/englishtrack/glqts00000002hta-att/a1793259032270.pdf';
  assert.equal(documentUrl(url),url);
  assert.equal(sourceUrl({sourceId:url,page:'6,8'}),url+'#page=6');
  assert.match(sourceLink({sourceId:url,page:'6',quote:''},String),/href="https:\/\/www\.meiji\.ac\.jp\/[^\"]+#page=6"/);
  assert.equal(documentUrl('aohb27'),'/sources/aohb27.pdf');
  assert.equal(documentUrl('stored-document'),'/uploads/stored-document');
  assert.equal(sourceUrl({sourceId:'stored-document',page:'未注明'}),'/uploads/stored-document');
});

test('TYAI-mounted document links retain the module prefix and university sources retain their origin', t => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'location');
  Object.defineProperty(globalThis, 'location', { configurable: true, value: { pathname: '/sgu/' } });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'location', previous);
    else delete globalThis.location;
  });
  assert.equal(documentUrl('aohb27'), '/sgu/sources/aohb27.pdf');
  assert.equal(sourceUrl({ sourceId: 'stored-document', page: '8' }), '/sgu/uploads/stored-document#page=8');
  assert.equal(documentUrl('https://university.example/guide.pdf'), 'https://university.example/guide.pdf');
});

test('source references cannot introduce active schemes, credentials or HTML attributes', () => {
  for(const id of ['javascript:alert(1)','http://example.com/a.pdf','https://user:secret@example.com/a.pdf','https://']) {
    assert.equal(documentUrl(id),'/uploads/'+encodeURIComponent(id));
  }
  assert.ok(!documentUrl('https://example.com/\"onmouseover=\"alert(1)').includes('"'));
  assert.equal(sourceUrl({sourceId:'file',page:'-1'}),'/uploads/file');
});
