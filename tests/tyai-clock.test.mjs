import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, createHash, sign } from 'node:crypto';
import { readTyai, TyaiClockError } from '../lib/tyai-assertion.mjs';

test('only a time mismatch on an otherwise valid TYAI request allows a clock correction', t => {
  const {privateKey, publicKey} = generateKeyPairSync('ed25519');
  const previous = process.env.TYAI_PUBLIC_KEY;
  t.after(() => {
    if (previous === undefined) delete process.env.TYAI_PUBLIC_KEY;
    else process.env.TYAI_PUBLIC_KEY = previous;
  });
  process.env.TYAI_PUBLIC_KEY = publicKey.export({type:'spki',format:'der'}).toString('base64');
  const now = Math.floor(Date.now()/1000);
  const ticket = (iat, exp = iat + 35) => {
    const claims = {iss:'tyai',aud:'sgu',kind:'user',sub:'test',method:'GET',
      target:createHash('sha256').update('/').digest('hex'),iat,exp};
    const payload = 'v1.' + Buffer.from(JSON.stringify(claims)).toString('base64url');
    return payload + '.' + sign(null, Buffer.from(payload), privateKey).toString('base64url');
  };
  const read = (token, path = '/') => readTyai(token, 'sgu', 'GET', path);
  assert.equal(read(ticket(now)).sub, 'test');
  assert.throws(() => read(ticket(now + 9)), TyaiClockError);
  assert.throws(() => read(ticket(now - 45)), TyaiClockError);
  const denied = error => error.status === 401 && !(error instanceof TyaiClockError);
  assert.throws(() => read(ticket(now + 9), '/other'), denied);
  assert.throws(() => read(ticket(now + 9, now + 50)), denied);
  assert.throws(() => read('invalid'), denied);
});
