/* ============================================================
   AlakheBiz App — Firebase Configuration
   ------------------------------------------------------------
   HOW TO GO LIVE (SaaS mode):
   1. Go to https://console.firebase.google.com → Add project
      (e.g. "alakhebiz-app")
   2. Build → Authentication → Get started → Enable Email/Password
   3. Build → Firestore Database → Create database (production mode)
   4. Firestore → Rules → paste the contents of firestore.rules
   5. Project settings → General → Your apps → Web app (</>) →
      copy the config object and paste the values below.

   LEAVE apiKey EMPTY ("") TO RUN IN DEMO MODE:
   - No Firebase needed, everything stored in this browser
   - Demo login: demo@alakhebiz.co.za / demo123
   - Sign Up also works locally (each account gets its own data)
   ============================================================ */

const ALAKHEBIZ_FIREBASE_CONFIG = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: ""
};
