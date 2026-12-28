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

# The runner must be disposable. Never install or remove anything on a developer workstation.
if ($env:GITHUB_ACTIONS -eq 'true' -and $env:RUNNER_ENVIRONMENT -eq 'github-hosted') {
  function Test-DeskFixture([string]$Stage) {
    node windows-fixture.cjs $Stage
    if ($LASTEXITCODE -ne 0) { throw "Profile verification failed: $Stage" }
  }
  function Invoke-DeskSetup {
    $proc = Start-Process -FilePath $setup[0].FullName -ArgumentList "/S /D=$dest" -PassThru
    if (!$proc.WaitForExit(120000) -or $proc.ExitCode -ne 0) { throw 'Reinstallation failed' }
    if ((Get-FileHash -LiteralPath $installed).Hash -ne (Get-FileHash -LiteralPath $exe.FullName).Hash) { throw 'Installed file changed' }
    $desktops = @('DesktopDirectory','CommonDesktopDirectory') | ForEach-Object { [Environment]::GetFolderPath($_) } | Where-Object { $_ -and (Test-Path -LiteralPath $_) } | Sort-Object -Unique
    $links = @(foreach ($folder in $desktops) { Get-ChildItem -LiteralPath $folder -Filter '*.lnk' -Force })
    $ws = New-Object -ComObject WScript.Shell
    # WScript.Shell may return an empty target for Unicode link names on English Windows.
    $probe = Join-Path $env:RUNNER_TEMP ([guid]::NewGuid().ToString('N') + '.lnk')
    try {
      $entry = @(foreach ($link in $links) {
        Copy-Item -LiteralPath $link.FullName -Destination $probe -Force
        $target = $ws.CreateShortcut($probe).TargetPath
        if ($target -eq $installed) { $link }
        elseif ($link.Name -like '*佳慧*') { throw "Unexpected shortcut target $target for $($link.Name)" }
      })
    } finally {
      Remove-Item -LiteralPath $probe -Force -ErrorAction SilentlyContinue
    }
    if ($entry.Count -ne 1) { throw "Expected one desktop shortcut to $installed, found $($entry.Count)" }
    Write-Output 'PASS one desktop shortcut to the installed app'
    Test-DeskFixture verify
  }
  Test-DeskFixture seed
  Invoke-DeskSetup
  $remove = @(Get-ChildItem -LiteralPath $dest -Filter 'Uninstall*.exe')
  if ($remove.Count -ne 1) { throw 'Expected the installed uninstaller' }
  $proc = Start-Process -FilePath $remove[0].FullName -ArgumentList '/S' -PassThru
  if (!$proc.WaitForExit(120000) -or $proc.ExitCode -ne 0) { throw 'Uninstaller failed' }
  for ($i = 0; $i -lt 60 -and (Test-Path -LiteralPath $installed); $i++) { Start-Sleep -Seconds 1 }
  if (Test-Path -LiteralPath $installed) { throw 'Application still installed' }
  Test-DeskFixture verify
  Invoke-DeskSetup
  Write-Output 'PASS installer repair, shortcut count, previous-version data upgrade, uninstall retention, reinstall'
}
