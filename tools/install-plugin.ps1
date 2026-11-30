# Installa (o aggiorna) il plugin artes-core su dev3 come plugin vero.
#   1. impacchetta wp/artes-core (artes-core.php + artes-core.css) in uno ZIP;
#   2. lo carica con il link di upload di Novamira (i file .php si possono scrivere solo nella
#      sandbox, uno ZIP no: è il canale previsto per i plugin);
#   3. lo installa e attiva con WP-CLI (--force: aggiorna se già presente);
#   4. toglie la vecchia copia nella sandbox di Novamira, se c'è;
#   5. svuota il CSS personalizzato del kit di Elementor (ora il CSS lo carica il plugin);
#   6. verifica che funzioni e svuota le cache.
# Per rilasciare in produzione si carica lo stesso ZIP (tools/out/artes-core.zip) da Plugin → Aggiungi.
$d = $PSScriptRoot
$src = Join-Path $d '..\wp\artes-core'
$out = Join-Path $d 'out'
New-Item -ItemType Directory -Force $out | Out-Null
$mcp = Join-Path $d 'mcp.ps1'
# Novamira 2.0: ogni passaggio dichiara attenzione (scala di Novamira) e una frase per il revisore. Installare o attivare un
# plugin è "codice che resta sul sito" (7): su dev3 la soglia di approvazione è 8, quindi oggi gira senza attesa.
$env:NOVAMIRA_REQUEST_ID = 'ip' + (Get-Date -Format 'MMddHHmm')
function Ability($name, $params, [int]$att = 3, [string]$sum = '') {
  if (-not $sum) { $sum = "Installazione del plugin artes-core: $name" }
  & $mcp -Server novamira -Tool mcp-adapter-execute-ability -ArgsJson (@{ ability_name = $name; parameters = $params } | ConvertTo-Json -Depth 8 -Compress) -Max 6000 -Attention $att -Summary $sum
}
function RunWp($cliArgs, [int]$att = 7, [string]$sum = '') { (Ability 'novamira/run-wp-cli' @{ args = $cliArgs } $att $sum | ConvertFrom-Json).data }

