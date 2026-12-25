/**
 * A made-up city the size of the real one, for the performance check: about 2,500
 * streets and 100,000 address points over Oslo's extent, in the form of
 * public/data/oslo.json. Nothing in it is real, and it is never shipped (review/out/ is
 * ignored by git).
 *
 *   node review/make-fixture.mjs [streets] [out file]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const streetCount = Number(process.argv[2] ?? 2500);
const out = process.argv[3] ?? new URL('./out/oslo-100k.json', import.meta.url).pathname;

// A small deterministic generator, so that two runs give the same city.
let seed = 20261223;
const random = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};

const ORIGIN = [10.75, 59.95];
const UNIT = 1e-5;
const MX = 55880;
const MY = 111412;
const R = 75;
const TYPES = ['house', 'semi', 'row', 'flat'];
const LAST = 60;

const histogram = (bins) => {
  const h = [];
  for (const bin of bins) h[bin] = (h[bin] ?? 0) + 1;
  for (let i = 0; i < h.length; i++) h[i] ??= 0;
  return h;
};
const hexOf = (x, y) => {
  const q = ((Math.sqrt(3) / 3) * x - y / 3) / R;
  const r = ((2 / 3) * y) / R;
  const s = -q - r;
  let rq = Math.round(q);
  let rr = Math.round(r);
  const rs = Math.round(s);
  const dq = Math.abs(rq - q);
  const dr = Math.abs(rr - r);
  const ds = Math.abs(rs - s);
  if (dq > dr && dq > ds) rq = -rr - rs;
  else if (dr > ds) rr = -rq - rs;
  return [rq, rr];
};

const homes = []; // { street, post, hex, bin, type }
const streets = [];
const postStreets = new Map();
const hexStreets = new Map();
const syllables = ['Ås', 'Berg', 'Dal', 'Eik', 'Furu', 'Gran', 'Hauk', 'Lind', 'Myr', 'Nord', 'Rogn', 'Sol', 'Tåsen', 'Ulv', 'Vang', 'Øvre', 'Kirke', 'Skog'];
const endings = ['veien', 'gata', 'bakken', 'stien', 'svingen', 'løkka', ' allé', 'faret'];

for (let s = 0; s < streetCount; s++) {
  // The city thins out from the centre; streets are bent lines of addresses.
  const angle = random() * Math.PI * 2;
  const reach = Math.sqrt(random()) * 9000;
  let x = Math.cos(angle) * reach * 1.1 - 1500;
  let y = Math.sin(angle) * reach - 3500;
  let heading = random() * Math.PI * 2;
  const count = 6 + Math.floor(random() ** 2 * 130);
  const central = reach < 3500;
  // How fast homes change hands here: slower out of the centre, with a street's own luck.
  const rate = (central ? 0.07 : 0.035) * (0.5 + random());
  const name = `${syllables[Math.floor(random() * syllables.length)]}${syllables[Math.floor(random() * syllables.length)].toLowerCase()}${endings[Math.floor(random() * endings.length)]} ${s}`;
  const points = [];
  const members = [];
  const posts = new Map();
  for (let i = 0; i < count; i++) {
    heading += (random() - 0.5) * 0.35;
    x += Math.cos(heading) * 16;
    y += Math.sin(heading) * 16;
    const side = i % 2 === 0 ? 9 : -9;
    const px = x + Math.cos(heading + Math.PI / 2) * side;
    const py = y + Math.sin(heading + Math.PI / 2) * side;
    points.push([Math.round(px / MX / UNIT), Math.round(py / MY / UNIT)]);
    const post = String(150 + Math.floor((px + 12000) / 1300) * 20 + Math.floor((py + 14000) / 1300)).padStart(4, '0');
    posts.set(post, (posts.get(post) ?? 0) + 1);
    const hex = hexOf(px, py).join('_');
    const names = hexStreets.get(hex) ?? new Map();
    names.set(name, (names.get(name) ?? 0) + 1);
    hexStreets.set(hex, names);
    // Three addresses in four are counted homes; central ones are mostly flats.
    if (random() < 0.75) {
      const years = Math.min(LAST, Math.floor(-Math.log(1 - random()) / rate));
      const roll = random();
      const type = central ? (roll < 0.75 ? 'flat' : roll < 0.9 ? 'row' : 'semi') : roll < 0.55 ? 'house' : roll < 0.8 ? 'semi' : roll < 0.95 ? 'row' : null;
      const home = { street: s, post, hex, bin: years, type };
      homes.push(home);
      members.push(home);
    }
  }
  const area = [...posts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([post]) => post);
  for (const post of area) {
    const names = postStreets.get(post) ?? new Map();
    names.set(name, posts.get(post));
    postStreets.set(post, names);
  }
  streets.push({ name, area, points, members });
}

const figures = (members) => {
  const t = {};
  for (const type of TYPES) {
    const of = members.filter((home) => home.type === type);
    if (of.length >= 5) t[type] = histogram(of.map((home) => home.bin));
  }
  return { h: members.length >= 5 ? histogram(members.map((home) => home.bin)) : null, n: members.length, t: members.length >= 5 ? t : {} };
};
const commonest = (names) => [...names].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 3).map(([name]) => name);
const delta = (points) => {
  const flat = [];
  let last = [0, 0];
  for (const point of points) {
    flat.push(point[0] - last[0], point[1] - last[1]);
    last = point;
  }
  return flat;
};

const byPost = new Map();
const byHex = new Map();
for (const home of homes) {
  (byPost.get(home.post) ?? byPost.set(home.post, []).get(home.post)).push(home);
  (byHex.get(home.hex) ?? byHex.set(home.hex, []).get(home.hex)).push(home);
}

const data = {
  asOf: '2026-08-17',
  coverage: {
    scope: 'all Oslo',
    streets: streets.length,
    addresses: streets.reduce((sum, street) => sum + street.points.length, 0),
    homes: homes.length,
    excluded: { sectioned: 0, shared: 21000, type: 3100, undated: 900 },
  },
  origin: ORIGIN,
  hex: { r: R, mx: MX, my: MY },
  types: TYPES,
  all: figures(homes),
  areas: [...postStreets].sort((a, b) => a[0].localeCompare(b[0])).map(([post, names]) => ({
    id: post,
    name: post,
    around: commonest(names),
    ...figures(byPost.get(post) ?? []),
    addr: [...names.values()].reduce((sum, value) => sum + value, 0),
  })),
  streets: streets.map((street, index) => ({
    id: `s${index}`,
    name: street.name,
    area: street.area,
    ...figures(street.members),
    addr: street.points.length,
    p: delta(street.points),
  })),
  blocks: [...byHex]
    .filter(([, members]) => members.length >= 5)
    .map(([hex, members]) => {
      const [q, r] = hex.split('_').map(Number);
      const x = R * Math.sqrt(3) * (q + r / 2);
      const y = R * 1.5 * r;
      return { id: `b${q}_${r}`, ...figures(members), c: [Math.round(x / MX / UNIT), Math.round(y / MY / UNIT)], streets: commonest(hexStreets.get(hex)) };
    }),
};

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(data));
console.log(`${out}: ${data.streets.length} streets, ${data.coverage.addresses} addresses, ${data.coverage.homes} homes, ${data.areas.length} postcodes, ${data.blocks.length} blocks, ${(JSON.stringify(data).length / 1e6).toFixed(1)} MB`);
