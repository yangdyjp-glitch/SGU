import { createHash, createPublicKey, verify } from 'node:crypto';
// Only a verified, request-bound ticket can request a clock correction.
export class TyaiClockError extends Error {
    status = 401;
}
export function readTyai(raw, app, method, path) {
    if (raw == null) return null;
    try {
        if (typeof raw !== 'string' || raw.length > 6000) throw new Error();
        const [version, body, signature, extra] = raw.split('.');
        if (version !== 'v1' || !body || !signature || extra !== undefined) throw new Error();
        const key = createPublicKey({
            key: Buffer.from(process.env.TYAI_PUBLIC_KEY || '', 'base64'),
            format: 'der',
            type: 'spki'
        });
        if (!verify(null, Buffer.from('v1.' + body), key, Buffer.from(signature, 'base64url'))) throw new Error();
        const data = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
        const now = Math.floor(Date.now() / 1000);
        if (data.iss !== 'tyai' || data.aud !== app || data.method !== method || data.target !== createHash('sha256').update(path).digest('hex') || !Number.isInteger(data.exp) || !Number.isInteger(data.iat) || data.exp <= data.iat || data.exp - data.iat > 40 || ![
            'user',
            'directory',
            'provision'
        ].includes(data.kind) || typeof data.sub !== 'string') throw new Error();
        if (data.iat > now + 5 || data.exp <= now) throw new TyaiClockError('TYAI 身份验证失败');
        return data;
    } catch (error) {
        if (error instanceof TyaiClockError) throw error;
        throw Object.assign(new Error('TYAI 身份验证失败'), {
            status: 401
        });
    }
}
export function oldEntry(app, path) {
    const origin = new URL(process.env.TYAI_ORIGIN || 'http://localhost');
    return origin.origin + '/' + app + (path.startsWith('/') ? path : '/');
}
