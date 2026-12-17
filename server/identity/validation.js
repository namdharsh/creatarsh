'use strict';
const crypto = require('node:crypto');
const roles = ['owner', 'editor', 'viewer'];
class Fault extends Error {
  constructor(status, code) { super(code); this.status = status; }
}
function ensure(value, status = 400, code = 'INVALID_INPUT') {
  if (!value) throw new Fault(status, code);
  return value;
}
function fields(obj, allowed) {
  ensure(obj && typeof obj === 'object' && !Array.isArray(obj) &&
    Object.keys(obj).every(key => allowed.includes(key)));
  return obj;
}
function text(value, max = 80) {
  ensure(typeof value === 'string' && value.trim().length && value.length <= max &&
    !/[\x00-\x1f\x7f]/.test(value));
  return value.trim();
}
function email(input) {
  const value = text(input, 254).toLowerCase();
  ensure(/^[a-z0-9_+%-][a-z0-9._+%-]{0,63}@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(value) &&
    !value.includes('..') && !value.includes('.@'));
  return value;
}
function password(value) {
  ensure(typeof value === 'string' && value.trim().length >= 12 &&
    Buffer.byteLength(value) <= 72 && !value.includes('\0'), 400, 'INVALID_PASSWORD');
  return value;
}
function id(value) {
  ensure(typeof value === 'string' && /^[a-f0-9]{24}$/.test(value));
  return value;
}
const same = (a, b) => String(a) === String(b);
const random = () => crypto.randomBytes(32).toString('base64url');
const digest = value => crypto.createHash('sha256').update(value).digest('hex');
function token(value) {
  ensure(typeof value === 'string' && /^[a-zA-Z0-9_-]{43}$/.test(value),400,'INVALID_LINK');
  return digest(value);
}
module.exports = { roles, Fault, ensure, fields, text, email, password, id, same, random, digest, token };
