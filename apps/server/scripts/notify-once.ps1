param([Parameter(Mandatory=$true)][string]$Payload)
$ErrorActionPreference = 'Stop'
$data = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($Payload)) | ConvertFrom-Json
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$tray = New-Object System.Windows.Forms.NotifyIcon
try {
    $tray.Icon = [System.Drawing.SystemIcons]::Information
    $tray.Text = 'DAYNEX'
    $tray.Visible = $true
    $tray.BalloonTipTitle = [string]$data.title
    $tray.BalloonTipText = [string]$data.body
    $tray.BalloonTipIcon = [System.Windows.Forms.ToolTipIcon]::Info
    $tray.ShowBalloonTip(5000)
    for ($i = 0; $i -lt 60; $i++) {
        [System.Windows.Forms.Application]::DoEvents()
        Start-Sleep -Milliseconds 100
    }
} finally {
    $tray.Visible = $false
    $tray.Dispose()
}
