# Kindness & Care

Website for **Kindness & Care** — home care, longevity, training and support during stays in Braga, Porto and Viana do Castelo. Portuguese and English. University of Minho spin-off.

Stack: React (Create React App) + Web3Forms for contact emails.

---

## How contact works

There are **two forms**, with different jobs. Both send email through Web3Forms (`POST https://api.web3forms.com/submit`).

### 1. Contactos (`/contactos` · `/en/contacts`)

**For:** general enquiries and home-care leads.

| Need | What happens |
|------|----------------|
| Support **today** | Phone and WhatsApp are primary. Choosing “preciso de apoio hoje” shows call/WhatsApp CTAs. |
| Information / quote | Fill the form (name, email, phone, subject, message). Reply target: within 24h on business days. |
| **Pousadas** stay | Do **not** use this form. Choosing “Pousadas de Portugal” as subject steers the user to the dedicated Pousadas page. |

Also reachable from the home CTA, footer, and service pages (sometimes with `?assunto=...` prefilled).

### 2. Pousadas de Portugal (`/pousadas-portugal` · `/en/pousadas-portugal`)

**For:** guests who need care **during a stay** at a partner pousada.

Collects: name, phone (with country code), email, which pousada, check-in / check-out, and a free-text description of the service. Call/WhatsApp remain available as a fallback.

### Shared delivery

| `_type` | Page | Email subject style |
|---------|------|---------------------|
| `contacto` | Contactos | Novo Contacto Website |
| `pousadas` | Pousadas form | Pedido Pousadas de Portugal |

Anti-spam: honeypot + minimum time before submit. Privacy consent required.

---

## Local development

```bash
cp .env.example .env   # then fill REACT_APP_WEB3FORMS_ACCESS_KEY
npm install
npm start              # React on :3000 — forms work with Web3Forms from localhost
```

### Useful scripts

| Command | Purpose |
|---------|---------|
| `npm start` | Frontend |
| `npm test` | Jest tests |
| `npm run build` | Production build + SEO prerender |
| `npm run convert-images` | Image conversion helper |

---

## Environment

Copy `.env.example` → `.env`. Never commit `.env`. On Vercel, set the same keys in Project → Settings → Environment Variables.

| Variable | Required | Notes |
|----------|----------|--------|
| `REACT_APP_WEB3FORMS_ACCESS_KEY` | Yes | From [web3forms.com](https://web3forms.com) after verifying `geral@kindnesscare.pt`. Public by design. |
| `CORS_ORIGIN` | No (forms) | e.g. `https://www.kindnesscare.pt` |
| `REACT_APP_GA_MEASUREMENT_ID` | No | Google Analytics 4 |

---

## Deploy (Vercel)

1. Import the repo in Vercel (uses `vercel.json`: build → `build/`).
2. Set `REACT_APP_WEB3FORMS_ACCESS_KEY` (and GA if used).
3. Redeploy so Create React App bakes the key into the build.

Validate after deploy: `/`, `/contactos`, `/en`, `/pousadas-portugal`, `/og-image.jpg`.

---

## Project map

```
src/pages/          Page screens (Home, Contacts, Pousadas, services, legal…)
src/components/     Shared UI (nav, footer, forms helpers, SEO…)
src/hooks/          useContactForm, useAntiSpam
src/i18n/           PT/EN copy and routes
src/images/         Photos and partner logos
scripts/            prerender-seo, convert-images
public/             Static assets copied into build
```

Forms: `useContactForm` → Web3Forms → inbox verified when creating the access key.
