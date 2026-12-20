param([string]$EnvFile)
$previousEnvFile = $env:HERDR_ENV_FILE
$secret = Read-Host 'MariaDB administrator password (input hidden)' -AsSecureString
$pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
try {
    $env:MARIADB_ADMIN_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
    if ($EnvFile) { $env:HERDR_ENV_FILE = [IO.Path]::GetFullPath($EnvFile) }
    & node (Join-Path $PSScriptRoot 'init-mariadb.mjs')
    if ($LASTEXITCODE -ne 0) { throw "MariaDB setup failed (exit $LASTEXITCODE)" }
} finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
    Remove-Item Env:MARIADB_ADMIN_PASSWORD -ErrorAction SilentlyContinue
    if ($null -eq $previousEnvFile) {
        Remove-Item Env:HERDR_ENV_FILE -ErrorAction SilentlyContinue
    } else { $env:HERDR_ENV_FILE = $previousEnvFile }
}
