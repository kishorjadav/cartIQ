import { getSql } from '$lib/server/db.js';

const FALLBACK_IMAGE =
	'/carasol-imgs/vecteezy_luxury-spa-products-in-wicker-baskets-with-rolled-towel-and_56608467.png';

const PRODUCTS = [
	{
		id: 'cloud',
		word: 'CLOUD',
		title: 'Cloud Cream',
		subtitle: 'Face cream · 50 ml',
		price: '$46.00',
		priceLabel: 'From $46.00',
		theme: 'light',
		bgLight: '#C5D8EA',
		bg: '#B5CBE0',
		bgDeep: '#A2BAD2',
		wordColor: 'rgba(63, 86, 108, 0.25)',
		wordHoverColor: 'rgba(63, 86, 108, 0.36)',
		image: '/carasol-imgs/vecteezy_green-pump-bottle-of-organic-liquid-soap-with-lush-green-leaves_56608418.png',
		fallbackImage: FALLBACK_IMAGE,
		hoverAssets: [
			{ id: 'oat-tl', kind: 'oat-cluster', className: 'left-4 top-8' },
			{ id: 'swirl-r', kind: 'cream-swirl', className: '-right-3 top-[46%]' }
		]
	},
	{
		id: 'dew',
		word: 'DEW',
		title: 'Dew Serum',
		subtitle: 'Face serum · 30 ml',
		price: '$58.00',
		theme: 'light',
		bgLight: '#E5BD42',
		bg: '#DCB134',
		bgDeep: '#CCA025',
		wordColor: 'rgba(92, 70, 14, 0.24)',
		wordHoverColor: 'rgba(92, 70, 14, 0.35)',
		image: '/carasol-imgs/vecteezy_green-pump-bottle-of-organic-liquid-soap-with-lush-green-leaves_56608418.png',
		fallbackImage: FALLBACK_IMAGE,
		hoverAssets: [
			{ id: 'drop-tl', kind: 'oil-droplet', className: 'left-4 top-7' },
			{ id: 'fennel-r', kind: 'fennel-sprig', className: 'right-2 top-[35%]' }
		]
	},
	{
		id: 'jasmine',
		word: 'JASMINE',
		title: 'Jasmine Hand Cream',
		subtitle: 'Hand cream · 75 ml',
		price: '$32.00',
		theme: 'light',
		bgLight: '#ECC094',
		bg: '#E4B486',
		bgDeep: '#D5A272',
		wordColor: 'rgba(95, 62, 34, 0.25)',
		wordHoverColor: 'rgba(95, 62, 34, 0.36)',
		image: '/carasol-imgs/vecteezy_green-pump-bottle-of-organic-liquid-soap-with-lush-green-leaves_56608418.png',
		fallbackImage: FALLBACK_IMAGE,
		hoverAssets: [
			{ id: 'jas-tl', kind: 'jasmine-flower', className: 'left-4 top-8' },
			{ id: 'cream-r', kind: 'cream-swirl', className: '-right-2 top-[48%]' }
		]
	},
	{
		id: 'milk',
		word: 'MILK',
		title: 'Milk Cleanser',
		subtitle: 'Cleanser · 150 ml',
		price: '$30.00',
		theme: 'light',
		bgLight: '#B6C9AE',
		bg: '#A6BC9D',
		bgDeep: '#93AA8A',
		wordColor: 'rgba(54, 71, 49, 0.26)',
		wordHoverColor: 'rgba(54, 71, 49, 0.37)',
		image: '/carasol-imgs/vecteezy_green-pump-bottle-of-organic-liquid-soap-with-lush-green-leaves_56608418.png',
		fallbackImage: FALLBACK_IMAGE,
		hoverAssets: [
			{ id: 'almond-tl', kind: 'almond-pair', className: 'left-3 top-8' },
			{ id: 'splash-r', kind: 'milk-splash', className: '-right-2 top-[46%]' }
		]
	},
	{
		id: 'night',
		word: 'NIGHT',
		title: 'Night Oil',
		subtitle: 'Face oil · 30 ml',
		price: '$52.00',
		theme: 'dark',
		bgLight: '#4A2C43',
		bg: '#361E31',
		bgDeep: '#241220',
		wordColor: 'rgba(255, 244, 250, 0.17)',
		wordHoverColor: 'rgba(255, 244, 250, 0.27)',
		image: '/carasol-imgs/vecteezy_green-pump-bottle-of-organic-liquid-soap-with-lush-green-leaves_56608418.png',
		fallbackImage: FALLBACK_IMAGE,
		hoverAssets: [
			{ id: 'rosehip-tl', kind: 'rosehip-neroli', className: 'left-4 top-8' }
		]
	},
	{
		id: 'rose',
		word: 'ROSE',
		title: 'Rose Mist',
		subtitle: 'Face mist · 100 ml',
		price: '$28.00',
		theme: 'light',
		bgLight: '#F0BAC8',
		bg: '#E8ACBC',
		bgDeep: '#D998AA',
		wordColor: 'rgba(104, 58, 73, 0.24)',
		wordHoverColor: 'rgba(104, 58, 73, 0.35)',
		image: '/carasol-imgs/vecteezy_green-pump-bottle-of-organic-liquid-soap-with-lush-green-leaves_56608418.png',
		fallbackImage: FALLBACK_IMAGE,
		hoverAssets: [
			{ id: 'petal-tl', kind: 'rose-petal', className: 'left-3 top-8' },
			{ id: 'mist-r', kind: 'mist-splash', className: '-right-2 top-[46%]' }
		]
	},
	{
		id: 'neroli',
		word: 'NEROLI',
		title: 'Neroli Body Balm',
		subtitle: 'Body balm · 120 ml',
		price: '$42.00',
		theme: 'light',
		bgLight: '#EED8B4',
		bg: '#E3C89E',
		bgDeep: '#D1B182',
		wordColor: 'rgba(92, 68, 36, 0.24)',
		wordHoverColor: 'rgba(92, 68, 36, 0.35)',
		image: '/carasol-imgs/vecteezy_green-pump-bottle-of-organic-liquid-soap-with-lush-green-leaves_56608418.png',
		fallbackImage: FALLBACK_IMAGE,
		hoverAssets: [
			{ id: 'oil-tl', kind: 'oil-droplet', className: 'left-4 top-8' },
			{ id: 'swirl-r', kind: 'cream-swirl', className: '-right-3 top-[46%]' }
		]
	},
	{
		id: 'fig',
		word: 'FIG',
		title: 'Fig Leaf Wash',
		subtitle: 'Body wash · 250 ml',
		price: '$36.00',
		theme: 'dark',
		bgLight: '#445349',
		bg: '#344138',
		bgDeep: '#232C26',
		wordColor: 'rgba(244, 248, 245, 0.17)',
		wordHoverColor: 'rgba(244, 248, 245, 0.27)',
		image: '/carasol-imgs/vecteezy_green-pump-bottle-of-organic-liquid-soap-with-lush-green-leaves_56608418.png',
		fallbackImage: FALLBACK_IMAGE,
		hoverAssets: [
			{ id: 'fennel-r', kind: 'fennel-sprig', className: 'right-2 top-[36%]' },
			{ id: 'mist-l', kind: 'mist-splash', className: 'left-2 top-[44%]' }
		]
	},
	{
		id: 'oat',
		word: 'OAT',
		title: 'Oat Barrier Mask',
		subtitle: 'Night mask · 60 ml',
		price: '$48.00',
		theme: 'light',
		bgLight: '#E4DACB',
		bg: '#D7CBB8',
		bgDeep: '#C4B49E',
		wordColor: 'rgba(78, 66, 51, 0.24)',
		wordHoverColor: 'rgba(78, 66, 51, 0.35)',
		image: '/carasol-imgs/vecteezy_green-pump-bottle-of-organic-liquid-soap-with-lush-green-leaves_56608418.png',
		fallbackImage: FALLBACK_IMAGE,
		hoverAssets: [
			{ id: 'oat-tl', kind: 'oat-cluster', className: 'left-4 top-7' },
			{ id: 'almond-r', kind: 'almond-pair', className: 'right-2 top-[46%]' }
		]
	}
];

