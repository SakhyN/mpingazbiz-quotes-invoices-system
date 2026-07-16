# AlakheBiz — Multi-Tenant Business Management SaaS

> Firebase-powered multi-tenant SaaS platform for South African SMEs — invoicing, quotes, client management and business analytics.

![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat&logo=javascript&logoColor=black)
![Firebase](https://img.shields.io/badge/Firebase-FFCA28?style=flat&logo=firebase&logoColor=black)
![SaaS](https://img.shields.io/badge/Architecture-Multi--Tenant_SaaS-blue?style=flat)

## 📋 Overview
AlakheBiz is a fully multi-tenant SaaS platform where each business gets isolated data, their own login and a 14-day free trial. Built with Firebase Auth + Firestore for per-tenant data isolation, with a dual-mode architecture supporting both live Firebase and localStorage demo mode.

## ✨ Features

### Core Business Tools
- 📄 Professional quote builder with VAT toggle (15%)
- 🧾 Invoice generation with PDF export
- 👥 Client management with contact history
- 📦 Product/service catalogue with pricing
- 💰 Payment tracking and revenue dashboard

### SaaS Infrastructure
- 🏢 Multi-tenant architecture — full data isolation per business
- 🔐 Firebase Auth with email/password + Google Sign-In
- ⏱ 14-day free trial with automatic expiry
- ⚙️ Business Settings page (flows into all invoices/quotes)
- 🔄 Demo mode via localStorage (no Firebase needed)

### Analytics
- 📊 Revenue charts and KPI dashboard
- 📈 Quote-to-invoice conversion tracking
- 🗓 Monthly revenue trends

## 🛠 Tech Stack
| Layer | Technology |
|---|---|
| Frontend | HTML5, CSS3, Vanilla JavaScript |
| Auth | Firebase Authentication |
| Database | Cloud Firestore (per-tenant isolation) |
| Storage | Firebase Storage |
| Demo Mode | localStorage fallback |
| PDF | Browser print-to-PDF |

## 🏗 Architecture
```
Firebase Auth
    ↓
Per-tenant Firestore path: /tenants/{uid}/...
    ↓
├── /clients
├── /quotes
├── /invoices
└── /products

Demo mode: identical structure in localStorage
Toggle: firebase-config.js → DEMO_MODE
```

## 📦 Installation
```bash
git clone https://github.com/SakhyN/alakhebiz-business-system.git
cd alakhebiz-business-system
# Demo mode works immediately — open index.html
# For live mode: add Firebase config to firebase-config.js
```

## 🎯 Target Market
South African small businesses needing affordable invoicing and business management without expensive monthly subscriptions.

## 📄 License
MIT © 2026 Sakumzi Ngqobe — SakhySisa IT Solutions
