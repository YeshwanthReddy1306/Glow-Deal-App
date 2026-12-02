-- Starter catalogue: 6 products, 9 exact variants, 17 store listings (checked by hand, 2 Dec 2026).
-- expect_text = words the store's own product name must contain. If a store redirects a link to a
-- different shade or size, the price is hidden instead of shown wrongly.
--
-- Matching notes from building this list:
--  * Nykaa's "15 Lover" link actually serves "20 Pioneer", so it is mapped to Pioneer.
--  * Nykaa's Eyeconic Kajal link serves "Sparkling Black", not "Deep Black".
--  * Purplle lists the same product several times under slightly different URLs; pick the one in stock.
--  * Flipkart listings need the product id (pid) in external_id before prices load (see README).

do $$
declare p uuid; v uuid;
begin
  insert into products(brand,name,category,subcategory) values ('Minimalist','10% Niacinamide Face Serum','skincare','Serum') returning id into p;
  insert into variants(product_id,size_value,size_unit,mrp) values (p,30,'ml',599) returning id into v;
  insert into listings(variant_id,store_id,url,expect_text) values
    (v,'nykaa','https://www.nykaa.com/product/p/1067995','Niacinamide'),
    (v,'purplle','https://www.purplle.com/product/minimalist-niacinamide-10-percentage-serum-for-blemishes-acne-marks-oil-balancing-acne-and-dark-spot-with-zinc','Niacinamide'),
    (v,'flipkart','https://www.flipkart.com/minimalist-10-niacinamide-face-serum-acne-marks-blemishes-prone-skin/p/itm50b8203a314d8','Niacinamide');

  insert into products(brand,name,category,subcategory) values ('Cetaphil','Gentle Skin Cleanser','skincare','Cleanser') returning id into p;
  insert into variants(product_id,size_value,size_unit,mrp) values (p,125,'ml',429) returning id into v;
  insert into listings(variant_id,store_id,url,expect_text) values
    (v,'nykaa','https://www.nykaa.com/22030/p/22030','Gentle Skin Cleanser'),
    (v,'purplle','https://www.purplle.com/product/cetaphil-gentle-skin-cleanser-125-ml-71-12','125'),
    (v,'flipkart','https://www.flipkart.com/a/p/itm11E8B0AE2CFA8','Gentle Skin Cleanser');

  insert into products(brand,name,category,subcategory) values ('The Derma Co','1% Hyaluronic Sunscreen Aqua Gel SPF 50','skincare','Sunscreen') returning id into p;
  insert into variants(product_id,size_value,size_unit,mrp) values (p,50,'g',499) returning id into v;
  insert into listings(variant_id,store_id,url,expect_text) values
    (v,'nykaa','https://www.nykaa.com/the-derma-co-1-hyaluronic-sunscreen-aqua-ultra-light-gel-with-spf-50-pa-for-broad-spectrum/p/2777158','Aqua Gel'),
    (v,'purplle','https://www.purplle.com/product/1-percentage-hyaluronic-sunscreen-aqua-ultra-light-gel-with-spf-50-pa-for-broad-spectrum-uv-a-uv-b-and-blue-light-protection-50g','Aqua Gel'),
    (v,'flipkart','https://flipkart.com/derma-co-1-hyaluronic-sunscreen-aqua-ultra-light-gel-spf-50-pa-broad-spectrum-uv-a-b-blue-protection/p/itme144324f59479','Aqua');

  insert into products(brand,name,category,subcategory) values ('Mamaearth','Onion Hair Oil with Redensyl','haircare','Hair Oil') returning id into p;
  insert into variants(product_id,size_value,size_unit,mrp) values (p,150,'ml',419) returning id into v;
  insert into listings(variant_id,store_id,url,expect_text) values
    (v,'nykaa','https://www.nykaa.com/745568/p/745568','Onion'),
    (v,'purplle','https://www.purplle.com/product/mamaearth-onion-oil-for-hair-regrowth-and-hair-fall-control-with-redensyl-150-ml-52-17','150');
  insert into variants(product_id,size_value,size_unit,mrp) values (p,250,'ml',599) returning id into v;
  insert into listings(variant_id,store_id,url,expect_text) values
    (v,'purplle','https://www.purplle.com/product/mamaearth-mamaearth-s-onion-hair-oil-for-hair-regrowth-and-hair-fall-control-250-ml','250');

  -- Shade swatch colours are approximations for display only.
  insert into products(brand,name,category,subcategory) values ('Maybelline New York','SuperStay Matte Ink Liquid Lipstick','makeup','Lipstick') returning id into p;
  insert into variants(product_id,size_value,size_unit,shade_name,shade_hex,mrp) values (p,5,'ml','15 Lover','#B86A6E',699) returning id into v;
  insert into listings(variant_id,store_id,url,expect_text) values
    (v,'purplle','https://www.purplle.com/product/maybelline-new-york-super-stay-matte-ink-liquid-lipstick-15-lover-5-g-11-18-57','Lover');
  insert into variants(product_id,size_value,size_unit,shade_name,shade_hex,mrp) values (p,5,'ml','20 Pioneer','#9E2A36',699) returning id into v;
  insert into listings(variant_id,store_id,url,expect_text) values
    (v,'nykaa','https://www.nykaa.com/756200/p/756200','Pioneer');
  insert into variants(product_id,size_value,size_unit,shade_name,shade_hex,mrp) values (p,5,'ml','50 Voyager','#8A3E4C',699) returning id into v;
  insert into listings(variant_id,store_id,url,expect_text) values
    (v,'flipkart','https://www.flipkart.com/maybelline-new-york-super-stay-matte/p/itm82e60e2cf508a','Voyager');

  insert into products(brand,name,category,subcategory) values ('Lakme','Eyeconic Kajal','makeup','Kajal') returning id into p;
  insert into variants(product_id,size_value,size_unit,shade_name,shade_hex,mrp) values (p,0.35,'g','Deep Black','#151313',225) returning id into v;
  insert into listings(variant_id,store_id,url,expect_text) values
    (v,'purplle','https://www.purplle.com/product/lakme-eyeconic-kajal-0-35g-15-10-16-96','Black'),
    (v,'flipkart','https://www.flipkart.com/lakm-eyeconc-smudgeproof-waterproof-kajal-pencil/p/itm0b81819a34b3b','Deep Black');
  insert into variants(product_id,size_value,size_unit,shade_name,shade_hex,mrp) values (p,0.35,'g','Sparkling Black','#2A2830',299) returning id into v;
  insert into listings(variant_id,store_id,url,expect_text) values
    (v,'nykaa','https://www.nykaa.com/lakme-eyeconic-kajal-0-35gm/p/18430','Sparkling Black');
end $$;
