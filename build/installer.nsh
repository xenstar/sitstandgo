!macro customInit
  ; SitStandGo runs in the tray, so upgrades can otherwise stall while
  ; Windows keeps the installed EXE locked. Close any running app instance
  ; before NSIS starts replacing files. Ignore failures when it is not running.
  ExecWait '"$SYSDIR\taskkill.exe" /IM "SitStandGo.exe" /T /F'
  Sleep 1000
!macroend
