$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
if ([int](node -p "process.versions.node.split('.')[0]") -lt 24) {throw "Install Node.js 24 LTS first"}
foreach ($task in @("install","test","dist")) {
 if ($task -eq "install") {npm.cmd install --no-audit --no-fund} else {npm.cmd run $task}
 if ($LASTEXITCODE -ne 0) {throw "Failed: $task"}
}
$exe=Get-ChildItem release/win-unpacked/*.exe | Where-Object Name -eq 'AccountingDesk.exe' | Select-Object -First 1
$p=Start-Process -FilePath $exe.FullName -ArgumentList '--desk-test' -PassThru
if (!$p.WaitForExit(60000)) {$p.Kill();throw 'Startup timed out'}
if ($p.ExitCode -ne 0) {throw 'Desktop test failed'}
Get-FileHash release/AccountingDesk-Setup-*.exe
