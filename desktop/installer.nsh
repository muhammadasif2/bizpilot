; The bundled PostgreSQL needs Microsoft's Visual C++ runtime. Install it only if it is missing.
!macro customInstall
  SetRegView 64
  ReadRegDWORD $0 HKLM "SOFTWARE\Microsoft\VisualStudio\14.0\VC\Runtimes\x64" "Installed"
  SetRegView lastused
  ${If} $0 != 1
    ; Windows asks for permission here, because the runtime is shared by all programs.
    ExecWait '"$INSTDIR\resources\vc_redist.x64.exe" /install /passive /norestart' $1
    ${If} $1 != 0
    ${AndIf} $1 != 3010
    ${AndIf} $1 != 1638
      MessageBox MB_ICONEXCLAMATION "Microsoft Visual C++ Runtime was not installed. BizPilot needs it: run the installer again and choose Yes." /SD IDOK
    ${EndIf}
  ${EndIf}
!macroend
