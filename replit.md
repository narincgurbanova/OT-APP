# GEPZafiro OT Cybersecurity Program

## Overview

GEPZafiro OT Cybersecurity Program is a comprehensive Operational Technology Cyber Security Management System designed for industrial environments. The system implements audit-grade security controls aligned with IEC 62443, NIST CSF 2.0, ISO 27019, and Dubai DESC ISR standards. It manages governance frameworks, risk assessment, asset inventory, incident response, network segmentation, supplier management, and compliance reporting for critical infrastructure operations.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
The client application uses React with TypeScript and Vite for fast development builds. The UI is built with shadcn/ui components and Tailwind CSS for consistent styling. State management is handled through TanStack Query for server state and React hooks for local state. The application follows a component-based architecture with reusable UI components and page-level routing using Wouter.

### Backend Architecture  
The server is built with Express.js and TypeScript, using a traditional REST API pattern. The architecture separates concerns into distinct modules: authentication, storage, policy engine, job scheduling, and reporting. Middleware handles request logging, authentication, and audit trails. The application uses a service layer pattern for business logic and data access.

### Database Design
Uses SQLite with WAL (Write-Ahead Logging) mode for ACID compliance and performance. Database operations are handled through Drizzle ORM with schema definitions in TypeScript. The schema includes comprehensive models for users, sites, zones, conduits, assets, risks, frameworks, controls, events, incidents, suppliers, and audit logs. Database migrations are managed through Drizzle Kit.

### Authentication & Authorization
JWT-based authentication with role-based access control (RBAC). Four permission levels: Viewer (read-only), Analyst (basic operations), Engineer (data management), and Admin (full system access). Password hashing uses bcrypt with token-based session management. All write operations require appropriate role permissions.

### Job Scheduling System
Background jobs use node-cron with persistent state tracking in SQLite. Includes nightly KPI computation and risk assessment, hourly baseline drift detection, and on-demand report generation. Job concurrency is managed to prevent overlapping executions with structured logging for monitoring.

### Policy Engine
Real-time policy evaluation for network flows and security events. Supports rule-based and anomaly detection policies with configurable actions (email, syslog, webhook, ticketing). Processes ingested flow data against defined security policies for automated threat detection and response.

### Audit & Compliance System
Comprehensive audit logging captures all write operations with before/after JSON diffs using jsondiffpatch. Includes tamper-evident storage with SHA-256 hashing and hash chains. Evidence vault manages file uploads with integrity verification and hash manifests for compliance reporting.

### Reporting System
Multi-format report generation supporting Executive, Compliance, and Operations reports in PDF format using PDFKit. Audit Pack functionality creates comprehensive ZIP archives containing reports, CSV/JSON exports, and evidence manifests with hash verification for regulatory compliance.

## External Dependencies

### Database & ORM
- SQLite database with better-sqlite3 driver for embedded database functionality
- Drizzle ORM for type-safe database operations and schema management
- Drizzle Kit for database migrations and schema evolution

### Frontend Libraries
- React 18 with TypeScript for component-based UI development
- TanStack Query for server state management and caching
- Radix UI primitives for accessible component foundations
- Tailwind CSS for utility-first styling approach
- Wouter for lightweight client-side routing

### Backend Framework & Utilities  
- Express.js for REST API server implementation
- Multer for file upload handling and processing
- JWT (jsonwebtoken) for authentication token management
- bcrypt for secure password hashing
- node-cron for scheduled background job execution

### Development & Build Tools
- Vite for fast frontend development and optimized builds
- TypeScript compiler for type checking and compilation
- ESBuild for server-side JavaScript bundling
- PostCSS with Autoprefixer for CSS processing

### Reporting & File Processing
- PDFKit for server-side PDF document generation
- Archiver for creating ZIP files and audit pack assemblies
- jsondiffpatch for tracking and storing data change history
- crypto module for hash generation and integrity verification

### Replit-Specific Integration
- Replit runtime error overlay for development debugging
- Replit cartographer plugin for enhanced development experience
- Environment-aware configuration for Replit deployment