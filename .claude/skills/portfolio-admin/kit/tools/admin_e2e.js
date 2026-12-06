// End-to-end test of the admin (tuned to B Gray Pixels' counts: 73 photos, 6 reels; change those for a new site).
// ADMIN_PASSWORD=test-pass node tools/dev.js & then: PW=test-pass node tools/admin_e2e.js http://localhost:4400
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://localhost:4400';
const PW = process.env.PW || 'test-pass';
const T = process.env.TEST_IMAGES || __dirname + '/test-images/';   // upload-a.jpg, upload-b.png, reel-cover.jpg
const shots = process.env.SHOTS || '/tmp/';
const ok = (c, m) => console.log((c ? 'PASS ' : 'FAIL ') + m);
(async () => {
  const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
  const b = await chromium.launch(base.startsWith('https') && proxy ? { proxy: { server: proxy } } : {});
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(base + '/admin', { waitUntil: 'networkidle' });
  ok(await p.isVisible('#loginform'), 'login form shows');
  await p.fill('#pw', 'wrong'); await p.click('#loginbtn'); await p.waitForSelector('#loginerr:not([hidden])');
  ok((await p.textContent('#loginerr')).includes('not right'), 'wrong password refused: ' + await p.textContent('#loginerr'));
  await p.fill('#pw', PW); await p.click('#loginbtn'); await p.waitForSelector('#app:not([hidden])');
  const nP = await p.textContent('#n-photos'), nR = await p.textContent('#n-reels');
  ok(nP === '73' && nR === '6', `counts photos ${nP}, reels ${nR}`);
  ok((await p.textContent('#status')).includes('Everything is live'), 'status: ' + await p.textContent('#status'));
  ok(await p.$$eval('.tile.lead', t => t.length) === 4, 'four Home tiles');
  await p.screenshot({ path: shots + 'adm-1.png' });

  // drag tile 7 to the front
  const ids0 = await p.$$eval('#photogrid .tile', t => t.map(x => x.dataset.id));
  const a = await (await p.$('#photogrid .tile:nth-child(7)')).boundingBox(), t1 = await (await p.$('#photogrid .tile:nth-child(1)')).boundingBox();
  await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await p.mouse.down();
  await p.mouse.move(a.x + a.width / 2 - 20, a.y + a.height / 2, { steps: 4 });
  await p.mouse.move(t1.x + t1.width / 2, t1.y + t1.height / 2, { steps: 15 }); await p.waitForTimeout(200); await p.mouse.up();
  await p.waitForTimeout(400);
  const ids1 = await p.$$eval('#photogrid .tile', t => t.map(x => x.dataset.id));
  ok(ids1[0] === ids0[6], 'drag moved photo 7 to the front');
  await p.waitForFunction(() => document.querySelector('#status').textContent.includes('not published'), null, { timeout: 8000 });
  ok(true, 'autosaved: ' + await p.textContent('#status'));

  // upload two photos at the start, as Fashion
  await p.setInputFiles('#photofiles', [T + 'upload-a.jpg', T + 'upload-b.png']);
  await p.waitForSelector('#dlg-addphotos[open]'); await p.selectOption('#ap-cat', 'Fashion'); await p.click('#ap-ok');
  await p.waitForFunction(() => document.querySelector('#q-title').textContent === 'Uploads finished', null, { timeout: 60000 });
  const q = await p.$$eval('#q-list li', l => l.map(x => x.className + ':' + x.querySelector('.st').textContent));
  ok(q.every(x => x.startsWith('ok')), 'uploads: ' + q.join(', '));
  ok(await p.textContent('#n-photos') === '75', 'now 75 photos');
  const first = await p.$eval('#photogrid .tile', t => ({ id: t.dataset.id, src: t.querySelector('img').src, cat: t.querySelector('small')?.textContent }));
  ok(first.src.includes('/local-store/media/') && first.cat === 'Fashion', 'new photo first, Fashion, from storage: ' + first.src);
  await p.screenshot({ path: shots + 'adm-2.png' });

  // edit photo 3: description, hide; delete photo 4
  await p.click('#photogrid .tile:nth-child(3)'); await p.waitForSelector('#dlg-photo[open]');
  const hiddenId = await p.$eval('#photogrid .tile:nth-child(3)', t => t.dataset.id);
  await p.fill('#ph-alt', 'Test description <b>bold</b>'); await p.check('#ph-hidden'); await p.click('#ph-save');
  ok(await p.$eval(`#photogrid .tile[data-id="${hiddenId}"]`, t => t.classList.contains('is-hidden')), 'photo hidden');
  const delId = await p.$eval('#photogrid .tile:nth-child(2)', t => t.dataset.id); // the PNG upload
  await p.click('#photogrid .tile:nth-child(2)'); await p.waitForSelector('#dlg-photo[open]'); await p.click('#ph-del');
  await p.waitForSelector('#dlg-confirm[open]'); await p.click('#cf-ok'); await p.waitForTimeout(300);
  ok(!(await p.$(`#photogrid .tile[data-id="${delId}"]`)), 'uploaded PNG deleted from the list');

  // filter + select several: move 2 Birthdays to Maternity, then back via filter count
  await p.click('#cats [data-f="Maternity"]'); const mat0 = (await p.$$('#photogrid .tile')).length;
  await p.click('#cats [data-f="Birthdays"]');
  await p.click('.selbtn[data-sel="photos"]'); await p.click('#photogrid .tile:nth-child(1)'); await p.click('#photogrid .tile:nth-child(2)');
  ok((await p.textContent('#selcount')) === '2 photos selected', 'select mode: ' + await p.textContent('#selcount'));
  await p.selectOption('#sel-move', 'Maternity'); await p.click('#sel-done');
  await p.click('#cats [data-f="Maternity"]'); const mat1 = (await p.$$('#photogrid .tile')).length;
  ok(mat1 === mat0 + 2, `move to category: Maternity ${mat0} -> ${mat1}`);
  await p.click('#cats [data-f="All"]');

  // reels: add one
  await p.click('[data-tab="reels"]'); await p.click('#addreel'); await p.waitForSelector('#dlg-reel[open]');
  await p.setInputFiles('#rl-cover', T + 'reel-cover.jpg'); await p.fill('#rl-name', 'Test & reel'); await p.fill('#rl-kind', 'Brand');
  await p.fill('#rl-ig', 'https://www.instagram.com/reel/ABC123/'); await p.click('#rl-ok');
  await p.waitForFunction(() => document.querySelector('#q-title').textContent === 'Uploads finished', null, { timeout: 60000 });
  ok(await p.textContent('#n-reels') === '7', 'reel added: 7 reels');
  await p.screenshot({ path: shots + 'adm-3.png' });
  await p.waitForFunction(() => document.querySelector('#status').textContent.includes('not published'), null, { timeout: 8000 });

  // preview shows the draft
  const pv = await ctx.newPage(); await pv.goto(base + '/?preview=1', { waitUntil: 'networkidle' });
  const pvFirst = await pv.$eval('#gallery .pf.big img', i => i.getAttribute('src'));
  ok(pvFirst.includes('/local-store/media/'), 'preview: home leads with the upload');
  ok((await pv.textContent('body')).includes('Preview: not published yet'), 'preview banner');
  ok(await pv.$$eval('.rl-it', l => l.length) === 7 && (await pv.textContent('.rl-it .rl-t')) === 'Test & reel', 'preview: new reel first');
  const anon = await b.newContext(); const ap = await anon.newPage(); await ap.goto(base + '/?preview=1', { waitUntil: 'networkidle' });
  ok(!(await ap.$eval('#gallery .pf.big img', i => i.getAttribute('src'))).includes('/local-store/'), 'preview needs login: visitors see the live site');
  await pv.close();

  // publish
  await p.click('#publishbtn'); await p.waitForSelector('#dlg-confirm[open]');
  console.log('     summary:', (await p.textContent('#cf-body')).replace(/\s+/g, ' '));
  await p.click('#cf-ok'); await p.waitForFunction(() => document.querySelector('#status').textContent.includes('Everything is live'), null, { timeout: 15000 });
  ok(true, 'published');
  const live = await anon.newPage(); await live.goto(base + '/', { waitUntil: 'networkidle' });
  ok((await live.$eval('#gallery .pf.big img', i => i.getAttribute('src'))).includes('/local-store/media/'), 'live home leads with the upload');
  ok(await live.$$eval('.rl-s', l => l.length) === 7, 'live home has 7 reel screens');
  await live.click('#filters [data-f="Fashion"]'); await live.waitForTimeout(200);
  ok((await live.$$eval('#gallery .pf a', a => a.map(x => x.dataset.cat))).every(c => c === 'Fashion'), 'home Fashion filter works with uploads');
  await live.goto(base + '/gallery', { waitUntil: 'networkidle' });
  const gN = await live.$$eval('.g-item', g => g.length), gTxt = await live.textContent('.g-tools .sub');
  ok(gN === 73 && gTxt.startsWith('73 photographs'), `gallery: ${gN} tiles, "${gTxt.slice(0, 20)}" (75 - 1 deleted - 1 hidden)`);
  ok(!(await live.$(`a[href^="/img/${hiddenId}-"]`)), 'hidden photo not on the gallery');
  await live.click('.g-item a.ph'); await live.waitForSelector('#lb:not([hidden])');
  ok((await live.$eval('#lbimg', i => i.src)).includes('/local-store/media/'), 'viewer opens the uploaded photo large');
  await live.screenshot({ path: shots + 'adm-live-gallery.png' });
  await live.goto(base + '/weddings', { waitUntil: 'networkidle' });
  ok(await live.$$eval('.g-wall .g-item', g => g.length) === 8, 'weddings gallery still 8');

  // second publish then undo
  await p.click('[data-tab="photos"]');
  await p.click('#photogrid .tile:nth-child(1)'); await p.waitForSelector('#dlg-photo[open]'); await p.click('#ph-end');
  await p.waitForFunction(() => document.querySelector('#status').textContent.includes('not published'), null, { timeout: 8000 });
  await p.click('#publishbtn'); await p.waitForSelector('#dlg-confirm[open]'); await p.click('#cf-ok');
  await p.waitForFunction(() => document.querySelector('#status').textContent.includes('Everything is live'), null, { timeout: 15000 });
  await live.goto(base + '/', { waitUntil: 'networkidle' });
  const lead2 = await live.$eval('#gallery .pf.big img', i => i.getAttribute('src'));
  ok(!lead2.includes('/local-store/'), 'second publish: upload moved to the end');
  await p.click('#morebtn'); await p.click('#undobtn'); await p.waitForSelector('#dlg-confirm[open]'); await p.click('#cf-ok'); await p.waitForTimeout(800);
  await live.goto(base + '/', { waitUntil: 'networkidle' });
  ok((await live.$eval('#gallery .pf.big img', i => i.getAttribute('src'))).includes('/local-store/media/'), 'undo: upload leads again');

  // reload keeps the draft
  await p.reload({ waitUntil: 'networkidle' });
  ok(await p.textContent('#n-photos') === '74', 'after reload the draft is still there (74 incl. hidden)');
  await p.screenshot({ path: shots + 'adm-4.png' });

  // phone: press-hold drag on reels
  const m = await (await b.newContext({ ...require('playwright').devices['iPhone 13'] })).newPage();
  await m.context().addCookies(await ctx.cookies());
  await m.goto(base + '/admin#reels', { waitUntil: 'networkidle' }); await m.waitForSelector('#app:not([hidden])');
  const r0 = await m.$$eval('#reelgrid .tile', t => t.map(x => x.dataset.id));
  const box = await (await m.$('#reelgrid .tile:nth-child(2)')).boundingBox(), dst = await (await m.$('#reelgrid .tile:nth-child(1)')).boundingBox();
  const cdp = await m.context().newCDPSession(m);
  const tp = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await tp('touchStart', box.x + box.width / 2, box.y + box.height / 2); await m.waitForTimeout(300);
  for (let i = 1; i <= 14; i++) { await tp('touchMove', box.x + box.width / 2 + (dst.x + dst.width / 2 - box.x - box.width / 2) * i / 14, box.y + box.height / 2 + (dst.y + dst.height / 2 - box.y - box.height / 2) * i / 14); await m.waitForTimeout(20); }
  await m.waitForTimeout(150); await tp('touchEnd'); await m.waitForTimeout(400);
  const r1 = await m.$$eval('#reelgrid .tile', t => t.map(x => x.dataset.id));
  ok(r1[0] === r0[1], 'phone press-hold drag moved reel 2 to the front');
  await m.screenshot({ path: shots + 'adm-phone.png' });
  await m.goto(base + '/admin#photos', { waitUntil: 'networkidle' }); await m.waitForTimeout(500);
  await m.screenshot({ path: shots + 'adm-phone-photos.png' });

  console.log('errors:', errs.filter(e => !e.includes('401')));
  await b.close();
})().catch(e => { console.error('CRASH', e); process.exit(1); });
