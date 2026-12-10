# AWS Deployment Guide (ECS Fargate + RDS PostgreSQL)

## Architecture
- **ALB (`HttpListener`):** Routes `/api/*`, `/actuator/*`, `/swagger-ui*`, and `/v3/api-docs*` to the Spring Boot Fargate service (`8080`), and all other routes (`/*`) to the Nginx React SPA Fargate service (`80`).
- **RDS PostgreSQL 16 (`PostgresDatabase`):** Deployed in private subnets, accessible only from `EcsSecurityGroup` on port `5432`. Flyway runs `V1__initial_schema.sql` automatically when the backend task boots.
- **ECR Repositories:** `gps-travel-alarm-backend-<env>` and `gps-travel-alarm-web-<env>`.

## Deploy via AWS CLI
```bash
aws cloudformation deploy \
  --template-file infrastructure/aws/cloudformation-ecs-rds.yml \
  --stack-name gps-travel-alarm-prod \
  --capabilities CAPABILITY_IAM \
  --parameter-overrides \
    EnvironmentName=prod \
    BackendImageUri=<ACCOUNT>.dkr.ecr.<REGION>.amazonaws.com/gps-travel-alarm-backend-prod:latest \
    WebImageUri=<ACCOUNT>.dkr.ecr.<REGION>.amazonaws.com/gps-travel-alarm-web-prod:latest \
    DbPassword=<STRONG_DB_PASSWORD> \
    JwtSecret=<STRONG_256BIT_JWT_SECRET> \
    CorsAllowedOrigins=https://your-domain.example.com
```
