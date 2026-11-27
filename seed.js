// Loads TCS's gear list (gear/tcs-starter.json) into an empty database. Run: npm run seed
// The server also does this automatically on first start.
const inv = require('./db');
const n = inv.loadStarterList();
console.log(n ? `Loaded ${n} items.` : 'Inventory already has items (or the list was loaded before); nothing to do.');
