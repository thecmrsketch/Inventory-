// Loads a handful of example items so you can try the app. Run: npm run seed
const inv = require('./db');
if (inv.listItems({}).length) { console.log('Inventory already has items; not seeding.'); process.exit(0); }
const home = 'Gear room';
const items = [
  ['Sony FX3 body', 'Cameras', 'Sony', 'ILME-FX3', 'Shelf A1'],
  ['Sony A7S III body', 'Cameras', 'Sony', 'ILCE-7SM3', 'Shelf A1'],
  ['Sony FE 24-70mm f/2.8 GM II', 'Lenses', 'Sony', 'SEL2470GM2', 'Shelf A2'],
  ['Sigma 35mm f/1.4 DG DN Art', 'Lenses', 'Sigma', '35F14DGDN', 'Shelf A2'],
  ['Rode NTG3 shotgun mic', 'Audio', 'Rode', 'NTG3', 'Shelf B1'],
  ['DJI Mic 2 kit', 'Audio', 'DJI', 'Mic 2', 'Shelf B1'],
  ['Zoom F6 recorder', 'Audio', 'Zoom', 'F6', 'Shelf B1'],
  ['Aputure 600d Pro', 'Lighting', 'Aputure', 'LS 600d Pro', 'Floor C'],
  ['Aputure Light Dome II', 'Lighting', 'Aputure', 'Light Dome II', 'Floor C'],
  ['C-stand 40" #1', 'Stands, Support & Grip', 'Avenger', 'A2030D', 'Stand rack'],
  ['C-stand 40" #2', 'Stands, Support & Grip', 'Avenger', 'A2030D', 'Stand rack'],
  ['Sachtler Flowtech 75 tripod', 'Stands, Support & Grip', 'Sachtler', 'Flowtech 75', 'Stand rack'],
  ['DJI RS 3 Pro gimbal', 'Stands, Support & Grip', 'DJI', 'RS 3 Pro', 'Shelf A3'],
  ['Atomos Ninja V', 'Monitors & Video Transmission', 'Atomos', 'Ninja V', 'Shelf A3'],
  ['V-mount battery 150Wh #1', 'Power & Batteries', 'Core SWX', 'Hypercore 150', 'Charging station'],
  ['CFexpress Type A 160GB #1', 'Media & Storage', 'Sony', 'CEA-G160T', 'Media drawer'],
];
items.forEach(([name, category, brand, model, shelf], i) => inv.createItem({
  name, category, brand, model, serial: `SN${100000 + i * 731}`, home_location: `${home} – ${shelf}`,
}));
const all = inv.listItems({});
const pick = (n) => all.find((x) => x.name.startsWith(n)).id;
const due = new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10);
for (const n of ['Sony FX3', 'Sony FE 24-70', 'DJI Mic 2', 'Sachtler']) {
  inv.checkOut(pick(n), { person: 'Tunde', project: 'Brand shoot – Lekki', location: 'On location', due_date: due });
}
inv.setStatus(pick('Aputure Light Dome'), { status: 'repair', location: 'Supplier – speedring replacement', note: 'Speedring cracked' });
console.log(`Seeded ${items.length} items.`);
