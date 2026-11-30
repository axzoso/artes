'use strict';
// Client MCP minimo (HTTP JSON-RPC) per i due connettori di dev3, in Node. Legge URL e credenziali da ~/.claude.json
// (mai scritti nel repository, mai stampati). Una sola sessione per più chiamate; è anche il motore di tools/mcp.ps1.
//
//   const { connetti } = require('./mcp-client');
//   const el = await connetti('elementor');           // oppure 'novamira'
//   const r = await el.callJson('elementor-list-site-parts', {});
//   const nv = await connetti('novamira', { summary: 'Legge le pagine in bozza' });
//   const v = await nv.php('return get_bloginfo("version");');
//   await nv.php(codiceCheScrive, { attention: 5, summary: 'Aggiorna il meta SEO della pagina 152' });
//
// Da riga di comando (usato da mcp.ps1): node tools/rev2/mcp-client.js <elementor|novamira> <tool> <file-argomenti.json> [max]
//
// NOVAMIRA 2.0 — approvazioni AI. Ogni chiamata a un'Ability porta una "review" dentro i parametri:
//   novamira_review = { attention: 0-10, summary: 'una frase su cosa cambia', request_id: 'codice', rules?: 'abc' }
// - attention: quanto una persona deve guardare prima che giri. Su dev3 da 8 in su la chiamata aspetta l'approvazione
//   in Novamira → AI Activity. Va data onestamente: il valore predefinito è 2 (lettura) e sale da solo a 5 se il codice
//   PHP scrive (update_*, delete_*, wp_insert_*, $wpdb->query…) o se lo script gira con --esegui/--rollback/--pubblica.
//   Si può forzare con l'opzione { attention } o con la variabile NOVAMIRA_ATTENTION.
// - summary: la frase che il revisore legge (opzione { summary } o NOVAMIRA_SUMMARY; predefinita: nome dello script).
// - request_id: uguale per tutte le chiamate di uno stesso lancio (NOVAMIRA_REQUEST_ID per raggrupparne di più).
// - rules: se il sito ha regole di approvazione, la prima risposta senza codice torna con il codice e nulla eseguito:
//   il client lo riprende e ripete la chiamata una volta.
// - Se la chiamata resta in attesa (pending_confirmation) il client stampa su stderr il link di AI Activity, aspetta la
//   decisione (fino a 30 minuti) e poi legge il risultato con la CLI di Novamira (novamira/confirmation-status non è
//   esposta via MCP). Non approva né rifiuta mai da solo.
// - Il PHP passato a execute-php non deve usare chiamate dinamiche ($fn(), $obj->$m(), call_user_func, closure
//   richiamate da variabile, include di percorsi calcolati): Novamira non le può valutare prima e le manda sempre in
//   approvazione con attenzione 10.
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const SOGLIA_SCRITTURA = /\b(update_option|update_post_meta|update_term_meta|update_user_meta|add_option|add_post_meta|add_term_meta|delete_[a-z_]+|wp_insert_[a-z_]+|wp_update_[a-z_]+|wp_delete_[a-z_]+|wp_set_[a-z_]+|wp_trash_post|wp_publish_post|set_theme_mod|switch_theme|activate_plugins?|deactivate_plugins|flush_rewrite_rules|file_put_contents|unlink|rename|copy|mkdir|rmdir)\s*\(|\$wpdb->(query|insert|update|delete|replace)\s*\(|->(clear_cache|save|update)\s*\(/i;
const ABILITY_LETTURA = /^novamira\/(get-|list-|read-|describe|agent-context|skill-get|search)/;
const REQUEST_ID = process.env.NOVAMIRA_REQUEST_ID || crypto.randomBytes(3).toString('hex');
const SCRIPT = path.basename(process.argv[1] || 'script').replace(/\.(js|mjs|ps1)$/, '');
const MODO_SCRITTURA = process.argv.some((a) => /^--(esegui|rollback|pubblica)$/.test(a));

function leggiServer() {
  const cfg = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.claude.json'), 'utf8'));
  // la stessa cartella può comparire con maiuscole diverse (C:/… e c:/…): si prende la voce che ha i server
  for (const [k, v] of Object.entries(cfg.projects || {})) {
    if (/github[\/\\]artes$/i.test(k) && v.mcpServers && v.mcpServers['artes-elementor']) return v.mcpServers;
  }
  throw new Error('Configurazione dei connettori MCP non trovata in ~/.claude.json');
}

function parseJson(t) { try { return JSON.parse(t); } catch { return null; } }

// review predefinita onesta (vedi intestazione)
function reviewPer(ability, parametri, opzioni) {
  const scrive = MODO_SCRITTURA || (ability === 'novamira/execute-php' && SOGLIA_SCRITTURA.test(String(parametri.code || '')))
    || (!ABILITY_LETTURA.test(ability) && ability !== 'novamira/execute-php');
  let attention = opzioni.attention ?? (process.env.NOVAMIRA_ATTENTION !== undefined ? Number(process.env.NOVAMIRA_ATTENTION) : (scrive ? 5 : 2));
  attention = Math.max(0, Math.min(10, Math.round(attention)));
  const summary = opzioni.summary || process.env.NOVAMIRA_SUMMARY
    || `Strumento ARTES "${SCRIPT}": ${ability.replace('novamira/', '')} ${scrive ? 'che può modificare il sito' : 'in sola lettura'}.`;
  return { attention, summary, request_id: REQUEST_ID };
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

// risultato di una chiamata approvata, letto con la CLI di Novamira (profilo = host del sito)
function risultatoApprovato(sito, requestId) {
  const f = path.join(os.tmpdir(), `novamira-conf-${requestId}.json`);
  fs.writeFileSync(f, JSON.stringify({ request_id: requestId }));
  try {
    const r = spawnSync('novamira', ['--site', sito, 'run', 'novamira/confirmation-status', '--input', '@' + f, '--json'], { encoding: 'utf8', shell: process.platform === 'win32', maxBuffer: 1 << 30 });
    const j = parseJson(r.stdout);
    if (!j || !j.ok) throw new Error('confirmation-status: ' + (r.stdout || r.stderr || '').slice(0, 600));
    return j.data;
  } finally { fs.rmSync(f, { force: true }); }
}

async function connetti(server, opzioniBase = {}) {
  const s = leggiServer();
  let url; let auth;
  if (server === 'elementor') { url = s['artes-elementor'].url.replace(/\/+$/, '') + '/'; auth = s['artes-elementor'].headers.Authorization; }
  else if (server === 'novamira') { const e = s['novamira-dev3-minimalstud'].env; url = e.WP_API_URL; auth = 'Basic ' + Buffer.from(`${e.WP_API_USERNAME}:${e.WP_API_PASSWORD}`).toString('base64'); }
  else throw new Error('server sconosciuto: ' + server);
  const sito = process.env.NOVAMIRA_SITE || new URL(url).host;
  const base = { Authorization: auth, Accept: 'application/json, text/event-stream', 'Content-Type': 'application/json' };
  const post = async (body, extra = {}) => { const r = await fetch(url, { method: 'POST', headers: { ...base, ...extra }, body: JSON.stringify(body) }); return { status: r.status, headers: r.headers, text: await r.text() }; };
  const leggi = (t) => { const m = /data:\s*(\{.*\})/s.exec(t); return JSON.parse(m ? m[1] : t); };
  const init = await post({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'artes-tools', version: '2' } } });
  const ij = leggi(init.text);
  if (!ij.result) throw new Error('initialize fallita: ' + init.text.slice(0, 200));
  const sess = { 'Mcp-Session-Id': init.headers.get('mcp-session-id') || '', 'MCP-Protocol-Version': ij.result.protocolVersion };
  await post({ jsonrpc: '2.0', method: 'notifications/initialized' }, sess);
  let id = 10;
  let regole = process.env.NOVAMIRA_RULES || '';

  const grezza = async (tool, args) => {
    const r = await post({ jsonrpc: '2.0', id: ++id, method: 'tools/call', params: { name: tool, arguments: args } }, sess);
    const j = leggi(r.text);
    if (j.error) throw new Error(`${tool}: ${JSON.stringify(j.error).slice(0, 400)}`);
    return (j.result.content || []).map((c) => c.text).join('\n');
  };

  const api = {
    // opzioni: { attention, summary } solo per le Ability di Novamira
    async call(tool, args = {}, opzioni = {}) {
      const ability = server === 'novamira' && tool === 'mcp-adapter-execute-ability' ? String(args.ability_name || '') : '';
      if (!ability) return grezza(tool, args);
      const parametri = { ...(args.parameters || {}) };
      if (!parametri.novamira_review) parametri.novamira_review = reviewPer(ability, parametri, { ...opzioniBase, ...opzioni });
      for (let tentativo = 0; tentativo < 2; tentativo++) {
        if (regole) parametri.novamira_review.rules = regole;
        const t = await grezza(tool, { ...args, parameters: parametri });
        const j = parseJson(t);
        if (!j) return t;
        // codice delle regole mancante o vecchio: nulla è stato eseguito, si ripete una volta con il codice nuovo
        const nuovo = j.executed === false && (j.rules_code || j.rules?.code || (/rules[^a-z]+([a-z]{3})\b/i.exec(String(j.error || '')) || [])[1]);
        if (nuovo && nuovo !== regole && tentativo === 0) { regole = nuovo; continue; }
        if (j.executed === false) throw new Error(`${ability}: non eseguita: ${String(j.error || t).slice(0, 600)}`);
        const conf = j.state === 'pending_confirmation' ? j : (j.novamira_confirmation && j.novamira_confirmation.state === 'pending_confirmation' ? j.novamira_confirmation : null);
        if (!conf) return t;
        const fatto = await aspettaDecisione(conf);
        if (!fatto) throw new Error(`${ability}: nessuna decisione entro 30 minuti (richiesta ${conf.request_id}, ${conf.dashboard_url})`);
        if (/reject|rifiut|expire|scadut|cancel/i.test(fatto.esito) && !/approv/i.test(fatto.esito)) {
          throw new Error(`${ability}: richiesta ${conf.request_id} non approvata: ${fatto.esito.slice(0, 400)}`);
        }
        let esito;
        try { esito = risultatoApprovato(sito, conf.request_id); } catch (e) { throw new Error(`${ability}: richiesta ${conf.request_id}, esito "${fatto.esito.slice(0, 300)}"; ${e.message}`); }
        process.stderr.write(`[novamira] decisione ricevuta per la richiesta ${conf.request_id}\n`);
        return JSON.stringify(esito);
      }
      throw new Error(`${ability}: codice delle regole di approvazione non accettato`);
    },
    async callJson(tool, args = {}, opzioni = {}) { const t = await api.call(tool, args, opzioni); try { return JSON.parse(t); } catch { return t; } },
    // Novamira: esegue codice PHP su dev3 e restituisce il valore di return
    async php(code, opzioni = {}) {
      const t = await api.call('mcp-adapter-execute-ability', { ability_name: 'novamira/execute-php', parameters: { code } }, opzioni);
      const j = parseJson(t) || {};
      // risposta diretta: { success, data: { success, return_value } }; dopo un'approvazione la forma può essere annidata
      const d = j.data && 'return_value' in j.data ? j.data : (j.data && j.data.data && 'return_value' in j.data.data ? j.data.data : ('return_value' in j ? j : null));
      if (!d || d.success === false) throw new Error('php: ' + t.slice(0, 600));
      return d.return_value;
    },
  };
  return api;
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
