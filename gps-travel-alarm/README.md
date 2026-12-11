# GPS Travel Alarm

A full-stack, offline-first, location-based travel assistance platform designed to alert bus and train passengers before they reach their destination.

---

## Architecture Overview

- **Backend (`backend/`):** Java + Spring Boot 3.x Modular Monolith (`auth`, `user`, `alarm`, `journey`, `location`, `notification`) with Spring Security + JWT, Spring Data JPA/Hibernate, Flyway migrations, OpenAPI/Swagger, and Spring Boot Actuator.
- **Database:** PostgreSQL 16 with PostGIS 3.4 for geographic support.
- **Web Dashboard (`web/`):** React.js + Vite SPA for authentication, travel alarm management, destination selection, and journey history.
- **Mobile App (`mobile/`):** React Native offline-first GPS tracking, Haversine proximity evaluation, local alarm sound, and background notifications (Week 3–4).
- **Infrastructure (`infrastructure/`, `docker-compose.yml`):** Docker containerization, Docker Compose local stack, AWS deployment manifests, and GitHub Actions CI/CD.

---

## Project Structure

```text
gps-travel-alarm/
├── backend/              # Spring Boot 3.x modular monolith
├── web/                  # React.js web dashboard
├── mobile/               # React Native mobile application
├── infrastructure/
│   ├── aws/              # AWS deployment configuration
│   └── docker/           # Dockerfiles and container configs
├── docs/
│   ├── SRS.md
│   ├── HLD.md
│   ├── LLD.md
│   ├── ER-Diagram.md
│   ├── API-Documentation.md
│   └── Sprint-Backlog.md
└── docker-compose.yml
```

---

## Quick Start (Local Development)

### 1. Start PostgreSQL + PostGIS with Docker Compose
```bash
docker compose up -d postgres
```

### 2. Run the Spring Boot Backend
```bash
cd backend
mvn spring-boot:run
```
- API Base URL: `http://localhost:8080/api/v1`
- Swagger UI: `http://localhost:8080/swagger-ui.html`
- Health Check: `http://localhost:8080/actuator/health`

### 3. Run the React Web Dashboard
```bash
cd web
npm install
npm test
npm run dev
```
- Web URL: `http://localhost:5173`

### 4. Run the React Native (Expo) Mobile App
```bash
cd mobile
npm install
npm test
npx expo start
```

### 5. Run Full Stack via Docker Compose
```bash
docker compose up --build
docker-compose up -d
```
- Web SPA (Nginx): `http://localhost:3000`
- Backend API: `http://localhost:8080/api/v1`

---

## Automated Verification Suites
- **Backend:** `mvn -f backend/pom.xml test` (Unit, MockMvc integration, security/transit simulation, and Testcontainers PostGIS suite)
- **Web:** `npm --prefix web test && npm --prefix web run build`
- **Mobile Engines:** `npm --prefix mobile test` (Haversine distance, adaptive GPS tiers, consecutive-hit proximity engine, offline SQLite sync backoff, and GPX transit simulation)

---

## Documentation

- [Software Requirements Specification (SRS)](docs/SRS.md)
- [High-Level Design (HLD)](docs/HLD.md)
- [Low-Level Design (LLD)](docs/LLD.md)
- [ER Diagram & Schema](docs/ER-Diagram.md)
- [REST API Documentation](docs/API-Documentation.md)
- [Sprint Backlog](docs/Sprint-Backlog.md)




