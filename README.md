# Pizza POS – WhatsApp-to-POS Dashboard

Next.js (App Router) + MongoDB (Mongoose). Frontend and backend live in one app.

## Folder structure

```
app/
  layout.js, page.js, globals.css
  api/
    dashboard/route.js              GET  today's sales + pending count + orders
    orders/manual/route.js          POST create manual order
    orders/[id]/route.js            PATCH set amount on a pending order (for "needs review")
    orders/[id]/complete/route.js   PATCH complete (atomic, counted once)
    orders/[id]/cancel/route.js     PATCH cancel
    menu/route.js, menu/[id]/route.js
    deals/route.js, deals/[id]/route.js
    webhooks/whatsapp/route.js      POST incoming WhatsApp order (+ GET Meta verify)
components/  Dashboard, Header, LiveOrders, ManualOrder, MenuTab, DealsTab
lib/         mongodb.js (singleton), dates.js, orderBuilder.js (text parser), sales.js, ...
models/      MenuItem, Deal, Order, DailySale
scripts/seed.mjs   optional sample menu + deal
```

## Run locally

```bash
npm install
cp .env.example .env.local     # then put your MongoDB connection string in MONGODB_URI
npm run seed                   # optional: sample menu + "Family Deal"
npm run dev                    # http://localhost:3000
```

## Test a WhatsApp order

With the dashboard open in the browser (click anywhere once so the browser allows sound):

```bash
curl -X POST http://localhost:3000/api/webhooks/whatsapp \
  -H "Content-Type: application/json" \
  -d '{"from":"+923001234567","message":"2 margherita pizza and 1 cold drink"}'
```

PowerShell:

```powershell
Invoke-RestMethod -Method Post -Uri http://localhost:3000/api/webhooks/whatsapp `
  -ContentType "application/json" `
  -Body '{"from":"+923001234567","message":"2 margherita pizza and 1 cold drink"}'
```

Structured payload (no text parsing):

```json
{ "from": "+923001234567", "items": [{ "name": "Cold Drink", "quantity": 2 }], "deal": "Family Deal" }
```

The order appears within ~4 seconds with a banner, chime and highlight. Text that can't be fully
matched to menu items is saved as **needs review**; set its amount in the order card, then complete it.

## Notes

- "Today" uses `SHOP_TIMEZONE` (default `Asia/Karachi`).
- Optional `WEBHOOK_SECRET`: if set, requests must send header `x-webhook-secret`.
- Meta WhatsApp Cloud API payloads are also understood (set `WHATSAPP_VERIFY_TOKEN` for the GET handshake).
- To receive real WhatsApp messages the app must be reachable from the internet (deploy it, or use a tunnel such as ngrok).
