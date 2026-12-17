# Stato del sito (www.artessrl.it) — aggiornato al 2026-12-17

## Plugin
`artes-core` **1.0.6**: solo design rev2 (modalità selettiva e design v1 rimossi), menu **ARTES** in amministrazione (Stato, SEO, Moduli,
Testi e lingue, Stile, Manutenzione, Guida), riquadro "SEO ARTES" negli editor, caratteri locali (nessuna richiesta a Google),
compatibile con Yoast/Rank Math/AIOSEO (si fa da parte), etichette EN dei CPT nei feed, `sizes` responsive e priorità LCP automatici sugli
`<img>` di Elementor. Opzioni: `artes_seo_archives`, `artes_antispam_max_link` (3),
`artes_prova_invio` (+ `_log`), `artes_css_aggiuntivo`, `artes_seo_yoast_copiato`. Meta: `_artes_seo_title`, `_artes_seo_description`,
`_artes_alt_en` (allegati).

## Template Theme Builder (IT → EN)
| Template | IT | EN | Stato |
|---|---|---|---|
| Header | 557 | 1285 | pubblicato, `include/general` |
| Footer | 971 | 1286 | pubblicato |
| Singolo realizzazione | 1040 | 1287 | pubblicato |
| Singolo brand | 1049 | 1288 | pubblicato |
| Archivio realizzazioni | 1050 | 1289 | pubblicato |
| Archivio brand | 1051 | 1290 | pubblicato |
| Errore 404 | 1423 | 1424 | pubblicato |
| Articolo del blog | 1459 | — | **bozza** (`include/singular/post`) |
| Archivio blog | 1460 | — | **bozza** (`include/archive/post_archive`) |
| Moduli `[Riserva]` | 539-541 | — | libreria, non usati |

## Pagine (IT → EN)
Home 376 → 1291 · Settori 144-148 → 1292-1296 (`/en/office-workspace-furniture/` …) · Su misura 149 → 1297 · Contract 150 → 1298 ·
Chi siamo 151 → 1299 · Contatti 152 → 1300 (modulo) · Privacy 3 → 1301 · Cookie 493 → 1302.
**In bozza** (anche EN): Area progettisti 153 → 1430, Richiedi preventivo 154 → 1431 (modulo), Prodotti 471 → 1432, MEPA 472 → 1433,
Cataloghi 491 → 1434. Pubblicazione: ARTES → Manutenzione → Pagine in bozza (poi aggiornare i link di header/footer).

## Contenuti
20 realizzazioni, 18 brand, 8 relazioni brand↔progetti, 5 settori, 26 categorie, 8 categorie brand; tutto anche in inglese
(slug EN dei termini da `tools/rev2/wpml-url-en.js`). Basi EN: `/en/projects/`, `/en/brand-partners/`. Blog: 0 articoli.
Testo alternativo EN delle immagini: meta `_artes_alt_en` (224 dei 243 allegati; gli altri sono loghi o senza alt).

## Impostazioni
Indicizzazione attiva (`blog_public` = 1) · fuso orario `Europe/Rome`, formato data/ora `j F Y` / `H:i` · commenti e pingback chiusi di default · `wp-config.php`: `WP_MEMORY_LIMIT` = `256M`, `DISALLOW_FILE_EDIT` = `true`, `WP_DEBUG` = `false` · WPML configurato (147 stringhe tradotte ripulite dal vecchio dominio `dev3.minimalstudiodev.it`), selettore automatico nel footer spento (si usa `[artes_lingue]`) · icone del sito dal simbolo del logo (plugin, `icone/`).

## Plugin di terze parti (2026-12-17)
WordPress **7.2**, PHP **8.3.37**, MySQL **8.0.44**, Apache su Aruba.
Elementor **4.4.3** e Elementor Pro **4.4.2** (licenza Expert attiva), JetEngine **3.9.2**, WPML **5.4.2** + String Translation **5.4.0** (licenze registrate sul dominio definitivo), **Novamira 2.0.1**, **Better Search Replace 1.4.11** (disattivato, pronto da rimuovere).
**Yoast SEO 29.1 + WPML SEO 6.0.0** (2026-12-17): migrati tutti i 228 campi SEO da `artes-core` (112 titoli, 112 meta description IT/EN, archivi `realizzazione` e `brand`), Open Graph + Twitter Card (`summary_large_image`) + Schema.org JSON-LD attivi, sitemap `https://www.artessrl.it/sitemap_index.xml` e `robots.txt` aggiornati; `artes-core` disattiva automaticamente il proprio modulo SEO.
**WP Fastest Cache 1.5.7** (2026-12-17): cache di pagina, esclusione utenti loggati, svuotamento su nuovo/aggiornamento post, Gzip, Browser Caching, Disable Emojis attivi; Minify/Combine CSS & JS lasciati spenti per compatibilità con Elementor 4.x e Complianz; esperimento Elementor `e_element_cache` impostato su `inactive`.
**WPvivid 0.9.140** (2026-12-17): pianificazione **settimanale** attiva (`files+db`, salvataggio locale, retention max 3 backup; prossima esecuzione 2026-12-21 01:10 Europe/Rome). Resta il backup di migrazione `wpvivid-407901e3f102e` (eliminabile dopo qualche giorno).
**Complianz 7.5.9**: regione UE, titolare Artes srl, pagine legali Privacy 3/1301 e Cookie 493/1302 (IT/EN), 0 riferimenti staging, attualmente solo 4 cookie tecnici censiti; da rilanciare scansione cookie + sincronizzazione CookieDatabase dal browser dopo il collegamento di GA4.
**WP Mail SMTP 4.11.0**: mittente `info@artessrl.it` (forzato), nome "Artes", server Aruba `smtps.aruba.it:465` SSL, utente `info@artessrl.it` precompilati; **password ancora da inserire** (in attesa credenziali dal cliente) e mailer su "PHP" fino alla configurazione finale.

## Da fare (decisioni / azioni cliente)
Credenziali SMTP `info@artessrl.it` + invio email di prova · accesso agenzia a **Google Search Console** (inviare `sitemap_index.xml`) e **GA4** (inserire `G-XXXXXXXXXX` in Complianz → Statistiche e poi lanciare la scansione cookie + sync dal browser) · eventuale pubblicazione delle bozze.

## Backup
Backup completo di dev3 del titolare (2026-11-19, prima della rev2) · tag git `pre-rev2` · backup JSON delle operazioni in `tools/out/`
(non versionato), tra cui `pulizia-finale-backup.json` (cestino eliminato il 2026-11-25).
