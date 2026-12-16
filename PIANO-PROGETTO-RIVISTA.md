# Piano di esecuzione — sito della rivista scientifica (archeologia)

Documento di partenza per Claude Code nel **nuovo** repository. Raccoglie il metodo che ha funzionato su ARTES (ottobre-novembre 2026) e
lo adatta a: landing page oggi, sito completo domani (pagine interne, blog, progetti), WordPress gestito con **Novamira**, pagine costruite
con **CrocoBuilder** (Crocoblock) via MCP al posto di Elementor, plugin di sito `<sigla>-core` sul modello di `artes-core`.

> Da copiare nel nuovo repo come `docs/piano.md`. Il `CLAUDE.md` del nuovo progetto si scrive alla fase 0 (modello in fondo).

---

## 1. Decisioni da prendere prima di disegnare

### 1.1 WordPress basta, o serve OJS?
Una rivista scientifica **con peer review, DOI e indicizzazione** (Scopus, DOAJ, ERIH PLUS) di solito usa **OJS (Open Journal Systems)**
per il flusso redazionale: invio dei contributi, revisori, fascicoli, metadati Crossref/DOI, OAI-PMH per gli indici. WordPress non fa
nativamente nessuna di queste cose e rifarle con JetEngine sarebbe costoso e fragile.

Chiedere al cliente **prima del design** come gestisce oggi i contributi e se ha (o vuole) un DOI e un ISSN online. Tre scenari:

| Scenario | Architettura consigliata |
|---|---|
| La rivista è già su OJS o lo sarà | **WordPress = sito vetrina** (landing, chi siamo, comitato, call for papers, blog, progetti); i fascicoli restano su OJS, a cui la vetrina rimanda (o di cui mostra l'elenco). Le due grafiche sono coordinate dallo stesso design system |
| Rivista piccola, senza flusso di revisione online | **Solo WordPress**: CPT `numero` (fascicolo) e `articolo` con metadati scientifici (vedi §6), PDF scaricabili, meta `citation_*` per Google Scholar |
| Non ancora deciso | Progettare il modello dati come nel secondo caso ma **senza** costruirlo: la landing non ne ha bisogno |

### 1.2 Flusso di lavoro: mockup statici, poi WordPress (confermato, con due correzioni)
Il flusso di ARTES (mockup HTML/CSS su GitHub Pages → approvazione → conversione in WordPress) resta il più efficiente per far scegliere
il cliente: si itera in minuti, l'anteprima è un link, e il mockup approvato diventa il **riferimento verificabile** con cui confrontare
il sito a pixel. Due correzioni rispetto ad ARTES, dove la conversione è costata più del necessario:

1. **I mockup nascono già "convertibili"**: stessa struttura di sezioni e stesse classi che avrà il sito, design system a token (variabili
   CSS), niente stili su tag nudi dentro le sezioni, niente JavaScript che costruisce markup. Le regole stanno in §3.3 e si scrivono
   prima del primo mockup.
2. **Si fa subito una prova tecnica di CrocoBuilder (fase 0)**, prima di disegnare: su ARTES CrocoBuilder era ancora in beta e non è
   stato usato, quindi non sappiamo che cosa espone il suo MCP. La prova decide come si converte (§4).

---

## 2. Principi ereditati da ARTES (non negoziabili)

1. **Una sola fonte di verità per ogni cosa.** Grafica = mockup approvato nel repo (in radice, su GitHub Pages). Stile del sito = un CSS
   **generato** dal CSS del mockup dentro al plugin (mai scritto a mano). Contenuti = il builder/WordPress. Indirizzi tradotti = una
   tabella sola. Testi del plugin = un catalogo solo.
2. **Il CSS personalizzato del builder resta vuoto.** Le classi globali del builder sono solo etichette; lo stile arriva dal plugin.
   Gli adattamenti al markup del builder vanno in un file a parte (`adattamenti.css`) con `:where()`, per non superare le regole del
   mockup a parità di specificità (lezione costata giorni su ARTES).
3. **Prima il test, poi la modifica.** Ogni fase ha uno script di verifica che si vede fallire e poi passare (dati, SEO, redirect,
   salute delle pagine, parità a pixel, moduli). Nessun "fatto" senza l'output del comando.
4. **Ogni script che scrive sul sito ha `--piano` (offline), `--esegui` (con backup JSON in `tools/out/`) e `--rollback`.** Idempotente.
   La pubblicazione è sempre opt-in (`--pubblica`): su ARTES una bozza di prova è diventata pubblica per errore.
5. **Niente credenziali nel repo.** I connettori MCP stanno in `~/.claude.json`; gli script li leggono da lì. `tools/out/` è ignorata
   da Git, ma **nessuno strumento di manutenzione deve dipendere da file che stanno solo lì** (su ARTES la mappa delle immagini del CSS
   era in `tools/out/`: un clone nuovo avrebbe generato CSS rotto senza errori).
6. **Multilingua previsto dal primo giorno**, anche se la landing nasce in una lingua: nessun testo fisso nel codice fuori dal catalogo,
   slug tradotti in una tabella, alt delle immagini per lingua. Se si usa WPML: **completare la configurazione guidata prima di tradurre
   qualsiasi cosa** (su ARTES, senza `setup_complete`, gli articoli inglesi comparivano nel sito italiano).
7. **Mobile vero**: ogni verifica a 1440 e 390 px, 0 px di scroll orizzontale, emulazione di un telefono reale (non solo finestra stretta).
8. **Contesto leggero per l'AI.** `CLAUDE.md` sotto i 5 KB, `docs/stato-sito.md` con ID e impostazioni (si sostituiscono le righe
   superate), `docs/diario.md` con voci di 5-10 righe, materiale di costruzione in `archivio/` da non leggere. Su ARTES, a fine lavori,
   il primo prompt consumava il 15% del limite di 5 ore: va evitato dall'inizio.
