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

## Set up

Open **Setup**, enter the shop name, currency, decimals (OMR 3, AED 2), VAT and the product list (`Name, price` per line), then **Save setup**.

Data lives in the browser's storage. Clearing browser data deletes it, so download the CSV regularly.

## Tests

```bash
node --test
```

## License

MIT © Faijas Thacharakkal
