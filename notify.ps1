param(
  [Parameter(Mandatory=$true)][string]$Title,
  [Parameter(Mandatory=$true)][string]$Message,
  [string]$Kind = 'info'
)
$ErrorActionPreference = 'Stop'
$log = Join-Path $PSScriptRoot 'notify-toast.log'
function Write-Log($m) { try { Add-Content -Path $log -Value ("[{0}] {1}" -f (Get-Date -Format o), $m) -Encoding UTF8 } catch {} }
Write-Log "CALL title=$Title kind=$Kind"
try {
  [Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType=WindowsRuntime] | Out-Null
  [Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom, ContentType=WindowsRuntime] | Out-Null
  $t = [System.Security.SecurityElement]::Escape($Title)
  $m = [System.Security.SecurityElement]::Escape($Message)
  $xml = '<toast duration="long"><visual><binding template="ToastText02"><text id="1">' + $t + '</text><text id="2">' + $m + '</text></binding></visual><audio src="ms-winsoundevent:Notification.Default"/></toast>'
  $doc = New-Object Windows.Data.Xml.Dom.XmlDocument
  $doc.LoadXml($xml)
  $toast = New-Object Windows.UI.Notifications.ToastNotification($doc)
  $appId = '{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\WindowsPowerShell\v1.0\powershell.exe'
  [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($appId).Show($toast)
  Write-Log 'TOAST_OK'
  Write-Output 'TOAST_OK'
} catch {
  Write-Log ('TOAST_ERR: ' + $_.Exception.Message)
  Write-Output ('TOAST_ERR: ' + $_.Exception.Message)
  exit 1
}
