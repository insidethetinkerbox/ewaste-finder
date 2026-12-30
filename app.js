'use strict';
/* Where to recycle e-waste. No accounts, keys or tracking: everything is worked out in the visitor's browser.
   To refresh the list of places, see README.md. */

// Who a bin report goes to. Joined up here, not in the page, so simple address-harvesting robots miss it.
const REPORT_TO = 'nea_qsm' + '@' + 'nea.gov.sg';

// What people can tick. "takes" in KINDS below says which places accept each one.
const ITEMS = [
  { id: 'gadgets', reg: true, name: 'Computers, phones and power banks', eg: 'Laptops, tablets, printers, Wi-Fi routers, TV set-top boxes, monitors and small TVs' },
  { id: 'battery', reg: true, name: 'Household batteries', eg: 'AA, AAA, AAAA, C, D, 9-volt and button cell batteries only' },
  { id: 'bulb', reg: true, name: 'Light bulbs', eg: 'Ordinary bulbs, not long tubes' },
  { id: 'tube', reg: true, name: 'Long light tubes', eg: 'Fluorescent and LED tubes' },
  { id: 'recharge', reg: true, name: 'Loose rechargeable batteries', eg: 'Ones you’ve taken out of a device. Tape over the ends first' },
  { id: 'large', reg: true, name: 'Large home appliances', eg: 'Fridges, washing machines, dryers, air conditioners and big TVs' },
  { id: 'ride', reg: true, name: 'E-scooters and e-bikes', eg: 'Electric mobility scooters too' },
  { id: 'small', reg: false, name: 'Small household appliances', eg: 'Irons, kettles, rice cookers, hair dryers, fans, air fryers and vacuum cleaners' },
  { id: 'games', reg: false, name: 'Game consoles', eg: 'Consoles and their controllers' },
  { id: 'audio', reg: false, name: 'Speakers, headphones and cameras', eg: 'Earbuds, home sound systems and projectors' },
  { id: 'smart', reg: false, name: 'Smart home devices', eg: 'Digital door locks, doorbells, CCTV, security sensors, voice assistants, speakers, robot vacuums and switches. Take out any removable batteries first' },
  { id: 'cables', reg: false, name: 'Cables, chargers and computer bits', eg: 'Keyboards, mice, thumb drives, remote controls, calculators and torches' },
  { id: 'health', reg: false, name: 'Small health gadgets', eg: 'Blood pressure and blood glucose monitors' },
];
const UNREG = ['small', 'games', 'audio', 'smart', 'cables', 'health'];
const ALL_REG = ['gadgets', 'battery', 'bulb', 'tube', 'recharge', 'large', 'ride'];

// ALBA's own page for collection drive dates
const ALBA_DRIVES = 'https://alba-ewaste.sg/drop-off-at-collection-events/';

const KINDS = {
  '3in1': { label: '3-in-1 bin (ALBA)', takes: ['gadgets', 'battery', 'bulb'], text: 'Computers, phones, power banks, batteries and light bulbs', extra: 'Batteries: AA, AAA, AAAA, C, D, 9-volt and button cell only.', slot: '50 × 25 cm' },
  bulb: { label: 'Batteries & Bulbs bin (ALBA)', takes: ['battery', 'bulb'], text: 'Light bulbs and household batteries', extra: 'Batteries: AA, AAA, AAAA, C, D, 9-volt and button cell only.' },
  battery: { label: 'Batteries bin (ALBA)', takes: ['battery'], text: 'Household batteries', extra: 'AA, AAA, AAAA, C, D, 9-volt and button cell only.' },
  counter: { label: 'Shop counter (ALBA)', takes: ['gadgets', 'battery'], text: 'Computers, phones, power banks and batteries' },
  shop: { label: 'Shop drop-off (ALBA)', takes: ['battery', 'bulb', 'tube'], text: 'Batteries, light bulbs and light tubes', extra: 'Check with staff before you carry long tubes over.' },
  depot: { label: 'ALBA depot', takes: ALL_REG, text: 'All regulated e-waste, including large appliances' },
  drive: { label: 'Collection drive (ALBA)', takes: ALL_REG, text: 'All regulated e-waste, including large appliances', drive: true },
  kgs: { label: 'KGS bin', takes: UNREG, text: 'Small appliances, smart home devices, game consoles, speakers, cables and chargers', slot: '45 × 15 cm', unreg: true },
  shell: { label: 'Shell-Metalo bin', takes: UNREG, text: 'Small appliances, smart home devices, game consoles, speakers, cables and chargers', slot: '45 × 15 cm', unreg: true },
  virogreen: { label: 'Virogreen / SG E-Waste bin', takes: UNREG, text: 'Small appliances, smart home devices, game consoles, speakers, cables and chargers', slot: '50 × 22 cm', unreg: true },
};
const FIRST = 3; // places shown to begin with
const MORE = 10; // places each press of "Show further locations" adds

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.filter(k => k != null));
  return n;
};
const getJSON = async (url, options) => {
  const r = await fetch(url, options);
  if (!r.ok) throw Object.assign(new Error(url), { status: r.status });
  return r.json();
};

