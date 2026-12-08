GPS Travel Alarm Project Plan
 · MD


# GPS Travel Alarm
 
**Location-Based Smart Travel Notification System**
 
| Field | Value |
|---|---|
| Document | Project Plan and Phase 1 (Initiation) |
| Version | 0.1 (Draft) |
| Date | 8 December 2026 |
| Category | Full-stack application / location-based services |
| Current phase | Phase 1: Initiation |
| Status | Pending kickoff approval |
 
---
 
## Contents
 
1. [Project Overview](#1-project-overview)
2. [Development Roadmap](#2-development-roadmap)
3. [Problem Statement](#3-problem-statement)
4. [Project Objectives](#4-project-objectives)
5. [Stakeholder Register](#5-stakeholder-register)
6. [Scope](#6-scope)
7. [Technology Stack](#7-technology-stack)
8. [Initial System Concept](#8-initial-system-concept)
9. [Feasibility Analysis](#9-feasibility-analysis)
10. [Initial Risk Register](#10-initial-risk-register)
11. [Phase 1 Deliverables and Acceptance Criteria](#11-phase-1-deliverables-and-acceptance-criteria)
12. [Kickoff Decisions](#12-kickoff-decisions)
13. [Next Milestone](#13-next-milestone)
 
---
 
## 1. Project Overview
 
GPS Travel Alarm is treated as a real-world software product built with a professional Software Development Life Cycle (SDLC), not only as a college project. It is also a primary resume project.
 
It should demonstrate:
 
- Java and Spring Boot backend development
- Strong REST API design and backend architecture
- PostgreSQL database design and optimization
- React frontend development
- GPS and location-based functionality
- AWS cloud deployment
- Docker containerization and CI/CD
- Security, testing, scalability and production-level practices
 
---
 
## 2. Development Roadmap
 
| Phase | Duration | Activities | Deliverable |
|---|---|---|---|
| 1. Initiation | 2 days | Vision, problem, objectives, stakeholders, scope, feasibility | Project charter |
| 2. Planning | 5 days | Requirements, SRS, technology selection, architecture, database schema, API planning, sprint scheduling | SRS and system design |
| 3. Execution | 4 weeks | Backend, frontend, GPS integration, authentication, database, testing, deployment | Working application |
| 4. Monitoring and Control | 1 week | Code reviews, bug tracking, performance testing, security checks, CI/CD, quality assurance | Tested application |
| 5. Closure | 2 days | Production release, documentation, final testing, deployment report, GitHub README, resume preparation | Final release |
 
**Total:** approximately 6 weeks, for a production-oriented MVP.
 
Work is done in small sprints, each with defined deliverables and acceptance criteria.
 
---
 
## 3. Problem Statement
 
Traditional alarms are based on fixed times. A person travelling by train or bus who wants to sleep needs to wake up before reaching the destination, but:
 
- A normal alarm depends on a fixed time.
- Travel delays can make it ring too early or too late.
- Users may fall asleep and miss their destination.
- Repeatedly checking the GPS location is inconvenient.
 
**Proposed solution:** a GPS-based travel alarm that monitors the user's location and triggers an alert when they approach the selected destination.
 
---
 
## 4. Project Objectives
 
| ID | Objective |
|---|---|
| OBJ-01 | Allow users to register and log in securely. |
| OBJ-02 | Allow users to select their destination. |
| OBJ-03 | Track the user's current GPS location during an active journey. |
| OBJ-04 | Calculate the distance between the user and the destination. |
| OBJ-05 | Trigger an alarm when the user enters a configured distance range. |
| OBJ-06 | Allow users to manage multiple travel alarms. |
| OBJ-07 | Maintain travel history and alarm status. |
| OBJ-08 | Provide reliable backend APIs and persistent storage. |
 
---
 
## 5. Stakeholder Register
 
| Stakeholder | Responsibility |
|---|---|
| Product Owner | Defines product requirements |
| Project Manager | Manages timeline and delivery |
| Backend Developer | Java and Spring Boot |
| Frontend Developer | React |
| Database Engineer | PostgreSQL |
| DevOps Engineer | AWS, Docker and CI/CD |
| QA Engineer | Testing and validation |
| End User | Uses the travel alarm |
 
For this project, you act as the project owner and primary full-stack developer.
 
---
 
## 6. Scope
 
### 6.1 In scope: MVP (Version 1.0)
 
- [ ] User registration and authentication
- [ ] Create, update and delete travel alarms
- [ ] Select destination using a map
- [ ] Configure alert distance
- [ ] GPS location monitoring
- [ ] Distance calculation
- [ ] Destination proximity notification
- [ ] Alarm activation and cancellation
- [ ] Travel history
 
### 6.2 Out of scope for v1.0: planned for Version 2.0
 
- Live route and traffic information
- Estimated arrival time
- Multiple destination alerts
- Smart battery optimization
- Offline location handling
- Journey sharing with family
- AI-based travel predictions
 
### 6.3 Platform constraint
 
Reliable background GPS tracking and alarm triggering are mainly mobile operating system responsibilities. A React web application alone cannot guarantee tracking or alarms when the browser is closed.
 
The product should therefore include a **React Native** (or other native) mobile client, with Spring Boot as the backend. React can serve the initial web dashboard.
 
> **Recommended addition to v1.0:** calculate distance and trigger the alarm on the phone itself, so it still works when the network drops on a bus or train. The backend stores alarms and history and syncs when the connection returns. Maps and search may still need a connection.
 
---
 
## 7. Technology Stack
 
| Layer | Technology |
|---|---|
| Language | Java 17+ |
| Backend | Spring Boot 4.x |
| Security | Spring Security, JWT |
| Database | PostgreSQL |
| Web frontend | React |
| Mobile client | React Native (pending Decision 1) |
| Containerization | Docker |
| CI/CD | GitHub Actions |
| Cloud | AWS |
 
> **Version note:** the original plan listed Spring Boot 3. Free open-source support for 3.5, the last 3.x line, [ended on 30 June 2026](https://spring.io/blog/2026/06/25/spring-boot-3-5-16-available-now/), so a new project should start on a supported 4.x release.
 
---
 
## 8. Initial System Concept
 
```mermaid
flowchart TD
    A[User creates travel alarm] --> B[React / Mobile application<br/>GPS, destination, distance]
    B --> C[Spring Boot backend<br/>REST APIs, authentication, business logic]
    C --> D[(PostgreSQL<br/>Users, alarms, journey history)]
    B --> E[Location-based alert<br/>when destination is approached]
```
 
This is a conceptual view, not the final technical design.
 
---
 
## 9. Feasibility Analysis
 
| Area | Assessment |
|---|---|
| Technical | Feasible using GPS, Spring Boot and mobile APIs |
| Economic | Can start with free and open-source technologies |
| Operational | Requires location permission and background tracking |
| Schedule | Six-week MVP is achievable with controlled scope |
| Security | Requires authentication, authorization and location data protection |
 
**Key requirement:** GPS can be inaccurate, especially inside buildings, in tunnels and in weak signal areas. The system must account for reported accuracy and must not trigger an alert from a single unreliable reading.
 
---
 
## 10. Initial Risk Register
 
*Drafted for this document; the original plan listed this deliverable without its contents. Review the ratings.*
 
| ID | Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|---|
| R-01 | Inaccurate or lost GPS signal | High | High | Check accuracy radius, confirm with consecutive readings, warn the user when the signal is lost |
| R-02 | Operating system stops background tracking | High | High | Use platform background location services, guide battery settings, test on real devices |
| R-03 | No network during the journey | High | High | Trigger on the device and sync later |
| R-04 | High battery drain | Medium | Medium | Check location less often when far from the destination |
| R-05 | Location permission denied | Medium | High | Explain why it is needed and block journey start until granted |
| R-06 | Alert not heard (silent mode, Do Not Disturb, low volume) | Medium | High | Use alarm audio settings where the platform allows, add vibration, run a pre-journey check |
| R-07 | Exposure of location data | Low | High | HTTPS, strict authorization, minimal storage, user-controlled deletion |
| R-08 | Scope too large for the schedule | High | Medium | Build the mobile alarm first and keep the web dashboard minimal |
 
---
 
## 11. Phase 1 Deliverables and Acceptance Criteria
 
| Deliverable | Purpose | Covered in |
|---|---|---|
| Project Charter | Official project definition | Sections 1, 2 and 7 |
| Problem Statement | Problem being solved | Section 3 |
| Project Objectives | Expected outcomes | Section 4 |
| Stakeholder Register | People involved | Section 5 |
| Scope Document | In-scope and out-of-scope features | Section 6 |
| Feasibility Report | Technical and business viability | Section 9 |
| Initial Risk Register | Known project risks | Section 10 |
 
**Acceptance criteria:** detailed architecture does not start until these are agreed:
 
- [ ] Project purpose
- [ ] MVP scope
- [ ] Target platform
- [ ] Major risks
 
---