# 1. pacchetto
$stage = Join-Path $out 'pkg'
$pkgRoot = Join-Path $stage 'artes-core'
Remove-Item $stage -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force $pkgRoot | Out-Null
Copy-Item (Join-Path $src 'artes-core.php') $pkgRoot
# file della rev2 (generati da tools/rev2/port-css.js e scritti a mano nel caso del JavaScript) e configurazione WPML, se presenti
foreach ($f in 'artes-rev2.css', 'artes-rev2.js', 'wpml-config.xml') {
  $p = Join-Path $src $f
  if (Test-Path $p) { Copy-Item $p $pkgRoot }
}
# cataloghi traduzioni (.pot/.po/.mo), se presenti
$langSrc = Join-Path $src 'languages'
if (Test-Path $langSrc) {
  Copy-Item $langSrc (Join-Path $pkgRoot 'languages') -Recurse -Force
}
# pagina di amministrazione ARTES e guida alla manutenzione
$adminSrc = Join-Path $src 'admin'
if (Test-Path $adminSrc) {
  Copy-Item $adminSrc (Join-Path $pkgRoot 'admin') -Recurse -Force
}
$guida = Join-Path $src 'LEGGIMI-MANUTENZIONE.md'
if (Test-Path $guida) { Copy-Item $guida $pkgRoot }
# caratteri locali (generati da tools/rev2/font-locali.js), se presenti
$fontSrc = Join-Path $src 'fonts'
if (Test-Path $fontSrc) {
  Copy-Item $fontSrc (Join-Path $pkgRoot 'fonts') -Recurse -Force
}
# icone del sito (generate da tools/rev2/favicon.py)
$iconeSrc = Join-Path $src 'icone'
if (Test-Path $iconeSrc) {
  Copy-Item $iconeSrc (Join-Path $pkgRoot 'icone') -Recurse -Force
}
$zip = Join-Path $out 'artes-core.zip'
Remove-Item $zip -Force -ErrorAction SilentlyContinue
# ZIP con barre normali nei percorsi: Compress-Archive (PowerShell 7 su Windows) scrive "artes-core\file.php"
# e WordPress lo scompatta in file dal nome sbagliato, rompendo il plugin.
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
$za = [System.IO.Compression.ZipFile]::Open($zip, 'Create')
$pkgRootFull = (Get-Item $pkgRoot).FullName.TrimEnd('\', '/')
foreach ($f in Get-ChildItem $pkgRoot -Recurse -File) {
  $rel = $f.FullName.Substring($pkgRootFull.Length + 1).Replace('\', '/')
  [void][System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($za, $f.FullName, "artes-core/$rel")
}
$za.Dispose()
"1. pacchetto: $zip ($((Get-Item $zip).Length) byte)"

# 2. upload
$link = (Ability 'novamira/create-upload-link' @{ path = 'wp-content/uploads/artes-core.zip'; overwrite = $true; expires_in = 300 } 3 'Crea un link di caricamento (5 minuti) per lo ZIP del plugin artes-core in wp-content/uploads' | ConvertFrom-Json).data
$null = Invoke-WebRequest $link.upload_url -Method Put -Headers @{ $link.token_header = $link.upload_token } -InFile $zip -ContentType 'application/zip' -UseBasicParsing -TimeoutSec 120
"2. caricato su dev3"

# 3. installazione (senza attivare: prima va tolta la vecchia copia della sandbox, che dichiara
#    le stesse funzioni e farebbe un errore fatale)
$inst = RunWp @('plugin', 'install', 'wp-content/uploads/artes-core.zip', '--force') 7 'Installa (sostituisce) il plugin artes-core dallo ZIP caricato, senza attivarlo'
"3. wp plugin install: exit $($inst.exit_code) | $(($inst.stdout -split "`n" | Where-Object { $_ } | Select-Object -Last 2) -join ' / ')"
if ($inst.exit_code -ne 0) { "ERRORE: $($inst.stderr)"; return }
# 4. vecchia copia nella sandbox (se presente): va tolta prima di attivare il plugin
$del = Ability 'novamira/delete-file' @{ path = 'wp-content/novamira-sandbox/artes-core.php' } 3 'Toglie la vecchia copia di artes-core dalla sandbox di Novamira, se esiste'
"4. copia sandbox: " + $(if ($del -match '"success":true') { 'rimossa' } else { 'non presente o non rimossa' })
$act = RunWp @('plugin', 'activate', 'artes-core') 7 'Attiva il plugin artes-core appena installato'
"   attivazione: exit $($act.exit_code) | $(($act.stdout -split "`n" | Where-Object { $_ } | Select-Object -Last 1)) $($act.stderr)"
if ($act.exit_code -ne 0) { return }
# 5-6. kit, cache, verifica
$chk = Join-Path $out 'verify-plugin.php'
@'
$kid = (int) get_option('elementor_active_kit');
$m = get_post_meta($kid, '_elementor_page_settings', true);
if (is_array($m) && !empty($m['custom_css'])) { $m['custom_css'] = ''; update_post_meta($kid, '_elementor_page_settings', $m); $kit = 'CSS del kit svuotato'; } else { $kit = 'CSS del kit già vuoto'; }
\Elementor\Plugin::$instance->files_manager->clear_cache();
wp_cache_flush();
$r = new ReflectionFunction('artes_current_post_id');
return [
  'plugin_attivo' => is_plugin_active('artes-core/artes-core.php'),
  'versione' => defined('ARTES_CORE_VERSION') ? ARTES_CORE_VERSION : null,
  'file_funzione' => str_replace(ABSPATH, '', $r->getFileName()),
  'shortcode' => array_map('shortcode_exists', ['artes_lingue', 'artes_breadcrumb', 'artes_url_archivio_settore', 'artes_correlate_titolo', 'artes_eyebrow_brand', 'artes_come_titolo', 'artes_correlate_brand_titolo', 'artes_dato_categoria_brand']),
  'css_nel_plugin' => file_exists(WP_PLUGIN_DIR . '/artes-core/artes-rev2.css'),
  'wpml_config_nel_plugin' => file_exists(WP_PLUGIN_DIR . '/artes-core/wpml-config.xml'),
  'kit' => $kit,
];
'@ | Set-Content $chk -Encoding utf8
"5-6. verifica: " + (& (Join-Path $d 'php.ps1') -File $chk -Max 1500 -Attention 3 -Summary 'Svuota il CSS personalizzato del kit Elementor se non vuoto, svuota le cache e legge versione e shortcode di artes-core')

# pulizia dello ZIP caricato
$null = Ability 'novamira/delete-file' @{ path = 'wp-content/uploads/artes-core.zip' } 2 'Cancella lo ZIP di artes-core caricato in wp-content/uploads (già installato)'
Remove-Item Env:NOVAMIRA_REQUEST_ID -ErrorAction SilentlyContinue
"zip rimosso da dev3"
