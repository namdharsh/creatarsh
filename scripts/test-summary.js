'use strict';
// Several inherited assertions contain whole source files. Keep those dumps out of CI.
module.exports = async function* summary(events) {
  for await (const {type, data} of events) {
    if (type === 'test:fail' || type === 'test:pass') {
      yield (type === 'test:pass' ? 'PASS ' : 'FAIL ') + data.name + '\n';
    } else if (type === 'test:summary' && !data.file) {
      const {tests, passed, failed, skipped, cancelled} = data.counts;
      yield JSON.stringify({tests, passed, failed, skipped, cancelled}) + '\n';
    }
  }
};
