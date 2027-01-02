#requires -Version 7.4
# Local Docker Desktop only. Supabase CLI output can include credentials.
[CmdletBinding()]
param(
    [Parameter(Mandatory)][ValidateSet('Check','Start','Stop','Backup','VerifyBackup','TestImports')][string]$Action,
    [ValidatePattern('^\d{8}T\d{6}Z$')][string]$Snapshot,
    [switch]$PracticeSites,
    [switch]$BrowserReview,
    [string]$Cli = 'supabase'
)
$ErrorActionPreference = 'Stop'
if ($BrowserReview -and ($Action -ne 'TestImports' -or !$PracticeSites)) {
    throw 'Use -BrowserReview with -Action TestImports -PracticeSites.'
}
$PSNativeCommandUseErrorActionPreference = $true
$root = Split-Path $PSScriptRoot
$project = (Select-String -LiteralPath "$root/supabase/config.toml" -Pattern '^project_id\s*=\s*"([a-z0-9_-]+)"').Matches.Groups[1].Value
if (!$project -or !$IsWindows -or $env:DOCKER_HOST -or
    (docker context inspect --format '{{.Endpoints.docker.Host}}') -ne 'npipe:////./pipe/dockerDesktopLinuxEngine') {
    throw 'Use this project with local Docker Desktop Linux containers on Windows.'
}
$db = "supabase_db_$project"
$storage = "supabase_storage_$project"
$selector = "label=com.supabase.cli.project=$project"
$base = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) "TheEye\Backups\$project"
$stateQuery = @'
select json_build_object(
 'users',(select count(*) from auth.users),
 'references',(select count(*) from public.harvester_records),
 'assets',(select count(*) from public.harvester_assets),
 'objects',(select count(*) from storage.objects where bucket_id='archive-images'),
 'private',(select not public from storage.buckets where id='archive-images'),
 'active',(select count(*) from public.harvester_jobs where status in ('pending','running') or lease_until > now()),
 'archive', (select encode(sha256(convert_to(string_agg(line,'' order by line),'UTF8')),'hex') from (
   select to_jsonb(r)::text as line from public.harvester_records r
   union all select to_jsonb(a)::text from public.harvester_assets a
   union all select to_jsonb(c)::text from public.archive_collections c
   union all select to_jsonb(l)::text from public.collection_references l
   union all select to_jsonb(s)::text from public.harvester_sources s
   union all select to_jsonb(j)::text from public.harvester_jobs j
 ) rows));
'@
if ($Action -eq 'VerifyBackup') {
    if (!$Snapshot) { throw 'Supply -Snapshot with a backup timestamp.' }
    $path = Join-Path $base $Snapshot
    $manifest = Get-Content -Raw -LiteralPath "$path\manifest.json" | ConvertFrom-Json
    if ($manifest.project -ne $project -or $manifest.pgImage -notmatch '^public\.ecr\.aws/supabase/postgres:[\w.-]+$') {
        throw 'Unexpected backup project or Postgres image.'
    }
    foreach ($file in @('postgres.dump',"$db.tar.gz","$storage.tar.gz")) {
        if ((Get-FileHash -LiteralPath "$path\$file").Hash -ne $manifest.hashes.$file) {
            throw "Failed checksum for $file"
        }
    }
    # Only disposable RAM disks are writable. No live volumes or network connections.
    $verify = @'
set -eu
pg_restore -l /backup/postgres.dump >/dev/null
tar xzf "/backup/$1.tar.gz" -C "$PGDATA"
tar xzf "/backup/$2.tar.gz" -C /media
test ! -e "$PGDATA/postmaster.pid"
su-exec postgres pg_ctl -D "$PGDATA" -l /tmp/recovery.log -o "-c config_file=/etc/postgresql/postgresql.conf -c listen_addresses='' -c shared_buffers=64MB" -w start >/dev/null
psql -U postgres -d postgres -XAt -v ON_ERROR_STOP=1 -c "$3"
psql -U postgres -d postgres -XAt -v ON_ERROR_STOP=1 -c 'select sha256 from harvester_assets order by sha256' > /tmp/expected
find /media -type f -exec sha256sum {} \; | cut -d " " -f 1 | sort > /tmp/actual
cmp /tmp/expected /tmp/actual
su-exec postgres pg_ctl -D "$PGDATA" -m fast -w stop >/dev/null
'@
    $state = docker run --rm --network none --pull never --user 0 --mount "type=bind,src=$path,dst=/backup,readonly" --tmpfs /var/lib/postgresql/data --tmpfs /media --entrypoint sh $manifest.pgImage -c ($verify.Replace("`r",'')) sh $db $storage $stateQuery | ConvertFrom-Json
    if (($state | ConvertTo-Json -Compress) -cne ($manifest.state | ConvertTo-Json -Compress)) {
        throw 'Restored archive does not match the manifest.'
    }
    Write-Host "Verified an isolated restore of $($state.references) references, $($state.assets) images and $($state.users) accounts."
    return
}
$volumes = @(docker volume ls --format '{{.Name}}')
if ($db -notin $volumes -or $storage -notin $volumes) {
    throw 'Existing database and storage volumes are required. Refusing to initialize an empty project.'
}
function Get-EyeArchiveState {
    $state = docker exec $db psql -U postgres -XAt -d postgres -v ON_ERROR_STOP=1 -c $stateQuery | ConvertFrom-Json
    if (!$state.private) { throw 'Missing private archive-images bucket.' }
    $expected = @(docker exec $db psql -U postgres -XAt -d postgres -c 'select sha256 from public.harvester_assets order by sha256')
    $actual = @(docker exec $storage sh -c 'find /mnt -type f -exec sha256sum {} \; | cut -d " " -f 1 | sort')
    if ($state.assets -ne $state.objects -or $actual.Count -ne $state.assets -or ($expected -join ',') -cne ($actual -join ',')) {
        throw 'The storage files and registered image hashes differ. Check the archive before proceeding.'
    }
    $state
}

