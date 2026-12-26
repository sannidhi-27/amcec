# AMC WAYFINDER — Two-Portal Firebase Setup & Deployment Guide

## Architecture Summary

- **Website 1 (User Portal)**: Root Vite React app (`https://sannidhi-27.github.io/amcec/`)
  - Student, Faculty & Visitor registration + Email/Password login with mandatory email verification and password reset (`src/pages/AuthGatewayPage.tsx`, `src/services/authService.ts`).
  - Preserves 3D Outdoor Campus (`/campus`), 7-Floor Indoor Navigation Ground–6th (`/navigate`, `/explorer`, `/floors`), A* shortest & accessible routing, 2D top-down SVG + 3D First-Person walking views, QR Scanner (`jsQR` + `html5-qrcode`), VTU PDF marks parser, and Role Dashboards.
  - Cold-open QR routes `/#/checkpoint/<checkpointId>` and `/#/qr/<nodeId>` validate checkpoint status and redirect through login before starting navigation (QRs never bypass authentication).
- **Website 2 (Admin Portal)**: Separate lightweight Vite React app inside `admin-portal/` (NO 3D/Three.js dependencies).
  - Dedicated Admin Login verified strictly against Firebase Auth + Cloud Firestore `admins/{uid}`.
  - Live Users Management (search, role/department filter, sort, profile view, suspend/reactivate, sanitized CSV export), Login Monitoring (`loginEvents` + `failedLogins` across Today / 7d / 30d / custom dates), Visitor Records, Navigation/QR Analytics charts, and QR Checkpoint management & A4 print posters.

---

## Step 1: Firebase Project & Authentication Setup (Spark Free Plan)

1. In [Firebase Console](https://console.firebase.google.com/), create a project (Spark plan, $0/mo, no Cloud Functions needed).
2. Enable **Authentication → Sign-in method → Email/Password** (leave Email link optional).
3. Enable **Cloud Firestore** in Production Mode.
4. Register a **Web App** in Project Settings and copy its `firebaseConfig` values into:
   - Root `.env` (or GitHub Actions repository variables `VITE_FIREBASE_*` for Website 1)
   - `admin-portal/.env` (or Vercel/Firebase Hosting build env vars for Website 2)

```env
VITE_PUBLIC_URL=https://sannidhi-27.github.io/amcec/
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
```

5. Enable **Firebase App Check (reCAPTCHA v3)** on Cloud Firestore before production launch to protect the `failedLogins` unauthenticated audit endpoint from quota spam.

---

## Step 2: Provision the Main Administrator UID (Sannidhi)

1. In **Firebase Console → Authentication → Users**, create Sannidhi's administrator email/password user and copy the generated **UID**.
2. In **Cloud Firestore → Data**, create collection `admins`, document ID `<ADMIN_UID>`:
   ```json
   {
     "email": "sannidhi@amc.edu",
     "displayName": "Sannidhi",
     "createdAt": "<Server Timestamp>"
   }
   ```
   *(Never add `admins` write access from client code; `firestore.rules` locks `admins/{uid}` to read-only for the admin user.)*

---

## Step 3: Deploy Firestore Rules & Composite Indexes

```bash
npx -y firebase-tools@latest login
npx -y firebase-tools@latest use <YOUR_PROJECT_ID>
npx -y firebase-tools@latest deploy --only firestore:rules,firestore:indexes
```

---

## Step 4: Deploy Both Separate Websites

### Website 1 — User Portal (GitHub Pages: `https://sannidhi-27.github.io/amcec/`)
Add `VITE_FIREBASE_*` variables as GitHub Repository Variables/Secrets in `Settings → Secrets and variables → Actions`, then push `main` to run `.github/workflows/deploy.yml` (`npm ci && npm test && npm run build`).

### Website 2 — Admin Portal (`admin-portal/`)
Deploy `admin-portal/` as a completely independent site (separate Firebase Hosting site or Vercel project):

- **Option A — Firebase Hosting Second Site**:
  ```bash
  cd admin-portal
  npm ci && npm run build
  cd ..
  npx -y firebase-tools@latest hosting:sites:create amc-wayfinder-admin
  npx -y firebase-tools@latest target:apply hosting admin-portal amc-wayfinder-admin
  npx -y firebase-tools@latest deploy --only hosting:admin-portal
  ```
- **Option B — Vercel / Cloudflare Pages Separate Project**:
  Set **Root Directory** to `admin-portal`, Build Command `npm run build`, Output Directory `dist`, and configure `VITE_USER_PORTAL_URL=https://sannidhi-27.github.io/amcec/` plus `VITE_FIREBASE_*`.
