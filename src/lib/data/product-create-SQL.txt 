-- Optional: enable if you want gen_random_uuid() on older Postgres setups
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Customizable Categories & Subcategories (self-referencing hierarchy)
CREATE TABLE IF NOT EXISTS "tho-category" (
	id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
	parent_id UUID REFERENCES "tho-category"(id) ON DELETE SET NULL,
	name TEXT NOT NULL,
	slug TEXT NOT NULL UNIQUE,
	description TEXT,
	default_hsn_code TEXT,
	default_tax_rate NUMERIC(5, 2) DEFAULT 0.00,
	sort_order INTEGER NOT NULL DEFAULT 0,
	is_active BOOLEAN NOT NULL DEFAULT TRUE,
	created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
	updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tho_category_parent_id ON "tho-category"(parent_id);
CREATE INDEX IF NOT EXISTS idx_tho_category_active_sort ON "tho-category"(is_active, sort_order);

-- 2. Products (core catalog, SEO, tax/HSN, regions/prices, media, fulfillment, customization)
CREATE TABLE IF NOT EXISTS "tho-category-products" (
	id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
	title TEXT NOT NULL,
	slug TEXT NOT NULL UNIQUE,
	brand TEXT NOT NULL DEFAULT 'Treasure Of Memories',
	category_id UUID REFERENCES "tho-category"(id) ON DELETE SET NULL,
	subcategory_id UUID REFERENCES "tho-category"(id) ON DELETE SET NULL,
	status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),

	-- Copy & SEO
	summary TEXT,
	benefits JSONB NOT NULL DEFAULT '[]'::jsonb,
	description TEXT,
	meta_title TEXT,
	meta_description TEXT,

	-- Pricing & Regions (e.g. {"IN": 999, "US": 29}, compare_at_prices: {"IN": 1499})
	regions JSONB NOT NULL DEFAULT '["IN"]'::jsonb,
	prices JSONB NOT NULL DEFAULT '{}'::jsonb,
	compare_at_prices JSONB NOT NULL DEFAULT '{}'::jsonb,

	-- Tax / HSN
	hsn_code TEXT,
	tax_rate NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
	tax_inclusive BOOLEAN NOT NULL DEFAULT TRUE,

	-- Media
	thumbnail_url TEXT,
	thumbnail_alt TEXT,
	gallery JSONB NOT NULL DEFAULT '[]'::jsonb, -- e.g. [{"url":"...","alt":"...","sort":0}]

	-- Base Inventory & Barcodes (used when no variant overrides or as roll-up)
	sku TEXT UNIQUE,
	barcode_gtin TEXT,
	stock_qty INTEGER NOT NULL DEFAULT 0 CHECK (stock_qty >= 0),
	low_stock_threshold INTEGER NOT NULL DEFAULT 5 CHECK (low_stock_threshold >= 0),

	-- Shipping, Package Dimensions & Weight
	weight_grams INTEGER CHECK (weight_grams >= 0),
	length_cm NUMERIC(8, 2) CHECK (length_cm >= 0),
	width_cm NUMERIC(8, 2) CHECK (width_cm >= 0),
	height_cm NUMERIC(8, 2) CHECK (height_cm >= 0),
	lead_time_days INTEGER NOT NULL DEFAULT 1 CHECK (lead_time_days >= 0),

	-- Custom / Interactive Print Fields
	is_customizable BOOLEAN NOT NULL DEFAULT FALSE,
	custom_fields JSONB NOT NULL DEFAULT '[]'::jsonb, -- e.g. buyer photo upload rules, WhatsApp order ID note
	linked_video_enabled BOOLEAN NOT NULL DEFAULT FALSE,
	linked_video_config JSONB NOT NULL DEFAULT '{}'::jsonb,

	created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
	updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tho_category_products_category_id ON "tho-category-products"(category_id);
CREATE INDEX IF NOT EXISTS idx_tho_category_products_subcategory_id ON "tho-category-products"(subcategory_id);
CREATE INDEX IF NOT EXISTS idx_tho_category_products_status ON "tho-category-products"(status);
CREATE INDEX IF NOT EXISTS idx_tho_category_products_regions_gin ON "tho-category-products" USING GIN (regions);

-- 3. Product Options / Variants (size, finish, color, bundle, per-variant pricing & box dimensions)
CREATE TABLE IF NOT EXISTS "tho-category-product-variants" (
	id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
	product_id UUID NOT NULL REFERENCES "tho-category-products"(id) ON DELETE CASCADE,
	title TEXT NOT NULL, -- e.g. "12x18 in / Gloss Acrylic"
	sku TEXT NOT NULL UNIQUE,
	barcode_gtin TEXT,
	options JSONB NOT NULL DEFAULT '{}'::jsonb, -- e.g. {"size":"12x18","finish":"gloss"}

	-- Optional overrides (NULL = inherit from parent product)
	prices JSONB,
	compare_at_prices JSONB,
	hsn_code TEXT,
	tax_rate NUMERIC(5, 2),
	image_url TEXT,
	image_alt TEXT,

	-- Variant-level stock & shipping
	stock_qty INTEGER NOT NULL DEFAULT 0 CHECK (stock_qty >= 0),
	low_stock_threshold INTEGER NOT NULL DEFAULT 5 CHECK (low_stock_threshold >= 0),
	weight_grams INTEGER CHECK (weight_grams >= 0),
	length_cm NUMERIC(8, 2) CHECK (length_cm >= 0),
	width_cm NUMERIC(8, 2) CHECK (width_cm >= 0),
	height_cm NUMERIC(8, 2) CHECK (height_cm >= 0),
	lead_time_days INTEGER CHECK (lead_time_days >= 0),

	is_active BOOLEAN NOT NULL DEFAULT TRUE,
	sort_order INTEGER NOT NULL DEFAULT 0,
	created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
	updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tho_category_product_variants_product_id ON "tho-category-product-variants"(product_id);
CREATE INDEX IF NOT EXISTS idx_tho_category_product_variants_options_gin ON "tho-category-product-variants" USING GIN (options);

-- 4. Auto-update updated_at trigger
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
	NEW.updated_at = NOW();
	RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_tho_category_updated_at ON "tho-category";
CREATE TRIGGER trg_tho_category_updated_at
BEFORE UPDATE ON "tho-category"
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_tho_category_products_updated_at ON "tho-category-products";
CREATE TRIGGER trg_tho_category_products_updated_at
BEFORE UPDATE ON "tho-category-products"
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_tho_category_product_variants_updated_at ON "tho-category-product-variants";
CREATE TRIGGER trg_tho_category_product_variants_updated_at
BEFORE UPDATE ON "tho-category-product-variants"
FOR EACH ROW EXECUTE FUNCTION set_updated_at();