function Test-EyeBindings {
    $published = @(docker ps --filter $selector --format '{{.Names}}' | ForEach-Object {
        $name = $_
        docker port $name | ForEach-Object { "$name $_" }
    })
    $published | Write-Host
    if (($published | Where-Object { $_ -notmatch ' -> 127\.0\.0\.1:\d+$' }) -or
        (($published -replace '^.*:','' | Sort-Object) -join ',') -ne '54321,54322,54323,54324,54327') {
        throw 'Unexpected or missing port bindings. Recheck Docker Desktop before use.'
    }
}

function Wait-EyeHealthy([string]$Name) {
    for ($i = 0; $i -lt 90; $i++) {
        if ((docker inspect --format '{{.State.Health.Status}}' $Name) -eq 'healthy') { return }
        Start-Sleep -Seconds 1
    }
    throw "Timed out waiting for $Name"
}

# Preserve the existing explicit host bindings and named volumes. The CLI's
# stop/start pair recreates containers and can silently select a different stack.
$containers = @(docker ps -a --filter $selector --format '{{.Names}}')
$services = @($containers | Where-Object { $_ -ne $db })
if ($db -notin $containers -or $storage -notin $containers -or "supabase_kong_$project" -notin $containers) {
    throw 'Original Supabase containers missing. Do not initialize a new project over the archive.'
}
function Stop-EyeStack {
    $null = docker stop --time 45 @services
    $null = docker stop --time 60 $db
}
function Start-EyeStack {
    $null = docker start $db
    Wait-EyeHealthy $db
    $null = docker start @services
    Wait-EyeHealthy $storage
    Wait-EyeHealthy "supabase_kong_$project"
    Wait-EyeHealthy "supabase_auth_$project"
}

