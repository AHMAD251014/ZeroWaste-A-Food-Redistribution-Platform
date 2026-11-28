# ZeroWaste — Food Waste Management & Redistribution Platform

**Tagline:** Save Food, Share Hope.  
**Academic Context:** Final Year Project (2025–2026) · Department of Computer Science · Sindh Madarsatul Islam University (SMIU), Karachi  
**Supervisor:** Sir Azeem Inam  
**Students:** Hafsa Kareem, Waqar Ali, Aliyan Pervaiz

## Architecture Overview
- **Frontend:** React 19, TypeScript, Tailwind CSS v4, `@vis.gl/react-google-maps` (`AdvancedMarker`, `PlaceAutocompleteElement`, `Route.computeRoutes`), Recharts, jsPDF
- **Backend Server (`server.ts`):** Express + Vite middleware serving `/api/config`, `/api/server-time`, and `/api/ai/analyze-food` (`@google/genai` `gemini-4-hydrogen` multimodal visual food triage)
- **Database & Auth:** Firebase Authentication (Google Sign-In), Cloud Firestore (`firebase-blueprint.json`, `firestore.rules`)

## Firestore Collections
- `users/{uid}` (non-PII public profile) & `users/{uid}/private/info` (isolated email, phone, address)
- `ngos/{uid}` (registration number, verification documents, service radius, coordinates, `pending | verified | rejected`)
- `donations/{donationId}` (food details, units, allergens, pickup deadline, coordinates, status lifecycle)
- `requests/{requestId}` (atomic request quantities, SHA-256 pickup code hash, status tracking)
- `notifications/{notificationId}`, `reviews/{reviewId}`, `ai_verifications/{verificationId}`, `reports/{reportId}`, `announcements/{announcementId}`

## Setup & Commands
1. Configure secrets in `.env` (see `.env.example`): `GEMINI_API_KEY`, `VITE_GOOGLE_MAPS_API_KEY`.
2. Install dependencies: `npm install`
3. Run development server on port 3000: `npm run dev`
4. Type-check and build for production: `npm run lint && npm run build`
5. Lint Firestore security rules: `npx eslint firestore.rules`
