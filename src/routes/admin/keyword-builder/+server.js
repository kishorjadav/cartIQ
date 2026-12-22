import { json, error } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';

const GEMINI_MODELS = [
	env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
	'gemini-2.5-flash-lite',
	'gemini-2.5-flash'
].filter((m, i, arr) => Boolean(m) && arr.indexOf(m) === i);

const MEGA_DOMAINS = [
	'amazon.in',
	'amazon.com',
	'flipkart.com',
	'walmart.com',
	'target.com',
	'bestbuy.com'
];

function sleep(ms) {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

function getAuthHeader() {
	if (!env.DATAFORSEO_LOGIN || !env.DATAFORSEO_PASSWORD) return null;
	return (
		'Basic ' +
		Buffer.from(`${env.DATAFORSEO_LOGIN}:${env.DATAFORSEO_PASSWORD}`).toString('base64')
	);
}

async function callGeminiJson(prompt) {
	if (!env.GEMINI_API_KEY) throw error(500, 'GEMINI_API_KEY is missing in .env');

	let lastErrorText = '';
	let lastStatus = 502;

	for (const model of GEMINI_MODELS) {
		const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${env.GEMINI_API_KEY}`;

		for (let attempt = 0; attempt < 3; attempt++) {
			const res = await fetch(url, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					contents: [{ parts: [{ text: prompt }] }],
					generationConfig: { responseMimeType: 'application/json', temperature: 0.25 }
				})
			});

			if (res.ok) {
				const data = await res.json();
				const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
				if (!text) throw error(502, 'Gemini returned empty JSON');
				return JSON.parse(text);
			}

			lastStatus = res.status;
			lastErrorText = (await res.text()).slice(0, 240);

			if (res.status === 503 || res.status === 429) {
				const backoff = 600 * 2 ** attempt + Math.floor(Math.random() * 250);
				await sleep(backoff);
				continue;
			}

			break;
		}
	}

	throw error(
		lastStatus === 503 || lastStatus === 429 ? 503 : 502,
		`Gemini API error: ${lastErrorText || 'All configured models unavailable'}`
	);
}

function sumYearly(item) {
	if (Array.isArray(item?.monthly_searches) && item.monthly_searches.length) {
		return item.monthly_searches.reduce((s, m) => s + Number(m?.search_volume || 0), 0);
	}
	const monthly = Number(item?.search_volume || 0);
	return monthly > 0 ? monthly * 12 : null;
}

async function fetchAdsMetrics(seeds, locationCode) {
	const auth = getAuthHeader();
	if (!auth) return [];
	const res = await fetch(
		'https://api.dataforseo.com/v3/keywords_data/google_ads/keywords_for_keywords/live',
		{
			method: 'POST',
			headers: { Authorization: auth, 'Content-Type': 'application/json' },
			body: JSON.stringify([
				{ keywords: seeds.slice(0, 20), location_code: locationCode, language_code: 'en' }
			])
		}
	);
	if (!res.ok) return [];
	return (await res.json())?.tasks?.[0]?.result ?? [];
}

async function fetchSerpSnapshot(keyword, locationCode, languageCode = 'en') {
	const auth = getAuthHeader();
	if (!auth) return { total_results: null, top_domains: [], marketplace_hits: 0 };

	const res = await fetch('https://api.dataforseo.com/v3/serp/google/organic/live/regular', {
		method: 'POST',
		headers: { Authorization: auth, 'Content-Type': 'application/json' },
		body: JSON.stringify([
			{ keyword, location_code: locationCode, language_code: languageCode, depth: 10 }
		])
	});
	if (!res.ok) return { total_results: null, top_domains: [], marketplace_hits: 0 };

	const result = (await res.json())?.tasks?.[0]?.result?.[0];
	const organic = (result?.items ?? []).filter((i) => i.type === 'organic').slice(0, 5);
	const topDomains = organic
		.map((i) => String(i.domain || '').replace(/^www\./, ''))
		.filter(Boolean);
	const marketplaceHits = topDomains.filter((d) =>
		MEGA_DOMAINS.some((m) => d === m || d.endsWith(`.${m}`))
	).length;

	return {
		total_results: result?.se_results_count ?? null,
		top_domains: topDomains,
		marketplace_hits: marketplaceHits
	};
}

function scoreKeyword(kw, serp) {
	const comp = String(kw.competition || '').toUpperCase();
	const compScore = comp === 'LOW' ? 40 : comp === 'MEDIUM' ? 25 : 5;
	const volScore = Math.min(35, Math.log10(Math.max(10, Number(kw.search_volume || 0))) * 10);
	const serpsScore = Math.max(0, 25 - serp.marketplace_hits * 6);
	return Math.round(compScore + volScore + serpsScore);
}

function normalizeBulletDescription(raw) {
	const text = String(raw ?? '').trim();
	if (!text) return '';

	const lines = text
		.replace(/\r\n/g, '\n')
		.split(/\n+/)
		.map((line) =>
			line
				.replace(/^\s*(?:[-•*]+|\d+[.)])\s*/g, '')
				.replace(/\*\*/g, '')
				.trim()
		)
		.filter(Boolean);

	return lines
		.map((line) => {
			const idx = line.indexOf(':');
			if (idx > 0 && idx < 60) {
				const label = line.slice(0, idx).trim();
				const rest = line.slice(idx + 1).trim();
				return `${label}: ${rest}`;
			}
			return line;
		})
		.join('\n');
}

function normalizeBenefits(rawBenefits, fallbackDescription = '') {
	const list = Array.isArray(rawBenefits)
		? rawBenefits
		: String(rawBenefits ?? '').split(/\r?\n+/);

	const cleaned = list
		.map((b) =>
			String(b ?? '')
				.replace(/^\s*(?:[-•*✓]+|\d+[.)])\s*/g, '')
				.replace(/\*\*/g, '')
				.replace(/,\s*/g, ' ')
				.replace(/\s+/g, ' ')
				.trim()
		)
		.filter(Boolean);

	const deduped = [];
	const seen = new Set();
	for (const item of cleaned) {
		const key = item.toLowerCase();
		if (!seen.has(key)) {
			seen.add(key);
			deduped.push(item);
		}
	}

	if (deduped.length >= 6) return deduped.slice(0, 10);

	// Top up from bullet labels in description only if needed, without inventing specs
	const labelFallback = normalizeBulletDescription(fallbackDescription)
		.split('\n')
		.map((line) => {
			const idx = line.indexOf(':');
			return idx > 0 && idx < 60 ? line.slice(0, idx).trim() : '';
		})
		.filter(Boolean);

	for (const label of labelFallback) {
		const key = label.toLowerCase();
		if (!seen.has(key)) {
			seen.add(key);
			deduped.push(label);
		}
		if (deduped.length >= 6) break;
	}

	return deduped.slice(0, 10);
}

export async function POST({ request, url }) {
	const {
		productName,
		rawDetails = '',
		market = 'IN',
		price = '',
		currency = ''
	} = await request.json();
	if (!productName?.trim()) throw error(400, 'Product name is required');

	const isUS = market === 'US';
	const locationCode = isUS ? 2840 : 2356;
	const locationName = isUS ? 'United States' : 'India';

	const seedPlan = await callGeminiJson(`
Extract SEO seed keywords for ranking a product page.
Product: ${productName.trim()}
Details: ${rawDetails.trim()}
Return ONLY JSON: {"seeds":["6-10 phrases"],"exclude_terms":["hindi, ke fayde, homemade, cheap, coupon, torrent"]}
`);

	const seeds = seedPlan?.seeds?.length ? seedPlan.seeds : [productName.trim()];
	const excludeRe = (seedPlan?.exclude_terms ?? []).length
		? new RegExp(
				seedPlan.exclude_terms
					.map((t) => String(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
					.join('|'),
				'i'
			)
		: null;

	const hasDataForSeo = Boolean(getAuthHeader());
	const adsRowsRaw = await fetchAdsMetrics(seeds, locationCode);
	const adsRows = adsRowsRaw.filter((r) => {
		const k = String(r.keyword || '').trim();
		return k && (!excludeRe || !excludeRe.test(k));
	});

	let enriched = [];
	let keywordSource = 'gemini_fallback';
	let fallbackReason = !hasDataForSeo
		? 'missing_creds'
		: adsRowsRaw.length === 0
			? 'zero_rows_or_api_error'
			: 'filtered_out';

	if (adsRows.length > 0) {
		keywordSource = 'dataforseo+serp';
		fallbackReason = null;

		const candidates = adsRows
			.sort((a, b) => Number(b.search_volume || 0) - Number(a.search_volume || 0))
			.slice(0, 6);

		for (const row of candidates) {
			const serp = await fetchSerpSnapshot(row.keyword, locationCode);
			const competition = String(row.competition || 'UNKNOWN').toUpperCase();
			enriched.push({
				keyword: row.keyword,
				competition,
				competition_index: row.competition_index ?? null,
				monthly_searches: row.search_volume ?? null,
				yearly_searches: sumYearly(row),
				serp_total_results: serp.total_results,
				competitors: serp.top_domains,
				marketplace_hits: serp.marketplace_hits,
				rankability_score: scoreKeyword(row, serp)
			});
		}
	} else {
		const estimateRes = await callGeminiJson(`
Estimate SEO metrics for ${locationName} for these keywords: ${JSON.stringify(seeds.slice(0, 6))}.
Return ONLY JSON:
{
  "items": [
    {
      "keyword": "",
      "competition": "LOW",
      "competition_index": 35,
      "monthly_searches": 1200,
      "yearly_searches": 14400,
      "competitors": ["amazon.com", "bestbuy.com"]
    }
  ]
}
`);

		const items = Array.isArray(estimateRes?.items) ? estimateRes.items : [];
		enriched = seeds.slice(0, 6).map((kw, idx) => {
			const match =
				items.find((x) => String(x?.keyword || '').toLowerCase() === kw.toLowerCase()) ??
				items[idx] ??
				{};
			const monthly =
				Number.isFinite(Number(match.monthly_searches)) && Number(match.monthly_searches) > 0
					? Number(match.monthly_searches)
					: null;
			const yearly =
				Number.isFinite(Number(match.yearly_searches)) && Number(match.yearly_searches) > 0
					? Number(match.yearly_searches)
					: monthly
						? monthly * 12
						: null;
			const comp = String(match.competition || 'MEDIUM').toUpperCase();
			const normalizedComp = ['LOW', 'MEDIUM', 'HIGH'].includes(comp) ? comp : 'MEDIUM';
			const competitors = Array.isArray(match.competitors)
				? match.competitors.filter(Boolean)
				: [];

			return {
				keyword: kw,
				competition: normalizedComp,
				competition_index:
					match.competition_index != null ? Number(match.competition_index) : null,
				monthly_searches: monthly,
				yearly_searches: yearly,
				serp_total_results: null,
				competitors,
				marketplace_hits: 0,
				rankability_score: scoreKeyword(
					{ competition: normalizedComp, search_volume: monthly || 0 },
					{ marketplace_hits: 0 }
				)
			};
		});
	}

	enriched.sort((a, b) => b.rankability_score - a.rankability_score);

	const targetKeywords = enriched.map((k) => k.keyword);

	const generated = await callGeminiJson(`
Write rich, thorough SEO product catalog fields grounded strictly in Details.
Product: ${productName.trim()}
Details: ${rawDetails.trim()}

MANDATORY KEYWORD COVERAGE:
You MUST naturally include EVERY keyword from this list inside "description" (exact or near-exact match, no stuffing):
${JSON.stringify(targetKeywords)}

Also include the top 2-3 keywords in "title" and "summary".
Rules:
- Keep every factual claim grounded in Details (never invent ratings, clinical claims, prices, or specs not supported by Details).
- Format "description" as 6 to 8 thorough, newline-separated bullet lines using "Short Title: 2-3 detailed sentences explaining texture, usage, fit, and buyer value." (NO markdown asterisks, NO HTML tags, NO leading dashes).
- Provide 6 to 10 concise, specific items in "benefits" covering distinct angles (texture, finish, key ingredients/specs, routine fit, compatibility, value). No commas inside individual "benefits" strings.
Return ONLY JSON:
{"title":"","brand":"","slug":"","meta_title":"","meta_description":"","summary":"","description":"","skin_types":"","concerns":"","actives":"","benefits":[]}
`);

	let description = normalizeBulletDescription(generated?.description ?? '');

	const missingKeywords = targetKeywords.filter(
		(kw) => !description.toLowerCase().includes(String(kw).toLowerCase())
	);

	if (missingKeywords.length > 0 && description) {
		const patched = await callGeminiJson(`
Expand or add bullet lines in this product description so it includes these missing keywords naturally without keyword stuffing or inventing specs.
Keep 6 to 8 newline-separated "Label: 2-3 detailed sentences" bullets (no markdown asterisks, no HTML).
Missing Keywords: ${JSON.stringify(missingKeywords)}
Current Description:
${description}
Source Details: ${rawDetails.trim()}

Return ONLY JSON: {"description":""}
`);
		if (patched?.description?.trim()) {
			description = normalizeBulletDescription(patched.description.trim());
		}
	}

	const keywordsInDescription = targetKeywords.filter((kw) =>
		description.toLowerCase().includes(String(kw).toLowerCase())
	);

	const benefits = normalizeBenefits(generated?.benefits, description);

	const slug = String(generated?.slug || productName)
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');

	const jsonLd = {
		'@context': 'https://schema.org',
		'@type': 'Product',
		name: generated?.title || productName.trim(),
		description: generated?.meta_description || generated?.summary || '',
		brand: generated?.brand ? { '@type': 'Brand', name: generated.brand } : undefined,
		url: `${url.origin}/products/${slug}`,
		...(price
			? {
					offers: {
						'@type': 'Offer',
						price: String(price),
						priceCurrency: currency || (isUS ? 'USD' : 'INR'),
						availability: 'https://schema.org/InStock'
					}
				}
			: {})
	};

	return json({
		keywordSource,
		debug: {
			hasDataForSeo,
			adsRowsRawCount: adsRowsRaw.length,
			adsRowsAfterFilter: adsRows.length,
			fallbackReason
		},
		keywords: enriched,
		keywordsInDescription,
		fields: {
			title: generated?.title ?? productName.trim(),
			brand: generated?.brand ?? '',
			slug,
			meta_title: generated?.meta_title ?? '',
			meta_description: generated?.meta_description ?? '',
			summary: generated?.summary ?? '',
			description,
			skin_types: generated?.skin_types ?? '',
			concerns: generated?.concerns ?? '',
			actives: generated?.actives ?? '',
			benefits
		},
		json_ld: jsonLd
	});
}