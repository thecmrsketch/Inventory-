const test = require('node:test');
const assert = require('node:assert/strict');
const { saveAction } = require('../public/save');

const file = { name: 'portrait-0001.jpg' };
const canNav = (ok = true) => ({ share: () => {}, canShare: () => ok });

test('file not ready on a share-capable device -> preparing', () => {
  assert.equal(saveAction(null, canNav()), 'preparing');
});
test('file ready and canShare -> share', () => {
  assert.equal(saveAction(file, canNav(true)), 'share');
});
test('no share support -> download (ready or not)', () => {
  assert.equal(saveAction(null, {}), 'download');
  assert.equal(saveAction(file, { share: () => {} }), 'download');
  assert.equal(saveAction(file, undefined), 'download');
});
test('canShare rejects the file -> download', () => {
  assert.equal(saveAction(file, canNav(false)), 'download');
});
test('prepare failed on a share-capable device -> retry, never download', () => {
  assert.equal(saveAction(null, canNav(), true), 'retry');
});
test('prepare failed without share support -> download', () => {
  assert.equal(saveAction(null, {}, true), 'download');
});
