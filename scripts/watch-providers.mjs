// first finds a poster for any title in site/films.js that has "p": "", then asks TMDB where each title can be watched in india and writes site/watch.js
// the data comes from JustWatch, so the site must credit JustWatch in text.
import fs from 'node:fs';
import vm from 'node:vm';
import {tidy, file} from './tidy-watch.mjs';
const key = process.env.TMDB_API_KEY;
if (!key) throw new Error('TMDB_API_KEY is required');
const films = vm.runInNewContext(fs.readFileSync('site/films.js', 'utf8') + ';FILMS');
const seen = Object.fromEntries(JSON.parse(fs.readFileSync('tmdb-results.json')).map(r => [r.id, r.candidates]));
const languages = {hindi:'hi', tamil:'ta', telugu:'te', malayalam:'ml', marathi:'mr', bengali:'bn', kannada:'kn', gujarati:'gu', punjabi:'pa', english:'en'};
const also = {'chal-jeevi-laiye':['Chaal Jeevi Laiye', 'Chal Jeevi Laiye'], 'home':['#Home', 'Home'], 'sarkari-hi-pra-shaale-kasaragodu':['Sarkari Hi. Pra. Shaale Kasaragodu', 'Sarkari Hiriya Prathamika Shaale'], 'how-old-are-you':['How Old Are You', 'How Old Are You?'], 'hustlers-jugaad-ka-khel':['Hustlers', 'Hustlers Jugaad Ka Khel'], 'rocketry-the-nambi-effect':['Rocketry: The Nambi Effect'], 'superboys-of-malegaon':['Superboys of Malegaon'], 'idli-kadai':['Idli Kadai', 'Idly Kadai'], 'baipan-bhaari-deva':['Baipan Bhari Deva', 'Baipan Bhaari Deva']};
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
const plain = t => (t || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '');
// only accepts a match on name, year (one year either side) and an indian language. otherwise the drawn poster stays.
async function newPoster(f) {
  const type = f.f === 'series' ? 'tv' : 'movie', names = also[f.id] || [f.t];
  for (const query of names) {
    const {results} = await api('/search/' + type, {query});
    const c = results.filter(c => c.poster_path && [c.title, c.name, c.original_title, c.original_name].some(t => names.some(n => plain(n) === plain(t))) && Math.abs(Number((c.release_date || c.first_air_date || '').slice(0, 4)) - f.y) <= 1 && (c.original_language === languages[f.l] || (c.origin_country || []).includes('IN') || Object.values(languages).includes(c.original_language)))
      .sort((a, b) => (b.original_language === languages[f.l]) - (a.original_language === languages[f.l]))[0];
    if (c) return c;
  }
}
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
let source = fs.readFileSync('site/films.js', 'utf8');
for (const f of films.filter(f => !f.p)) {
  const c = await newPoster(f);
  console.log(f.id, c ? `-> ${c.title || c.name} (${c.release_date || c.first_air_date}, ${c.original_language}, ${c.id})` : '-> no safe poster match');
  if (!c) continue;
  f.p = 'https://image.tmdb.org/t/p/w500' + c.poster_path;
  seen[f.id] = [{tmdb_id:c.id, poster_path:c.poster_path}];
  source = source.split('\n').map(l => l.includes(`"id": "${f.id}"`) ? l.replace('"p": ""', '"p": ' + JSON.stringify(f.p)) : l).join('\n');
}
fs.writeFileSync('site/films.js', source);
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
fs.writeFileSync('site/watch.js', file(day, tidy(watch, logos)));
console.log(`${Object.keys(watch).length} of ${films.length} titles have a place to watch. not found on TMDB: ${lost.join(', ') || 'none'}`);
