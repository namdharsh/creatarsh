'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const dotenv = require('dotenv');
const { loadConfig } = require('../server/config/env');
const template = fs.readFileSync('.env.example', 'utf8');
if (template !== fs.readFileSync('server/.env.example', 'utf8')) throw Error('Environment examples differ.');
const env = dotenv.parse(template);
for (const key of Object.keys(env)) {
  if (/SECRET|PASSWORD|KEY_ID|MONGODB_URI|USERNAME/.test(key) && env[key]) throw Error('Nonblank private field: ' + key);
}
assert.equal(loadConfig(env).nodeEnv, 'development');
assert.equal(loadConfig(env).port, 5000);
console.log('Environment examples agree and validate for local startup without a database.');
