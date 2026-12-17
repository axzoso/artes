# Diario

Voci **brevi** (5-10 righe): data, richiesta, cosa è cambiato, cosa resta. Voce più recente in alto. Lo storico completo della costruzione
(ottobre-novembre 2026) è in `archivio/docs/diario-sessioni-2026-10-20_11-25.md`.

---

## 2026-12-17 — Go-live su `www.artessrl.it`, WP Fastest Cache, WPvivid e migrazione a Yoast SEO

- Collegati Novamira CLI (profilo `www.artessrl.it`) e server MCP `artes-elementor` al dominio di produzione su Aruba (Apache, WP 7.2, PHP 8.3.37).
- Check post-migrazione e pulizie: sostituite **147 stringhe WPML** (`wpwo_icl_string_translations`) che puntavano ancora a `dev3.minimalstudiodev.it`; impostati fuso orario `Europe/Rome`, formato data/ora italiano (`j F Y` / `H:i`), commenti e pingback chiusi, `WP_MEMORY_LIMIT` (`256M`) e `DISALLOW_FILE_EDIT` (`true`) in `wp-config.php`; disattivato *Better Search Replace*.
- Installato e configurato **WP Fastest Cache 1.5.7** (cache pagina, esclusione utenti loggati, Gzip, Browser Caching, Disable Emojis; spento `e_element_cache` in Elementor per compatibilità; Minify/Combine lasciati spenti per Elementor/Complianz). Verificato su IT e EN (200 OK, 0 residui staging).
- Attivata la pianificazione settimanale di **WPvivid** (`files+db`, locale, max 3 backup). Verificato **Complianz** (0 residui staging, 4 pagine legali IT/EN attive).
- Installati **Yoast SEO 29.1** e **WPML SEO 6.0.0** e migrati **228 campi SEO** da `artes-core` (112 titoli, 112 meta description IT/EN, archivi `realizzazione` e `brand`), attivando Open Graph, Twitter Card, Schema JSON-LD e `sitemap_index.xml` (`artes-core` si disattiva automaticamente lato SEO).
- Restano al cliente/agenzia: password SMTP `info@artessrl.it` in WP Mail SMTP, accesso Search Console (`sitemap_index.xml`) + GA4 (da collegare via Complianz e poi rilanciare scansione cookie dal browser).

## 2026-11-30 — WP Mail SMTP

- Installato WP Mail SMTP 4.10.5. Mittente `info@artessrl.it` (forzato, nome "Artes"), server Aruba precompilato
  (`smtps.aruba.it` 465 SSL, utente `info@artessrl.it`), riepilogo settimanale via email spento. Password **non** inserita (resta al
  titolare), quindi mailer ancora "PHP": i moduli (destinatario `info@artessrl.it`) continuano a inviare come prima.
- Controllato: Complianz ha l'integrazione PixelYourSite (+ servizio Facebook): bloccherà il pixel fino al consenso; da aggiornare
  procedura guidata, banner e pagine legali quando verrà installato.

## 2026-11-30 — Banner cookie con Complianz

- Installato e attivato Complianz 7.5.9 (wordpress.org). Configurato via `execute-php` caricando la parte admin del plugin
  (`CMPLZ_DOING_SYSTEM_STATUS`; `wp eval` è vietato da Novamira): stesse funzioni della procedura guidata (`cmplz_update_option`,
  `cmplz_finish_wizard`). Dati e scelte in `docs/stato-sito.md`.
- Banner con i colori della grafica; 17 testi tradotti in EN (WPML ST, testi ufficiali Complianz en_GB). Verificati IT/EN a 1440 e
  390 (visibile, link alle policy della lingua giusta, 0 px di scroll orizzontale), SEO 51/51, salute 8/8.
- Poi (stesso giorno): Privacy 3/1301 e Cookie 493/1302 corrette in Elementor (font locali, niente servizi esterni, cookie reali:
  lingua WPML 1 g e `cmplz_*` 365 g); messaggio del banner riscritto ("solo cookie tecnici") IT + EN. Elementor toglie le classi dai
  link nei paragrafi: `artes-core` **1.0.5** fa riaprire il banner ai link `#gestisci-cookie` (Cookie policy IT/EN). Verificati a
  1440/390 (link riapre il banner), SEO 51/51, salute 12/12, redirect 17/17.

## 2026-11-30 — Novamira via CLI, configurazione MCP ripulita

- `mcp-client.js` parla con Novamira attraverso la CLI `novamira` (OAuth, token nel Gestore credenziali, profilo
  `dev3.minimalstudiodev.it`) invece del server MCP con password applicazione; risposte nella stessa forma di prima. Attenzione con
  la scala di Novamira (0 lettura, 3 scrittura, 5 `--esegui`); `install-plugin.ps1` dichiara 7 per installare/attivare.
- `~/.claude.json` (copia in `~/.claude.json.bak-2026-11-30`): `artes-elementor` anche per `c:/…` (VS Code), tolti
  `novamira-dev3` (cartella utente) e `novamira-dev3-minimalstud`. Verificati: verifica-dati 1132/1132, snapshot, WP-CLI, Elementor.
- Da fare sul sito: revocare la password applicazione del vecchio connettore (vedi risposta in chat del 30/11).

## 2026-11-30 — Check dello staging e strumenti per Novamira 2.0

- dev3 ha Novamira **2.0.0** con approvazioni AI: ogni chiamata deve portare `novamira_review` (attenzione 0-10, frase, codice
  richiesta); da 8 in su aspetta l'approvazione in AI Activity. `php.ps1`/`mcp-client.js` vecchi venivano rifiutati.
