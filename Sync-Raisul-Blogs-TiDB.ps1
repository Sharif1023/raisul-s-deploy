# Synchronize ONLY the 5 published client articles from localhost to production TiDB.
# Default mode is read-only preview. -Apply requires a second typed confirmation.
# -UsePack uses the five original client articles instead of the live localhost version.
param(
  [string]$ProjectPath=(Get-Location).Path,
  [switch]$Apply,
  [switch]$UsePack,
  [string]$ExpectedHost='gateway01.ap-southeast-1.prod.aws.tidbcloud.com',
  [string]$ExpectedDatabase='raisul_marketing_lab_clean',
  [string]$ExpectedOrigin='https://raisul-marketing-lab.vercel.app'
)
$ErrorActionPreference='Stop'
$ProjectPath=(Resolve-Path -LiteralPath $ProjectPath).Path
if(-not (Test-Path -LiteralPath (Join-Path $ProjectPath 'scripts/sync-five-blogs-tidb.ts'))){
  throw 'Install Raisul blog production sync patch first. No database access attempted.'
}
if(-not (Test-Path -LiteralPath (Join-Path $ProjectPath 'node_modules/tsx/package.json'))){
  throw 'Project dependencies not installed. Run npm.cmd ci first.'
}
$keys=@('DB_HOST','DB_PORT','DB_NAME','DB_USER','DB_PASSWORD','DB_DIALECT','DB_SSL','SITE_ORIGIN','INTERNAL_API_URL','VERCEL','VERCEL_ENV')
$saved=@{}
foreach($key in $keys){$saved[$key]=[Environment]::GetEnvironmentVariable($key,'Process')}
Push-Location -LiteralPath $ProjectPath
try{
  # Prevent inherited production environment variables from polluting local export.
  foreach($key in $keys){[Environment]::SetEnvironmentVariable($key,$null,'Process')}
  if($UsePack){
    $sourceFile=Join-Path $ProjectPath 'scripts/client-blog-pack-2027.json'
    Write-Host 'Source: original five client-approved articles.' -ForegroundColor Cyan
  }else{
    if(-not (Test-Path -LiteralPath '.env')){
      throw 'Local .env missing. Restore LOCAL MySQL .env, or explicitly use -UsePack.'
    }
    $filename='client-blogs-export-'+(Get-Date -Format 'yyyyMMdd-HHmmss-fff')+'.json'
    $sourceFile=Join-Path $ProjectPath ('.raisul-backups/'+$filename)
    Write-Host 'Exporting exactly five currently published articles from LOCAL MySQL...' -ForegroundColor Cyan
    & node.exe --env-file-if-exists=.env --import tsx scripts/export-five-blogs-local.ts "--output=.raisul-backups/$filename"
    if($LASTEXITCODE -ne 0){throw 'Local export was stopped. No production writes. Use -UsePack only if you want the original article pack.'}
  }
  $port=Read-Host 'Production TiDB port (Enter for 4000)'
  if(-not $port){$port='4000'}
  if($port -notmatch '^\d{1,5}$' -or [int]$port -lt 1 -or [int]$port -gt 65535){throw 'Invalid TiDB port.'}
  $dbUser=Read-Host 'Production TiDB DB_USER'
  if(-not $dbUser){throw 'DB_USER is required.'}
  $secret=Read-Host 'Production TiDB DB_PASSWORD (hidden)' -AsSecureString
  $env:DB_HOST=$ExpectedHost
  $env:DB_PORT=$port
  $env:DB_NAME=$ExpectedDatabase
  $env:DB_USER=$dbUser
  $env:DB_PASSWORD=[System.Net.NetworkCredential]::new('',$secret).Password
  $env:DB_DIALECT='tidb'
  $env:DB_SSL='true'
  $env:SITE_ORIGIN=$ExpectedOrigin
  $env:INTERNAL_API_URL=$null
  $argsForSync=@(
    '--import','tsx','scripts/sync-five-blogs-tidb.ts',
    "--source=$sourceFile",
    "--expected-host=$ExpectedHost", "--expected-db=$ExpectedDatabase",
    "--expected-origin=$ExpectedOrigin"
  )
  Write-Host ''
  Write-Host 'Read-only production TiDB preview:' -ForegroundColor Cyan
  & node.exe @argsForSync '--check'
  if($LASTEXITCODE -ne 0){throw 'Production preflight failed. No production records changed.'}
  if(-not $Apply){
    Write-Host ''
    Write-Host 'READ-ONLY CHECK PASSED. No production data was modified.' -ForegroundColor Green
    Write-Host 'To publish the five articles to live TiDB, rerun this command with -Apply.'
  }else{
    Write-Host ''
    Write-Warning 'This will REPLACE ALL EXISTING BLOG POSTS in production draft and published CMS with these five client posts.'
    Write-Host 'All other website sections, GSC settings and user data remain unchanged.'
    $approval=Read-Host 'Type REPLACE_PRODUCTION_BLOGS_WITH_5 to back up and apply'
    if($approval -cne 'REPLACE_PRODUCTION_BLOGS_WITH_5'){
      Write-Host 'Cancelled. No production records were changed.'
    }else{
      & node.exe @argsForSync '--apply' '--confirm=REPLACE_PRODUCTION_BLOGS_WITH_5'
      if($LASTEXITCODE -ne 0){throw 'Blog import failed. Check the details above; do not rerun without inspection.'}
      Write-Host 'Production blog update routine completed.' -ForegroundColor Green
    }
  }
}finally{
  Pop-Location
  foreach($key in $keys){[Environment]::SetEnvironmentVariable($key,$saved[$key],'Process')}
  $secret=$null
}
