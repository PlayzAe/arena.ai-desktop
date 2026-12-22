; What the Windows installer does on top of electron-builder's own steps.
; Chats, settings and sign-ins live in the user's folder (.arena-personal). Nothing here touches them,
; except the uninstaller, and only when its box is ticked.
!include nsDialogs.nsh
!include LogicLib.nsh

!define OLD_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\ArenaDesktop" ; versions 1.x
!define RUN_KEY "Software\Microsoft\Windows\CurrentVersion\Run"
!define ON_FOLDER "Software\Classes\Directory\shell\ArenaDesktop"
!define IN_FOLDER "Software\Classes\Directory\Background\shell\ArenaDesktop"

; Close what runs from the install folder, but never this program itself: the updater in 1.9 saves this
; installer over its own Arena-Desktop.exe and starts it from there.
!macro customCheckAppRunning
  System::Call 'kernel32::GetCurrentProcessId() i .R8'
  System::Call 'kernel32::SetEnvironmentVariable(t "ARENA_ME", t R8)'
  System::Call 'kernel32::SetEnvironmentVariable(t "ARENA_DIR", t "$INSTDIR")'
  !define /redef ARENA_RUNNING `$$f={@(Get-CimInstance Win32_Process|?{$$_.ExecutablePath -and $$_.ExecutablePath.StartsWith($$env:ARENA_DIR+'\','OrdinalIgnoreCase') -and $$_.ProcessId -ne $$env:ARENA_ME -and ($$env:ARENA_KEEP -split ',') -notcontains $$_.ProcessId})}`
  nsExec::Exec `"$PowerShellPath" -NoProfile -NonInteractive -C "${ARENA_RUNNING}; exit @(& $$f).Count"`
  Pop $R9
  ${if} $R9 > 0
    ${ifNot} ${Silent}
    ${andIfNot} ${isUpdated}
      MessageBox MB_OKCANCEL|MB_ICONINFORMATION "Arena Desktop is open. It will be closed now, so finish any answer you're waiting for first." /SD IDOK IDOK +2
      Quit
    ${endIf}
    ; An update started by the app: it's already closing. Otherwise ask its windows first, then insist.
    nsExec::Exec `"$PowerShellPath" -NoProfile -NonInteractive -C "${ARENA_RUNNING}; & $$f|%{(Get-Process -Id $$_.ProcessId -EA 0)|%{[void]$$_.CloseMainWindow()}}; for($$i=0;$$i -lt 16 -and @(& $$f).Count;$$i++){sleep -m 500}; & $$f|%{Stop-Process -Id $$_.ProcessId -Force -EA 0}; sleep -m 700"`
    Pop $R9
  ${endIf}
!macroend

!ifndef BUILD_UNINSTALLER

Var askDesk
Var askLogin
Var askMenu
Var boxDesk
Var boxLogin
Var boxMenu

!macro customInit
  ; Ticked the way they are on this PC now. A first install gets the shortcut and the folder menu.
  StrCpy $askDesk ${BST_CHECKED}
  StrCpy $askMenu ${BST_CHECKED}
  StrCpy $askLogin ${BST_UNCHECKED}
  ReadRegStr $0 HKCU "${UNINSTALL_REGISTRY_KEY}" "DisplayVersion"
  ${if} $0 != ""
    ${ifNot} ${FileExists} "$DESKTOP\${SHORTCUT_NAME}.lnk"
      StrCpy $askDesk ${BST_UNCHECKED}
    ${endIf}
    ReadRegStr $0 HKCU "${ON_FOLDER}" ""
    ${if} $0 == ""
      StrCpy $askMenu ${BST_UNCHECKED}
    ${endIf}
  ${endIf}
  ReadRegStr $0 HKCU "${RUN_KEY}" "${PRODUCT_NAME}"
  ${if} $0 != ""
    StrCpy $askLogin ${BST_CHECKED}
  ${endIf}
  ; Our own window (installer/setup.py) has asked already and passes the answers on.
  !insertmacro answer "--desk=" $askDesk
  !insertmacro answer "--login=" $askLogin
  !insertmacro answer "--menu=" $askMenu
!macroend
!macro answer FLAG VAR
  ${GetParameters} $R0
  ClearErrors
  ${GetOptions} $R0 "${FLAG}" $R1
  ${ifNot} ${Errors}
    StrCpy ${VAR} $R1 1
  ${endIf}
!macroend

; Only ever for the person who runs it, so no administrator password and no question about it.
!macro customInstallMode
  StrCpy $isForceCurrentInstall "1"
!macroend