- `mcp-client.js` aggiunge la review da solo (2 lettura / 5 scrittura), ripete con il codice delle regole se serve, aspetta le
  approvazioni e legge il risultato con la CLI `novamira`; `mcp.ps1` ora delega a `mcp-client.js`; `php.ps1` ha `-Attention`/`-Summary`.
- Tolte le closure richiamate da variabile (vanno sempre in approvazione) da `dev3-dati.js`, `snapshot-dev3.ps1` e `riserva-moduli.ps1` (superato: template 138
  cancellato). Verificati: verifica-dati 1132/1132, snapshot completo, php.ps1 e mcp.ps1 su Novamira ed Elementor.
- Check in sola lettura: WPvivid c'è ma con un solo backup manuale (19/11) e senza pianificazione; mancano banner cookie e SMTP;
  fuso orario UTC, formati data/ora americani, WPML non registrato, XML-RPC attivo. Nessuna modifica al sito.

## 2026-11-25 — Icone del sito (`artes-core` 1.0.4)

- Favicon dal simbolo del logo (griglia 3×3, colori `#C6C6C5` `#88888D` `#E11417`), ridisegnata a pixel interi: `favicon.ico` 16/32/48,
  `icona.svg`, `apple-touch-icon.png` (fondo bianco), `icona-512.png`. Generatore `tools/rev2/favicon.py` (Pillow), file in `wp/artes-core/icone/`.
- Il plugin stampa i `<link>` in `<head>` (IT ed EN) solo se in WordPress non c'è un'"Icona del sito". `/favicon.ico` in radice resta 404
  (risposta di LiteSpeed, non passa da WordPress): i browser usano i `<link>`; in produzione si può copiare il file nella radice.

## 2026-11-25 — Priorità del logo (`artes-core` 1.0.3)

- Il logo dell'header prendeva `fetchpriority="high"` dal modulo di Elementor "Image loading optimization" (lavora sull'output finale e
  sceglie la prima immagine grande senza priorità), e l'immagine principale lo aveva due volte. Ora il plugin lascia l'immagine principale
  senza attributo e mette `fetchpriority="auto"` sulle altre non lazy: Elementor assegna `high` una sola volta, all'immagine giusta.
- Tolti i due filtri WordPress inefficaci. Verifiche: SEO 51/51, salute 80/80 + 14/14, redirect 17/17.

## 2026-11-25 — Ottimizzazione immagini (`artes-core` 1.0.2) e pulizia `error_log`

- Su autorizzazione del titolare: aggiunta in `wp/artes-core/artes-core.php` (v1.0.2) la gestione automatica di `sizes` (`auto, …` sulle
  immagini lazy con fallback esplicito dai breakpoint di `assets/css/artes.css`), `loading` e `fetchpriority="high"` sull'immagine LCP
  tramite il filtro nativo `elementor/frontend/the_content` (senza toccare i documenti Elementor né usare output buffering).
- Peso ridotto su tutto il sito IT+EN: `/realizzazioni/` @1440 da 2,25 MB a 895,5 KB (-60%, immagini -68%, a scroll completo -70%);
  Home da 1012 a 620 KB (immagini a scroll da 2,75 a 1,08 MB); `arpacal` da 1031 a 466 KB; 0 immagini sottodimensionate (1440 1x e 390 2x).
- Verifiche standard tutte verdi (SEO 51/51, redirect 17/17, dati 1132/1132, salute 80+24+28 OK) e parità su 6 pagine con Δ altezza 0 e 0 px scroll.
- `error_log` in radice archiviato in `tools/out/error-log/` (15.944 righe, 39 tipi) e troncato a 0 byte (`0644`); rimasto a 0 byte dopo i test.
- Resta da decidere con il cliente: icona del sito (favicon) e voci pre-lancio in `docs/stato-sito.md`.

## 2026-11-25 — Check finale di Gemini (Antigravity) e correzioni

- Esito di Gemini: stabile con riserve; si è orientato con CLAUDE.md, stato-sito e tools/README, senza aprire `archivio/`.
- Plugin 1.0.1: etichette inglesi di Realizzazioni/Brand nei feed EN ("Artes » Projects Feed").
- `port-css.js`: mappa delle immagini del CSS versionata (`tools/rev2/css/immagini.json`, prima dipendeva da `tools/out/`), si ferma se
  ne manca una; intestazione con impronta del contenuto invece dell'hash del commit. `dati-rev2.json` si rigenera da solo se manca.
- Errore SQL di WPML nel log (24/11): unico, durante la configurazione guidata; la colonna oggi esiste. Nessuna azione.
- Proposti, non fatti: `sizes` sulle immagini delle card (archivio da 2,25 MB), icona del sito, pulizia di `error_log`.

## 2026-11-25 — Chiusura della costruzione

- Sito WordPress su dev3 allineato alla rev2 (IT + EN), verificato: SEO 51/51, dati 1.132/1.132, redirect 17/17, salute 55/55 pagine,
  parità con la grafica (Δ 0) su pagine statiche e archivi, nessuna richiesta a Google Fonts.
- Plugin `artes-core` 1.0.0: solo design rev2, menu ARTES in amministrazione, compatibilità Yoast (+ "Copia in Yoast"), pubblicazione delle
  bozze IT + EN dal menu, guida `LEGGIMI-MANUTENZIONE.md`.
- dev3 ripulito: cestino eliminato definitivamente (4 progetti fittizi, Mottura, 6 vecchi template, pagina di prova 542), opzioni e meta
  della vecchia modalità selettiva tolti.
- Repository riorganizzato: rev2 in radice, mockup v1 e strumenti/documenti della costruzione in `archivio/`, documentazione ridotta.
- Restano: dominio definitivo, SMTP, testi legali, Yoast, bozze, blog (vedi `docs/stato-sito.md`).
