param(
    [Parameter(Mandatory = $true)]
    [ValidateSet('Start', 'Stop')]
    [string]$Action
)

$ErrorActionPreference = 'Stop'
$mysqlDirectory = Join-Path (Split-Path -Parent $PSScriptRoot) '.local/mysql'
$serverPath = Join-Path $mysqlDirectory 'server/bin/mysqld.exe'
$adminPath = Join-Path $mysqlDirectory 'server/bin/mysqladmin.exe'
$serverConfig = Join-Path $mysqlDirectory 'my.ini'
$adminConfig = Join-Path $mysqlDirectory 'admin.ini'
$pidFile = Join-Path $mysqlDirectory 'mysqld.pid'

foreach ($path in $serverPath, $adminPath, $serverConfig, $adminConfig) {
    if (!(Test-Path -LiteralPath $path -PathType Leaf)) {
        throw 'The local MySQL installation is incomplete. See backend/README.md.'
    }
}

function Get-LocalMySqlProcess {
    $mysqlPid = (Get-Content -LiteralPath $pidFile -Raw -ErrorAction SilentlyContinue) -as [int]
    if (!$mysqlPid) { return }

    $process = Get-Process -Id $mysqlPid -ErrorAction SilentlyContinue
    if ($process -and $process.Path -eq $serverPath) {
        return $process
    }
}

$runningServer = Get-LocalMySqlProcess
if ($Action -eq 'Stop') {
    if (!$runningServer) {
        Write-Output 'Local MySQL is already stopped.'
        return
    }

    & $adminPath "--defaults-file=$adminConfig" --no-login-paths shutdown
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    if (!$runningServer.WaitForExit(15000)) {
        throw 'MySQL is still shutting down. See .local/mysql/error.log.'
    }
    Write-Output 'Local MySQL stopped.'
    return
}

if ($runningServer) {
    Write-Output 'Local MySQL is already running.'
    return
}

$server = Start-Process -FilePath $serverPath -ArgumentList "--defaults-file=`"$serverConfig`"" `
    -WorkingDirectory $mysqlDirectory -WindowStyle Hidden -PassThru

for ($attempt = 0; $attempt -lt 40; $attempt++) {
    if ($server.HasExited) { throw 'MySQL exited during startup. See .local/mysql/error.log.' }
    if (Get-LocalMySqlProcess) {
        Write-Output 'Local MySQL started.'
        return
    }
    Start-Sleep -Milliseconds 250
}

throw 'MySQL has not finished starting. See .local/mysql/error.log.'
