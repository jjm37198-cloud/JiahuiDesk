!macro customUnInstall
  ClearErrors
  ExecWait '"$INSTDIR\AccountingDesk.exe" --desk-uninstall-check' $0
  IfErrors deskBlocked
  StrCmp $0 0 deskSafe
  deskBlocked:
    MessageBox MB_ICONSTOP|MB_OK "Please close JiahuiDesk and open attachments. Check backup paths before retrying. Uninstall stopped to preserve data." /SD IDOK
    SetErrorLevel 2
    Abort
  deskSafe:
!macroend
