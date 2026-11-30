param(
  [Parameter(Mandatory)][ValidateSet('elementor','novamira')][string]$Server,
  [Parameter(Mandatory)][string]$Tool,
  [string]$ArgsJson = '{}',
  [int]$Max = 6000,
  # Novamira 2.0 (approvazioni AI): livello di attenzione 0-10 e frase per il revisore. Se omessi li calcola
  # rev2/mcp-client.js (0 = lettura, 3 = il codice scrive, 5 con --esegui). Su dev3 da 8 in su si aspetta l'approvazione.
  [int]$Attention = -1,
  [string]$Summary = ''
)
# Chiama un connettore di dev3: Elementor via MCP (server "artes-elementor" in ~/.claude.json), Novamira via la sua CLI
# (OAuth, profilo dev3.minimalstudiodev.it). Tutta la logica sta in rev2/mcp-client.js: questo script le passa gli argomenti
# tramite un file temporaneo (le virgolette del JSON non sopravvivono al passaggio come argomento di un programma esterno).
$out = Join-Path $PSScriptRoot 'out'
New-Item -ItemType Directory -Force $out | Out-Null
$tmp = Join-Path $out ("mcp-args-" + [guid]::NewGuid().ToString('N') + '.json')
[IO.File]::WriteAllText($tmp, $ArgsJson, [Text.UTF8Encoding]::new($false))
$prevEnc = [Console]::OutputEncoding
[Console]::OutputEncoding = [Text.Encoding]::UTF8
if ($Attention -ge 0) { $env:NOVAMIRA_ATTENTION = [string]$Attention }
if ($Summary) { $env:NOVAMIRA_SUMMARY = $Summary }
try {
  $r = & node (Join-Path $PSScriptRoot 'rev2\mcp-client.js') $Server $Tool $tmp $Max
  ($r -join "`n")
} finally {
  [Console]::OutputEncoding = $prevEnc
  Remove-Item Env:NOVAMIRA_ATTENTION, Env:NOVAMIRA_SUMMARY -ErrorAction SilentlyContinue
  Remove-Item $tmp -Force -ErrorAction SilentlyContinue
}
