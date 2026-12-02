# Glowdeal

A price-comparison app for beauty and personal care in India (skincare, makeup, haircare).
Search a product, choose its exact size or shade, and see the price on every store, with the best one on top.

```
app/        React Native + Expo (SDK 58) Android app, Expo Router
supabase/   Database migrations, seed catalogue, and the refresh-prices edge function
```

## What works today

| Store    | Live price | How |
|----------|-----------|-----|
| Purplle  | ✅ yes | Reads the public product page's structured price data |
| Nykaa    | ⚠️ partly | Same approach. Nykaa started refusing our requests (HTTP 403) after a short burst; the fetcher backs off automatically and retries over hours |
| Flipkart | ⏳ after you sign up | Official Flipkart Affiliate API. Code is written; needs your API token (below) |
| Amazon   | ⏳ later | Official Creators API, which needs 10 qualifying sales in 30 days first |
| Tira, Myntra | ❌ | Both refuse automated requests. We don't try to get around that. |

All page fetches use an honest bot name (`GlowdealBot`), only fetch URLs allowed by each store's
`robots.txt`, and are limited to 2 pages per store every 10 minutes.

## How prices flow

1. `listings` maps each exact variant (e.g. *Maybelline Matte Ink, shade 15 Lover*) to one URL per store.
   `expect_text` is a word the store's own product name must contain (e.g. `Lover`).
2. Every 10 min, `enqueue_page_fetches()` (pg_cron + pg_net) requests a few store pages from the database server.
3. 3 min later, pg_cron calls the `refresh-prices` edge function, which:
   - parses the pages' schema.org `Product` data (`parse.ts`),
   - hides the price if the page turned out to be a different shade or size (`isMismatch`),
   - calls the Flipkart API for Flipkart listings (once configured),
   - writes `offers` (latest) and `price_history` (only on change),
   - sends Expo push notifications for price alerts that were hit.

## Run the app on your phone

```bash
cd app
npm install
npx expo start
```
Scan the QR code with **Expo Go** on Android. Search, compare, wishlist and alerts all work.
Push notifications need a development build (Expo Go on Android doesn't support them):

```bash
npx eas-cli@latest login
npx eas-cli@latest init          # adds your EAS projectId to app.json
npx eas-cli@latest build --profile development --platform android
```

## Turn on Flipkart prices

1. Register at affiliate.flipkart.com, then go to **API > API Token** and generate a token.
2. In Supabase: **Edge Functions > Secrets**, add `FLIPKART_AFFILIATE_ID` (your tracking id) and `FLIPKART_AFFILIATE_TOKEN`.
3. For each Flipkart listing, set `external_id` to Flipkart's product id (the `pid=` value in the product URL).
   ```sql
   update listings set external_id = 'XXXXXXXXXXXXXXXX' where store_id = 'flipkart' and url like '%itm50b8203a314d8%';
   ```
The Flipkart adapter (`supabase/functions/refresh-prices/flipkart.ts`) is written from Flipkart's public API docs
and hasn't been run against a live token yet. Check the first results in the `offers` table.

## Affiliate links (earn on every Buy tap)

Each store can have an affiliate link template. The app's Buy button wraps the product link in it.
`{url}` is replaced with the URL-encoded product link, `{raw_url}` with the link as-is.

```sql
-- example shape only; copy the exact deep-link format from your network's dashboard
update stores set affiliate_template = 'https://example-network.com/redirect?pub=YOUR_ID&url={url}' where id = 'nykaa';
```
No app update is needed; new links take effect on the next app launch. Leave it `null` to use the plain store link.

Nykaa price data: Nykaa has no public price API. INRDeals says its "Super Affiliates" get access to a
Nykaa Beauty API, so that's the one lead worth asking about. Cuelinks and Nykaa's own NAP give
links and commission, not prices.

## Add products

Add a row to `products`, one row per size/shade to `variants`, and one row per store to `listings`
(see `supabase/seed.sql` for the pattern). Always open the store link yourself first: stores often
redirect a shade link to a different shade.

## Checks

```bash
cd supabase/functions/refresh-prices && deno test parse_test.ts   # parser tests
cd app && npx tsc --noEmit && npm run lint                         # app type-check + lint
cd app && npx expo export --platform android                       # Android bundle builds
```

## Security notes

- The app has no login. Each install creates a random `install_id`, kept on the phone, and uses it as
  the key for its wishlist and alerts. The tables themselves can't be read from the app.
- The Supabase publishable key in `app/src/lib/supabase.ts` is public by design.
- The cron secret lives in Supabase Vault (`refresh_prices_cron_secret`) and is not in this repo.
