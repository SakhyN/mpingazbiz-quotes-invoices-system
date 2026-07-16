# AlakheBiz App — SaaS Business Management

Quotes · Invoices · Customers · Inventory — multi-tenant SaaS for small businesses.
Built by **SakhySisa IT Solutions** · 082 294 2066 · info@sakhysisa-it.co.za

## What changed from the old KhulaBiz build

The old build was a single-tenant demo (hardcoded login, one shared localStorage blob, "Mpingaz" branding baked into invoices and messages). This version is a real SaaS:

- **Multi-tenant** — every business signs up with its own account. In live mode, data is isolated per business in Firestore (`businesses/{uid}/...`) and locked down by security rules. In demo mode, each account even gets its own local data.
- **Real authentication** — Firebase Auth email/password with signup, friendly error messages, and a 14-day trial stamped on every new business.
- **Business Settings page** — each tenant sets their own name, logo, address, VAT number, default VAT %, banking details, and invoice footer note. All of it flows onto their invoices, quote printouts, WhatsApp messages, and emails automatically.
- **Dual mode** — leave `js/firebase-config.js` empty and the whole app runs offline in demo mode (perfect for client demos). Fill in the config and the same code runs live on Firebase. No other changes needed.
- **Cleanups** — `invoice.html` renamed to `invoices.html`, broken table tag fixed, sidebar order fixed and Settings added, sidebar now shows the business name and plan/trial status.

## Demo mode (works right now, no setup)

1. Upload the folder to cPanel (or open locally).
2. Open `login.html`.
3. Log in with `demo@alakhebiz.co.za` / `demo123`, or click **Create Business Account** — demo signups work fully offline, each with isolated data.

A "DEMO MODE" badge shows bottom-left so clients know data is browser-only.

## Going live (SaaS mode)

1. [console.firebase.google.com](https://console.firebase.google.com) → **Add project** (e.g. `alakhebiz-app`).
2. **Build → Authentication → Sign-in method → Email/Password → Enable**.
3. **Build → Firestore Database → Create database** (production mode, region `europe-west1` or closest).
4. **Firestore → Rules** → paste the contents of `firestore.rules` → Publish.
5. **Project settings → Your apps → Web (</>)** → register the app → copy the config values into `js/firebase-config.js`.
6. Re-upload `js/firebase-config.js` to cPanel. Done — signup on the login page now creates real, isolated business accounts.

Firebase's free Spark plan comfortably covers early customers (50K reads/20K writes per day).

## Data structure (live mode)

```
businesses/{uid}                  ← business profile + settings (one doc)
businesses/{uid}/appData/customers   { items: [...] }
businesses/{uid}/appData/quotes      { items: [...] }
businesses/{uid}/appData/invoices    { items: [...] }
businesses/{uid}/appData/inventory   { items: [...] }
```

Each collection is stored as one document holding an items array — simple, cheap on reads, and mirrors the app's data flow. Fine for SMB volumes (a 1MB doc holds thousands of invoices). If a client ever outgrows it, that collection can be split into per-record docs without touching the UI.

## Selling it

- **Trial**: every signup gets 14 days free (shown in sidebar + Settings).
- **Upgrades**: the Settings page points customers to SakhySisa IT Solutions to subscribe — you control billing manually for now (EFT/invoice), no payment gateway needed for v1.
- To mark a customer as paid up: in Firebase console, open their `businesses/{uid}` doc and set `plan` to `"Starter"` or `"Pro"`.