/* ---------- Distance and postal codes ---------- */
function km(a, b) {
  const rad = Math.PI / 180, s = Math.sin((b.lat - a.lat) * rad / 2), t = Math.sin((b.lng - a.lng) * rad / 2);
  return 12742 * Math.asin(Math.sqrt(s * s + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * t * t));
}
const showKm = d => d < 0.995 ? Math.max(10, Math.round(d * 100) * 10) + ' m' : d.toFixed(1) + ' km';

// Each file in data/postcodes covers one pair of starting digits: { "0123": [lat, lng] }, stored as whole numbers.
async function locate(code) {
  let sector;
  try { sector = await getJSON('data/postcodes/' + code.slice(0, 2) + '.json'); }
  catch (e) { if (e.status === 404) return null; throw e; }
  const rest = code.slice(2), at = k => ({ lat: 1 + sector[k][0] / 1e5, lng: 103 + sector[k][1] / 1e5 });
  if (sector[rest]) return at(rest);
  // A newer building may be missing, so use its closest-numbered neighbour, and say so.
  const near = Object.keys(sector).filter(k => k.slice(0, 2) === rest.slice(0, 2)).sort((a, b) => Math.abs(a - rest) - Math.abs(b - rest))[0];
  return near ? { ...at(near), near: code.slice(0, 2) + near } : null;
}

