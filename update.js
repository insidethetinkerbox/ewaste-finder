'use strict';
/* Turns a saved copy of NEA's e-waste page into data/collection-points.json. */
const KIND = {
  BIN_ALBA_3IN1_BIN: '3in1', BIN_ALBA_BATTERY_BIN: 'battery', BIN_ALBA_BATTERY_BULB_BIN: 'bulb', BIN_ALBA_COLLECTION_DRIVE: 'drive',
  BIN_ALBA_DEPOT_DROPOFF: 'shop', BIN_ALBA_MANNED_COUNTER: 'counter', BIN_ALBA_OTHERS: 'depot',
  BIN_KGS_EWASTE_BIN: 'kgs', BIN_SHELL_METALO_EWASTE_BIN: 'shell', BIN_VIROGREEN_EWASTE_BIN: 'virogreen',
};
// Slips spotted in NEA's list in December 2026. Each only applies while NEA's entry still has the same name and postal code.
const FIXES = {
  '708 CLEMENTI WEST STREET 2|120708': { lat: 1.30572, lng: 103.76217 },       // pinned about 4 km away
  'GIANT @ KHATIB MRT|618640': { postcode: '' },                               // postal code is in Jurong
  'PRIME @ CHAI CHEE|540263': { postcode: '' },                                // postal code is in Sengkang
  'FAIRPRICE @ 5 UPPER BOON KENG RD|080005': { postcode: '' },                 // postal code is in Everton Park
};

function convert(html, checked) {
  let text = '';
  for (const m of html.matchAll(/self\.__next_f\.push\((\[1,[\s\S]*?\])\)<\/script>/g)) { try { text += JSON.parse(m[1])[1]; } catch { /* not a data block */ } }
  const objectAt = i => {
    let depth = 0, inText = false;
    for (let j = i; j < text.length; j++) {
      const c = text[j];
      if (inText) { if (c === '\\') j++; else if (c === '"') inText = false; }
      else if (c === '"') inText = true;
      else if (c === '{') depth++;
      else if (c === '}' && --depth === 0) return JSON.parse(text.slice(i, j + 1));
    }
  };
  const points = [], seen = new Set(), unknown = new Set();
  for (const m of text.matchAll(/\{"id":"[0-9a-f-]{36}","title":/g)) {
    const o = objectAt(m.index);
    if (!o || o.theme !== 'e_waste') continue;
    if (!KIND[o.category]) { unknown.add(o.category); continue; }
    const postcode = String(o.postal_code).padStart(6, '0'), key = [postcode, o.category, o.title, o.address].join('|');
    if (seen.has(key) || !o.lat || !o.lng) continue;
    seen.add(key);
    points.push({
      name: o.title, address: o.address, postcode, lat: +o.lat.toFixed(5), lng: +o.lng.toFixed(5), kind: KIND[o.category],
      staffed: o.collection_type.startsWith('Manned'), dates: (o.collectionDriveDates || []).map(d => [d.start.slice(0, 16), d.end.slice(0, 16)]),
      ...FIXES[o.title + '|' + postcode],
    });
  }
  return { unknown: [...unknown], data: { checked, source: 'https://www.nea.gov.sg/ways-to-get-involved/recycle-e-waste', points } };
}

if (typeof document !== 'undefined') {
  document.getElementById('file').addEventListener('change', async e => {
    const file = e.target.files[0], out = document.getElementById('out'), save = document.getElementById('save');
    if (!file) return;
    save.hidden = true; out.textContent = 'Reading the file…';
    const { data, unknown } = convert(await file.text(), new Date(file.lastModified).toLocaleDateString('en-CA', { timeZone: 'Asia/Singapore' }));
    const has = k => data.points.some(p => p.kind === k);
    if (data.points.length < 500 || !has('3in1') || !(has('kgs') || has('shell') || has('virogreen'))) {
      out.textContent = `I only found ${data.points.length} places, which doesn’t look right. NEA may have changed its page, so keep the old list for now.`;
      return;
    }
    out.textContent = `Found ${data.points.length} places.` + (unknown.length ? ` I left out a bin type I don’t recognise: ${unknown.join(', ')}.` : '');
    save.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
    save.hidden = false;
  });
}
if (typeof module !== 'undefined') module.exports = { convert };
