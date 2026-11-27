# GeoPulse

Self-hosted GPS tracking platform for **Baanool GPS-311 (Coban GPS103)** trackers.

## Architecture
- `gateway/` — Go TCP server (`:5001`) handling Coban `LOAD` / `ON` / `**,imei:...` protocol, publishing telemetry & status to **Redis Streams** (`gps:telemetry`, `gps:status`) and receiving downlink commands via Redis Pub/Sub (`gps:commands`).
- `server/` — NestJS 12 (`@nestjs/platform-node`, Drizzle ORM + PostgreSQL/PostGIS, `@nestjs/authentication`, `@nestjs/authorization`, Zod, Swagger `/docs`, Socket.IO `/ws`, SMTP/Mailpit, `@nestjs/observe`).
- `frontend/` — Reserved for web dashboard.
- `mobile/` — Reserved for mobile app.

## Baanool GPS-311 SMS Setup
Default tracker password: `123456`
1. `apn123456 <your_sim_apn>`
2. `adminip123456 <YOUR_PUBLIC_IP> 5001`
3. `gprs123456`
4. `fix030s***n123456` (optional: 30s interval)

## Local Development
Start infrastructure:
```bash
docker compose up -d postgres redis mailpit
```
Run Go gateway:
```bash
cd gateway
go run ./cmd/gateway
```
Run NestJS server:
```bash
cd server
pnpm run start:dev
```
- Swagger UI: `http://localhost:8080/docs`
- Mailpit UI: `http://localhost:8025`
- Health / Ready: `http://localhost:8080/health`, `http://localhost:8080/ready`

## Full Docker Stack
```bash
docker compose up --build
```
