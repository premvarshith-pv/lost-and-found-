# The Lost & Found Detective
**Lost something? Let AI find it.**

An AI-powered campus Lost & Found platform featuring real multi-agent collaboration, hybrid semantic + visual matching, secure ownership verification, interactive campus mapping, and administrator oversight.

## Architecture & Multi-Agent System

1. **Vision Detective** (`backend/src/ai/aiProvider.ts`): Analyzes uploaded item photos using Gemini Vision (or deterministic metadata extraction in Demo Mode) to identify category, colors, brand, and distinctive features while redacting sensitive ID/wallet info.
2. **Semantic Matching Detective** (`backend/src/ai/matchingEngine.ts`): Computes a 0–100 weighted hybrid score:
   - Category compatibility (15%)
   - Description similarity (25%)
   - Image / Visual similarity (25%)
   - Color & distinctive features (15%)
   - Location proximity (10%)
   - Time proximity (10%)
3. **Ownership Verification Detective** (`backend/src/ai/orchestrator.ts`): Generates hidden-answer challenge questions from the found-item report and evaluates claimant responses.
4. **Recovery Coordinator** (`backend/src/ai/orchestrator.ts`): Sends notifications, suggests safe campus handover desks, enforces Campus Admin approval for sensitive items, and requires explicit return confirmation.

## Setup & Running Locally

### 1. Backend
```bash
cd backend
npm install
npx prisma generate
npx prisma migrate dev --name init
npm run seed
npm run dev
```
The API runs on `http://localhost:5000`.

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```
The web app runs on `http://localhost:5173`.

## Configuring Gemini AI (Optional)
Edit `backend/.env` and set:
```env
GEMINI_API_KEY="your-actual-gemini-api-key"
GEMINI_MODEL="gemini-2.5-flash"
```
When `GEMINI_API_KEY` is omitted or empty, the platform runs in **Demo Mode** using the deterministic hybrid matching engine and clearly labels results as `DEMO`.

## Demo Credentials
- **Student:** `alex.rivera@campus.edu` / `Student@123`
- **Campus Admin:** `admin@campus.edu` / `Admin@123`