/* ---------- Tidying NEA's all-capitals text ---------- */
const KEEP = new Set('CC RC RN MRT HDB ITE NTU NUS SMU SUTD NLB NEX JEM IMM OG DIY AMK CCK SAFRA KGS ALBA SG NEA MSCP NTUC BHG AGT UOB OCBC DBS CPF HQ II III IV VI VII'.split(' '));
const SMALL = new Set(['of', 'the', 'and', 'at', 'to', 'for', 'near', 'beside', 'inside', 'in']);
function tidy(s) {
  return s.replace(/^BIK /, 'BLK ').replace(/(\w)- /g, '$1 - ').replace(/\s+/g, ' ').trim().split(' ').map((w, i, all) => {
    const bare = w.replace(/[^A-Za-z]/g, '').toUpperCase();
    if ((/\d/.test(w) && !/[a-z]{4}/i.test(w)) || KEEP.has(bare)) return w.toUpperCase();
    if (i && /[a-z]$/i.test(all[i - 1]) && SMALL.has(w.toLowerCase())) return w.toLowerCase();
    return w.toLowerCase().replace(/(^|[^a-z’'])([a-z])/g, (m, a, b) => a + b.toUpperCase()).replace(/^Mcd/, 'McD').replace(/^Fairprice/, 'FairPrice');
  }).join(' ');
}

// Google Maps copes best with the shop or building name, the street address and the postal code, without floor details.
function mapsQuery(p) {
  const street = p.address.split(',')[0].replace(/\s*#.*$/, '');
  const place = p.name.includes(street) ? street : p.name + ', ' + street;
  return place + ', Singapore' + (p.postcode ? ' ' + p.postcode : '');
}
const mapsLink = p => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(mapsQuery(p));
const directions = p => 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(mapsQuery(p));

/* ---------- Dates, always in Singapore time ---------- */
const sg = s => new Date(s + ':00+08:00');
const day = d => d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Singapore' });
const hour = d => d.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Singapore' }).replace(':00', '').replace(/\s/g, '').toLowerCase();
const upcoming = p => p.dates.filter(d => sg(d[1]) > new Date());

/* ---------- Building the page ---------- */
let data, from, code, note, picked = new Set(), further = 0;

function drawItems() {
  for (const [reg, title, about] of [
    [true, 'Regulated e-waste', 'Covered by the national scheme, and collected by ALBA.'],
    [false, 'Unregulated e-waste', 'Everything else with a plug or battery. ALBA’s bins don’t take these, but KGS, Shell-Metalo and Virogreen bins do.'],
  ]) {
    const f = el('fieldset', { className: reg ? '' : 'unreg' }, el('legend', { textContent: title }), el('p', { className: 'about', textContent: about }));
    for (const it of ITEMS.filter(i => i.reg === reg)) {
      const box = el('input', { type: 'checkbox', value: it.id });
      box.addEventListener('change', () => { box.checked ? picked.add(it.id) : picked.delete(it.id); further = 0; draw(); });
      f.append(el('label', { className: 'check' }, box, el('b', { textContent: it.name }), el('small', { textContent: it.eg })));
    }
    $('groups').append(f);
  }
}

// What people can report. Each choice is: button wording, email subject, and the sentence in the email.
const REPORTS = {
  bin: { title: 'Report a full or missing bin', choices: [
    ['It’s full', 'E-waste bin full', 'I’d like to report an e-waste bin that is full.'],
    ['It’s missing', 'E-waste bin missing', 'I’d like to report an e-waste bin that is missing.']] },
  counter: { title: 'Report a problem here', choices: [
    ['They didn’t take my item', 'E-waste counter not accepting items', 'I tried to drop off e-waste at this counter, but they didn’t take it.'],
    ['The details are wrong', 'E-waste counter details wrong', 'The details listed for this e-waste counter look wrong.']] },
  drive: { title: 'Report a problem with this drive', choices: [
    ['It wasn’t there', 'E-waste collection drive not there', 'I went to this e-waste collection drive on a listed date, but it wasn’t there.'],
    ['The details are wrong', 'E-waste collection drive details wrong', 'The details listed for this e-waste collection drive look wrong.']] },
  depot: { title: 'Report a problem here', choices: [
    ['They didn’t take my item', 'E-waste depot not accepting items', 'I tried to drop off e-waste at this depot, but they didn’t take it.'],
    ['The details are wrong', 'E-waste depot details wrong', 'The details listed for this e-waste depot look wrong.']] },
};
const when = dates => dates.map(([a, b]) => `${day(sg(a))}, ${hour(sg(a))} to ${hour(sg(b))}`).join('; and ');

function reportText(p, subject, sentence) {
  return {
    subject: `${subject}: ${p.name}${p.postcode ? ' (' + p.postcode + ')' : ''}`,
    body: `Hello,\n\n${sentence}\n\nPlace: ${p.name}\nAddress: ${p.address}${p.postcode ? ', Singapore ' + p.postcode : ''}\nType: ${KINDS[p.kind].label}\n${KINDS[p.kind].drive ? `Dates listed: ${when(p.dates)}\n` : ''}Date reported: ${day(new Date())}\n\nThank you.`,
  };
}
function report(p) {
  const r = REPORTS[p.kind] || REPORTS.bin;
  const row = el('div', { className: 'report' });
  for (const [button, subject, sentence] of r.choices) {
    const t = reportText(p, subject, sentence);
    row.append(el('a', { className: 'btn', textContent: button, href: `mailto:${REPORT_TO}?subject=${encodeURIComponent(t.subject)}&body=${encodeURIComponent(t.body)}` }));
  }
  const copy = el('button', { type: 'button', className: 'btn', textContent: 'Copy the details instead' });
  copy.addEventListener('click', async () => {
    const t = reportText(p, 'E-waste collection point problem', 'I’d like to report a problem with this e-waste collection point: (please say what’s wrong)');
    try { await navigator.clipboard.writeText(`To: ${REPORT_TO}\nSubject: ${t.subject}\n\n${t.body}`); copy.textContent = 'Copied'; }
    catch { copy.textContent = 'Sorry, copying didn’t work'; }
  });
  row.append(copy);
  return el('details', {}, el('summary', { textContent: r.title }),
    el('p', { textContent: 'This opens an email to NEA for you to check and send.' }), row);
}

function card(p, tag, why, showTicks = !why) {
  const k = KINDS[p.kind];
  const c = el(tag, { className: 'card' });
  if (why) c.append(el('p', { className: 'why', textContent: why }));
  c.append(
    el('div', { className: 'card-head' },
      el('h3', {}, el('a', { href: mapsLink(p), target: '_blank', rel: 'noopener', textContent: '📍\u00a0' + p.name + '\u00a0↗' })),
      el('span', { className: 'km', textContent: showKm(p.km) })),
    el('span', { className: 'kind' + (k.unreg ? ' unreg' : k.drive ? ' drive' : ''), textContent: k.label }));
  const addr = [p.address === p.name ? '' : p.address, p.postcode ? 'Singapore ' + p.postcode : ''].filter(Boolean).join(', ');
  if (addr) c.append(el('p', { className: 'addr', textContent: addr }));
  if (k.drive) c.append(
    el('p', { className: 'match', textContent: 'Only on ' + when(upcoming(p)) }),
    el('p', { className: 'extra' }, 'Check with ', el('a', { href: ALBA_DRIVES, target: '_blank', rel: 'noopener', textContent: 'ALBA' }), ' before you go, as dates can change.'));
  c.append(el('p', { className: 'takes', textContent: 'Takes: ' + k.text }));
  if (picked.size > 1 && showTicks) {
    const yes = ITEMS.filter(i => picked.has(i.id) && k.takes.includes(i.id));
    c.append(el('p', { className: 'match', textContent: yes.length === picked.size ? 'Takes everything you ticked' : `Takes ${yes.length} of your ${picked.size} ticks: ${yes.map(i => i.name.toLowerCase()).join('; ')}` }));
  }
  const extra = [p.staffed ? 'Hand it to a member of staff.' : '', k.slot ? `Fits items up to ${k.slot}.` : '', k.extra || ''].filter(Boolean).join(' ');
  if (extra) c.append(el('p', { className: 'extra', textContent: extra }));
  c.append(el('div', { className: 'acts' },
    el('a', { className: 'btn', href: directions(p), target: '_blank', rel: 'noopener', textContent: 'Directions' }),
    report(p)));
  return c;
}

function draw() {
  $('clear').hidden = !picked.size;
  if (!from) return;
  const all = data.points.filter(p => !KINDS[p.kind].drive || upcoming(p).length)
    .map(p => ({ ...p, km: km(from, p) })).sort((a, b) => a.km - b.km);

  // Always start with three places. Nothing ticked: the nearest bin for each kind of e-waste, then the next closest bin.
  // Ticks from one kind of e-waste: the three nearest places that take it.
  // Ticks from both kinds: the nearest place for each kind, then the next closest place that takes something ticked.
  $('near').hidden = picked.size > 0;
  const reg = all.find(p => p.kind === '3in1'), unreg = all.find(p => KINDS[p.kind].unreg);
  const top = [reg, unreg, all.find(p => p !== reg && p !== unreg && !KINDS[p.kind].drive)];
  $('nearest').replaceChildren(
    card(top[0], 'div', 'Regulated: computers, phones, batteries and bulbs'),
    card(top[1], 'div', 'Unregulated: irons, kettles, cables and so on'),
    card(top[2], 'div', 'Also close by'));

  let hits = picked.size ? all.filter(p => KINDS[p.kind].takes.some(t => picked.has(t))) : all.filter(p => !top.includes(p));
  const both = ITEMS.some(i => i.reg && picked.has(i.id)) && ITEMS.some(i => !i.reg && picked.has(i.id));
  const firstReg = both && hits.find(p => !KINDS[p.kind].unreg), firstUnreg = both && hits.find(p => KINDS[p.kind].unreg);
  if (firstReg && firstUnreg) hits = [firstReg, firstUnreg, ...hits.filter(p => p !== firstReg && p !== firstUnreg)];
  const showing = picked.size ? FIRST + further : further;
  $('all').hidden = !showing;
  $('status').textContent = note || (picked.size ? `Places near ${code} for: ${ITEMS.filter(i => picked.has(i.id)).map(i => i.name.toLowerCase()).join('; ')}.` : `Showing places near ${code}.`);
  $('all-h').textContent = both ? 'Places that take what you ticked' : picked.size ? 'Places that take what you ticked, nearest first' : 'Further locations, nearest first';
  $('count').textContent = `${hits.length.toLocaleString('en-GB')} ${picked.size ? 'places' : 'more places'} across Singapore${picked.size > 1 ? ' take at least one thing you ticked' : ''}.`;
  $('list').replaceChildren(...hits.slice(0, showing).map((p, i) => card(p, 'li', both && ['Nearest place for your regulated e-waste', 'Nearest bin for your unregulated e-waste', 'Also close by'][i], true)));
  $('more').hidden = showing >= hits.length;
}

const goTo = id => $(id).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });

async function search(e) {
  e.preventDefault();
  const typed = $('postcode').value.replace(/\D/g, '');
  $('error').textContent = '';
  if (typed.length !== 6) { $('error').textContent = typed ? 'Singapore postal codes have 6 digits. Could you check yours?' : 'Type in your 6-digit postal code first, so I know where to look.'; $('postcode').focus(); return; }
  try {
    data ??= await loading;
    const spot = await locate(typed);
    if (!spot) { $('error').textContent = `I can’t find ${typed}. Could you check it, or try a building nearby?`; $('postcode').focus(); return; }
    from = spot; code = typed; further = 0;
    note = spot.near ? `${code} isn’t in my list yet, so distances are from ${spot.near}, the closest number I have. They may be a little off.` : '';
    $('results').hidden = false;
    draw();
    $('postcode').blur();
    goTo('results');
  } catch (err) {
    loading = load(); loading.catch(() => {});
    $('error').textContent = 'The list didn’t load. Please check your connection and try again.';
  }
}

async function load() {
  const d = await getJSON('data/collection-points.json', { cache: 'no-cache' }); // always ask for the newest list
  for (const p of d.points) { p.name = tidy(p.name); p.address = tidy(p.address); }
  $('checked').textContent = new Date(d.checked + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  return d;
}

/* ---------- Keeping the page up to date ---------- */
// Browsers hold on to a copy of the page for about 10 minutes. This asks GitHub for the newest one, and reloads if the
// ?v= numbers in index.html have changed. It never reloads once someone has started typing, ticking or searching.
const versions = html => (html.match(/(?:app\.js|style\.css)\?v=\d+/g) || []).sort().join();
async function checkForUpdate() {
  try {
    const r = await fetch(location.pathname, { cache: 'no-cache' });
    const newest = r.ok ? versions(await r.text()) : '';
    if (!newest || newest === versions(document.documentElement.outerHTML)) return;
    if (from || picked.size || $('postcode').value || sessionStorage.getItem('updated') === newest) return;
    sessionStorage.setItem('updated', newest); // only try once for each version
    location.reload();
  } catch { /* offline or blocked: carry on with this copy */ }
}
checkForUpdate();
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkForUpdate(); });
addEventListener('pageshow', e => { if (e.persisted) checkForUpdate(); });

drawItems();
let loading = load();
loading.catch(() => {});
$('form').addEventListener('submit', search);
$('change').addEventListener('click', () => goTo('items-h'));
$('more').addEventListener('click', () => { const n = $('all').hidden ? 0 : $('list').children.length; further += MORE; draw(); $('list').children[n]?.querySelector('a').focus(); });
$('clear').addEventListener('click', () => { picked.clear(); document.querySelectorAll('.check input').forEach(b => { b.checked = false; }); further = 0; draw(); });
