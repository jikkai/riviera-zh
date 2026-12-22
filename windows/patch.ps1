# Rendered into each Windows launcher at build time. The launcher supplies
# $install, $version, $original, $legacy, $build, $size, $slots, $folder, $fontHashes, $dataHash.
$ErrorActionPreference = 'Stop'

function Get-RivieraHash([byte[]]$bytes) {
    $hasher = [Security.Cryptography.SHA256]::Create()
    try {
        [BitConverter]::ToString($hasher.ComputeHash($bytes)).Replace('-', '')
    } finally {
        $hasher.Dispose()
    }
}

function Write-RivieraFile($path, [byte[]]$bytes, $replace) {
    $tmp = $path + '.' + [Guid]::NewGuid().ToString('N') + '.tmp'
    try {
        [IO.File]::WriteAllBytes($tmp, $bytes)
        if ((Get-RivieraHash ([IO.File]::ReadAllBytes($tmp))) -ne (Get-RivieraHash $bytes)) {
            throw '写入文件不完整。'
        }
        if ($replace) {
            if (Get-Process -Name Riviera -ErrorAction SilentlyContinue) {
                throw '请先关闭游戏。'
            }
            if ((Get-RivieraHash ([IO.File]::ReadAllBytes($path))) -ne $current) {
                throw '文件已变化，请重试。'
            }
            [IO.File]::Replace($tmp, $path, [System.Management.Automation.Language.NullString]::Value)
        } else {
            [IO.File]::Move($tmp, $path)
        }
    } finally {
        if ([IO.File]::Exists($tmp)) { [IO.File]::Delete($tmp) }
    }
}

# Swap bounded text slots and the graphics library name. The records hold the
# user's own original bytes for local recovery, never a copy of the program.
function Switch-RivieraText([byte[]]$image, [byte[]]$records, $total=$slots) {
    $p = 0
    $end = 0
    $scratch = [byte[]]::new(65535)
    for ($i=0; $i -lt $total; $i++) {
        $start = [BitConverter]::ToInt32($records, $p)
        $n = [int][BitConverter]::ToUInt16($records, ($p+4))
        $p += 6
        if ($start -le $end -or !$n -or $n -ge $size-$start -or $p+$n -gt $records.Length) {
            throw '文本位置异常。'
        }
        $end = $start+$n
        # First map label follows a numeric field in Build 15612042.
        $pre = $image[$start-1]
        if (($pre -and !($start -eq 0x2a8e48 -and $pre -eq 0xc2)) -or $image[$end]) { throw '文本边界异常。' }
        [Buffer]::BlockCopy($image, $start, $scratch, 0, $n)
        [Buffer]::BlockCopy($records, $p, $image, $start, $n)
        [Buffer]::BlockCopy($scratch, 0, $records, $p, $n)
        $p += $n
    }
    if ($p -ne $records.Length) { throw '文本数量异常。' }
}

$homeDir = $env:RIVIERA_PACKAGE
$argPath = $env:RIVIERA_GAME
if ($argPath) {
    if ([IO.Directory]::Exists($argPath)) { $argPath = Join-Path $argPath 'Riviera.exe' }
    $exe = [IO.Path]::GetFullPath($argPath)
} else {
    $where = @($homeDir, (Join-Path $homeDir '..'))
    $steam = (Get-ItemProperty 'HKCU:\Software\Valve\Steam' -ErrorAction SilentlyContinue).SteamPath
    if ($steam) { $where += (Join-Path $steam 'steamapps\common\Riviera') }
    foreach ($dir in $where) {
        $exe = [IO.Path]::GetFullPath((Join-Path $dir 'Riviera.exe'))
        if ([IO.File]::Exists($exe)) { break }
    }
}
if (![IO.File]::Exists($exe) -or [IO.Path]::GetFileName($exe) -ne 'Riviera.exe') {
    throw '未找到游戏。请把 Riviera.exe 拖到本工具上。'
}
if (Get-Process -Name Riviera -ErrorAction SilentlyContinue) { throw '请先退出游戏。' }
Write-Host 'Riviera 中文补丁' $version $exe
$bak = $exe+'.jp-'+$build+'.bak'
$bytes = [IO.File]::ReadAllBytes($exe)
$current = Get-RivieraHash $bytes
$undo = $exe+'.zh-'+$current+'.undo'
if ($bytes.Length -ne $size) { throw '版本不匹配，请使用 Steam 日文版。' }
if (!$install -and $current -eq $original) { Write-Host '已经是日文原版。'; exit 0 }

