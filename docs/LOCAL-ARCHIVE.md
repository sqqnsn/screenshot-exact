# The Eye on Docker Desktop

Use PowerShell 7.4 or later from the project root. These commands are for the existing local Windows archive. Keep Docker Desktop on its local Linux engine. Check that both Supabase URL overrides in the ignored `.env.local` point to `http://127.0.0.1:54321`. Keep local keys out of version control, chat, logs and the public folder.

## Everyday use

~~~powershell
.\scripts\local-supabase.ps1 -Action Check
.\scripts\local-supabase.ps1 -Action Start
bun run dev --port 5173 --strictPort
~~~

Use **Check** when the stack is already running. Use **Start** when the existing containers are stopped. Start the app only once. Open [the local sign-in page](http://127.0.0.1:5173/auth). To stop the database services after finishing work, use `.\scripts\local-supabase.ps1 -Action Stop`. The Vite development and preview hosts default to IPv4 loopback. Leave off any host override. Files in `public/` are public.

[The local helper](../scripts/local-supabase.ps1) selects the project in `supabase/config.toml`, checks named volumes and reuses the containers with explicit host bindings. The API, Postgres, Studio, test mail and analytics ports are 54321, 54322, 54323, 54324 and 54327. Vector log shipping was excluded because it repeatedly restarted on this machine.

**Keep the containers.** A plain CLI stop/start can recreate containers, select a different local project from the app environment or publish on every interface. Avoid resetting, pruning or replacing the stack. The helper refuses to provision missing containers. If rebuilding becomes necessary, identify the original database and storage volumes first. Use explicit `127.0.0.1:host-port:container-port` mappings for each published port. Check both `docker port` and Windows listeners before signing in. The bridge default alone did not take effect on this Docker Desktop installation. See [Docker port publishing](https://docs.docker.com/engine/network/port-publishing/) and the [Supabase local CLI lifecycle](https://supabase.com/docs/reference/cli/supabase-stop).

## Make and check a backup

1. Finish or pause imports, wait for the current step to end and leave the app idle. Keep Docker Desktop running.
2. Run `.\scripts\local-supabase.ps1 -Action Backup`. It records archive counts and a six-table fingerprint, checks the private bucket and compares all stored image checksums against the asset rows. It makes a PostgreSQL custom-format dump, briefly stops this project's containers, archives the database and storage volumes with ownership and extended attributes, then restarts them and rechecks the archive.
3. Use the UTC folder name printed by the command in `.\scripts\local-supabase.ps1 -Action VerifyBackup -Snapshot YYYYMMDDTHHMMSSZ`. A successful check validates file hashes and the dump inventory, boots a temporary copy of Postgres from the database archive without networking and compares the restored data and file checksums. This requires the matching cached Postgres image and sufficient Docker RAM for both extracted archives. The running database and storage volumes are never mounted in the recovery test.
4. Keep the whole timestamped folder under `%LOCALAPPDATA%\TheEye\Backups\<project>\`. Each snapshot is restricted to the Windows user. It contains private images, account data and research. It is on the same disk and has no separate backup encryption. Use a protected, encrypted second location for disaster recovery. App environment files, service tokens, other projects and the Vite process are outside the backup.

## Recover after damage

- Stop new writes. Preserve the damaged volumes and the last known good snapshot. If the live database cannot pass Check, keep it offline and run **VerifyBackup** independently against the chosen timestamp.
- For a recovery you intend to keep, use two **new empty** Docker volumes in an isolated recovery environment. Extract `supabase_db_<project>.tar.gz` into the database volume and `supabase_storage_<project>.tar.gz` into the storage volume as root using GNU tar with `--numeric-owner --xattrs -xzf`. Mount the snapshot read-only. The manifest names the matching Postgres and GNU tar images. The logical dump is a separate fallback for database recovery. It contains no image bytes.
- Attach the recovered volumes to compatible local services at `/var/lib/postgresql/data` and `/mnt` respectively. Use the same database version and storage backend, separate loopback ports and the original local authentication settings. Recheck the six-table fingerprint, all asset hashes, bucket privacy, sign-in and an owner-only preview against the restored copy. Test with a second account before switching the app over. Keep the previous volumes for rollback. Promoting a recovered stack is a separate, deliberate operation.

## Repeat the import checks

~~~powershell
.\scripts\local-supabase.ps1 -Action TestImports
.\scripts\local-supabase.ps1 -Action TestImports -PracticeSites
~~~

The second command includes the first and contacts two public demo catalogs. Run one at a time while the archive is idle. Use Bun, Node 24, the installed dependencies and the Supabase CLI on PATH or supply `-Cli` with the executable path. The script can also find the existing Windows Bun cache of CLI 3.8.0.

[The check](../scripts/check-local-imports.mjs) accepts only the loopback project and passes local settings in memory. It creates two random temporary accounts. It uses normal signed-in clients for the import, access and persistence checks. The local admin client handles fixture setup and teardown only. It pauses immediately after the first database insert, resumes in a fresh Node process, verifies evidence and explicit blanks, searches and exports two selected photos, replays the same source, and checks manual corrections and stale edits. A two-page synthetic collection checks model and credit evidence, one of two extra photo links, a dismissal and reapproval, and rejection of changed or cross-account decisions. The optional practice pass checks Books to Scrape and Web Scraper, including private image download, signing, replay and denial for a different owner. It also approves a second link-only book cover via the review flow and checks the stored bytes. It cleans up the temporary users and fixture data and compares the live archive fingerprint and image bytes to the starting state.

For the optional signed-in browser check, start the local app on `http://127.0.0.1:5173`. Install the pinned dependency from `services/vogue-browser` with `bun install --no-save --ignore-scripts` and use the [Chromium setup](../services/vogue-browser/README.md#checks). Run this command from the repository root.

~~~powershell
.\scripts\local-supabase.ps1 -Action TestImports -PracticeSites -BrowserReview
~~~

The browser uses an empty profile and a disposable account. It signs in, opens the sample collection, scans, saves one previously linked practice image, then reloads at 390 pixels wide and scans again. The file must disappear from the suggestions. The archive checks also verify the stored bytes and access restrictions. The other two commands work without Playwright. No variant runs a live fashion gallery or a paid browser service. If a process stops before cleanup, inspect its temporary users and fixture files before retrying. Never clear an entire table or bucket.
