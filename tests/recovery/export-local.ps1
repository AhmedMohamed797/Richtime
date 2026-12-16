# Run explicitly from the repository root with PowerShell 7. No export jobs,
# application writes, provider access, plaintext on disk or console row output.
# Current schema only. Stop and review when the component inventory changes.
$ErrorActionPreference='Stop'
$timer=[Diagnostics.Stopwatch]::StartNew()
$utc=[DateTime]::UtcNow.ToString('yyyyMMddTHHmmssZ')
$raw = @'
import { BaseConvexClient } from "convex/browser";
import { convexToJson } from "convex/values";
import { readFileSync } from "node:fs";
const c = JSON.parse(readFileSync(".convex/local/default/config.json"));
const origin = "http://127.0.0.1:3210";
if (
  c.ports.cloud !== 3210 ||
  c.deploymentName !== "local-rich_time-richtime" ||
  (await (
    await fetch(origin + "/instance_name", { redirect: "error" })
  ).text()) !== c.deploymentName
)
  throw Error();
const subs = new Map();
const cl = new BaseConvexClient(
  origin,
  (keys) => {
    for (const key of keys) subs.get(key)?.();
  },
  { logger: false, unsavedChangesWarning: false },
);
cl.setAdminAuth(c.adminKey);
async function read(componentPath, table) {
  let cursor = null,
    rows = [];
  for (let i = 0; i < 1000; i++) {
    const page = await new Promise((ok, fail) => {
      const sub = cl.subscribe(
        table ? "_system/cli/tableData" : "_system/cli/tables",
        {
          ...(table ? { table, order: "asc" } : {}),
          paginationOpts: { numItems: 64, cursor },
        },
        { componentPath },
      );
      const timer = setTimeout(() => fail(Error()), 8000);
      subs.set(sub.queryToken, () => {
        try {
          ok(cl.localQueryResultByToken(sub.queryToken));
        } catch {
          fail(Error());
        } finally {
          clearTimeout(timer);
          subs.delete(sub.queryToken);
          sub.unsubscribe();
        }
      });
    });
    rows.push(...page.page);
    if (page.isDone) return rows;
    cursor = page.continueCursor;
  }
  throw Error();
}
async function capture() {
  const tables = {};
  for (const path of ["", "auth", "authGoogle"]) {
    const names = (await read(path)).map((x) => x.name).sort();
    if (names.length !== { "": 12, auth: 4, authGoogle: 3 }[path])
      throw Error();
    for (const name of names) {
      if (!/^\w+$/.test(name)) throw Error();
      const docs = await read(path, name);
      tables[
        (path ? "_components/" + path + "/" : "") + name + "/documents.jsonl"
      ] = docs.map((x) => JSON.stringify(convexToJson(x))).join("\n");
    }
  }
  if (
    (await read("", "_storage")).length ||
    (await read("", "_scheduled_functions")).some((x) =>
      ["pending", "inProgress"].includes(x.state?.kind),
    )
  )
    throw Error();
  return JSON.stringify(tables);
}
try {
  const a = await capture();
  if (a !== (await capture())) throw Error();
  process.stdout.write(Buffer.from(a).toString("base64"));
} catch {
  process.exitCode = 1;
} finally {
  await cl.close();
}
'@ | node --input-type=module 2>$null
if ($raw -isnot [string]) { throw 'Unexpected reader output' }
if($LASTEXITCODE -ne 0 -or !$raw){throw 'read failed'}
. "$PSScriptRoot/archive.ps1"
$archive=New-LogicalArchive $raw
$data=$archive.bytes
$rows=$archive.rows
$hash=[Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($data))
$root=Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) "RichtimeRecovery/$utc"
if(Test-Path -LiteralPath $root){throw 'collision'}
$dir=New-Item -ItemType Directory -Path $root
$acl=[Security.AccessControl.DirectorySecurity]::new()
$acl.SetAccessRuleProtection($true,$false)
$acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new([Security.Principal.WindowsIdentity]::GetCurrent().User,'FullControl','ContainerInherit,ObjectInherit','None','Allow'))
Set-Acl -LiteralPath $dir.FullName -AclObject $acl
foreach($name in 'A','B'){
    $key=[Security.Cryptography.RandomNumberGenerator]::GetBytes(32)
    $nonce=[Security.Cryptography.RandomNumberGenerator]::GetBytes(12)
    $tag=[byte[]]::new(16)
    $cipher=[byte[]]::new($data.Length)
    $aes=[Security.Cryptography.AesGcm]::new($key,16)
    $aes.Encrypt($nonce,$data,$cipher,$tag)
    $aes.Dispose()
    $base=Join-Path $root $name
    [IO.File]::WriteAllBytes("$base.gcm",[byte[]]($nonce+$tag+$cipher))
    [IO.File]::WriteAllBytes("$base.dpapi",[Security.Cryptography.ProtectedData]::Protect($key,$null,'CurrentUser'))
    $key2=[Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes("$base.dpapi"),$null,'CurrentUser')
    $blob=[IO.File]::ReadAllBytes("$base.gcm")
    $plain=[byte[]]::new($data.Length)
    $aes=[Security.Cryptography.AesGcm]::new($key2,16)
    $aes.Decrypt([byte[]]$blob[0..11],[byte[]]$blob[28..($blob.Length-1)],[byte[]]$blob[12..27],$plain)
    $aes.Dispose()
    if([Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($plain)) -cne $hash){throw 'integrity'}
}
[IO.File]::WriteAllText((Join-Path $root 'SHA256.txt'),$hash)
"cut=$utc tables=$($archive.count) rows=$rows ZIP=$($data.Length) encrypted=$($blob.Length) copies=2 verified ms=$($timer.ElapsedMilliseconds)"
