# PrepOS Isolated Compiler Service (Docker-Free)

PrepOS executes user-submitted **Java**, **Python**, and **C++** code in an isolated native sandbox process (never directly inside the PHP web server process and without requiring Docker).

## Runtime Requirements
Install standard open-source compilers/runtimes on the execution host:
- **Python 3.12+** (`python3` / `python`)
- **GCC / G++ 10+** (`g++`)
- **OpenJDK 17+** (`javac`, `java`)

## Sandbox Isolation Strategy
- **Linux**: Isolate each execution using `isolate` or Bubblewrap (`bwrap`) + `prlimit` / `ulimit` (unprivileged user, read-only rootfs, private temp workdir, network disabled, strict CPU/wall-clock timeout and memory cap).
- **Windows (Dev)**: Dedicated unprivileged worker process with restricted temporary directory, process-tree termination on timeout, and output size cap (`64 KB`).

Runtime limits and defaults are documented in [configuration/runtimes.json](configuration/runtimes.json).