foreach ($name in @($db,$storage)) {
    if ($name -notin @(docker inspect --format '{{range .Mounts}}{{println .Name}}{{end}}' $name)) {
        throw "Unexpected mount for $name"
    }
}
if ($Action -ne 'Stop') {
    $bindings = @(docker inspect --format '{{range .HostConfig.PortBindings}}{{range .}}{{println .HostIp .HostPort}}{{end}}{{end}}' @containers | Where-Object { $_ })
    if (($bindings | Where-Object { $_ -notmatch '^127\.0\.0\.1 \d+$' }) -or $bindings.Count -ne 5) {
        throw 'Refusing to run this archive without five explicit IPv4 loopback bindings.'
    }
}
if ($Action -eq 'Start') { Start-EyeStack }
if ($Action -ne 'Stop') { Test-EyeBindings }
$before = Get-EyeArchiveState
$before | Select-Object users,references,assets,objects,private,active | Format-List
if ($Action -in @('Check','Start')) { return }
if ($before.active) { throw 'Finish or pause all imports and wait for current steps to finish.' }
if ($Action -eq 'Stop') { Stop-EyeStack; return }
if ($Action -eq 'TestImports') {
    if ($Cli -eq 'supabase' -and !(Get-Command supabase -ErrorAction SilentlyContinue)) {
        $Cli = "$HOME\.bun\install\cache\@supabase\cli-windows-x64@3.8.0@@@1\bin\supabase.exe"
    }
    $previousTelemetry = $env:SUPABASE_TELEMETRY_DISABLED
    $previousProject = $env:SUPABASE_PROJECT_ID
    Push-Location $root
    try {
        $env:SUPABASE_TELEMETRY_DISABLED = '1'
        $env:SUPABASE_PROJECT_ID = $project
        $bundle = ".local/check-imports-$([guid]::NewGuid()).mjs"
        bun build scripts/check-local-imports.mjs --target node --packages external --outfile $bundle
        $params = @{}
        & $Cli status --workdir $root -o env 2>$null | ForEach-Object {
            if ($_ -match '^(API_URL|ANON_KEY|PUBLISHABLE_KEY|SERVICE_ROLE_KEY)="?([^"]+)"?$') { $params[$matches[1]] = $matches[2] }
        }
        if ($params.Count -ne 4) { throw 'Missing local Supabase settings.' }
        $options = @(if ($PracticeSites) { '--practice-sites' } else { '--offline' })
        if ($BrowserReview) { $options += '--browser-review' }
        $params | ConvertTo-Json -Compress | node $bundle @options
    } finally {
        $env:SUPABASE_PROJECT_ID = $previousProject
        $env:SUPABASE_TELEMETRY_DISABLED = $previousTelemetry
        if ($bundle -and (Test-Path -LiteralPath $bundle)) { Remove-Item -LiteralPath $bundle }
        Pop-Location
    }
    $after = Get-EyeArchiveState
    if (($before | ConvertTo-Json -Compress) -cne ($after | ConvertTo-Json -Compress)) {
        throw 'Archive or account totals changed during testing. Check fixture cleanup.'
    }
    Write-Host 'Verified original archive fingerprint, image bytes and account count after cleanup.'
    return
}
$stamp = (Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssZ')
$path = Join-Path $base $stamp
$folder = New-Item -ItemType Directory -Path $path
$account = [System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value
$null = icacls $folder.FullName /inheritance:r /grant:r "*$($account):(OI)(CI)F"
Write-Host "Private local backup folder $path"
$pgImage = docker inspect --format '{{.Config.Image}}' $db
$tarImage = docker inspect --format '{{.Config.Image}}' "supabase_studio_$project"
$null = docker exec "supabase_studio_$project" tar --version
# PowerShell 7.4 preserves binary stdout. Keep stderr separate from archive streams.
docker exec $db pg_dump -U supabase_admin -Fc -d postgres > "$path\postgres.dump"
if ((Get-Item -LiteralPath "$path\postgres.dump").Length -lt 1024) { throw 'Incomplete database dump.' }
Write-Host 'Logical dump saved. Stopping only this local project for a consistent volume copy.'
try {
    Stop-EyeStack
    foreach ($name in @($db,$storage)) {
        $null = docker volume inspect $name
        if (docker ps --filter "volume=$name" -q) { throw "The volume $name is still in use." }
        $archive = "$path\$name.tar.gz"
        docker run --rm --network none --pull never --user 0 --mount "type=volume,src=$name,dst=/snapshot,readonly" --entrypoint tar $tarImage --xattrs --numeric-owner -C /snapshot -czf - . > $archive
        if ((Get-Item -LiteralPath $archive).Length -lt 40) { throw "Incomplete backup for $name." }
    }
    $hashes = [ordered]@{}
    Get-ChildItem -LiteralPath $path -File | ForEach-Object { $hashes[$_.Name] = (Get-FileHash -LiteralPath $_.FullName).Hash }
    @{ project=$project; pgImage=$pgImage; tarImage=$tarImage; state=$before; hashes=$hashes } |
        ConvertTo-Json -Depth 4 | Set-Content -LiteralPath "$path\manifest.json" -Encoding utf8NoBOM
} finally {
    Start-EyeStack
    Test-EyeBindings
}
$after = Get-EyeArchiveState
if (($before | ConvertTo-Json -Compress) -cne ($after | ConvertTo-Json -Compress)) {
    throw 'Archive changed across restart. Inspect the backup before making further changes.'
}
Write-Host 'Verified archive rows, object counts and every image checksum after restart.'
