// Loads TCS's gear list (gear/tcs-starter.json) into an empty database. Run: npm run seed
// The server also does this automatically on first start.
const inv = require('./db');
const n = inv.loadStarterList();
console.log(n ? `Loaded ${n} items.` : 'Gear list already loaded; nothing to do.');
