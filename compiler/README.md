# PrepOS Isolated Compiler Service (Docker-Free)

PrepOS executes user-submitted **Java**, **Python**, and **C++** code in an isolated native sandbox process (`compiler/server.mjs` on port `2000`, never directly inside the PHP web server process and without requiring Docker).

## Runtime Requirements
Install standard open-source compilers/runtimes on the execution host:
- **Python 3.12+** (`python3` / `python`)
- **OpenJDK 17+** (`javac`, `java`)
- **GCC / G++ 10+** (`g++` — on Windows: `winget install BrechtSanders.WinLibs.POSIX.UCRT`)

## Start the Offline Compiler Worker
From `e:\PrepOS`:
```powershell
node compiler/server.mjs
```

Runtime limits and defaults are documented in [configuration/runtimes.json](configuration/runtimes.json).
