# Project-local Windows x64 check runtime. No PATH, registry or global changes.
$ErrorActionPreference = 'Stop'
$destination = Join-Path $PSScriptRoot '..\.private\python312'
$python = Join-Path $destination 'python.exe'
if (-not (Test-Path -LiteralPath $destination)) {
    $archive = Join-Path ([System.IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString() + '.zip')
    Invoke-WebRequest -UseBasicParsing -Uri 'https://www.python.org/ftp/python/3.12.10/python-3.12.10-embed-amd64.zip' -OutFile $archive
    if ((Get-FileHash -LiteralPath $archive).Hash -ne '4ACBED6DD1C744B0376E3B1CF57CE906F9DC9E95E68824584C8099A63025A3C3') {
        throw 'Python archive hash mismatch'
    }
    Expand-Archive -LiteralPath $archive -DestinationPath $destination
}
$signature = Get-AuthenticodeSignature -LiteralPath $python
if ($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Subject -notmatch 'CN=Python Software Foundation,') {
    throw 'Invalid Python signature'
}
& $python -I -B (Join-Path $PSScriptRoot '..\scripts\check.py')
if ($LASTEXITCODE) { throw 'Build or JS verification failed' }
