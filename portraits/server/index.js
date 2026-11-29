const path = require('node:path');
const { openDb } = require('./db');
const { createStorage } = require('./storage');
const { createApp } = require('./app');

const dataDir = path.resolve(process.env.DATA_DIR || './data');
const db = openDb(path.join(dataDir, 'portraits.db'));
const storage = createStorage(dataDir);
const bus = { publish() {} }; // replaced by the SSE bus in a later task
const app = createApp({ db, storage, bus, password: process.env.APP_PASSWORD });

const port = Number(process.env.PORT) || 3000;
app.listen(port, () => console.log(`portraits listening on ${port}`));
