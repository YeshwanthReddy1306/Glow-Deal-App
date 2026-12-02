import { deepStrictEqual as assertEquals } from "node:assert";
import { isMismatch, parseProductPage } from "./parse.ts";

// Shapes below mirror what Nykaa and Purplle served on 2 Dec 2026.
const nykaa = `<html><script type="application/ld+json">[{"@context":"http://schema.org","@type":"Product",
"name":"Minimalist Oil Control & Anti-Acne 10% Niacinamide Face Serum","sku":"MINIM00000316",
"offers":{"@type":"Offer","price":429,"priceCurrency":"INR","availability":"InStock"}},
{"@context":"https://schema.org/","@type":"BreadcrumbList","itemListElement":[]}]</script></html>`;

const purplle = `<script type="application/ld+json">{"@context":"https://schema.org","@type":"Product",
"name":"Minimalist 10% Niacinamide face Serum, 30 ml",
"offers":{"@type":"Offer","availability":"https://schema.org/InStock","price":"569","priceCurrency":"INR"}}</script>`;

const purplleSoldOut = `<script type="application/ld+json">{"@type":"Product","name":"Onion Hair Oil - 250 ml",
"offers":{"@type":"Offer","availability":"https://schema.org/SoldOut","price":"0","priceCurrency":"INR"}}</script>`;

Deno.test("reads Nykaa product block (array form, numeric price)", () => {
  const r = parseProductPage(nykaa)!;
  assertEquals(r.price, 429);
  assertEquals(r.inStock, true);
  assertEquals(r.name, "Minimalist Oil Control & Anti-Acne 10% Niacinamide Face Serum");
});

Deno.test("reads Purplle product block (string price, schema.org availability)", () => {
  const r = parseProductPage(purplle)!;
  assertEquals(r.price, 569);
  assertEquals(r.inStock, true);
});

Deno.test("sold out with price 0 gives no price", () => {
  const r = parseProductPage(purplleSoldOut)!;
  assertEquals(r.price, null);
  assertEquals(r.inStock, false);
});

Deno.test("no product block returns null", () => {
  assertEquals(parseProductPage("<html><body>Access Denied</body></html>"), null);
});

Deno.test("@graph and offers array", () => {
  const html = `<script type="application/ld+json">{"@graph":[{"@type":"WebPage"},{"@type":["Product"],"name":"X",
  "offers":[{"@type":"AggregateOffer","lowPrice":"199.00","highPrice":"249","availability":"InStock"}]}]}</script>`;
  const r = parseProductPage(html)!;
  assertEquals(r.price, 199);
  assertEquals(r.mrp, 249);
});

Deno.test("shade redirect is caught as a mismatch", () => {
  // Nykaa's "15 Lover" link redirected to "20 Pioneer" when we tested it.
  assertEquals(isMismatch("Maybelline Super Stay Matte Ink - 20 Pioneer", "Lover"), true);
  assertEquals(isMismatch("Maybelline Super Stay Matte Ink - 20 Pioneer", "pioneer"), false);
  assertEquals(isMismatch(null, "Lover"), true);
  assertEquals(isMismatch("anything", null), false);
});
