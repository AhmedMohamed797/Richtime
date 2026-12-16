# Same in-memory JSONL packer for both read-only capture and synthetic import.
function New-LogicalArchive([string]$raw) {
    $tables=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($raw))|ConvertFrom-Json -AsHashtable
    $ms=[IO.MemoryStream]::new()
    $zip=[IO.Compression.ZipArchive]::new($ms,'Create',$true)
    $rows=0
    foreach($item in $tables.GetEnumerator()){
        $entry=$zip.CreateEntry($item.Key)
        $stream=$entry.Open()
        if($item.Value){$rows+=($item.Value -split "`n").Count;$stream.Write([Text.Encoding]::UTF8.GetBytes($item.Value+"`n"))}
        $stream.Dispose()
    }
    $zip.Dispose()
    $data=$ms.ToArray()
    $zip=[IO.Compression.ZipArchive]::new([IO.MemoryStream]::new($data),'Read')
    if($zip.Entries.Count -ne 19){throw 'table count'}
    foreach($e in $zip.Entries){$r=[IO.StreamReader]::new($e.Open());if($r.ReadToEnd().TrimEnd() -cne $tables[$e.FullName]){throw 'ZIP mismatch'};$r.Dispose()}
    $zip.Dispose()
    return @{bytes=$data; rows=$rows; count=$tables.Count}
}
