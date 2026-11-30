param(
  [Parameter(Mandatory)][string]$File,
  [int]$Max = 8000,
  # Novamira 2.0: attenzione 0-10 e frase per il revisore (vedi mcp.ps1). Omessi = calcolati dal codice.
  [int]$Attention = -1,
  [string]$Summary = ''
)
# Esegue su dev3 (via Novamira execute-php) il codice PHP del file indicato (senza <?php, si usa return).
# Niente chiamate dinamiche ($fn(), call_user_func, closure richiamate da variabile): Novamira 2.0 le manda sempre
# in approvazione.
$code = Get-Content $File -Raw
if (-not $Summary) { $Summary = "Strumento ARTES php.ps1: esegue $(Split-Path $File -Leaf) su dev3" }
$args1 = @{ ability_name = 'novamira/execute-php'; parameters = @{ code = $code } } | ConvertTo-Json -Depth 6 -Compress
$p = Join-Path $PSScriptRoot 'mcp.ps1'
& $p -Server novamira -Tool mcp-adapter-execute-ability -ArgsJson $args1 -Max $Max -Attention $Attention -Summary $Summary
