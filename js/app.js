/* ============================================================
   AlakheBiz App — Core (SaaS multi-tenant data layer)
   ------------------------------------------------------------
   Modes (auto-detected from firebase-config.js):
   - LIVE mode  : Firebase Auth + Firestore. Every business that
                  signs up is a tenant — its data lives under
                  businesses/{uid}/... and is isolated by rules.
   - DEMO mode  : apiKey empty → everything in localStorage.
                  Each demo account still gets its own data key,
                  so multi-tenancy can be demonstrated offline.

   Page scripts keep using getData()/saveData() synchronously —
   this file loads the tenant's data into an in-memory cache on
   startup, then fires the "app-ready" event. saveData() writes
   the cache and persists changed collections in the background.
   ============================================================ */

const APP_BRAND = "AlakheBiz";
const SESSION_KEY = "AlakheBizSession";
const USERS_KEY = "AlakheBizUsers";          // demo-mode accounts
const TRIAL_DAYS = 14;
const COLLECTIONS = ["customers", "quotes", "invoices", "inventory"];

const IS_LIVE = typeof ALAKHEBIZ_FIREBASE_CONFIG !== "undefined" &&
                !!ALAKHEBIZ_FIREBASE_CONFIG.apiKey;

let _db = null;            // Firestore instance (live mode)
let _auth = null;          // Firebase Auth instance (live mode)
let _cache = null;         // in-memory tenant data
let _settings = null;      // business profile / settings
let _lastSaved = {};       // JSON snapshots for change detection
let _tenantId = null;      // uid (live) or email (demo)
let _saving = false;

const DEFAULT_DATA = { customers: [], quotes: [], inventory: [], invoices: [] };

const DEFAULT_SETTINGS = {
  businessName: "My Business",
  ownerName: "",
  email: "",
  phone: "",
  address: "",
  vatNumber: "",
  vatPercent: 15,
  bankName: "",
  bankAccount: "",
  bankBranch: "",
  invoiceNote: "Thank you for your business.",
  logoData: "",           // base64 logo (optional)
  plan: "Trial",
  trialEndsAt: null,
  createdAt: null
};

/* ---------------- Session ---------------- */

function getSession() {
  return JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
}
function saveSession(session) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}
function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

function logout() {
  clearSession();
  if (IS_LIVE && _auth) {
    _auth.signOut().finally(() => (window.location.href = "login.html"));
  } else {
    window.location.href = "login.html";
  }
}

/* Kept for backward compatibility — real protection happens in initApp() */
function protectPage() {}

/* ---------------- Data API (used by all page scripts) ---------------- */

function getData() {
  return _cache || JSON.parse(JSON.stringify(DEFAULT_DATA));
}

function saveData(data) {
  _cache = data;
  if (IS_LIVE) {
    persistChangedCollections();
  } else {
    localStorage.setItem(demoDataKey(), JSON.stringify(_cache));
  }
}

function getSettings() {
  return _settings || { ...DEFAULT_SETTINGS };
}

function saveSettings(settings) {
  _settings = { ...getSettings(), ...settings };
  if (IS_LIVE) {
    _db.collection("businesses").doc(_tenantId)
       .set(_settings, { merge: true })
       .catch(err => console.error("Settings save failed:", err));
  } else {
    localStorage.setItem(demoSettingsKey(), JSON.stringify(_settings));
  }
  applyBranding();
}

function bizName() {
  return (getSettings().businessName || APP_BRAND).trim() || APP_BRAND;
}

/* ---------------- Demo-mode helpers ---------------- */

function demoDataKey() {
  return `AlakheBizData_${_tenantId || "guest"}`;
}
function demoSettingsKey() {
  return `AlakheBizSettings_${_tenantId || "guest"}`;
}

function getDemoUsers() {
  const users = JSON.parse(localStorage.getItem(USERS_KEY) || "null");
  if (users) return users;
  // Pre-seed the demo account
  const seeded = [{
    email: "demo@alakhebiz.co.za",
    password: "demo123",
    businessName: "Demo Trading (Pty) Ltd",
    ownerName: "Demo User",
    createdAt: new Date().toISOString()
  }];
  localStorage.setItem(USERS_KEY, JSON.stringify(seeded));
  return seeded;
}

function saveDemoUsers(users) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

/* ---------------- Firestore persistence (live mode) ---------------- */

function persistChangedCollections() {
  if (!_db || !_tenantId) return;
  COLLECTIONS.forEach(col => {
    const json = JSON.stringify(_cache[col] || []);
    if (json !== _lastSaved[col]) {
      _lastSaved[col] = json;
      _db.collection("businesses").doc(_tenantId)
         .collection("appData").doc(col)
         .set({ items: _cache[col] || [], updatedAt: new Date().toISOString() })
         .catch(err => {
           console.error(`Save failed (${col}):`, err);
           showSyncError();
         });
    }
  });
}

function showSyncError() {
  let bar = document.getElementById("syncErrorBar");
  if (!bar) {
    bar = document.createElement("div");
    bar.id = "syncErrorBar";
    bar.style.cssText = "position:fixed;bottom:14px;right:14px;background:#b91c1c;color:#fff;padding:10px 16px;border-radius:10px;font-size:13px;z-index:9999;box-shadow:0 8px 20px rgba(0,0,0,.3);";
    bar.textContent = "⚠ Could not sync to cloud. Check your connection.";
    document.body.appendChild(bar);
    setTimeout(() => bar.remove(), 6000);
  }
}