export async function load() {
	let carouselSlides = [];

	const sql = getSql();
	if (sql) {
		try {
			const rows = await sql`
				SELECT
				id,
				word,
				title,
				description AS "desc",
				meta,
				rating,
				reviews,
				tags,
				price,
				size,
				batch,
				tagline,
				remaining,
				theme,
				bg_light AS "bgLight",
				bg,
				bg_deep AS "bgDeep",
				accent,
				bottle_type AS "bottleType",
				bottle_color AS "bottleColor",
				asset_kind AS "assetKind",
				amazon_affiliate_link AS "amazonAffiliateLink",
				image,
				callout,
				dot_color AS "dotColor"
			FROM carousel_slides
			WHERE is_active = true
			ORDER BY sort_order ASC
			`;
			// console.log('[home load] count:', rows?.length ?? 0);
			// console.log(
			// 	'[home load] links:',
			// 	(rows ?? []).map((r) => ({
			// 		id: r.id,
			// 		keys: Object.keys(r),
			// 		amazonAffiliateLink: r.amazonAffiliateLink,
			// 		amazon_affiliate_link: r.amazon_affiliate_link
			// 	}))
			// );
			carouselSlides = rows ?? [];
		} catch (err) {
			console.error('carouselSlides query failed:', err);
			carouselSlides = [];
		}
	}

	return {
		carouselSlides,
		products: PRODUCTS,
		fallbackImage: FALLBACK_IMAGE
	};
}