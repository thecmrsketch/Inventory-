const test = require('node:test');
const assert = require('node:assert/strict');
const { mergePhotos, removePhoto } = require('../public/live.js');

const p = (id, version = 1) => ({ id, version, width: 80, height: 60, thumb: `/t/${id}/${version}`, full: `/f/${id}/${version}` });

test('mergePhotos dedupes after reconnect', () => {
  const merged = mergePhotos([p(1), p(2)], [p(2, 2), p(3)]);
  assert.deepEqual(merged.map((x) => x.id), [3, 2, 1]);
  assert.equal(merged.find((x) => x.id === 2).version, 2);
});

test('mergePhotos keeps the higher version when an older one arrives late', () => {
  const merged = mergePhotos([p(2, 3)], [p(2, 2)]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].version, 3);
});

test('mergePhotos does not mutate its inputs', () => {
  const a = [p(1)];
  mergePhotos(a, [p(2)]);
  assert.equal(a.length, 1);
});

test('removePhoto removes by id', () => {
  assert.deepEqual(removePhoto([p(3), p(2), p(1)], 2).map((x) => x.id), [3, 1]);
  assert.deepEqual(removePhoto([p(1)], 9).map((x) => x.id), [1]);
});

test('connectLive fetches the list immediately even when EventSource exists but never opens', async (t) => {
  const { connectLive } = require('../public/live');
  const saved = { fetch: global.fetch, ES: global.EventSource };
  t.after(() => { global.fetch = saved.fetch; global.EventSource = saved.ES; });
  global.EventSource = class { addEventListener() {} close() {} };
  global.fetch = async () => ({ ok: true, json: async () => [{ id: 1, version: 1 }] });
  let got;
  const stop = connectLive('s', { onPhoto() {}, onHide() {}, onResync: (l) => { got = l; } });
  await new Promise((r) => setTimeout(r, 20));
  stop();
  assert.deepEqual(got, [{ id: 1, version: 1 }]);
});
