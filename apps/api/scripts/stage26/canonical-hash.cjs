// Stage 26C proposal, NOT yet an application canonical hash contract.
// Node built-ins only. No database, Prisma, files, or network.
'use strict';
const crypto = require('node:crypto');
const FIELDS = ['title','summary','content','contentJson','thumbnail','difficulty','estimatedTime'];
function normalize(value) {
  if (value === null || typeof value === 'boolean') return value;
  if (typeof value === 'string') return value.normalize('NFC');
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value)) throw new TypeError('Only safe integers are supported');
    return value;
  }
  if (Array.isArray(value)) return value.map(normalize);
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    const out = {};
    for (const key of Object.keys(value).sort()) {
      if (value[key] === undefined) throw new TypeError('undefined not allowed');
      const nk = key.normalize('NFC');
      if (Object.hasOwn(out,nk)) throw new TypeError('Normalized duplicate JSON key');
      out[nk] = normalize(value[key]);
    }
    return out;
  }
  throw new TypeError('Unsupported value type');
}
function canonicalPayload(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new TypeError('Expected object');
  const payload = {};
  for (const k of FIELDS) {
    if (!Object.hasOwn(input,k)) throw new TypeError('Missing field: '+k);
    if (input[k] === undefined) throw new TypeError('Undefined field: '+k);
    payload[k] = normalize(input[k]);
  }
  if (typeof payload.title !== 'string' || typeof payload.content !== 'string' ||
      typeof payload.difficulty !== 'string' || !Number.isSafeInteger(payload.estimatedTime) ||
      payload.estimatedTime < 0) throw new TypeError('Invalid required fields');
  for (const k of ['summary','thumbnail']) if (payload[k] !== null && typeof payload[k] !== 'string') throw new TypeError('Invalid '+k);
  if (payload.contentJson !== null && (typeof payload.contentJson !== 'object')) throw new TypeError('Invalid contentJson');
  return payload;
}
function serialize(input) {
  return 'history.lesson-revision.content.v1\n' + JSON.stringify(canonicalPayload(input));
}
function hash(input) { return crypto.createHash('sha256').update(serialize(input),'utf8').digest('hex'); }
module.exports={canonicalPayload,serialize,hash};
