param([switch]$RequireSignature)
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
if ([int](node -p "process.versions.node.split('.')[0]") -lt 24) {throw "Install Node.js 24 LTS first"}
if ($RequireSignature) {
 if (!$env:CSC_LINK -and !$env:WIN_CSC_LINK) {throw 'A Windows code signing certificate is required'}
 $env:CSC_IDENTITY_AUTO_DISCOVERY='true'
}
foreach ($task in @("install","test","dist")) {
 if ($task -eq "install") {npm.cmd ci --no-fund} else {npm.cmd run $task}
 if ($LASTEXITCODE -ne 0) {throw "Failed: $task"}
}
$exe=Get-ChildItem release/win-unpacked/*.exe | Where-Object Name -eq 'AccountingDesk.exe' | Select-Object -First 1
if (!$exe) {throw 'Application missing'}
$installers = @(Get-ChildItem release/AccountingDesk-Setup-*.exe)
if ($installers.Count -ne 1) {throw 'Expected one installer'}
foreach ($item in @($exe, $installers[0])) {
 $signature=Get-AuthenticodeSignature -LiteralPath $item.FullName
 if ($signature.Status -ne 'Valid') {
  if ($RequireSignature) {throw "Invalid signature: $($item.Name)"}
  Write-Warning "Trial build only. Signature not verified: $($item.Name)"
 }
}
$p=Start-Process -FilePath $exe.FullName -ArgumentList '--desk-test' -PassThru
if (!$p.WaitForExit(60000)) {$p.Kill();throw 'Startup timed out'}
if ($p.ExitCode -ne 0) {throw 'Desktop test failed'}
Get-FileHash release/AccountingDesk-Setup-*.exe

# Exercise the installed program only on the disposable GitHub-hosted runner.
if ($env:GITHUB_ACTIONS -eq 'true' -and $env:RUNNER_ENVIRONMENT -eq 'github-hosted') {
  $setup = @(Get-ChildItem release/AccountingDesk-Setup-*.exe)
  if ($setup.Count -ne 1) { throw 'Expected one Windows installer' }
  $dest = Join-Path $env:RUNNER_TEMP ("AccountingDesk-" + [guid]::NewGuid().ToString('N'))
  $install = Start-Process -FilePath $setup[0].FullName -ArgumentList "/S /D=$dest" -PassThru
  if (!$install.WaitForExit(120000) -or $install.ExitCode -ne 0) { throw 'Silent setup failed' }
  $installed = Join-Path $dest 'AccountingDesk.exe'
  if (!(Test-Path -LiteralPath $installed)) {throw "Installed executable missing at $installed"}
  if ((Get-FileHash $installed).Hash -ne (Get-FileHash $exe.FullName).Hash) {throw 'Installed executable mismatch'}
  foreach ($attempt in 1..2) {
    $smoke = Start-Process -FilePath $installed -ArgumentList '--desk-test' -PassThru
    if (!$smoke.WaitForExit(90000) -or $smoke.ExitCode -ne 0) {throw "Installed startup $attempt failed"}
  }
  Write-Output 'PASS Windows silent installation, installed binary hash and two isolated startup tests'
}