$hasBackup = [IO.File]::Exists($bak)
if ($hasBackup -and (Get-RivieraHash ([IO.File]::ReadAllBytes($bak))) -ne $original) {
    throw '同名备份与原版不符，请先将其移至别处保管。'
}
if ($current -ne $original) {
    if ($hasBackup -and $current -in $legacy) {
        $bytes = [IO.File]::ReadAllBytes($bak)
    } elseif ([IO.File]::Exists($undo)) {
        $nSlots = $slots
        # v0.1 and v1.0 recovery files have a fixed record count, independent of later translations.
        if ($current -in $legacy) { $nSlots = 13820 }
        Switch-RivieraText $bytes ([IO.File]::ReadAllBytes($undo)) $nSlots
    } elseif ($current -in $legacy) {
        throw '缺少旧版备份。请先用旧版还原包或 Steam 恢复日文原版。'
    } else {
        throw '未知版本或缺少匹配的恢复文件。未修改游戏。'
    }
}
if ((Get-RivieraHash $bytes) -ne $original) { throw '日文原版校验失败。' }
if (!$hasBackup) { Write-RivieraFile $bak $bytes $false }
$font = Join-Path ([IO.Path]::GetDirectoryName($exe)) 'RivZhFont.dll'
$hasFont = [IO.File]::Exists($font)
$matched = $hasFont -and (Get-RivieraHash ([IO.File]::ReadAllBytes($font))) -in $fontHashes
if ($install) {
    if ($hasFont -and !$matched) { throw '存在不同语言或版本的 RivZhFont.dll。请先用原补丁还原日文，或自行保管同名文件。' }
    $patch = Join-Path $homeDir $folder
    $native = [IO.File]::ReadAllBytes((Join-Path $patch 'RivZhFont.dll'))
    if ((Get-RivieraHash $native) -notin $fontHashes) { throw '字体组件不完整，请重新解压。' }
    $data = [IO.File]::ReadAllBytes((Join-Path $patch 'zh.dat'))
    if ((Get-RivieraHash $data) -ne $dataHash) { throw '补丁不完整，请重新解压。' }
    Switch-RivieraText $bytes $data
    $target = Get-RivieraHash $bytes
    $recovery = $exe+'.zh-'+$target+'.undo'
    if (![IO.File]::Exists($recovery)) { Write-RivieraFile $recovery $data $false }
    if ((Get-RivieraHash ([IO.File]::ReadAllBytes($recovery))) -ne (Get-RivieraHash $data)) {
        throw '同名恢复文件不匹配，请先将其移至别处保管。'
    }
    if (!$hasFont) { Write-RivieraFile $font $native $false }
    if ($current -eq $target) { Write-Host '本版汉化已安装，备份已就绪。'; exit 0 }
}
try {
    Write-RivieraFile $exe $bytes $true
} catch {
    if ($install -and !$hasFont -and (Get-RivieraHash ([IO.File]::ReadAllBytes($font))) -in $fontHashes) { [IO.File]::Delete($font) }
    throw
}
if (!$install -and $matched -and (Get-RivieraHash ([IO.File]::ReadAllBytes($font))) -in $fontHashes) { [IO.File]::Delete($font) }
if ($install) { Write-Host '汉化已安装，请保持 Steam 语言为日语。' } else { Write-Host '已恢复日文原版。' }
