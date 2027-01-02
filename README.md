# POS Lite

A free, **offline point of sale** for a small counter: a café, a grocery, a stall at an event. Open it in a browser, add it to the home screen, and sell.

**Live demo:** https://itsmefaijas.github.io/pos-lite/

- Product buttons with search, quantity +/−
- VAT included in prices or added on top (5% by default)
- Cash received, quick-cash buttons and the change to give back
- 80 mm receipt printing (works with most thermal printers through the browser print dialog)
- Today's summary: number of sales, total, VAT, cash and card; void a sale
- CSV export of all sales for your accountant
- Installable web app with an offline cache; data stays on the device
- Money worked out in whole baisa/fils, so totals never drift
- Product categories as quick filter buttons; press Enter in search to add the first match
- Optional stock count per product: stock goes down with each sale, back up on a void, and low items are flagged
- Discount on the sale (% or amount), worked out before VAT, and a note on the receipt (table, customer)
- Hold a sale and bring it back later, for queues and tables
- Cash + card split payment
- Reprint any receipt, and a VAT number on the receipt
- Any past day's figures: discounts, voids, average sale, best sellers and sales by hour
- Close the day: opening cash, cash paid out and counted cash show whether the drawer is over or short, with a printable day report
- Download and restore a full backup (setup and sales)

## Set up

Open **Setup**, enter the shop name, currency, decimals (RO 3, AED 2), VAT and the product list (`Name, price` per line, or `Name, price, category, stock`), then **Save setup**.

Data lives in the browser's storage. Clearing browser data deletes it, so download the CSV regularly.

## Tests

```bash
node --test
```

## License

MIT © Faijas · AutoTechServe
