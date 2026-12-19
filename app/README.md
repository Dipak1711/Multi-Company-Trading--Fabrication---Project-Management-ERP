# NEXORA ERP — Complete Business Management System

Run: `npm install && npm run dev` (build: `npm run build`). All data lives in browser LocalStorage; export/import JSON from Settings → Backup & Restore.

Sign in (password for all: `nexora@123`) — or use the Quick access tiles on the login page.
rajesh (Super Admin) · meera (Company Admin) · nilesh (Accounts) · hardik (Purchase) · pooja (Sales) · amit (Project Manager) · sagar (Site Engineer, mobile app) · imran (Fabrication) · vikram (Store)

Structure
- Home Dashboard: three division cards (Trading / Fabrication / Projects) + overall KPIs
- Trading Management: dashboard, CRM & Sales, Purchase & Procurement, Inventory & Stock (incl. stock & intercompany transfers), reports
- Fabrication Management: dashboard, Product Master, Raw Material (pipe size / thickness / brand), Production, Quality Control, reports
- Project Management: dashboard, Projects, Work Orders, Site Operations, Daily Reports, Site Expenses, Project Reports
- Common Management: Accounting, HR & Payroll, Report Studio, Reports & Documents, Settings
Old URLs (e.g. /crm/invoices, /studio) redirect to their new location. One stock ledger serves all three divisions.

Walkthrough
1. Home → open each division card; switch company from the top bar.
2. Trading → Inventory → Intercompany Transactions: LK Engineering holds 100 HDPE pipes bought for ₹5,00,000 → transfer to Siddhi Plastic.
3. Projects → Project Master → open a project; Planning shows projected finish dates.
4. Common → Report Studio → client Excel template → Generate.
5. Sign in as `sagar` for the mobile Site Engineer app.
