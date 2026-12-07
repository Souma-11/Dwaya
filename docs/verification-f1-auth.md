# F1 Auth verification report

Date: 2026-11-29  
Branch: `feat/F1-auth`  
Environment: Windows PowerShell 5.1, Node.js/npm, curl, PostgreSQL 19 on `127.0.0.1:5432`

Secrets and local credentials are redacted below. Replace `<local-postgres-password>` with the password used on the machine; the generated JWT secret was stored only in the ignored `.env` file.

## 1. Branch retrieval

The workspace initially contained only `docs/` and `README.md` on `main`. The remote branches were fetched, then the auth feature branch was checked out as a tracking branch.

Commands:

```powershell
git status --short --branch
git remote -v
git fetch --all --prune
git branch -a
git checkout -b feat/F1-auth --track origin/feat/F1-auth
git pull --ff-only
```

Results:

- Fetch added `origin/dev` and `origin/feat/F1-auth`.
- Checkout succeeded: `branch 'feat/F1-auth' set up to track 'origin/feat/F1-auth'.`
- Pull result: `Already up to date.`
- Final branch state: `## feat/F1-auth...origin/feat/F1-auth`.

The branch added `src/`, `package.json`, `package-lock.json`, `tsconfig.json`, and an expanded `README.md`.

## 2. Dependency and database preparation

Checks showed `node`, `npm`, and `curl` available; `psql` was not on `PATH`. PostgreSQL service `postgresql-x64-19` was running, with binaries in `C:\Program Files\PostgreSQL\19\bin`.

Commands:

```powershell
Get-Command node,npm,psql,pg_isready,createdb,curl -ErrorAction SilentlyContinue
Get-Service | Where-Object { $_.Name -match 'postgres' -or $_.DisplayName -match 'postgres' }
Get-ChildItem 'C:\Program Files\PostgreSQL\19\bin' -Filter '*.exe'
npm install
```

Results:

- `node.exe`, `npm.ps1`, and `curl` were available.
- `postgresql-x64-19` was `Running`.
- `psql.exe`, `createdb.exe`, and `pg_isready.exe` were found.
- `npm install` reported `added 161 packages`, `audited 162 packages`, and `found 0 vulnerabilities`.

Connectivity was checked with the full PostgreSQL binary path:

```powershell
$env:PGPASSWORD='<local-postgres-password>'
$psql='C:\Program Files\PostgreSQL\19\bin\psql.exe'
& 'C:\Program Files\PostgreSQL\19\bin\pg_isready.exe'
& $psql -h 127.0.0.1 -U postgres -d postgres -Atqc 'SELECT current_user'
```

Results:

- `pg_isready`: `:5432 - accepting connections`
- `SELECT current_user`: `postgres`

A gitignored `.env` was created with a local connection string and a generated 64-character development JWT secret:

```dotenv
DATABASE_URL=postgresql://postgres:<local-postgres-password>@127.0.0.1:5432/dwaya
JWT_SECRET=<generated-dev-secret>
```

The `.env` file is excluded by `.gitignore`, so no local credentials or tokens were committed.

## 3. Schema and seed verification

The `dwaya` database was created only if absent, then `src/db/schema.sql` was applied explicitly with `ON_ERROR_STOP=1`, followed by the project seed script.

Commands:

```powershell
$env:PGPASSWORD='<local-postgres-password>'
$psql='C:\Program Files\PostgreSQL\19\bin\psql.exe'
$createdb='C:\Program Files\PostgreSQL\19\bin\createdb.exe'
$dbUrl='postgresql://postgres:<local-postgres-password>@127.0.0.1:5432/dwaya'

$exists = & $psql -h 127.0.0.1 -U postgres -d postgres -Atqc "SELECT 1 FROM pg_database WHERE datname='dwaya'"
if ($exists -ne '1') { & $createdb -h 127.0.0.1 -U postgres dwaya }

& $psql $dbUrl -v ON_ERROR_STOP=1 -f src/db/schema.sql
npm run seed
```

Results:

- `psql` output: `DO` x4, `CREATE TABLE` x7, `CREATE INDEX` x3.
- `npm run seed` output: `Database schema and Dwaya demo data seeded successfully.`
- No SQL errors were reported.

## 4. Build and dev-server startup

Typechecking was run with the build script because `package.json` defines no separate lint script:

```powershell
npm run build
```

Initial result: `tsc` completed successfully.

Starting the API through `npm run dev` initially failed:

```text
TSError: Unable to compile TypeScript:
src/controllers/authController.ts(149,33): error TS2339: Property 'user' does not exist on type 'Request'
src/controllers/authController.ts(156,9): error TS2339: Property 'user' does not exist on type 'Request'
```

The ambient Express declaration in `src/types/express.d.ts` was valid under `tsc`, but `ts-node` was not loading it. The fix was added to `tsconfig.json`:

```json
"ts-node": {
  "files": true
}
```

