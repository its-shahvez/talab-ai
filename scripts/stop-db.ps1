Set-Location "$PSScriptRoot/.."
& ./.local/node_modules/@embedded-postgres/windows-x64/native/bin/pg_ctl.exe -D .local/data -m fast stop
