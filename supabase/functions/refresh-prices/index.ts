// Scheduled price refresh. Called every 10 minutes by pg_cron with the x-cron-secret header.
// Store pages (Nykaa, Purplle) are requested by the database itself via pg_net
// (see enqueue_page_fetches); this function parses what came back, calls official APIs,
// and sends price-drop alerts.
// Fetch rules we keep to:
//  - only product pages that the store's robots.txt allows
//  - an honest User-Agent that names us
//  - at most 3 pages per store every 10 minutes
//  - stores that refuse us (Tira, Myntra) or ask for API-only access (Amazon) are not fetched at all

import { createClient } from "npm:@supabase/supabase-js@2";
import { isMismatch, parseProductPage, type ParsedOffer } from "./parse.ts";
import { fetchFlipkart, flipkartConfigured } from "./flipkart.ts";

const PAUSE_MS = 2500;
const BATCH = 30;

type Listing = { listing_id: string; store_id: string; url: string; external_id: string | null; expect_text: string | null };
type FetchedPage = { listing_id: string; expect_text: string | null; status_code: number | null; content: string | null; error_msg: string | null };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function refreshOne(l: Listing): Promise<ParsedOffer> {
  if (l.store_id === "flipkart") {
    if (!flipkartConfigured()) throw new Error("flipkart_not_configured");
    if (!l.external_id) throw new Error("flipkart_missing_pid");
    return await fetchFlipkart(l.external_id);
  }
  throw new Error("store_not_supported");
}

async function sendPush(tokens: string[], title: string, body: string, data: Record<string, unknown>) {
  if (tokens.length === 0) return;
  await fetch("https://exp.host/--/api/v2/push/send", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(tokens.map((to) => ({ to, title, body, data, sound: "default" }))),
  });
}

Deno.serve(async (req) => {
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });

  // The shared secret lives in Supabase Vault; pg_cron sends it, we compare it in the database.
  const given = req.headers.get("x-cron-secret") ?? "";
  const { data: ok } = await db.rpc("check_cron_secret", { p: given });
  if (!given || ok !== true) return new Response("unauthorized", { status: 401 });

  const results: Record<string, { ok: number; failed: number; mismatched: number }> = {};

  // 1) Store pages fetched by the database (pg_net) since the last run: parse and record.
  const { data: pages, error: pagesErr } = await db.rpc("take_fetched_pages", { lim: 40 });
  if (pagesErr) return new Response(JSON.stringify({ error: pagesErr.message }), { status: 500 });
  const pr = (results["pages"] = { ok: 0, failed: 0, mismatched: 0 });
  for (const p of (pages ?? []) as FetchedPage[]) {
    let err: string | null = null;
    let o: ParsedOffer | null = null;
    if (p.error_msg) err = p.error_msg.slice(0, 200);
    else if (p.status_code !== 200) err = `http_${p.status_code}`;
    else if (!(o = parseProductPage(p.content ?? ""))) err = "no_product_data";
    if (err || !o) {
      pr.failed++;
      await db.rpc("record_offer", {
        p_listing: p.listing_id, p_price: null, p_mrp: null, p_in_stock: null,
        p_name: null, p_mismatch: false, p_error: err ?? "unknown",
      });
      continue;
    }
    const mismatch = isMismatch(o.name, p.expect_text);
    await db.rpc("record_offer", {
      p_listing: p.listing_id, p_price: o.price, p_mrp: o.mrp, p_in_stock: o.inStock,
      p_name: o.name, p_mismatch: mismatch, p_error: null,
    });
    mismatch ? pr.mismatched++ : pr.ok++;
  }

  // 2) API-based stores (Flipkart now; Amazon once eligible). Skipped entirely until credentials exist.
  const { data: queue, error } = flipkartConfigured()
    ? await db.rpc("next_listings_to_refresh", { lim: BATCH })
    : { data: [], error: null };
  if (error) return new Response(JSON.stringify({ error: error.message }), { status: 500 });

  // Group by store so each store gets requests one after another, with pauses; stores run in parallel.
  const byStore = new Map<string, Listing[]>();
  for (const l of (queue ?? []) as Listing[]) {
    byStore.set(l.store_id, [...(byStore.get(l.store_id) ?? []), l]);
  }

  await Promise.all(
    [...byStore.entries()].map(async ([store, items]) => {
      const r = (results[store] = { ok: 0, failed: 0, mismatched: 0 });
      for (const [i, l] of items.entries()) {
        if (i > 0) await sleep(PAUSE_MS);
        try {
          const o = await refreshOne(l);
          const mismatch = isMismatch(o.name, l.expect_text);
          await db.rpc("record_offer", {
            p_listing: l.listing_id, p_price: o.price, p_mrp: o.mrp, p_in_stock: o.inStock,
            p_name: o.name, p_mismatch: mismatch, p_error: null,
          });
          mismatch ? r.mismatched++ : r.ok++;
        } catch (e) {
          r.failed++;
          await db.rpc("record_offer", {
            p_listing: l.listing_id, p_price: null, p_mrp: null, p_in_stock: null,
            p_name: null, p_mismatch: false, p_error: String((e as Error).message ?? e).slice(0, 200),
          });
        }
      }
    }),
  );

  // Price alerts
  const { data: due } = await db.rpc("due_alerts");
  let notified = 0;
  for (const a of due ?? []) {
    const label = a.variant_label ? ` (${a.variant_label})` : "";
    await sendPush(
      [a.push_token],
      "Price drop!",
      `${a.brand} ${a.product_name}${label} is now ₹${a.price} on ${a.store_name}. Your alert was ₹${a.target_price}.`,
      { variantId: a.variant_id },
    );
    await db.rpc("mark_alert_sent", { p_install: a.install_id, p_variant: a.variant_id });
    notified++;
  }

  return new Response(JSON.stringify({ checked: queue?.length ?? 0, results, notified }), {
    headers: { "Content-Type": "application/json" },
  });
});
