# GEPZAFIRO OT - Cybersecurity Management System

## Quick Start Guide

### Prerequisites
- Node.js 18+ 
- npm or yarn
- PostgreSQL database (or use SQLite for development)

### Installation Steps

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Environment Setup**
   Create `.env` file in root directory:
   ```env
   NODE_ENV=development
   DATABASE_URL=sqlite:./data/gepzafiro.db
   JWT_SECRET=your-secure-jwt-secret-here
   PORT=5000
   ```

3. **Database Setup**
   ```bash
   # Push database schema
   npm run db:push
   
   # Seed initial data
   npm run seed
   ```

4. **Start Application**
   ```bash
   npm run dev
   ```

5. **Access Application**
   - Open browser to http://localhost:5000
   - Default login: development mode (no auth required)

### Features Included
- ✅ 66 MITRE ATT&CK for ICS security controls
- ✅ 10 compliance frameworks (NIST, IEC 62443, etc.)
- ✅ Comprehensive dashboard with 12 metrics
- ✅ Asset management and risk assessment
- ✅ Incident response and event monitoring
- ✅ Evidence vault and audit trails
- ✅ Network segmentation and vulnerability tracking
- ✅ Automated framework synchronization

### Architecture
- **Frontend**: React + TypeScript + Tailwind CSS
- **Backend**: Express.js + TypeScript + SQLite/PostgreSQL
- **Database**: Drizzle ORM with comprehensive schema
- **Authentication**: JWT-based with role-based access control

### Production Deployment
1. Set NODE_ENV=production
2. Configure PostgreSQL database
3. Set secure JWT_SECRET
4. Run `npm run build` for optimized build

### Support
- Framework sync: Automated MITRE ATT&CK updates
- Evidence vault: Secure file storage with integrity checking
- Audit system: Comprehensive logging and compliance reporting