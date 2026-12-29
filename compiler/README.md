# PrepOS Isolated Compiler Service

PrepOS uses a self-hosted **Piston** instance inside Docker so user-submitted Java, Python, and C++ code never executes on the PHP server.

## Start the Compiler

```bash
docker compose up -d
```

## Install Required Runtimes (Python, C++, Java)

Once Piston is running on `http://localhost:2000`, install the three supported runtimes via Piston's package API:

```bash
curl -X POST http://localhost:2000/api/v2/packages -H "Content-Type: application/json" -d '{"language":"python","version":"3.12.0"}'
curl -X POST http://localhost:2000/api/v2/packages -H "Content-Type: application/json" -d '{"language":"gcc","version":"10.2.0"}'
curl -X POST http://localhost:2000/api/v2/packages -H "Content-Type: application/json" -d '{"language":"java","version":"15.0.2"}'
```

Verify available runtimes:
```bash
curl http://localhost:2000/api/v2/runtimes
```