!macro customPageAfterChangeDir
  Function optionsPage
    ${if} ${isUpdated}
      Abort
    ${endIf}
    ReadRegStr $0 HKCU "${UNINSTALL_REGISTRY_KEY}" "DisplayVersion"
    ReadRegStr $1 HKCU "${OLD_KEY}" "DisplayName"
    ${if} $0 == "${VERSION}"
      StrCpy $2 "${VERSION} is already on this PC. This puts its files back, with any fixes added since. Your chats and settings stay."
    ${elseIf} $0 != ""
      StrCpy $2 "Version $0 is on this PC. This updates it to ${VERSION}. Your chats, settings and sign-in stay."
    ${elseIf} $1 != ""
      StrCpy $2 "The old Arena Desktop is on this PC. This replaces it with ${VERSION}. Your chats, settings and sign-in come with you."
    ${else}
      StrCpy $2 "Just for your account, so no administrator password is needed."
    ${endIf}
    !insertmacro MUI_HEADER_TEXT "A few choices" "You can change them later in Settings."
    nsDialogs::Create 1018
    Pop $0
    ${NSD_CreateLabel} 0 0 100% 24u "$2"
    Pop $0
    ${NSD_CreateCheckbox} 0 34u 100% 12u "Put Arena Desktop on my desktop"
    Pop $boxDesk
    ${NSD_SetState} $boxDesk $askDesk
    ${NSD_CreateCheckbox} 0 54u 100% 12u "Open it when I sign in to Windows (it starts quietly in the tray)"
    Pop $boxLogin
    ${NSD_SetState} $boxLogin $askLogin
    ${NSD_CreateCheckbox} 0 74u 100% 12u "Add “Open in Arena Desktop” when I right-click a folder"
    Pop $boxMenu
    ${NSD_SetState} $boxMenu $askMenu
    nsDialogs::Show
  FunctionEnd
  Function optionsLeave
    ${NSD_GetState} $boxDesk $askDesk
    ${NSD_GetState} $boxLogin $askLogin
    ${NSD_GetState} $boxMenu $askMenu
  FunctionEnd
  Page custom optionsPage optionsLeave
!macroend

!macro customInstall
  ; 1.x was one program in this same folder.
  DeleteRegKey HKCU "${OLD_KEY}"
  Delete "$INSTDIR\Arena-Desktop.exe" ; still in use when 1.9's updater started us. The app removes it then.
  Delete "$INSTDIR\version.txt"
  ${ifNot} ${isUpdated}
    ${if} $askDesk == ${BST_UNCHECKED}
      Delete "$newDesktopLink"
    ${endIf}
    ${if} $askLogin == ${BST_CHECKED}
      WriteRegStr HKCU "${RUN_KEY}" "${PRODUCT_NAME}" '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" --background'
    ${else}
      DeleteRegValue HKCU "${RUN_KEY}" "${PRODUCT_NAME}"
    ${endIf}
    ${if} $askMenu == ${BST_CHECKED}
      WriteRegStr HKCU "${ON_FOLDER}" "" "Open in Arena Desktop"
      WriteRegStr HKCU "${ON_FOLDER}" "Icon" "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
      WriteRegStr HKCU "${ON_FOLDER}\command" "" '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" "--folder=%1"'
      WriteRegStr HKCU "${IN_FOLDER}" "" "Open in Arena Desktop"
      WriteRegStr HKCU "${IN_FOLDER}" "Icon" "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
      WriteRegStr HKCU "${IN_FOLDER}\command" "" '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" "--folder=%V"'
    ${else}
      DeleteRegKey HKCU "${ON_FOLDER}"
      DeleteRegKey HKCU "${IN_FOLDER}"
    ${endIf}
  ${endIf}
!macroend

!else ; ---------- the uninstaller ----------

Var askPurge
Var boxPurge

; The app has a better-looking window for this than Windows does, so it asks. It runs us again with /S.
!macro customUnInit
  StrCpy $askPurge ${BST_UNCHECKED}
  ${GetParameters} $R0
  ClearErrors
  ${GetOptions} $R0 "--purge" $R1
  ${ifNot} ${Errors}
    StrCpy $askPurge ${BST_CHECKED}
  ${endIf}
  ${ifNot} ${Silent}
  ${andIfNot} ${isUpdated}
  ${andIf} ${FileExists} "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
    Exec '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" --uninstall'
    Quit
  ${endIf}
!macroend

; Only seen when the app itself is broken or gone.
!macro customUnWelcomePage
  Function un.askPage
    ${if} ${isUpdated}
      Abort
    ${endIf}
    !insertmacro MUI_HEADER_TEXT "Remove Arena Desktop?" "Your project folders are never touched."
    nsDialogs::Create 1018
    Pop $0
    ${NSD_CreateLabel} 0 0 100% 24u "Your chats and settings stay on this PC, so they're here if you install it again."
    Pop $0
    ${NSD_CreateCheckbox} 0 34u 100% 12u "Also delete my chats, settings, saved keys and downloaded models"
    Pop $boxPurge
    nsDialogs::Show
  FunctionEnd
  Function un.askLeave
    ${NSD_GetState} $boxPurge $askPurge
    ${if} $askPurge == ${BST_CHECKED}
      MessageBox MB_YESNO|MB_ICONEXCLAMATION|MB_DEFBUTTON2 "This can't be undone. Delete all of your Arena Desktop chats and settings from this PC?" IDYES +2
      Abort
    ${endIf}
  FunctionEnd
  UninstPage custom un.askPage un.askLeave
!macroend

!macro customUnInstall
  ${ifNot} ${isUpdated}
    DeleteRegValue HKCU "${RUN_KEY}" "${PRODUCT_NAME}"
    DeleteRegKey HKCU "${ON_FOLDER}"
    DeleteRegKey HKCU "${IN_FOLDER}"
    ${if} $askPurge == ${BST_CHECKED}
      RMDir /r "$PROFILE\.arena-personal"
      RMDir /r "$PROFILE\.arena-cli"
      RMDir /r "$APPDATA\${PRODUCT_NAME}"
    ${endIf}
  ${endIf}
!macroend

!endif
