// Abgleich über Google Drive: ein sichtbarer Ordner in „Meine Ablage“. Die App darf nur Dateien sehen, die sie selbst angelegt hat (drive.file).
// Die Google-Anmeldung gilt etwa eine Stunde und lässt sich nur mit einem Antippen erneuern. Gespeichert wird immer zuerst auf dem Gerät.
import { check, merge, same } from './store.js';
const CLIENT = '979914831203-n4vrjldr031ddg4gl1n0vjf23qo266ea.apps.googleusercontent.com', SCOPE = 'https://www.googleapis.com/auth/drive.file';
const API = 'https://www.googleapis.com/drive/v3', UP = 'https://www.googleapis.com/upload/drive/v3', KEY = 'einnahmen-sync';
export const FOLDER = 'Einnahmen und Ausgaben', FILE = 'einnahmen-daten.json';
export const sync = { state: 'off', last: 0, email: '', folder: '' }; // off | on | busy | tap | offline | error | newer
let app, google, timer = 0, running = false, again = false;
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const write = v => { try { localStorage.setItem(KEY, JSON.stringify({ ...read(), ...v })); } catch { /* fragt nächstes Mal wieder */ } };
export const syncOn = () => !!read().on;
const show = (state, text = '') => { const s = read(); Object.assign(sync, { state, text, last: s.last || 0, email: s.email || '', folder: s.folder || '' }); app.status(); };

export function prepareSignIn() { // früh laden: Der Browser öffnet das Fenster nur direkt nach einem Antippen
  if (globalThis.google?.accounts?.oauth2) return Promise.resolve();
  return google ||= new Promise((ok, no) => {
    const s = Object.assign(document.createElement('script'), { src: 'https://accounts.google.com/gsi/client', async: true });
    s.onload = ok; s.onerror = () => { google = null; s.remove(); no(Object.assign(new Error('Google nicht erreichbar'), { offline: true })); };
    document.head.append(s);
  });
}
const goodToken = () => { const x = read().token; return x && Date.now() < x.until - 60000 ? x.value : null; };
async function signIn() {
  await prepareSignIn();
  return new Promise((ok, no) => {
    const stop = e => no(Object.assign(new Error(e?.type || e?.error || 'abgebrochen'), { cancelled: true }));
    globalThis.google.accounts.oauth2.initTokenClient({
      client_id: CLIENT, scope: SCOPE, include_granted_scopes: false, error_callback: stop,
      callback: r => {
        if (!r?.access_token) return stop(r);
        if (r.scope && !r.scope.split(' ').includes(SCOPE)) return no(new Error('Der Zugriff auf Drive wurde bei Google nicht angehakt.'));
        write({ token: { value: r.access_token, until: Date.now() + (+r.expires_in || 3600) * 1000 }, known: true }); ok(r.access_token);
      },
    }).requestAccessToken({ prompt: read().known ? '' : 'consent', ...(read().email ? { login_hint: read().email } : {}) });
  });
}
function drive(token) {
  const call = async (url, o = {}) => {
    const r = await fetch(url, { ...o, headers: { Authorization: 'Bearer ' + token, ...o.headers } });
    if (!r.ok) throw Object.assign(new Error('Google Drive: Fehler ' + r.status), { status: r.status }); return r;
  };
  const json = { 'Content-Type': 'application/json' };
  // Gesucht wird über ein Merkmal, nicht über den Namen: Umbenennen und Verschieben in Drive schadet nicht
  const find = async what => (await (await call(`${API}/files?q=${encodeURIComponent(`appProperties has { key='einnahmen' and value='${what}' } and trashed=false`)}&orderBy=createdTime&fields=files(id)&pageSize=10`)).json()).files?.[0]?.id || null;
  return {
    find, read: async id => (await call(`${API}/files/${id}?alt=media`)).json(),
    async save(id, doc) {
      const body = JSON.stringify(doc);
      if (id) return void await call(`${UP}/files/${id}?uploadType=media`, { method: 'PATCH', headers: json, body });
      const folder = await find('ordner') || (await (await call(`${API}/files?fields=id`, { method: 'POST', headers: json, body: JSON.stringify({ name: FOLDER, mimeType: 'application/vnd.google-apps.folder', appProperties: { einnahmen: 'ordner' } }) })).json()).id;
      const line = 'ea' + Math.random().toString(36).slice(2), meta = JSON.stringify({ name: FILE, parents: [folder], mimeType: 'application/json', appProperties: { einnahmen: 'daten' } });
      await call(`${UP}/files?uploadType=multipart&fields=id`, { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + line }, body: [meta, body].map(x => `--${line}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${x}\r\n`).join('') + `--${line}--` });
    },
    email: async () => (await (await call(`${API}/about?fields=user(emailAddress)`)).json()).user?.emailAddress || '',
  };
}
async function round(token) {
  const d = drive(token), id = await d.find('daten'), remote = id ? check(await d.read(id)) : null;
  if (!syncOn()) return;
  const mine = app.doc(), all = remote ? merge(mine, remote) : mine;
  if (!same(all, mine)) app.receive(all);
  if (!remote || !same(all, remote)) await d.save(id, all);
  write({ last: Date.now() });
  const s = read(), more = {};
  try { if (!s.email) more.email = await d.email(); if (!s.folder) more.folder = await d.find('ordner') || ''; write(more); } catch { /* nur Komfort */ }
}
/** ask: kommt von einem Antippen, Googles Fenster darf sich öffnen */
export async function syncNow(ask = false) {
  clearTimeout(timer); if (!syncOn()) return;
  if (running) { again = true; return; }
  if (navigator.onLine === false) return show('offline');
  running = true;
  try {
    const token = goodToken() || (ask ? await signIn() : null);
    if (!token) return show('tap');
    show('busy');
    await (navigator.locks ? navigator.locks.request(KEY, () => round(token)) : round(token));
    show('on');
  } catch (e) {
    if (e.status === 401) { write({ token: null }); show('tap'); } else if (e.cancelled) show('tap');
    else show(e.newer ? 'newer' : e.offline || e instanceof TypeError ? 'offline' : 'error', e.message);
  } finally { running = false; if (again) { again = false; soon(); } }
}
export function soon(ms = 3000) { if (!syncOn()) return; clearTimeout(timer); timer = setTimeout(syncNow, ms); }
export async function turnOn() { write({ on: true }); await syncNow(true); if (!read().known) { write({ on: false }); show('off', sync.text); } }
// Die Freigabe bei Google wird nicht widerrufen: SolidCutlist benutzt dieselbe Anmeldung und würde sonst mit abgemeldet
export function turnOff() { clearTimeout(timer); try { localStorage.removeItem(KEY); } catch { /* war nichts da */ } show('off'); }
export function startSync(a) {
  app = a; show(syncOn() ? goodToken() ? 'on' : 'tap' : 'off'); soon(500);
  if (syncOn()) prepareSignIn().catch(() => {});
  setInterval(() => { if (!document.hidden) soon(0); }, 120000);
  addEventListener('online', () => soon(500)); addEventListener('offline', () => { if (syncOn()) show('offline'); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) soon(500); });
}
