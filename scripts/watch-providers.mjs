// asks TMDB where each title can be watched in india and writes site/watch.js
// the data comes from JustWatch, so the site must credit JustWatch in text.
import fs from 'node:fs';
import vm from 'node:vm';
const key = process.env.TMDB_API_KEY;
if (!key) throw new Error('TMDB_API_KEY is required');
const films = vm.runInNewContext(fs.readFileSync('site/films.js', 'utf8') + ';FILMS');
const seen = Object.fromEntries(JSON.parse(fs.readFileSync('tmdb-results.json')).map(r => [r.id, r.candidates]));
const languages = {hindi:'hi', tamil:'ta', telugu:'te', malayalam:'ml', marathi:'mr', bengali:'bn', kannada:'kn', gujarati:'gu', punjabi:'pa', english:'en'};
const also = {'chal-jeevi-laiye':['Chaal Jeevi Laiye', 'Chal Jeevi Laiye'], 'home':['#Home', 'Home'], 'sarkari-hi-pra-shaale-kasaragodu':['Sarkari Hi. Pra. Shaale Kasaragodu', 'Sarkari Hiriya Prathamika Shaale'], 'baipan-bhaari-deva':['Baipan Bhari Deva', 'Baipan Bhaari Deva']};
const api = async (path, q = {}) => {
  const url = new URL('https://api.themoviedb.org/3' + path);
  for (const [k, v] of Object.entries({...q, api_key:key})) url.searchParams.set(k, v);
  for (let n = 1; ; n++) {
    const r = await fetch(url);
    if (r.ok) return r.json();
    if (n > 4 || (r.status !== 429 && r.status < 500)) throw new Error(`TMDB ${path}: HTTP ${r.status}`);
    await new Promise(s => setTimeout(s, n * 2000));
  }
};
const poster = f => (f.p || '').split('/').pop();
async function find(f) {
  const type = f.f === 'series' ? 'tv' : 'movie';
  const hit = (seen[f.id] || []).find(c => c.poster_path?.slice(1) === poster(f));
  if (hit) return hit.tmdb_id;
  for (const query of also[f.id] || [f.t]) {
    const {results} = await api('/search/' + type, {query, [type === 'tv' ? 'first_air_date_year' : 'year']:f.y});
    const c = results.find(c => c.poster_path?.slice(1) === poster(f)) || results.find(c => c.original_language === languages[f.l]);
    if (c) return c.id;
  }
}
const watch = {}, logos = {}, lost = [];
for (const f of films) {
  const id = await find(f);
  if (!id) { lost.push(f.id); continue; }
  const here = (await api(`/${f.f === 'series' ? 'tv' : 'movie'}/${id}/watch/providers`)).results.IN || {};
  const take = (...kinds) => [...new Set(kinds.flatMap(k => here[k] || []).sort((a, b) => a.display_priority - b.display_priority).map(p => (logos[p.provider_name] = p.logo_path, p.provider_name)))];
  const stream = take('flatrate', 'free', 'ads'), rent = take('rent', 'buy').filter(n => !stream.includes(n));
  if (stream.length || rent.length) watch[f.id] = {s:stream, r:rent};
}
if (Object.keys(watch).length < 50) throw new Error('too few results, keeping the old file');
const day = new Date().toISOString().slice(0, 10);
fs.writeFileSync('site/watch.js', `/* where to watch in india. made by scripts/watch-providers.mjs. s: stream, r: rent or buy */\nconst WATCH_DAY=${JSON.stringify(day)};\nconst LOGOS=${JSON.stringify(logos, null, 0)};\nconst WATCH={\n${Object.entries(watch).map(([k, v]) => JSON.stringify(k) + ':' + JSON.stringify(v)).join(',\n')}\n};\n`);
console.log(`${Object.keys(watch).length} of ${films.length} titles have a place to watch. not found on TMDB: ${lost.join(', ') || 'none'}`);
