import { writable } from 'svelte/store';
import { browser } from '$app/environment';

export const REGION_CONFIG = {
	IN: {
		code: 'IN',
		label: 'India',
		flag: '🇮🇳',
		currency: '₹',
		storeLabel: 'Amazon.in',
		budget: { default: 1800, min: 600, max: 5000, step: 100 }
	},
	US: {
		code: 'US',
		label: 'United States',
		flag: '🇺🇸',
		currency: '$',
		storeLabel: 'Amazon.com',
		budget: { default: 65, min: 25, max: 200, step: 5 }
	}
};

const STORAGE_KEY = 'cartiq_region';
const COOKIE_NAME = 'cartiq_region';

function readCookieRegion() {
	if (!browser) return null;
	const match = document.cookie.match(/(?:^|;\s*)cartiq_region=(IN|US)(?:;|$)/i);
	return match ? match[1].toUpperCase() : null;
}

function writeRegionPersistence(value) {
	if (!browser) return;
	window.localStorage.setItem(STORAGE_KEY, value);
	document.cookie = `${COOKIE_NAME}=${value}; Path=/; Max-Age=${60 * 60 * 24 * 30}; SameSite=Lax`;
}

function detectInitialRegion() {
	if (!browser) return 'IN';
	const cookieVal = readCookieRegion();
	if (cookieVal === 'IN' || cookieVal === 'US') return cookieVal;

	const saved = window.localStorage.getItem(STORAGE_KEY);
	if (saved === 'IN' || saved === 'US') return saved;

	const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
	if (tz.includes('Kolkata') || tz.includes('Calcutta')) return 'IN';
	if (tz.startsWith('America/')) return 'US';

	return 'IN';
}

export const region = writable(detectInitialRegion());
export const regionSource = writable('default');

export function initRegion(serverRegion, serverSource = 'default') {
	const normalizedServer = serverRegion === 'US' ? 'US' : 'IN';

	if (browser) {
		const cookieVal = readCookieRegion();
		const saved = window.localStorage.getItem(STORAGE_KEY);

		if (serverSource === 'cookie' && (cookieVal === 'IN' || cookieVal === 'US')) {
			region.set(cookieVal);
			regionSource.set('manual');
			window.localStorage.setItem(STORAGE_KEY, cookieVal);
			return;
		}

		if (serverSource === 'header') {
			region.set(normalizedServer);
			regionSource.set('header');
			window.localStorage.setItem(STORAGE_KEY, normalizedServer);
			return;
		}

		if (saved === 'IN' || saved === 'US') {
			region.set(saved);
			regionSource.set('manual');
			document.cookie = `${COOKIE_NAME}=${saved}; Path=/; Max-Age=${60 * 60 * 24 * 30}; SameSite=Lax`;
			return;
		}
	}

	region.set(normalizedServer);
	regionSource.set(serverSource);
}

export function setRegion(next) {
	if (next !== 'IN' && next !== 'US') return;
	region.set(next);
	regionSource.set('manual');
	writeRegionPersistence(next);
}

export function getOffer(product, regionCode) {
	if (!product?.offers) return null;
	if (Array.isArray(product.offers)) {
		return product.offers.find((o) => o.country_code === regionCode) || null;
	}
	return product.offers[regionCode] || null;
}

export function resolveProductForRegion(product, allProducts, regionCode) {
	const direct = getOffer(product, regionCode);
	if (direct) {
		return { product, offer: direct, swappedFrom: null };
	}
	if (product.equivalent_product_id) {
		const twin = allProducts.find((p) => p.id === product.equivalent_product_id);
		const twinOffer = twin ? getOffer(twin, regionCode) : null;
		if (twin && twinOffer) {
			return { product: twin, offer: twinOffer, swappedFrom: product };
		}
	}
	return { product, offer: null, swappedFrom: null };
}