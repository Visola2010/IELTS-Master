@echo off
set "PATH=C:\Program Files\nodejs;%PATH%"
echo Starting IELTS Mastery Platform...
if not exist dist (
  echo Building frontend and backend...
  call npm.cmd run build
)
start "" http://localhost:3001
node dist-server/index.js
pause