After the fix, `npm run build` still passed. No authentication controller logic was changed.

The API was then started in the background and polled through its health check:

```powershell
$logOut='C:\Users\ADMINI~1\AppData\Local\Temp\opencode\dwaya-api.out.log'
$logErr='C:\Users\ADMINI~1\AppData\Local\Temp\opencode\dwaya-api.err.log'
$proc = Start-Process -FilePath 'npm.cmd' -ArgumentList 'run','dev' `
  -WorkingDirectory 'C:\Users\Administrateur\Documents\Dwaya' `
  -WindowStyle Hidden -RedirectStandardOutput $logOut `
  -RedirectStandardError $logErr -PassThru

for ($i=0; $i -lt 60; $i++) {
  Start-Sleep -Milliseconds 500
  try {
    $health = Invoke-RestMethod -Uri 'http://127.0.0.1:3000/health' -TimeoutSec 2
    if ($health.status -eq 'ok') { break }
  } catch {}
}
```

Results:

- `API READY PID=42100 HEALTH=ok`
- Server log: `Dwaya API listening on port 3000`

## 5. curl endpoint verification

A first attempt passed inline JSON through PowerShell `--data`; PowerShell stripped the JSON quotes, so the server received `{email:...,nom:...}` and responded with `500`. The request bodies were then written to files and sent with `curl.exe --data-binary @file`, which preserved valid JSON.

Request body files used:

```json
{"nom":"Verify User","email":"verify-20261129143000@example.com","password":"Password123!","role":"PATIENT","consentement_rgpd":true}
```

```json
{"email":"verify-20261129143000@example.com","password":"Password123!"}
```

```json
{"fcm_token":"verify-fcm-20261129143000"}
```

Commands:

```powershell
$base='http://127.0.0.1:3000/api/auth'
$tmp='C:\Users\ADMINI~1\AppData\Local\Temp\opencode'
$email='verify-20261129143000@example.com'

curl.exe -sS -o "$tmp\register-response.json" -w '%{http_code}' `
  -X POST "$base/register" -H 'Content-Type: application/json' `
  --data-binary "@$tmp\register-body.json"

curl.exe -sS -o "$tmp\login-response.json" -w '%{http_code}' `
  -X POST "$base/login" -H 'Content-Type: application/json' `
  --data-binary "@$tmp\login-body.json"

$token = ((Get-Content "$tmp\login-response.json" -Raw) | ConvertFrom-Json).token

curl.exe -sS -o "$tmp\fcm-response.txt" -w '%{http_code}' `
  -X PUT "$base/fcm-token" -H 'Content-Type: application/json' `
  -H "Authorization: Bearer $token" --data-binary "@$tmp\fcm-body.json"

curl.exe -sS -o "$tmp\logout-response.txt" -w '%{http_code}' `
  -X POST "$base/logout" -H "Authorization: Bearer $token"
```

Database side effects were checked after the protected calls:

```powershell
$env:PGPASSWORD='<local-postgres-password>'
$psql='C:\Program Files\PostgreSQL\19\bin\psql.exe'
$dbUrl='postgresql://postgres:<local-postgres-password>@127.0.0.1:5432/dwaya'

& $psql $dbUrl -Atqc "SELECT fcm_token FROM utilisateurs WHERE email = lower('$email')"
& $psql $dbUrl -Atqc "SELECT CASE WHEN fcm_token IS NULL THEN 'NULL' ELSE fcm_token END FROM utilisateurs WHERE email = lower('$email')"
```

### Results

| Endpoint | Expected | Actual | Notes |
| --- | --- | --- | --- |
| `POST /api/auth/register` | `201` | `201` | Returned `{ token, user }`; user id `928e6cad-bd98-42db-845a-0dfaaa7d238b`; JWT redacted. |
| `POST /api/auth/login` | `200` | `200` | Returned `{ token, user }` for the same account; JWT redacted. |
| `PUT /api/auth/fcm-token` | `204` | `204` | Empty response body. DB query returned `verify-fcm-20261129143000`. |
| `POST /api/auth/logout` | `204` | `204` | Empty response body. DB query returned `NULL`, confirming the token was cleared. |

All four endpoints behaved as implemented in `src/routes/authRoutes.ts` and documented in `docs/contrat-api-F2-F5.md`.

## 6. Cleanup and final state

The background server was stopped with its process tree:

```powershell
taskkill /PID 42100 /T /F
npm run build
git status --short
```

Results:

- All nodemon/ts-node child processes were terminated successfully.
- `npm run build` passed after cleanup.
- The only tracked working-tree change is `tsconfig.json` (the `ts-node.files` fix). `.env` and temporary curl files are ignored or outside the repository.

## Conclusion

The local PostgreSQL schema, seed, JWT auth flow, FCM token update, and logout flow were all verified successfully. No authentication API defect was found; the only code change needed was the `ts-node` ambient type-loading configuration.
