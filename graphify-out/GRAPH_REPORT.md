# Graph Report - geopulse  (2026-11-27)

## Corpus Check
- 126 files · ~65,524 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 27 file(s) not represented in the graph (top: (none) 22, .example 4, .css 1)

## Summary
- 1004 nodes · 2032 edges · 55 communities (43 shown, 12 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 93 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Go TCP Gateway
- Devices Controller & Shares
- NestJS Auth & Skills
- GeoPulse System Architecture
- Frontend Dependencies
- PostGIS Geofences Controller
- SMTP Mail Service
- Drizzle & Redis Core
- NestJS Root AppModule
- Reports & Export Controller
- Authentication Service
- NestJS Platform Packages
- Server Dev Tooling
- Remote Commands Controller
- Next.js App Entry
- Alerts Controller
- Auth HTTP Endpoints
- Server TypeScript Config
- Reports & Charts UI
- Cockpit & Login UI
- Auth Zod Schemas
- Push Notifications Controller
- Frontend TypeScript Config
- Server Package Manifest
- Server NPM Scripts
- Frontend API Client
- Auth Types & Policy
- Health & Readiness Probes
- Environment Variables
- Frontend Layout & Fonts
- Config & Env Validation
- Swagger & Authz Decorators
- NestJS Core & Observe
- Device Access Policy
- Notifications & Ingestion
- Docker Compose Services
- Gateway Container Env
- Postgres Container Env
- Redis Container Command
- Frontend Container Build
- Postgres Service Health
- Server Build Tsconfig
- Oxlint Rules Config
- Container Healthchecks
- Terminus & Throttler
- Nest CLI Config
- Frontend Compose Profile
- Playback & Geofences Pages
- PostGIS Schema Bootstrap
- Vitest Test Config
- Drizzle Kit Config
- PostCSS Tailwind Config
- Source Map Support
- Go Module Root

## God Nodes (most connected - your core abstractions)
1. `@nestjs/common` - 39 edges
2. `User` - 32 edges
3. `DevicesService` - 23 edges
4. `UsersRepository` - 20 edges
5. `compilerOptions` - 20 edges
6. `Database` - 19 edges
7. `AuthController` - 19 edges
8. `scripts` - 18 edges
9. `AuthService` - 18 edges
10. `ApiClient` - 17 edges

## Surprising Connections (you probably didn't know these)
- `NestJS 12 Server (:8080)` --runs_on--> `NodeAdapter (@nestjs/platform-node)`  [EXTRACTED]
  README.md → server/AGENTS.md
- `NestJS 12 Server (:8080)` --uses_orm--> `DrizzleModule (@nestjs/drizzle)`  [EXTRACTED]
  README.md → server/.agents/skills/nestjs-data/SKILL.md
- `NestJS 12 Server (:8080)` --exposes_docs_via--> `SwaggerModule (@nestjs/swagger)`  [EXTRACTED]
  README.md → server/.agents/skills/nestjs-production/SKILL.md
- `NestJS 12 Server (:8080)` --instrumented_with--> `NestJS Observe (@nestjs/observe)`  [EXTRACTED]
  README.md → server/AGENTS.md
- `NestJS 12 Server (:8080)` --uses_package--> `AuthenticationModule (@nestjs/authentication)`  [EXTRACTED]
  README.md → server/.agents/skills/nestjs-auth/SKILL.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **GeoPulse GPS Telemetry Pipeline** — readme_baanool_gps311, readme_gateway, readme_redis_streams, readme_redis_pubsub, readme_server, readme_postgres_postgis [EXTRACTED 1.00]
- **NestJS 12 Auth & Authorization Stack** — server_agents_skills_nestjs_auth_authentication_module, server_agents_skills_nestjs_auth_authorization_module, server_agents_skills_nestjs_auth_password_hasher, server_agents_skills_nestjs_auth_token_service, server_agents_skills_nestjs_auth_authentication_context, server_agents_skills_nestjs_auth_policy [EXTRACTED 1.00]
- **NestJS Official Agent Skills Suite** — server_agents_skills_nestjs_skill, server_agents_skills_nestjs_auth_skill, server_agents_skills_nestjs_data_skill, server_agents_skills_nestjs_feature_skill, server_agents_skills_nestjs_production_skill, server_agents_skills_nestjs_testing_skill [EXTRACTED 1.00]
- **NestJS Skill Suite** — server_claude_skills_nestjs_skill_doc, server_claude_skills_nestjs_feature_skill_doc, server_claude_skills_nestjs_auth_skill_doc, server_claude_skills_nestjs_data_skill_doc, server_claude_skills_nestjs_testing_skill_doc, server_claude_skills_nestjs_production_skill_doc [EXTRACTED 1.00]
- **NestJS Authentication & Authorization Stack** — server_claude_skills_nestjs_auth_skill_doc, server_claude_skills_nestjs_auth_references_authentication_doc, server_claude_skills_nestjs_auth_references_authorization_doc, server_claude_skills_nestjs_auth_skill_nestjs_authentication, server_claude_skills_nestjs_auth_skill_nestjs_authorization [EXTRACTED 1.00]
- **NestJS Production Stack** — server_claude_skills_nestjs_production_skill_doc, server_claude_skills_nestjs_production_references_production_doc, server_claude_skills_nestjs_production_skill_nestjs_config, server_claude_skills_nestjs_production_skill_nestjs_observe, server_claude_skills_nestjs_production_skill_nestjs_terminus, server_claude_skills_nestjs_production_skill_nestjs_throttler, server_claude_skills_nestjs_production_skill_nestjs_swagger [EXTRACTED 1.00]

## Communities (55 total, 12 thin omitted)

### Community 0 - "Go TCP Gateway"
Cohesion: 0.06
Nodes (17): FrameType, ParsedFrame, loadEnvFiles(), main(), BuildCommand(), isValidIMEI(), mapKeyword(), ParseFrame() (+9 more)

### Community 1 - "Devices Controller & Shares"
Cohesion: 0.10
Nodes (9): DevicesController, ShareController, CreateDeviceInput, createDeviceSchema, CreateShareInput, createShareSchema, UpdateDeviceInput, updateDeviceSchema (+1 more)

### Community 2 - "NestJS Auth & Skills"
Cohesion: 0.07
Nodes (37): ApiKeyProvider, JwtBearerProvider, SessionCookieProvider, SignInService, AuthorizationEvents, @Policy() / PolicyBefore, AuthorizationService, AuthenticationContext (+29 more)

### Community 3 - "GeoPulse System Architecture"
Cohesion: 0.06
Nodes (44): Baanool GPS-311 (Coban GPS103) Tracker, Go TCP Gateway (:5001), GeoPulse GPS Tracking Platform, PostgreSQL / PostGIS, Redis Pub/Sub (gps:commands), Redis Streams (gps:telemetry, gps:status), NestJS 12 Server (:8080), Server AGENTS.md (+36 more)

### Community 4 - "Frontend Dependencies"
Cohesion: 0.07
Nodes (40): dependencies, clsx@^2.1.1, @hookform/resolvers@^4.1.3, maplibre-gl@^5.2.0, react-dom@^19.0.0, react-map-gl@^8.0.0, socket.io-client@^4.8.1, tailwind-merge@^3.0.2 (+32 more)

### Community 5 - "PostGIS Geofences Controller"
Cohesion: 0.09
Nodes (9): GeofencesController, circleFenceSchema, CreateGeofenceInput, createGeofenceSchema, polygonFenceSchema, UpdateGeofenceInput, updateGeofenceSchema, closeRing() (+1 more)

### Community 6 - "SMTP Mail Service"
Cohesion: 0.08
Nodes (7): escapeHtml(), MailService, haversineMeters(), pointInPolygon(), fieldsToMap(), IngestionService, RealtimeGateway

### Community 7 - "Drizzle & Redis Core"
Cohesion: 0.14
Nodes (26): drizzle-orm, ioredis, @nestjs/drizzle, Database, isUniqueViolation(), relations, Alert, alerts (+18 more)

### Community 8 - "NestJS Root AppModule"
Cohesion: 0.13
Nodes (12): @nestjs/common, AppModule, MailModule, AlertsModule, AuthModule, CommandsModule, DevicesModule, GeofencesModule (+4 more)

### Community 9 - "Reports & Export Controller"
Cohesion: 0.12
Nodes (7): ReportsController, finalizeTrip(), haversineKm(), ReportsService, round2(), segmentStops(), segmentTrips()

### Community 10 - "Authentication Service"
Cohesion: 0.11
Nodes (3): AuthService, toUserResponse(), UsersRepository

### Community 11 - "NestJS Platform Packages"
Cohesion: 0.07
Nodes (27): google-auth-library, @nestjs/platform-express, @nestjs/platform-socket.io, @nestjs/websockets, nodemailer, reflect-metadata, socket.io, dependencies (+19 more)

### Community 12 - "Server Dev Tooling"
Cohesion: 0.08
Nodes (25): @nestjs/cli, @nestjs/mau, @nestjs/testing, oxlint, oxlint-tsgolint, prettier, supertest, @types/nodemailer (+17 more)

### Community 13 - "Remote Commands Controller"
Cohesion: 0.11
Nodes (3): CommandsController, buildCobanCommand(), CommandsService

### Community 14 - "Next.js App Entry"
Cohesion: 0.11
Nodes (17): nextConfig, next@^15.3.0, react@^19.0.0, react-hook-form@^7.54.2, RegisterPage(), registerSchema, RegisterValues, VerifyEmailInner() (+9 more)

### Community 17 - "Server TypeScript Config"
Cohesion: 0.10
Nodes (20): compilerOptions, allowSyntheticDefaultImports, declaration, emitDecoratorMetadata, esModuleInterop, experimentalDecorators, incremental, isolatedModules (+12 more)

### Community 18 - "Reports & Charts UI"
Cohesion: 0.13
Nodes (17): lucide-react@^0.483.0, recharts@^2.15.1, ReportsPage(), SIDEBAR_ITEMS, GeofenceZone, LiveAlertItem, PlaybackPoint, SHOWCASE_GEOFENCES (+9 more)

### Community 19 - "Cockpit & Login UI"
Cohesion: 0.25
Nodes (15): DashboardCockpitPage(), LOGIN_CONVERGING_TRAILS, LoginFormValues, LoginPage(), loginSchema, PublicSharePage(), PulseWaveLogo(), api (+7 more)

### Community 20 - "Auth Zod Schemas"
Cohesion: 0.22
Nodes (16): ForgotPasswordInput, forgotPasswordSchema, GoogleTokenInput, googleTokenSchema, LoginInput, loginSchema, RefreshInput, refreshSchema (+8 more)

### Community 22 - "Frontend TypeScript Config"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 23 - "Server Package Manifest"
Cohesion: 0.11
Nodes (17): @nestjs/schematics, rxjs, @types/express, @types/pg, @vitest/coverage-v8, author, rxjs@^7.8.1, description (+9 more)

### Community 24 - "Server NPM Scripts"
Cohesion: 0.11
Nodes (18): scripts, build, db:generate, db:migrate, db:push, db:studio, deploy, format (+10 more)

### Community 26 - "Auth Types & Policy"
Cohesion: 0.16
Nodes (6): User, AuthenticationTypes, @nestjs/authentication, UserResponse, JwtAuthProvider, DevicePolicy

### Community 28 - "Environment Variables"
Cohesion: 0.14
Nodes (14): APP_URL, DATABASE_URL, GOOGLE_CALLBACK_URL, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, JWT_SECRET, NODE_ENV, OBSERVE_APP_KEY (+6 more)

### Community 29 - "Frontend Layout & Fonts"
Cohesion: 0.23
Nodes (10): @tanstack/react-query@^5.69.0, geistMono, geistSans, metadata, RootLayout(), Providers(), connectTelemetrySocket(), disconnectTelemetrySocket() (+2 more)

### Community 30 - "Config & Env Validation"
Cohesion: 0.26
Nodes (5): @nestjs/authentication, @nestjs/config, EnvConfig, envSchema, RateLimitModule

### Community 31 - "Swagger & Authz Decorators"
Cohesion: 0.24
Nodes (7): @nestjs/authorization, @nestjs/swagger, commandTypeEnum, SendCommandInput, sendCommandSchema, registerPushTokenSchema, rangeQuerySchema

### Community 32 - "NestJS Core & Observe"
Cohesion: 0.19
Nodes (10): @nestjs/core, @nestjs/observe, @nestjs/platform-node, @nestjs/core@^12.0.1, @nestjs/observe@^0.3.0, @nestjs/platform-node@^12.6.3, configureApp(), bootstrap() (+2 more)

### Community 33 - "Device Access Policy"
Cohesion: 0.25
Nodes (9): Device, DeviceShare, DeviceWithAccess, admin, controller, device, owner, stranger (+1 more)

### Community 35 - "Docker Compose Services"
Cohesion: 0.20
Nodes (9): container_name, image, ports, restart, services, mailpit, volumes, pgdata (+1 more)

### Community 36 - "Gateway Container Env"
Cohesion: 0.20
Nodes (10): redis, REDIS_URL, TCP_PORT, container_name, depends_on, environment, ports, restart (+2 more)

### Community 37 - "Postgres Container Env"
Cohesion: 0.20
Nodes (10): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, container_name, environment, image, ports, restart (+2 more)

### Community 38 - "Redis Container Command"
Cohesion: 0.22
Nodes (9): REDIS_PASSWORD, command, container_name, environment, image, ports, restart, volumes (+1 more)

### Community 40 - "Frontend Container Build"
Cohesion: 0.32
Nodes (8): NEXT_PUBLIC_API_URL, NEXT_PUBLIC_WS_URL, args, context, dockerfile, build, build, build

### Community 41 - "Postgres Service Health"
Cohesion: 0.29
Nodes (7): postgres, condition, container_name, depends_on, ports, restart, server

### Community 42 - "Server Build Tsconfig"
Cohesion: 0.29
Nodes (6): ./tsconfig.json, compilerOptions, rootDir, exclude, extends, include

### Community 43 - "Oxlint Rules Config"
Cohesion: 0.29
Nodes (6): env, node, rules, typescript/no-explicit-any, typescript/no-floating-promises, $schema

### Community 44 - "Container Healthchecks"
Cohesion: 0.53
Nodes (6): interval, retries, test, timeout, healthcheck, healthcheck

### Community 45 - "Terminus & Throttler"
Cohesion: 0.40
Nodes (3): @nestjs/terminus, @nestjs/throttler, HealthModule

### Community 46 - "Nest CLI Config"
Cohesion: 0.33
Nodes (5): collection, compilerOptions, deleteOutDir, $schema, sourceRoot

### Community 47 - "Frontend Compose Profile"
Cohesion: 0.40
Nodes (5): container_name, depends_on, ports, profiles, frontend

### Community 48 - "Playback & Geofences Pages"
Cohesion: 0.60
Nodes (3): GeofencesPage(), PlaybackPage(), PlaybackGeofenceStudio()

### Community 49 - "PostGIS Schema Bootstrap"
Cohesion: 0.50
Nodes (3): pg, pg@^8.23.1, bootstrapPostgisSchema()

## Knowledge Gaps
- **33 isolated node(s):** `github.com/geopulse/gateway`, `./tsconfig.json`, `Baanool GPS-311 (Coban GPS103) Tracker`, `Redis Pub/Sub (gps:commands)`, `PostgreSQL / PostGIS` (+28 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 316 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **12 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `@nestjs/common` connect `NestJS Root AppModule` to `NestJS Core & Observe`, `Devices Controller & Shares`, `PostGIS Geofences Controller`, `Drizzle & Redis Core`, `NestJS Platform Packages`, `Terminus & Throttler`, `Auth Zod Schemas`, `Server Package Manifest`, `Config & Env Validation`, `Swagger & Authz Decorators`?**
  _High betweenness centrality (0.080) - this node is a cross-community bridge._
- **What connects `github.com/geopulse/gateway`, `./tsconfig.json`, `Baanool GPS-311 (Coban GPS103) Tracker` to the rest of the system?**
  _33 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Go TCP Gateway` be split into smaller, more focused modules?**
  _Cohesion score 0.06493506493506493 - nodes in this community are weakly interconnected._
- **Why does `next` connect `Next.js App Entry` to `Reports & Charts UI`, `Cockpit & Login UI`, `Frontend Dependencies`, `Frontend Layout & Fonts`?**
  _High betweenness centrality (0.039) - this node is a cross-community bridge._
- **Should `Devices Controller & Shares` be split into smaller, more focused modules?**
  _Cohesion score 0.0971322849213691 - nodes in this community are weakly interconnected._
- **Why does `User` connect `Auth Types & Policy` to `Device Access Policy`, `User Profile Endpoints`, `NestJS Root AppModule`, `Drizzle & Redis Core`, `Authentication Service`, `Auth Zod Schemas`, `Push Notifications Controller`, `Swagger & Authz Decorators`?**
  _High betweenness centrality (0.033) - this node is a cross-community bridge._
- **Should `NestJS Auth & Skills` be split into smaller, more focused modules?**
  _Cohesion score 0.0666049953746531 - nodes in this community are weakly interconnected._