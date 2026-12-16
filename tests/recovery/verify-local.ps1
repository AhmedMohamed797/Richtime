# PowerShell 7.4+ on the capturing Windows profile. No extraction or database connection.
param([Parameter(Mandatory)][ValidatePattern('^[0-9]{8}T[0-9]{6}Z$')][string]$Cut)
$ErrorActionPreference = 'Stop'
$root = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) "RichtimeRecovery/$Cut"
$expected = [IO.File]::ReadAllText((Join-Path $root 'SHA256.txt'))
foreach ($name in 'A', 'B') {
    $base = Join-Path $root $name
    $key = [Security.Cryptography.ProtectedData]::Unprotect(
        [IO.File]::ReadAllBytes("$base.dpapi"), $null, 'CurrentUser')
    $blob = [IO.File]::ReadAllBytes("$base.gcm")
    $plain = [byte[]]::new($blob.Length - 28)
    $aes = [Security.Cryptography.AesGcm]::new($key, 16)
    try {
        $aes.Decrypt([byte[]]$blob[0..11], [byte[]]$blob[28..($blob.Length-1)], [byte[]]$blob[12..27], $plain)
        if ([Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($plain)) -cne $expected) {
            throw 'Digest mismatch'
        }
        $zip = [IO.Compression.ZipArchive]::new([IO.MemoryStream]::new($plain),'Read')
        try {
            $count = 0
            $seen = [Collections.Generic.HashSet[string]]::new()
            foreach ($entry in $zip.Entries) {
                if ($entry.FullName -cnotmatch '^(_components/(auth|authGoogle)/)?\w+/documents\.jsonl$' -or !$seen.Add($entry.FullName)) {
                    throw 'Invalid or repeated table'
                }
                $reader = [IO.StreamReader]::new($entry.Open())
                try {
                    while ($null -ne ($line = $reader.ReadLine())) {
                        try { $doc = ConvertFrom-Json -InputObject $line -AsHashtable } catch { throw 'Invalid row' }
                        if (!$doc._id -or !$doc.Contains('_creationTime')) { throw 'Missing document fields' }
                        $count++
                    }
                } finally { $reader.Dispose() }
            }
            if ($seen.Count -ne 19) { throw 'Incomplete inventory' }
            "Verified $name / $($seen.Count) tables / $count rows / $($plain.Length) ZIP bytes"
        } finally { $zip.Dispose() }
    } finally {
        $aes.Dispose()
        [Array]::Clear($key)
        [Array]::Clear($plain)
    }
}
