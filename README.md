# GeoPulse

Self-hosted GPS tracking platform for **Baanool GPS-311 (Coban GPS103)** trackers.

## Architecture
- `gateway/` — Go 1.26 TCP server (`:5001`) handling Coban `LOAD` / `ON` / `**,imei:...` protocol, publishing telemetry & status to **Redis Streams** (`gps:telemetry`, `gps:status`, `gps:command_results`) and receiving downlink commands via Redis Pub/Sub (`gps:commands`).
- `server/` — NestJS 12 ESM (`@nestjs/platform-node`, Drizzle ORM + PostgreSQL/PostGIS, `@nestjs/authentication`, `@nestjs/authorization`, Zod, Swagger `/docs`, Socket.IO `/ws`, SMTP/Mailpit, `@nestjs/observe`).
- `frontend/` — Next.js 15 App Router web cockpit (`:3000`) with Tactical Telemetry Dark UI, MapLibre GL 3D/2D vector maps, `@turf/turf`, Recharts fuel/trajectory analytics, and live Socket.IO `/ws`.
- `mobile/` — Reserved for Expo React Native mobile app.

## Baanool GPS-311 SMS Setup
Default tracker password: `123456`
1. `apn123456 <your_sim_apn>`
2. `adminip123456 <YOUR_PUBLIC_IP> 5001`
3. `gprs123456`
4. `fix030s***n123456` (optional: 30s interval)

## Local Development (Without Docker)
Configure per-service `.env` files (see `.env.example` in root, `gateway/`, `server/`, `frontend/`).

1. **Apply database migrations** (`server/`):
   ```powershell
   cd server
   pnpm run db:migrate
   ```
2. **Run Go TCP gateway** (`:5001`):
   ```powershell
   cd gateway
   go run ./cmd/gateway
   ```
3. **Run NestJS API & WebSocket server** (`:8080`):
   ```powershell
   cd server
   pnpm run start:dev
   ```
4. **Run Next.js frontend** (`:3000`):
   ```powershell
   cd frontend
   pnpm dev
   ```

- Web Cockpit: `http://localhost:3000`
- Swagger UI: `http://localhost:8080/docs`
- Health / Ready: `http://localhost:8080/health`, `http://localhost:8080/ready`
- **NestJS Observe**: Set `OBSERVE_APP_KEY` and `OBSERVE_APP_SECRET` in `server/.env` (or run `npx @nestjs/observe link` inside `server/`).

## Full Docker Stack
```bash
docker compose up -d postgres redis mailpit gateway server
docker compose --profile frontend up -d --build
```
