const fs = require('node:fs');
const path = require('node:path');
const dotenv = require('dotenv');
const { loadConfig } = require('./env');

function startup() {
  // A test process must never discover developer credentials or seed a real DB.
  if (process.env.NODE_ENV !== 'test') {
    const files = ['../../.env', '../.env'].map(name => path.resolve(__dirname, name)).filter(file => fs.existsSync(file));
    if (files.length > 1) throw new Error('Choose one .env file (root or server).');
    if (files.length && dotenv.config({ path: files[0] }).error) throw new Error('Could not read local configuration.');
  }
  return loadConfig();
}
module.exports = { startup };
