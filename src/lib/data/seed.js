export const SEED_CATEGORIES = [
  { id: 1, slug: 'cleanser', name: 'Cleanser', sort_order: 1 },
  { id: 2, slug: 'serum', name: 'Serum', sort_order: 2 },
  { id: 3, slug: 'moisturizer', name: 'Moisturizer', sort_order: 3 },
  { id: 4, slug: 'sunscreen', name: 'Sunscreen', sort_order: 4 }
];

export const SEED_PRODUCTS = [
  {
    id: 1,
    slug: 'minimalist-salicylic-cleanser',
    title: 'Salicylic Acid 2% Gel Cleanser',
    brand: 'Minimalist',
    category_slug: 'cleanser',
    category_name: 'Cleanser',
    skin_types: ['oily', 'combination'],
    concerns: ['acne', 'pores'],
    actives: ['salicylic acid', 'zinc'],
    summary: 'Low-pH foaming gel that clears excess sebum and unclogs pores without stripping.',
    availability: 'india_only',
    equivalent_product_id: 2,
    image_url: '',
    offers: [
      { country_code: 'IN', currency: '₹', price: 299, amazon_url: 'https://www.amazon.in/' }
    ]
  },
  {
    id: 2,
    slug: 'cerave-sa-cleanser',
    title: 'Renewing SA Cleanser with Ceramides',
    brand: 'CeraVe',
    category_slug: 'cleanser',
    category_name: 'Cleanser',
    skin_types: ['oily', 'combination', 'normal'],
    concerns: ['acne', 'pores'],
    actives: ['salicylic acid', 'niacinamide', 'ceramides'],
    summary: 'Gentle exfoliating cleanser with ceramides to smooth texture and protect the skin barrier.',
    availability: 'global',
    equivalent_product_id: 1,
    image_url: '',
    offers: [
      { country_code: 'US', currency: '$', price: 15.99, amazon_url: 'https://www.amazon.com/' },
      { country_code: 'IN', currency: '₹', price: 1199, amazon_url: 'https://www.amazon.in/' }
    ]
  },
  {
    id: 3,
    slug: 'niacinamide-10-zinc-serum',
    title: 'Niacinamide 10% + Zinc 1% Serum',
    brand: 'Minimalist / The Ordinary',
    category_slug: 'serum',
    category_name: 'Serum',
    skin_types: ['oily', 'combination', 'sensitive'],
    concerns: ['acne', 'pigmentation', 'dullness'],
    actives: ['niacinamide', 'zinc'],
    summary: 'Balanced daily active serum to visibly minimize pores, calm redness, and regulate shine.',
    availability: 'global',
    equivalent_product_id: null,
    image_url: '',
    offers: [
      { country_code: 'IN', currency: '₹', price: 599, amazon_url: 'https://www.amazon.in/' },
      { country_code: 'US', currency: '$', price: 6.0, amazon_url: 'https://www.amazon.com/' }
    ]
  },
  {
    id: 4,
    slug: 'vitamin-c-10-brightening-serum',
    title: '10% Vitamin C + E Brightening Serum',
    brand: 'Deconstruct / La Roche-Posay',
    category_slug: 'serum',
    category_name: 'Serum',
    skin_types: ['dry', 'combination', 'normal'],
    concerns: ['pigmentation', 'dullness', 'tanning'],
    actives: ['vitamin c', 'ferulic acid'],
    summary: 'Stable antioxidant morning serum that fades dark spots and boosts radiance under sunscreen.',
    availability: 'global',
    equivalent_product_id: null,
    image_url: '',
    offers: [
      { country_code: 'IN', currency: '₹', price: 649, amazon_url: 'https://www.amazon.in/' },
      { country_code: 'US', currency: '$', price: 24.99, amazon_url: 'https://www.amazon.com/' }
    ]
  },
  {
    id: 5,
    slug: 'hydro-gel-oil-free-moisturizer',
    title: 'Hyaluronic Hydro Gel Moisturizer',
    brand: 'Neutrogena / Dot & Key',
    category_slug: 'moisturizer',
    category_name: 'Moisturizer',
    skin_types: ['oily', 'combination', 'sensitive'],
    concerns: ['acne', 'dullness'],
    actives: ['hyaluronic acid', 'ceramides'],
    summary: 'Featherlight water-gel cream that locks in hydration with zero greasy residue.',
    availability: 'global',
    equivalent_product_id: null,
    image_url: '',
    offers: [
      { country_code: 'IN', currency: '₹', price: 449, amazon_url: 'https://www.amazon.in/' },
      { country_code: 'US', currency: '$', price: 18.49, amazon_url: 'https://www.amazon.com/' }
    ]
  },
  {
    id: 6,
    slug: 'matte-spf-50-sunscreen',
    title: 'SPF 50 PA++++ Invisible Gel Sunscreen',
    brand: 'The Derma Co / Supergoop!',
    category_slug: 'sunscreen',
    category_name: 'Sunscreen',
    skin_types: ['oily', 'combination', 'dry', 'sensitive'],
    concerns: ['tanning', 'pigmentation'],
    actives: ['uv filters', 'niacinamide'],
    summary: 'Zero-white-cast broad-spectrum sunscreen designed for humid weather and daily reapplication.',
    availability: 'global',
    equivalent_product_id: null,
    image_url: '',
    offers: [
      { country_code: 'IN', currency: '₹', price: 499, amazon_url: 'https://www.amazon.in/' },
      { country_code: 'US', currency: '$', price: 22.0, amazon_url: 'https://www.amazon.com/' }
    ]
  }
];

export const INGREDIENT_CONFLICTS = [
  {
    pair: ['retinol', 'salicylic acid'],
    severity: 'high',
    title: 'High Irritation Risk',
    tip: 'Avoid layering directly in the same routine. Use Salicylic Acid in the AM and Retinol in the PM on alternate nights.'
  },
  {
    pair: ['retinol', 'vitamin c'],
    severity: 'medium',
    title: 'Split AM / PM for Best Results',
    tip: 'Use Vitamin C in the morning with SPF and Retinol at night to prevent sensitivity and pH clash.'
  },
  {
    pair: ['aha/bha', 'retinol'],
    severity: 'high',
    title: 'Barrier Damage Warning',
    tip: 'Do not combine strong exfoliating acids with Retinol on the same evening. Space them at least 24 hours apart.'
  },
  {
    pair: ['niacinamide', 'vitamin c'],
    severity: 'safe',
    title: 'Safe & Synergistic',
    tip: 'Modern formulations pair well together to brighten uneven tone and support the skin barrier.'
  },
  {
    pair: ['hyaluronic acid', 'retinol'],
    severity: 'safe',
    title: 'Recommended Pairing',
    tip: 'Hyaluronic Acid cushions skin moisture and reduces retinol dryness and flaking.'
  }
];
