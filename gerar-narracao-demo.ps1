param([string]$Raiz = (Get-Location).Path)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$roteiro = Join-Path $Raiz 'frontend/telas/site-publico/prumo-qa-demo/jogador.js'
$origem = [IO.File]::ReadAllText($roteiro)
$m = [regex]::Match($origem, 'window.PRUMO_ROTEIRO_REAL=(.*?);window.PRUMO_CAPITULOS_REAL=')
if (!$m.Success) { throw 'Roteiro ausente' }
$passos = ConvertFrom-Json $m.Groups[1].Value
if ($passos.Count -ne 219) { throw 'Quantidade inesperada de etapas' }
$destino = Join-Path $Raiz 'frontend/telas/site-publico/prumo-qa-media/narracao-produto'
[IO.Directory]::CreateDirectory($destino) | Out-Null
$voz = New-Object System.Speech.Synthesis.SpeechSynthesizer
$voz.SelectVoice('Microsoft Maria Desktop')
$voz.Rate = 0
$formato = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(16000,[System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen,[System.Speech.AudioFormat.AudioChannel]::Mono)
try {
  $i=0
  foreach ($passo in $passos) {
    if ([string]::IsNullOrWhiteSpace($passo.texto)) { throw "Etapa sem fala: $i" }
    $hash=[uint64]2166136261
    foreach($c in $passo.texto.ToCharArray()) { $hash=(($hash -bxor [uint64][char]$c)*[uint64]16777619) -band [uint64]4294967295 }
    $nome=('{0:x8}.wav' -f $hash)
    $arquivo=Join-Path $destino $nome
    if (!(Test-Path -LiteralPath $arquivo)) {
      $temp=$arquivo+'.tmp'
      $voz.SetOutputToWaveFile($temp,$formato)
      $voz.Speak([string]$passo.texto)
      $voz.SetOutputToNull()
      Move-Item -LiteralPath $temp -Destination $arquivo
    }
    $i++
    if ($i % 50 -eq 0) { Write-Output "$i/$($passos.Count)" }
  }
} finally { $voz.Dispose() }
Write-Output "Audio gerado: $i etapas"
