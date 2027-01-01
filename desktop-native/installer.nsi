Unicode true
!include "MUI2.nsh"
!include "FileFunc.nsh"

!define APPNAME "Git App-Store"
!define APPVERSION "1.2.0"
!define PUBLISHER "Git App-Store"
!define APPEXE "GitAppStore.exe"
!define INSTDIR_REGKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\GitAppStore"

Name "${APPNAME} ${APPVERSION}"
OutFile "GitAppStore-${APPVERSION}-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\GitAppStore"
InstallDirRegKey HKCU "${INSTDIR_REGKEY}" "InstallLocation"
RequestExecutionLevel user
SetCompressor /SOLID lzma
ShowInstDetails show

!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_ABORTWARNING
!define MUI_FINISHPAGE_RUN "$INSTDIR\${APPEXE}"
!define MUI_FINISHPAGE_RUN_TEXT "立即启动 ${APPNAME}"

!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "SimpChinese"

Section "安装" SecMain
  ; 安装前结束旧进程，避免文件占用
  nsExec::Exec 'taskkill /f /im ${APPEXE}'
  Sleep 400

  SetOutPath "$INSTDIR"
  File "publish\GitAppStore.exe"

  CreateShortCut "$SMPROGRAMS\${APPNAME}.lnk" "$INSTDIR\${APPEXE}" "" "$INSTDIR\${APPEXE}" 0
  CreateShortCut "$DESKTOP\${APPNAME}.lnk" "$INSTDIR\${APPEXE}" "" "$INSTDIR\${APPEXE}" 0

  WriteUninstaller "$INSTDIR\Uninstall.exe"

  WriteRegStr HKCU "${INSTDIR_REGKEY}" "DisplayName" "${APPNAME}"
  WriteRegStr HKCU "${INSTDIR_REGKEY}" "DisplayVersion" "${APPVERSION}"
  WriteRegStr HKCU "${INSTDIR_REGKEY}" "Publisher" "${PUBLISHER}"
  WriteRegStr HKCU "${INSTDIR_REGKEY}" "DisplayIcon" "$INSTDIR\${APPEXE}"
  WriteRegStr HKCU "${INSTDIR_REGKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${INSTDIR_REGKEY}" "UninstallString" "$\"$INSTDIR\Uninstall.exe$\""
  WriteRegDWORD HKCU "${INSTDIR_REGKEY}" "NoModify" 1
  WriteRegDWORD HKCU "${INSTDIR_REGKEY}" "NoRepair" 1

  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  IntFmt $0 "0x%08X" $0
  WriteRegDWORD HKCU "${INSTDIR_REGKEY}" "EstimatedSize" "$0"
SectionEnd

Section "Uninstall"
  nsExec::Exec 'taskkill /f /im ${APPEXE}'
  Sleep 400
  Delete "$INSTDIR\${APPEXE}"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  Delete "$SMPROGRAMS\${APPNAME}.lnk"
  Delete "$DESKTOP\${APPNAME}.lnk"
  DeleteRegKey HKCU "${INSTDIR_REGKEY}"
SectionEnd