/* ---------------- Firebase bootstrap (live mode) ---------------- */

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = resolve;
    s.onerror = () => reject(new Error("Failed to load " + src));
    document.head.appendChild(s);
  });
}

async function initFirebase() {
  if (window.firebase && firebase.apps && firebase.apps.length) {
    _auth = firebase.auth();
    _db = firebase.firestore();
    return;
  }
  const v = "10.14.1";
  await loadScript(`https://www.gstatic.com/firebasejs/${v}/firebase-app-compat.js`);
  await loadScript(`https://www.gstatic.com/firebasejs/${v}/firebase-auth-compat.js`);
  await loadScript(`https://www.gstatic.com/firebasejs/${v}/firebase-firestore-compat.js`);
  firebase.initializeApp(ALAKHEBIZ_FIREBASE_CONFIG);
  _auth = firebase.auth();
  _db = firebase.firestore();
}

function waitForAuthUser() {
  return new Promise(resolve => {
    const unsub = _auth.onAuthStateChanged(user => {
      unsub();
      resolve(user);
    });
  });
}

/* ---------------- Tenant data loading ---------------- */

async function loadTenantDataLive() {
  const bizRef = _db.collection("businesses").doc(_tenantId);

  const profileSnap = await bizRef.get();
  _settings = profileSnap.exists
    ? { ...DEFAULT_SETTINGS, ...profileSnap.data() }
    : { ...DEFAULT_SETTINGS };

  const dataSnap = await bizRef.collection("appData").get();
  _cache = JSON.parse(JSON.stringify(DEFAULT_DATA));
  dataSnap.forEach(doc => {
    if (COLLECTIONS.includes(doc.id)) {
      _cache[doc.id] = doc.data().items || [];
    }
  });
  COLLECTIONS.forEach(col => (_lastSaved[col] = JSON.stringify(_cache[col])));
}

function loadTenantDataDemo() {
  _cache = JSON.parse(localStorage.getItem(demoDataKey()) || "null") ||
           JSON.parse(JSON.stringify(DEFAULT_DATA));
  _settings = JSON.parse(localStorage.getItem(demoSettingsKey()) || "null") ||
              null;

  if (!_settings) {
    // First login for this demo account → build settings from account
    const session = getSession() || {};
    _settings = {
      ...DEFAULT_SETTINGS,
      businessName: session.businessName || "Demo Trading (Pty) Ltd",
      ownerName: session.ownerName || "",
      email: session.email || "",
      createdAt: new Date().toISOString(),
      trialEndsAt: addDays(new Date(), TRIAL_DAYS).toISOString()
    };
    localStorage.setItem(demoSettingsKey(), JSON.stringify(_settings));
  }
}

function addDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

/* ---------------- UI: branding + mode banner ---------------- */

function applyBranding() {
  const nameEl = document.getElementById("sidebarBizName");
  if (nameEl) nameEl.textContent = bizName();

  const planEl = document.getElementById("sidebarPlan");
  if (planEl) {
    const s = getSettings();
    let label = s.plan || "Trial";
    if (label === "Trial" && s.trialEndsAt) {
      const daysLeft = Math.max(0, Math.ceil((new Date(s.trialEndsAt) - new Date()) / 86400000));
      label = `Trial · ${daysLeft} day${daysLeft === 1 ? "" : "s"} left`;
    }
    planEl.textContent = label;
  }
}

function showDemoBanner() {
  if (IS_LIVE) return;
  const bar = document.createElement("div");
  bar.style.cssText = "position:fixed;bottom:14px;left:14px;background:#0f172a;color:#fbbf24;padding:8px 14px;border-radius:10px;font-size:12px;z-index:9999;box-shadow:0 8px 20px rgba(0,0,0,.25);";
  bar.innerHTML = "🧪 <strong>DEMO MODE</strong> — data stored in this browser only";
  document.body.appendChild(bar);
}

/* ---------------- App startup ---------------- */

async function initApp() {
  const page = window.location.pathname.split("/").pop() || "index.html";
  const isLoginPage = page === "login.html" || page === "" || page === "index.html";

  try {
    if (IS_LIVE) {
      await initFirebase();

      if (isLoginPage) {
        document.dispatchEvent(new Event("app-ready"));
        return;
      }

      const user = await waitForAuthUser();
      if (!user) {
        window.location.href = "login.html";
        return;
      }
      _tenantId = user.uid;
      saveSession({ email: user.email, uid: user.uid, loginTime: new Date().toISOString() });
      await loadTenantDataLive();
    } else {
      if (isLoginPage) {
        document.dispatchEvent(new Event("app-ready"));
        return;
      }
      const session = getSession();
      if (!session || !session.email) {
        window.location.href = "login.html";
        return;
      }
      _tenantId = session.email.toLowerCase();
      loadTenantDataDemo();
      showDemoBanner();
    }

    applyBranding();
    document.dispatchEvent(new Event("app-ready"));
  } catch (err) {
    console.error("AlakheBiz startup error:", err);
    alert("Could not load your business data. Please refresh or try again.\n\n" + err.message);
  }
}

document.addEventListener("DOMContentLoaded", initApp);
