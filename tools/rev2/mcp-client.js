'use strict';
// Client per i due connettori di dev3, in Node; è anche il motore di tools/mcp.ps1 (e quindi di php.ps1).
//   - elementor: MCP HTTP JSON-RPC; URL e credenziali dal server MCP "artes-elementor" in ~/.claude.json (ambito locale
//     del progetto, mai scritti nel repository, mai stampati);
//   - novamira: CLI ufficiale `novamira` (OAuth, token nel Gestore credenziali di Windows), profilo
//     dev3.minimalstudiodev.it (oppure NOVAMIRA_SITE). Nessuna password applicazione.
//
//   const { connetti } = require('./mcp-client');
//   const el = await connetti('elementor');
//   const r = await el.callJson('elementor-list-site-parts', {});
//   const nv = await connetti('novamira', { summary: 'Legge le pagine in bozza' });
//   const v = await nv.php('return get_bloginfo("version");');
//   await nv.php(codiceCheScrive, { attention: 3, summary: 'Aggiorna il meta SEO della pagina 152' });
//   await nv.call('mcp-adapter-execute-ability', { ability_name: 'novamira/run-wp-cli', parameters: { args: [...] } });
//     (la forma "mcp-adapter-execute-ability" resta per compatibilità con gli script esistenti; la risposta ha la stessa
//      forma di prima: { success, data: <risultato dell'Ability> })
//
// Da riga di comando (usato da mcp.ps1): node tools/rev2/mcp-client.js <elementor|novamira> <tool> <file-argomenti.json> [max]
//
// NOVAMIRA 2.0 — approvazioni AI. Ogni chiamata porta una "review" dentro l'input:
//   novamira_review = { attention: 0-10, summary: 'una frase su cosa cambia', request_id: 'codice', rules?: 'abc' }
// - attention, con la scala di Novamira: 0 letture · 1-3 piccole modifiche ripristinabili · 4-5 contenuti pubblicati o
//   più record · 6-7 modifiche ampie o codice che resta sul sito · 8-9 irreversibile, accessi, pagamenti, invii fuori dal
//   sito · 10 cambiamenti enormi (sito giù, permalink). Su dev3 da 8 in su la chiamata aspetta una persona in
//   Novamira → AI Activity. Valori predefiniti: 0 se legge, 3 se il PHP scrive (update_*, delete_*, wp_insert_*,
//   $wpdb->query…) o l'Ability non è di lettura, 5 se lo script gira con --esegui/--rollback/--pubblica. Chi fa di più
//   (installare plugin, cancellare in blocco, pubblicare molte pagine) passa { attention } o NOVAMIRA_ATTENTION.
// - summary: la frase che il revisore legge (opzione { summary } o NOVAMIRA_SUMMARY; predefinita: nome dello script).
// - request_id: uguale per tutte le chiamate di uno stesso lancio (NOVAMIRA_REQUEST_ID per raggrupparne di più).
// - rules: se il sito ha regole di approvazione, la prima risposta torna con il codice e nulla eseguito: il client lo
//   riprende e ripete la chiamata una volta.
// - Chiamata in attesa: stampa su stderr il link di AI Activity, aspetta la decisione (max 30 minuti) e legge il risultato
//   con novamira/confirmation-status. Non approva né rifiuta mai da solo.
// - La CLI vuole --yes per le Ability segnate come distruttive (execute-php lo è sempre, anche quando legge): il client
//   lo passa sempre, perché il controllo vero è la review con le approvazioni di Novamira.
// - Nel PHP niente chiamate dinamiche ($fn(), $obj->$m(), call_user_func, closure richiamate da variabile, include di
//   percorsi calcolati): Novamira non le può valutare prima e le manda sempre in approvazione con attenzione 10.
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const PROFILO_NOVAMIRA = process.env.NOVAMIRA_SITE || 'dev3.minimalstudiodev.it';
const SOGLIA_SCRITTURA = /\b(update_option|update_post_meta|update_term_meta|update_user_meta|add_option|add_post_meta|add_term_meta|delete_[a-z_]+|wp_insert_[a-z_]+|wp_update_[a-z_]+|wp_delete_[a-z_]+|wp_set_[a-z_]+|wp_trash_post|wp_publish_post|set_theme_mod|switch_theme|activate_plugins?|deactivate_plugins|flush_rewrite_rules|file_put_contents|unlink|rename|copy|mkdir|rmdir)\s*\(|\$wpdb->(query|insert|update|delete|replace)\s*\(|->(clear_cache|save|update)\s*\(/i;
const ABILITY_LETTURA = /^novamira\/(get-|list-|read-|describe|agent-context|skill-get|search|confirmation-status)/;
const REQUEST_ID = process.env.NOVAMIRA_REQUEST_ID || crypto.randomBytes(3).toString('hex');
const SCRIPT = path.basename(process.argv[1] || 'script').replace(/\.(js|mjs|ps1)$/, '');
const MODO_SCRITTURA = process.argv.some((a) => /^--(esegui|rollback|pubblica)$/.test(a));

function leggiServer() {
  const cfg = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.claude.json'), 'utf8'));
  // la stessa cartella può comparire con maiuscole diverse (C:/… e c:/…): si prende la voce che ha il server
  for (const [k, v] of Object.entries(cfg.projects || {})) {
    if (/github[\/\\]artes$/i.test(k) && v.mcpServers && v.mcpServers['artes-elementor']) return v.mcpServers;
  }
  throw new Error('Server MCP "artes-elementor" non trovato in ~/.claude.json (ambito locale del progetto artes)');
}

function parseJson(t) { try { return JSON.parse(t); } catch { return null; } }

// review predefinita onesta (vedi intestazione)
function reviewPer(ability, input, opzioni) {
  const codiceScrive = ability === 'novamira/execute-php' && SOGLIA_SCRITTURA.test(String(input.code || ''));
  const abilityScrive = !ABILITY_LETTURA.test(ability) && ability !== 'novamira/execute-php';
  const predefinito = MODO_SCRITTURA ? 5 : (codiceScrive || abilityScrive ? 3 : 0);
  let attention = opzioni.attention ?? (process.env.NOVAMIRA_ATTENTION !== undefined ? Number(process.env.NOVAMIRA_ATTENTION) : predefinito);
  attention = Math.max(0, Math.min(10, Math.round(attention)));
  const scrive = MODO_SCRITTURA || codiceScrive || abilityScrive;
  const summary = opzioni.summary || process.env.NOVAMIRA_SUMMARY
    || `Strumento ARTES "${SCRIPT}": ${ability.replace('novamira/', '')} ${scrive ? 'che può modificare il sito' : 'in sola lettura'}.`;
  return { attention, summary, request_id: REQUEST_ID };
}

// punto d'ingresso JavaScript della CLI installata con npm -g: si avvia con node senza passare dalla shell (niente
// problemi di virgolette né l'avviso DEP0190 di Node); se non si trova si usa il comando `novamira` dalla shell
function cliNovamira() {
  const radici = [process.env.APPDATA && path.join(process.env.APPDATA, 'npm', 'node_modules'), '/usr/local/lib/node_modules', '/usr/lib/node_modules'].filter(Boolean);
  for (const r of radici) {
    const p = path.join(r, '@novamira', 'cli');
    try { const bin = JSON.parse(fs.readFileSync(path.join(p, 'package.json'), 'utf8')).bin; const js = path.join(p, typeof bin === 'string' ? bin : bin.novamira); if (fs.existsSync(js)) return js; } catch { /* non qui */ }
  }
  return null;
}
const CLI_JS = cliNovamira();

// esegue un'Ability con la CLI di Novamira; restituisce { ok, data, error }
function cliRun(ability, input) {
  const f = path.join(os.tmpdir(), `novamira-in-${crypto.randomBytes(6).toString('hex')}.json`);
  fs.writeFileSync(f, JSON.stringify(input));
  try {
    const argomenti = ['--site', PROFILO_NOVAMIRA, 'run', ability, '--input', '@' + f, '--json', '--yes'];
    const opz = { encoding: 'utf8', maxBuffer: 1 << 30, windowsHide: true };
    const r = CLI_JS ? spawnSync(process.execPath, [CLI_JS, ...argomenti], opz)
      : spawnSync('novamira', argomenti.map((a) => (a.startsWith('@') ? `"${a}"` : a)), { ...opz, shell: process.platform === 'win32' });
    if (r.error) throw new Error(`CLI novamira non avviabile (${r.error.message}): installarla con npm install -g @novamira/cli`);
    const j = parseJson(r.stdout);
    if (!j) throw new Error(`${ability}: risposta non valida dalla CLI: ${(r.stdout || r.stderr || '').slice(0, 600)}`);
    return j;
  } finally { fs.rmSync(f, { force: true }); }
}

// attesa della decisione umana sul link firmato restituito da Novamira (flusso SSE, riconnessione ogni 45 s)
async function aspettaDecisione(conf) {
  const fine = Date.now() + 31 * 60 * 1000;
  process.stderr.write(`\n[novamira] La chiamata aspetta un'approvazione: ${conf.dashboard_url}\n[novamira] Attendo la decisione (max 30 minuti)…\n`);
  while (Date.now() < fine) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 50000);
    try {
      const r = await fetch(conf.wait_url + '&stream=1', { signal: ctl.signal });
      const t = await r.text();
      if (/event:\s*done/.test(t)) {
        const righe = t.split('\n').filter((l) => l.startsWith('data:'));
        return { esito: righe.length ? righe[righe.length - 1].slice(5).trim() : '' };
      }
    } catch { /* timeout o riconnessione: si riprova */ } finally { clearTimeout(timer); }
  }
  return null;
}

// primo oggetto che contiene return_value (il risultato di execute-php può arrivare annidato dopo un'approvazione)
function trovaRisultato(o, prof = 0) {
  if (!o || typeof o !== 'object' || prof > 5) return null;
  if ('return_value' in o) return o;
  for (const v of Object.values(o)) { const r = trovaRisultato(v, prof + 1); if (r) return r; }
  return null;
}

// --- Novamira (CLI) ---------------------------------------------------------------------------------------------
async function eseguiAbility(ability, input, opzioni) {
  const dati = { ...input };
  if (!dati.novamira_review) dati.novamira_review = reviewPer(ability, dati, opzioni);
  let regole = process.env.NOVAMIRA_RULES || '';
  for (let tentativo = 0; tentativo < 2; tentativo++) {
    if (regole) dati.novamira_review.rules = regole;
    const j = cliRun(ability, dati);
    if (!j.ok) throw new Error(`${ability}: ${JSON.stringify(j.error || j).slice(0, 600)}`);
    const d = j.data || {};
    const conf = d.novamira_confirmation || (d.state === 'pending_confirmation' ? d : null);
    if (!conf) return d;
    if (conf.executed === false && conf.state !== 'pending_confirmation') {
      // codice delle regole mancante o vecchio: nulla è stato eseguito, si ripete una volta con il codice nuovo
      const nuovo = conf.rules_code || conf.rules?.code || (/\brules?\b[^a-z0-9]{1,12}([a-z0-9]{3})\b/i.exec(String(conf.message || '')) || [])[1];
      if (nuovo && nuovo !== regole && tentativo === 0) { regole = nuovo; continue; }
      throw new Error(`${ability}: non eseguita (${conf.code || ''}): ${String(conf.message || '').slice(0, 600)}`);
    }
    const fatto = await aspettaDecisione(conf);
    if (!fatto) throw new Error(`${ability}: nessuna decisione entro 30 minuti (richiesta ${conf.request_id}, ${conf.dashboard_url})`);
    if (/reject|rifiut|expire|scadut|cancel/i.test(fatto.esito) && !/approv/i.test(fatto.esito)) {
      throw new Error(`${ability}: richiesta ${conf.request_id} non approvata: ${fatto.esito.slice(0, 400)}`);
    }
    const s = cliRun('novamira/confirmation-status', { request_id: conf.request_id });
    if (!s.ok) throw new Error(`${ability}: richiesta ${conf.request_id}, esito "${fatto.esito.slice(0, 300)}"; ${JSON.stringify(s.error || s).slice(0, 400)}`);
    process.stderr.write(`[novamira] decisione ricevuta per la richiesta ${conf.request_id}\n`);
    return s.data;
  }
  throw new Error(`${ability}: codice delle regole di approvazione non accettato`);
}

function connettiNovamira(opzioniBase) {
  const api = {
    // forma compatibile con gli script esistenti: tool = "mcp-adapter-execute-ability", args = { ability_name, parameters }
    async call(tool, args = {}, opzioni = {}) {
      if (tool !== 'mcp-adapter-execute-ability' || !args.ability_name) throw new Error(`novamira: strumento non supportato via CLI: ${tool}`);
      const d = await eseguiAbility(String(args.ability_name), args.parameters || {}, { ...opzioniBase, ...opzioni });
      return JSON.stringify({ success: d.success !== false, data: d });
    },
    async callJson(tool, args = {}, opzioni = {}) { return JSON.parse(await api.call(tool, args, opzioni)); },
    async ability(nome, input = {}, opzioni = {}) { return eseguiAbility(nome, input, { ...opzioniBase, ...opzioni }); },
    // esegue codice PHP su dev3 e restituisce il valore di return
    async php(code, opzioni = {}) {
      const d = await eseguiAbility('novamira/execute-php', { code }, { ...opzioniBase, ...opzioni });
      const r = trovaRisultato(d);
      if (!r || r.success === false) throw new Error('php: ' + JSON.stringify(d).slice(0, 600));
      return r.return_value;
    },
  };
  return api;
}

// --- Elementor (MCP HTTP) ---------------------------------------------------------------------------------------
async function connettiElementor() {
  const s = leggiServer()['artes-elementor'];
  const url = s.url.replace(/\/+$/, '') + '/';
  const base = { Authorization: s.headers.Authorization, Accept: 'application/json, text/event-stream', 'Content-Type': 'application/json' };
  const post = async (body, extra = {}) => { const r = await fetch(url, { method: 'POST', headers: { ...base, ...extra }, body: JSON.stringify(body) }); return { status: r.status, headers: r.headers, text: await r.text() }; };
  const leggi = (t) => { const m = /data:\s*(\{.*\})/s.exec(t); return JSON.parse(m ? m[1] : t); };
  const init = await post({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'artes-tools', version: '3' } } });
  const ij = leggi(init.text);
  if (!ij.result) throw new Error('initialize fallita: ' + init.text.slice(0, 200));
  const sess = { 'Mcp-Session-Id': init.headers.get('mcp-session-id') || '', 'MCP-Protocol-Version': ij.result.protocolVersion };
  await post({ jsonrpc: '2.0', method: 'notifications/initialized' }, sess);
  let id = 10;
  const api = {
    async call(tool, args = {}) {
      const r = await post({ jsonrpc: '2.0', id: ++id, method: 'tools/call', params: { name: tool, arguments: args } }, sess);
      const j = leggi(r.text);
      if (j.error) throw new Error(`${tool}: ${JSON.stringify(j.error).slice(0, 400)}`);
      return (j.result.content || []).map((c) => c.text).join('\n');
    },
    async callJson(tool, args = {}) { const t = await api.call(tool, args); try { return JSON.parse(t); } catch { return t; } },
  };
  return api;
}

async function connetti(server, opzioniBase = {}) {
  if (server === 'novamira') return connettiNovamira(opzioniBase);
  if (server === 'elementor') return connettiElementor();
  throw new Error('server sconosciuto: ' + server);
}

module.exports = { connetti };

// uso da riga di comando (tools/mcp.ps1): stampa il testo della risposta, tagliato a [max] caratteri
if (require.main === module) {
  (async () => {
    const [server, tool, fileArgs, max] = process.argv.slice(2);
    if (!server || !tool) { console.error('uso: node mcp-client.js <elementor|novamira> <tool> [file-argomenti.json] [max]'); process.exit(2); }
    const args = fileArgs ? JSON.parse(fs.readFileSync(fileArgs, 'utf8').replace(/^\uFEFF/, '')) : {};
    const c = await connetti(server);
    const t = await c.call(tool, args);
    const n = Number(max) || 6000;
    process.stdout.write(t.length > n ? t.slice(0, n) : t);
  })().catch((e) => { process.stdout.write('ERROR: ' + e.message); process.exit(1); });
}
