# Opens each document in Word, refreshes the contents page, saves it and makes a PDF to look at.
param([string]$Dir, [string]$Only = '*')
$w = New-Object -ComObject Word.Application; $w.Visible = $false; $w.DisplayAlerts = 0
try { Get-ChildItem "$Dir\$Only.docx" | Where-Object { $_.Name -notlike '~*' } | ForEach-Object {
  $d = $w.Documents.Open($_.FullName, $false, $false); $d.TablesOfContents | ForEach-Object { $_.Update() }; $d.Save()
  $d.ExportAsFixedFormat(($_.FullName -replace '\.docx$', '.pdf'), 17); "$($_.Name): $($d.ComputeStatistics(2)) pages"; $d.Close($false) } } finally { $w.Quit() }
