# feat/F1-auth - Authentication Feature Summary

## Branch Overview
- **Branch**: `feat/F1-auth`
- **Based on**: `main`
- **Purpose**: Complete JWT-based authentication system for the Dwaya healthcare application

## Features Implemented

### API Endpoints
| Endpoint | Method | Description |
|---|---|---|
| `/api/auth/register` | POST | Public registration with name, email, password, role, and RGPD consent |
| `/api/auth/login` | POST | Public login, returns JWT token and optionally updates FCM token |
| `/api/auth/fcm-token` | PUT | Authenticated FCM token update |
| `/api/auth/logout` | POST | Authenticated logout, clears FCM token from database |

### Security
- Passwords hashed with bcrypt (12 rounds)
- JWT tokens signed with 64-character secret, valid 1 hour
- Tokens contain `id`, `role`, and `pharmacie_id`
- JWT authentication middleware on protected routes
- Role-based access guards: `requireRole()`, `requirePharmacienAttached()`

### User Roles
- `PATIENT` - Regular patients
- `AIDANT` - Caregivers/assistants  
- `PHARMACIEN` - Pharmacists with optional `pharmacie_id` attachment

### Database
- `utilisateurs` table with email uniqueness, role enum, consent tracking, pharmacy linkage
- 7 total tables: users, pharmacies, meds, stocks, prescriptions, orders, caregiver links

## Technical Details
- **Framework**: Express.js + TypeScript
- **Authentication**: jsonwebtoken + bcrypt
- **Validation**: zod
- **Database**: PostgreSQL via pg
- **Key files**:
  - `src/app.ts` - App setup with CORS, helmet, health check, auth routes
  - `src/config/jwt.ts` - JWT secret validation (min 32 chars)
  - `src/config/db.ts` - PostgreSQL connection
  - `src/middlewares/auth.ts` - JWT middleware, role-based access
  - `src/controllers/authController.ts` - Auth logic
  - `src/routes/authRoutes.ts` - Routes prefixed `/api/auth`
  - `src/db/schema.sql` - DB schema
  - `src/types/express.d.ts` - Express Request.user type

## Documentation in Repository
- `docs/verification-f1-auth.md` - Full verification report
- `docs/uml-phase0.md` - UML class diagram + auth sequence diagram
- `docs/contrat-api-F2-F5.md` - API contract (implemented vs planned F2-F5)

## Development Commands
```powershell
npm install        # Install dependencies
npm run build      # TypeScript compilation
npm run dev        # Start dev server (nodemon)
npm run start      # Start production server
npm run seed       # Populate demo data
```

## Demo Credentials (from seed)
- Password: `Password123!`
- 3 demo accounts created with different roles