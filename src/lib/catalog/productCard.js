const SCRATCH_UPLIFTS = [0.1, 0.15, 0.2];
export const FALLBACK_PRODUCT_IMAGE =
	'/carasol-imgs/vecteezy_luxury-spa-products-in-wicker-baskets-with-rolled-towel-and_56608467.png';

export function parseJsonObject(val) {
	if (!val) return null;
	if (typeof val === 'object' && !Array.isArray(val)) return val;
	if (typeof val === 'string') {
		const trimmed = val.trim();
		if (!trimmed) return null;
		try {
			const parsed = JSON.parse(trimmed);
			return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
		} catch {
			return null;
		}
	}
	return null;
}

export function parseAmount(val) {
	if (val == null || val === '') return null;
	if (typeof val === 'number') return Number.isFinite(val) && val > 0 ? val : null;
	const cleaned = String(val).replace(/[^\d.]/g, '');
	if (!cleaned) return null;
	const num = Number(cleaned);
	return Number.isFinite(num) && num > 0 ? num : null;
}

function pickRegionAmount(mapObj, region = 'IN') {
	if (!mapObj) return null;
	const order =
		region === 'US'
			? ['US', 'us', 'USD', 'usd', 'IN', 'in', 'INR', 'inr']
			: ['IN', 'in', 'INR', 'inr', 'US', 'us', 'USD', 'usd'];

	for (const key of order) {
		if (key in mapObj) {
			const amt = parseAmount(mapObj[key]);
			if (amt != null) return amt;
		}
	}
	for (const val of Object.values(mapObj)) {
		const amt = parseAmount(val);
		if (amt != null) return amt;
	}
	return null;
}

function pickUplift(seedInput) {
	const seed = String(seedInput ?? 'product');
	let hash = 0;
	for (let i = 0; i < seed.length; i++) {
		hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
	}
	return SCRATCH_UPLIFTS[hash % SCRATCH_UPLIFTS.length];
}

export function formatMoney(amount, region = 'IN') {
	if (amount == null) return '';
	if (region === 'US') {
		return `$${new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(Math.round(amount))}`;
	}
	return `₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Math.round(amount))}`;
}

export function getProductHref(product) {
	const identifier = product?.slug ?? product?.product_slug ?? product?.id ?? '';
	return identifier ? `/products/${encodeURIComponent(String(identifier))}` : '/home';
}

export function computeProductPricing(product, region = 'IN') {
	const variant =
		product?.defaultVariant ??
		product?.default_variant ??
		(Array.isArray(product?.variants) ? product.variants[0] : null) ??
		product?.pricing ??
		{};

	const pricesMap = parseJsonObject(product?.prices) ?? parseJsonObject(variant?.prices) ?? null;
	const compareMap =
		parseJsonObject(product?.compare_at_prices ?? product?.compareAtPrices) ??
		parseJsonObject(variant?.compare_at_prices ?? variant?.compareAtPrices) ??
		null;

	const current = parseAmount(
		pickRegionAmount(pricesMap, region) ??
			product?.discounted_price ??
			product?.discount_price ??
			product?.sale_price ??
			product?.price ??
			variant?.price
	);

	const explicitCompare = parseAmount(
		pickRegionAmount(compareMap, region) ??
			product?.mrp ??
			product?.original_price ??
			product?.compare_at_price ??
			variant?.compare_at_price
	);

	let scratch = null;
	let discountPct = 0;

	if (current != null) {
		if (explicitCompare != null && explicitCompare > current) {
			scratch = explicitCompare;
		} else {
			const uplift = pickUplift(product?.id ?? product?.slug ?? product?.title);
			scratch = Math.round((current * (1 + uplift)) / 10) * 10;
			if (scratch <= current) scratch = Math.round(current * (1 + uplift));
		}
		discountPct = Math.max(1, Math.round(((scratch - current) / scratch) * 100));
	}

	return {
		current,
		scratch,
		discountPct,
		currentLabel: current != null ? formatMoney(current, region) : '',
		scratchLabel: scratch != null ? formatMoney(scratch, region) : ''
	};
}