9. **Push solo su richiesta** (l'anteprima GitHub Pages la vede il cliente). Cancellazioni definitive, impostazioni globali e nuovi
   plugin solo con conferma.

---

## 3. Fase 1 — Brief, design system, mockup (GitHub Pages)

### 3.1 Brief (prima di qualsiasi grafica)
Raccogliere e scrivere in `docs/brief.md`: obiettivo della landing (iscrizione alla newsletter? call for papers? presentazione del primo
numero?), pubblico (studiosi, enti, studenti), lingue (italiano + inglese quasi certo per una rivista scientifica), nome/ISSN/editore,
contenuti reali disponibili (testi, foto di scavo, loghi di enti e università, comitato scientifico), vincoli di accessibilità (European
Accessibility Act: obiettivo **WCAG 2.2 AA** da subito), privacy (moduli, newsletter, eventuali statistiche → cookie banner).

### 3.2 Design system
- Con le skill scelte (superpowers: `brainstorming` per la direzione; impeccable e le altre trovate in ricerca). Fissare **token**
  (colori, tipografia, spaziature, raggi, ombre, breakpoint) come variabili CSS in `assets/css/tokens.css`; componenti in
  `assets/css/<sito>.css`.
- Tipografia per una rivista: un serif di lettura di qualità per i testi lunghi + un sans per l'interfaccia; verificare **subito** che i
  caratteri siano scaricabili in locale (woff2, solo i pesi usati: su ARTES `font-locali.js` li prende da Google Fonts e li mette nel
  plugin, 0 richieste a Google).
- Contrasti AA verificati sui token (non a occhio). Stati hover/focus visibili; niente movimento al passaggio del mouse se non serve
  (regola ARTES: solo colore, bordo, opacità).

### 3.3 Regole dei mockup "convertibili" (scriverle in `docs/regole-mockup.md` prima del primo mockup)
- Ogni sezione è un blocco radice con classe BEM (`.hero`, `.hero__titolo`, `.numeri__griglia`…); niente stili su tag nudi dentro le
  sezioni (`.hero h1` → `.hero__titolo`), niente `id` per lo stile.
- Un solo `<h1>` per pagina, gerarchia dei titoli corretta, `alt` significativi, `lang` sul `<html>`, link con testo comprensibile.
- Layout con CSS Grid/Flex e `clamp()`; immagini sempre con `width`/`height` e dimensioni pensate per `srcset`/`sizes` (vedi §7).
- JavaScript solo per comportamento (menu, accordion, slider), mai per generare contenuto. Un file solo, senza dipendenze.
- Testi tutti reali o segnaposto dichiarati (`[testo da fornire]`), mai lorem ipsum nelle versioni da mostrare.
- Header, footer e componenti ripetuti identici byte per byte in tutte le pagine (su ARTES il convertitore li confronta).

### 3.4 Due o tre direzioni, poi una revisione approvata
- 2-3 mockup della **landing** (desktop + mobile) in `mockup/<a|b|c>/`, pubblicati su GitHub Pages con una pagina indice di scelta.
- Il cliente sceglie, si itera **una** direzione; quando è approvata si congela con un tag git (`grafica-approvata-r1`) e diventa la
  radice del repo. Le revisioni successive del cliente sono `r2`, `r3`… sempre con tag: su ARTES la "rev2" del titolare è arrivata a metà
  lavoro e ha richiesto un piano di adeguamento intero.
- Pensare già alle pagine future (articolo del blog, scheda progetto, pagina interna) almeno come **wireframe** dentro il design system,
  così il sistema non va rifatto quando il sito cresce.

---

## 4. Fase 0 (in parallelo alla fase 1) — Prova tecnica di CrocoBuilder e Novamira

Obiettivo: sapere **prima** di disegnare come si costruiranno le pagine. Su un'installazione di prova (noindex):

1. Registrare i connettori MCP (Novamira e CrocoBuilder) con `claude mcp add` in ambito locale del progetto. Verificare se i loro
   strumenti compaiono come tool nativi in Claude Code; se no (su ARTES non comparivano dopo il riavvio), scrivere subito un client
   Node minimo (`tools/mcp-client.js`, modello: `artes/tools/rev2/mcp-client.js`) e i wrapper `tools/mcp.ps1` / `tools/php.ps1`.
2. Elencare gli strumenti di CrocoBuilder e annotarli in `docs/crocobuilder.md`: che cosa crea (pagine? template? componenti?), in che
   formato (JSON del builder? blocchi Gutenberg? HTML?), se gestisce classi globali e variabili, se pubblica, se ha bozze/revisioni.
3. **Prova di conversione** con una sezione del mockup (es. hero + griglia di card): costruirla via MCP, applicare il CSS generato dal
   plugin, misurare la parità a pixel con il mockup. Annotare cosa il builder aggiunge al markup (wrapper, classi, attributi) e cosa
   toglie: diventano le regole di `adattamenti.css` e del convertitore.
4. Decidere e scrivere in `docs/decisioni.md`:
   - **A.** CrocoBuilder accetta struttura e classi in modo affidabile → convertitore mockup → formato di CrocoBuilder (come
     `html2elementor.js` su ARTES), stile dal plugin.
   - **B.** CrocoBuilder è limitato o instabile → pagine come blocchi nativi o template PHP del plugin per le parti strutturali, e
     CrocoBuilder solo dove serve modificare i contenuti dall'interfaccia. Il cliente deve comunque poter cambiare i testi senza toccare
     codice.
   - Tema: il più leggero compatibile con CrocoBuilder (da verificare nella prova; su ARTES Hello Elementor).
5. Novamira: verificare `execute-php` (codice **senza** `<?php`, si usa `return`; output troncato, prevedere un limite alzabile), upload di
   ZIP (installazione del plugin), WP-CLI. Annotare i limiti.

---

## 5. Fase 2 — Il plugin `<sigla>-core` (dal primo giorno su WordPress)

Stessa architettura di `artes-core` 1.0.x, partendo vuoto e aggiungendo solo ciò che serve. Struttura:

```
wp/<sigla>-core/
  <sigla>-core.php          logica (versione in intestazione + costante)
  admin/<sigla>-admin.php   menu di amministrazione
  <sigla>.css               GENERATO da tools/port-css.js (mai a mano)
  <sigla>.js                comportamento (menu, accordion…), scritto a mano
  fonts/                    woff2 locali + fonts.css (generati)
  icone/                    favicon da logo (generate, vedi artes tools/rev2/favicon.py)
  languages/                .pot/.po se servono
  wpml-config.xml           regole di traduzione di meta e opzioni (se WPML)
  LEGGIMI-MANUTENZIONE.md   guida per chi subentra (mostrata anche nel menu)
```

**Funzioni da portare da ARTES (in ordine di necessità)**
1. Caricamento di CSS/JS generati con `filemtime` come versione; caratteri locali con `preload` dei 2-3 file principali.
2. **SEO**: title e meta description per pagina (riquadro nell'editor) e per archivio (opzioni), calcolati se vuoti; si fa da parte da
   solo se è attivo Yoast/Rank Math/AIOSEO, con pulsante "Copia in Yoast". Per la rivista aggiungere: Open Graph, `schema.org`
   (`Periodical`, e `ScholarlyArticle` per gli articoli), meta `citation_*` di Google Scholar.
3. **Catalogo dei testi** `<sigla>_t( 'Testo italiano', 'chiave' )` con traduzioni integrate e sovrascrivibili da String Translation.
4. **Menu di amministrazione** con schede: Stato (controlli verdi/rossi: caratteri, CSS generato, CSS del builder vuoto, noindex, lingue,
   SMTP, modalità prova, honeypot ultimo nei moduli), SEO, Moduli, Testi e lingue, Stile (CSS aggiuntivo di emergenza), Manutenzione
   (svuota cache, rigenera permalink, pubblica bozze in tutte le lingue), Guida.
5. **Moduli**: anti-spam honeypot (**ultimo campo**: su ARTES, messo per primo, faceva perdere gli allegati) + limite di link per
   messaggio; **modalità prova** che intercetta `pre_wp_mail` e registra invece di spedire, per collaudare senza scrivere al cliente.
6. **Immagini**: `sizes` corretti per contesto, `loading`/`fetchpriority` (una sola immagine principale), alt per lingua (meta
   `_<sigla>_alt_en`). Verificare se il builder emette `srcset` senza `sizes` (Elementor sì) e chi assegna `fetchpriority` (su ARTES il
   modulo di Elementor lo duplicava): non scriverlo due volte.
7. Pagina 404 nel design system (anche simpatica: su ARTES è piaciuta), redirect 301 per indirizzi vecchi o cambiati, icone del sito.
8. Più avanti: filtri delle query per i cicli del builder (ID query → filtro), shortcode `<sigla>_*` per valori calcolati (breadcrumb,
   occhielli, conteggi), etichette dei CPT tradotte nei feed.

**Regole**: versione aumentata a ogni rilascio; installazione **solo** con `tools/install-plugin.ps1` (ZIP con barre `/`, non
`Compress-Archive`; carica, installa via WP-CLI, verifica, svuota cache) lanciato da PowerShell; in produzione si carica lo stesso ZIP.

---

## 6. Fase 3 — WordPress: modello dati e landing

- **Staging noindex** dal primo minuto (`blog_public = 0`), da togliere solo in produzione.
- **Modello dati pensato per il futuro anche se la landing non lo usa** (JetEngine, documentato in `docs/modello-dati.md`, creato con
  script idempotenti):
  - `post` per il blog (categorie native);
  - CPT `progetto` (scavi, ricerche) con tassonomie `area`/`periodo`/`tipo`;
  - se la rivista è su WordPress (§1.1): CPT `numero` (anno, volume, fascicolo, copertina, ISSN, data) e `articolo` (autori con
    affiliazione/ORCID, abstract IT/EN, parole chiave, DOI, pagine, PDF, licenza, relazione con il numero);
  - CPT `persona` per comitato scientifico/redazione (riusabile come autori).
  - Nomi di campi e tassonomie in un file unico (`tools/modello-dati.js`, come su ARTES), con un test `verifica-dati.js` che confronta il
    sito con il modello.
- **Landing**: costruita nel builder secondo la decisione della fase 0; header/footer come template globali; modulo contatti o
  newsletter con honeypot e modalità prova. La pubblicazione è un passo esplicito.
- **Lingue**: WPML (licenza già nota) o Polylang. Configurazione guidata **prima** dei contenuti; tabella degli indirizzi EN unica
  (`tools/url-en.js`); il selettore di lingua è un componente del design system, non quello automatico del plugin di traduzione.

---

## 7. Fase 4 — Verifiche (gli strumenti di ARTES da riadattare subito)

Copiare da `artes/tools/rev2/` e adattare (sono Node senza dipendenze + Chrome headless via `cdp-session.js`):

| Strumento | Controlla |
|---|---|
| `parita.js` (+ `png-diff.js`, `affianca.js`, `geometria.js`) | mockup locale (`py -3 -m http.server 8765`) vs sito: % pixel diversi, Δ altezza, scroll orizzontale, quale elemento differisce |
| `salute-pagine.js` | un solo H1, title presente, immagini rotte, errori console, richieste 4xx/5xx, scroll orizzontale a 1440 e 390 |
| `verifica-seo.js` | title/description attesi e unici, H1, alt, su tutte le pagine pubblicate |
| `collaudo-redirect.js` | codici di risposta e 301 attesi, 404 delle bozze |
| `collaudo-modulo.js` | invio reale con allegati, honeypot, anti-spam, **senza email** (modalità prova) |
| `verifica-font.js` | 0 richieste a Google Fonts |
| `verifica-dati.js` | dati del sito = modello |
| nuovo: accessibilità | axe-core su ogni pagina (contrasti, etichette, landmark), navigazione da tastiera del menu e dei moduli |
| nuovo: peso | peso e richieste per pagina (lo script di Gemini `misura.js` su ARTES), immagini sovradimensionate |

Dopo ogni modifica al sito: le verifiche standard elencate in `CLAUDE.md` (4-5 comandi, non di più).

---

## 8. Fase 5 — Pre-lancio e consegna

- Dominio definitivo, **SMTP** (es. WP Mail SMTP), testi legali reali (privacy, cookie, note legali, eventuale policy open access),
  cookie banner se ci sono statistiche o incorporamenti esterni, togliere noindex, sitemap, Search Console.
- `/favicon.ico` copiato in radice (su ARTES il server rispondeva 404 prima di WordPress).
- Svuotare `error_log`, cestino, allegati inutilizzati (con conferma); backup completo.
- **Chiusura documentale**: `CLAUDE.md` corto, `docs/stato-sito.md` aggiornato, una voce di diario, materiale di costruzione in
  `archivio/`. Un controllo finale fatto da un secondo agente (su ARTES Gemini, con un prompt di sola lettura) verifica sia il sito sia che
  la documentazione basti per orientarsi.

---

## 9. Crescita futura (pagine interne, blog, progetti)

Quando arriva la fase 2 del sito: wireframe già presenti nel design system (§3.4) → mockup delle nuove pagine nella stessa radice →
template del builder per singolo/archivio di `post`, `progetto` (ed eventualmente `numero`/`articolo`) costruiti da modelli HTML con
attributi `data-dyn` / `data-loop` (il metodo di `tools/rev2/modelli/` su ARTES, adattato a CrocoBuilder) → stesse verifiche. Il plugin
cresce con filtri delle query e shortcode, mai con stile scritto a mano.

---

## 10. Insidie note (da ARTES)

- Git Bash su Windows: le barre rovesciate in heredoc e `sed` si perdono, gli argomenti che iniziano con `/` diventano percorsi
  (`MSYS_NO_PATHCONV=1`). File con regex o apici: scriverli con gli strumenti di scrittura, poi `php -l` / `node --check`.
- `.ps1` solo dallo strumento PowerShell (la policy li blocca da Bash).
- File generati: niente hash di commit nell'intestazione (cambiano a ogni commit); usare un'impronta del contenuto.
- Cache del builder e di WordPress da svuotare dopo ogni scrittura via MCP, altrimenti si verifica la versione vecchia.
- Link di anteprima delle bozze firmati e a scadenza: generarli al momento.
- Una modifica alla lingua principale non aggiorna le traduzioni: sono documenti separati.

---

## 11. Modello di `CLAUDE.md` per il nuovo progetto (≤ 5 KB)

```markdown
# <Rivista> — contesto di progetto
Sito della rivista <nome> (archeologia). Fase attuale: <mockup | WordPress | manutenzione>. Stato: docs/stato-sito.md. Diario: docs/diario.md.

## Dove sta cosa
- Radice = grafica approvata (tag <grafica-approvata-rN>), anteprima GitHub Pages <url>. Fonte di verità del design.
- wp/<sigla>-core/: plugin del sito. <sigla>.css GENERATO da node tools/port-css.js.
- tools/: script (vedi tools/README.md); tools/out/ ignorata. archivio/: non leggere salvo richiesta.

## Sito WordPress
Staging <url> (noindex). Novamira + CrocoBuilder via MCP (in ~/.claude.json, mai credenziali nel repo): tools/mcp-client.js.
Modello dati: docs/modello-dati.md. Decisioni sul builder: docs/decisioni.md.

## Regole
Push solo su richiesta · script con --piano/--esegui/--rollback, pubblicazione opt-in · CSS del builder vuoto, modifiche in
adattamenti.css con :where() · honeypot ultimo campo · testi solo dal catalogo <sigla>_t · niente cancellazioni/impostazioni globali/plugin
senza conferma · documentazione breve (stato-sito sostituisce, diario 5-10 righe).

## Verifiche standard
<4-5 comandi> · 0 px di scroll orizzontale a 390.

## Ambiente (Windows)
install-plugin.ps1 solo da PowerShell; Git Bash: MSYS_NO_PATHCONV=1, niente heredoc/sed per file con regex o apici.
```

---

## 12. Primo prompt consigliato per Claude Code nel nuovo repo

> Leggi `docs/piano.md`. Siamo alla fase 0 e 1. Fai la prova tecnica di CrocoBuilder e Novamira (§4) sull'installazione di prova
> <url> e scrivi `docs/crocobuilder.md` e `docs/decisioni.md`; poi prepara `docs/brief.md` con le domande per il cliente (§1.1, §3.1).
> Non disegnare ancora nulla. Scrivi `CLAUDE.md` dal modello del §11.
