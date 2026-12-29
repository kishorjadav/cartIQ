import { fail, redirect } from '@sveltejs/kit';
import { getSql } from '$lib/server/db.js';
import { validateProfileInput } from '$lib/validation/profile.js';
import { hashPassword, verifyPassword } from '$lib/server/password.js';

function isSafeImageUrl(val) {
	if (typeof val !== 'string') return false;
	const s = val.trim();
	return /^(https?:\/\/|\/)/.test(s);
}

function extractFirstUrlFromMedia(primary, gallery) {
	if (typeof primary === 'string' && isSafeImageUrl(primary)) {
		return primary.trim();
	}

	const rawGallery = Array.isArray(gallery)
		? gallery
		: typeof gallery === 'string' && gallery.trim()
			? (() => {
					try {
						return JSON.parse(gallery);
					} catch {
						return gallery.split(/[\s,]+/);
					}
				})()
			: [];

	for (const entry of rawGallery) {
		if (typeof entry === 'string' && isSafeImageUrl(entry)) {
			return entry.trim();
		}
		if (entry && typeof entry === 'object') {
			const candidate = entry.url || entry.image_url || entry.thumbnail_url || entry.src || '';
			if (isSafeImageUrl(candidate)) return candidate.trim();
		}
	}

	return '';
}

function parsePipeNotesItems(notes) {
	if (!notes || typeof notes !== 'string') return [];
	const match = notes.match(/(?:^|\|)\s*Items:\s*(.+?)(?=\s*\|\s*|$)/i);
	if (!match?.[1]) return [];

	return match[1]
		.split(/\s*,\s*(?=(?:[^()]*\([^()]*\))*[^()]*$)/)
		.map((chunk) => chunk.trim())
		.filter(Boolean)
		.map((chunk) => {
			const qtyMatch = chunk.match(/\s+[x×](\d+)\s*$/i);
			const quantity = qtyMatch ? Number(qtyMatch[1]) || 1 : 1;
			const withoutQty = qtyMatch ? chunk.slice(0, qtyMatch.index).trim() : chunk;

			const sizeMatch = withoutQty.match(/\(([^)]+)\)\s*$/);
			const size = sizeMatch ? sizeMatch[1].trim() : '';
			const title = (sizeMatch ? withoutQty.slice(0, sizeMatch.index) : withoutQty).trim();

			return {
				title: title || withoutQty,
				size,
				quantity
			};
		});
}

function formatShippingObj(shipping) {
	if (!shipping || typeof shipping !== 'object') return '';
	const line1 = String(
		shipping.address || shipping.addressLine1 || shipping.address_line1 || ''
	).trim();
	const city = String(shipping.city || '').trim();
	const state = String(shipping.state || '').trim();
	const pincode = String(shipping.pincode || shipping.pin_code || '').trim();

	const locality = [city, state].filter(Boolean).join(', ');
	const localityWithPin =
		locality && pincode ? `${locality} - ${pincode}` : locality || pincode;

	return [line1, localityWithPin].filter(Boolean).join(', ');
}

function parsePipeNotesAddress(notes) {
	if (!notes || typeof notes !== 'string') return '';
	const match = notes.match(/(?:^|\|)\s*Address:\s*(.+?)(?=\s*\|\s*|$)/i);
	return match?.[1]?.trim() || '';
}

function parseOptionsObject(raw) {
	if (!raw) return null;
	if (typeof raw === 'object') return raw;
	if (typeof raw === 'string') {
		try {
			const parsed = JSON.parse(raw);
			return parsed && typeof parsed === 'object' ? parsed : null;
		} catch {
			return null;
		}
	}
	return null;
}

function extractHintsFromOrder(order) {
	const hints = {
		slugs: new Set(),
		skus: new Set(),
		titles: new Set(),
		images: new Set(),
		parsedItems: [],
		shippingAddress: '',
		shipping: null
	};

	const notes = typeof order?.notes === 'string' ? order.notes.trim() : '';
	const sourceUrl = typeof order?.source_url === 'string' ? order.source_url.trim() : '';

	if (sourceUrl) {
		const slugMatch = sourceUrl.match(/\/(?:product|products|p|frame|frames)\/([^/?#]+)/i);
		if (slugMatch?.[1]) hints.slugs.add(decodeURIComponent(slugMatch[1]).toLowerCase());
	}

	if (notes) {
		if (notes.startsWith('{') || notes.startsWith('[')) {
			try {
				const parsed = JSON.parse(notes);

				if (parsed && !Array.isArray(parsed) && typeof parsed === 'object') {
					if (parsed.shipping && typeof parsed.shipping === 'object') {
						hints.shipping = parsed.shipping;
					}
					const explicitAddr =
						String(parsed.address || parsed.shipping_address || '').trim() ||
						formatShippingObj(parsed.shipping);
					if (explicitAddr) {
						hints.shippingAddress = explicitAddr;
					}
				}

				const list = Array.isArray(parsed)
					? parsed
					: Array.isArray(parsed?.items)
						? parsed.items
						: parsed && typeof parsed === 'object'
							? [parsed]
							: [];

				for (const entry of list) {
					if (!entry || typeof entry !== 'object') continue;
					const slug = entry.slug ? String(entry.slug).toLowerCase() : '';
					const sku = entry.sku ? String(entry.sku).toLowerCase() : '';
					const title = String(entry.title || entry.name || entry.product_name || '').trim();
					const img = entry.image_url || entry.thumbnail_url || entry.image || entry.thumbnail || '';
					const safeImg = isSafeImageUrl(img) ? img.trim() : '';
					const quantity = Number(entry.quantity ?? entry.qty ?? 1) || 1;
					const size = [entry.color, entry.size]
						.filter((v) => typeof v === 'string' && v.trim())
						.join(' / ');

					if (slug) hints.slugs.add(slug);
					if (sku) hints.skus.add(sku);
					if (title) hints.titles.add(title);
					if (safeImg) hints.images.add(safeImg);

					hints.parsedItems.push({
						slug,
						sku,
						title,
						size,
						quantity,
						image_url: safeImg
					});
				}
			} catch {
				// Non-JSON notes string
			}
		}

		if (!hints.shippingAddress) {
			hints.shippingAddress = parsePipeNotesAddress(notes);
		}

		if (hints.parsedItems.length === 0) {
			const pipeItems = parsePipeNotesItems(notes);
			for (const item of pipeItems) {
				hints.titles.add(item.title);
				hints.parsedItems.push({
					slug: '',
					sku: '',
					title: item.title,
					size: item.size,
					quantity: item.quantity,
					image_url: ''
				});
			}
		}

		for (const m of notes.matchAll(/https?:\/\/\S+\.(?:png|jpe?g|webp|gif)(?:\?\S*)?/gi)) {
			if (isSafeImageUrl(m[0])) hints.images.add(m[0]);
		}
		for (const m of notes.matchAll(/\/(?:product|products|p)\/([a-z0-9-]+)/gi)) {
			hints.slugs.add(m[1].toLowerCase());
		}
	}

	return hints;
}

function buildLoginRedirect(url) {
	const target = `${url.pathname}${url.search}`;
	if (!target.startsWith('/') || target.startsWith('//')) return '/login';
	return `/login?redirectTo=${encodeURIComponent(target)}`;
}

export async function load({ locals, url }) {
	const sessionUser = locals?.user ?? null;

	if (!sessionUser) {
		throw redirect(303, buildLoginRedirect(url));
	}

	const sql = getSql();
	let user = sessionUser;

	try {
		const [freshUser] = await sql`
			SELECT
				id,
				email,
				full_name,
				phone,
				address,
				landmark,
				city,
				state,
				pincode,
				whatsapp_opt_in
			FROM users
			WHERE id = ${sessionUser.id}
			LIMIT 1
		`;
		if (freshUser) {
			user = { ...sessionUser, ...freshUser };
		}
	} catch (err) {
		console.error('[account load user]', err);
	}

	try {
		const orders = await sql`
			SELECT
				id,
				order_number,
				status,
				payment_status,
				payment_provider,
				gateway_order_id,
				gateway_payment_id,
				paid_at,
				total_amount,
				currency,
				items_count,
				tracking_number,
				notes,
				source_url,
				external_order_id,
				created_at
			FROM orders
			WHERE user_id = ${user.id}
			   OR (customer_email IS NOT NULL AND LOWER(customer_email) = LOWER(${user.email ?? ''}))
			ORDER BY created_at DESC NULLS LAST, id DESC
			LIMIT 25
		`;

		const orderHints = (orders ?? []).map((o) => ({
			order: o,
			hints: extractHintsFromOrder(o)
		}));

		const productRows = await sql`
			SELECT
				id,
				title,
				slug,
				sku,
				thumbnail_url,
				gallery
			FROM "tho-category-products"
			ORDER BY id DESC
			LIMIT 400
		`;

		const variantRows = await sql`
			SELECT
				id,
				product_id,
				title,
				sku,
				options,
				image_url,
				gallery
			FROM "tho-category-product-variants"
			WHERE is_active IS DISTINCT FROM FALSE
			ORDER BY sort_order ASC, id ASC
			LIMIT 800
		`;

		const productById = new Map();
		const productBySlug = new Map();
		const productBySku = new Map();
		const productByTitle = new Map();

		for (const p of productRows ?? []) {
			const img = extractFirstUrlFromMedia(p.thumbnail_url, p.gallery);
			const entry = {
				id: p.id,
				title: String(p.title || '').trim(),
				slug: String(p.slug || '').toLowerCase().trim(),
				sku: String(p.sku || '').toLowerCase().trim(),
				image_url: img
			};
			productById.set(p.id, entry);
			if (entry.slug) productBySlug.set(entry.slug, entry);
			if (entry.sku) productBySku.set(entry.sku, entry);
			if (entry.title) productByTitle.set(entry.title.toLowerCase(), entry);
		}

		const variantBySku = new Map();
		const variantByProductAndOption = new Map();

		for (const v of variantRows ?? []) {
			const parent = productById.get(v.product_id);
			const vImg = extractFirstUrlFromMedia(v.image_url, v.gallery) || parent?.image_url || '';
			const sku = String(v.sku || '').toLowerCase().trim();
			const vTitle = String(v.title || '').toLowerCase().trim();

			const vEntry = {
				id: v.id,
				product_id: v.product_id,
				title: parent?.title || String(v.title || '').trim(),
				image_url: vImg
			};

			if (sku) variantBySku.set(sku, vEntry);
			if (parent?.id && vTitle) {
				variantByProductAndOption.set(`${parent.id}::${vTitle}`, vEntry);
			}

			const opts = parseOptionsObject(v.options);
			if (parent?.id && opts) {
				for (const val of Object.values(opts)) {
					const opt = String(val || '').toLowerCase().trim();
					if (opt) variantByProductAndOption.set(`${parent.id}::${opt}`, vEntry);
				}
			}
		}

		const catalogList = [...productById.values()];

		const findCatalogMatch = (rawItem) => {
			if (rawItem.sku && variantBySku.has(rawItem.sku)) {
				return variantBySku.get(rawItem.sku);
			}
			if (rawItem.sku && productBySku.has(rawItem.sku)) {
				return productBySku.get(rawItem.sku);
			}

			const parent =
				(rawItem.slug && productBySlug.get(rawItem.slug)) ||
				(() => {
					const lower = (rawItem.title || '').toLowerCase().trim();
					if (!lower) return null;
					if (productByTitle.has(lower)) return productByTitle.get(lower);
					return (
						catalogList.find((p) => {
							const pTitle = p.title.toLowerCase();
							return pTitle && (lower.includes(pTitle) || pTitle.includes(lower));
						}) ?? null
					);
				})();

			if (parent && rawItem.size) {
				const spec = rawItem.size.toLowerCase().trim();
				const exact = variantByProductAndOption.get(`${parent.id}::${spec}`);
				if (exact) return exact;

				for (const part of spec.split(/[\s/,|-]+/).filter(Boolean)) {
					const partial = variantByProductAndOption.get(`${parent.id}::${part}`);
					if (partial) return partial;
				}
			}

			return parent;
		};

		const enrichedOrders = orderHints.map(({ order, hints }) => {
			const fallbackImg = [...hints.images][0] ?? '';
			const items = [];

			if (hints.parsedItems.length > 0) {
				for (const rawItem of hints.parsedItems) {
					const matched = findCatalogMatch(rawItem);
					const resolvedImg =
						rawItem.image_url ||
						(isSafeImageUrl(matched?.image_url) ? matched.image_url : '') ||
						fallbackImg;

					items.push({
						id: matched?.id ?? null,
						title: matched?.title || rawItem.title || 'Ordered Product',
						size: rawItem.size || '',
						quantity: rawItem.quantity || 1,
						image_url: resolvedImg
					});
				}
			} else if (hints.slugs.size > 0) {
				for (const slug of hints.slugs) {
					const matched = productBySlug.get(slug);
					if (matched) {
						items.push({
							id: matched.id,
							title: matched.title,
							size: '',
							quantity: Number(order.items_count) || 1,
							image_url: isSafeImageUrl(matched.image_url) ? matched.image_url : fallbackImg
						});
					}
				}
			} else if (fallbackImg) {
				items.push({
					id: null,
					title: 'Ordered Product',
					size: '',
					quantity: Number(order.items_count) || 1,
					image_url: fallbackImg
				});
			}

			const shippingAddress = hints.shippingAddress || '';

			return {
				...order,
				shipping_address: shippingAddress,
				shipping: hints.shipping,
				items,
				image_url: items[0]?.image_url || '',
				total_amount: Number(order.total_amount ?? 0),
				paid_at: order.paid_at ? new Date(order.paid_at).toISOString() : null,
				created_at: order.created_at ? new Date(order.created_at).toISOString() : null
			};
		});

		return {
			user,
			orders: enrichedOrders,
			catalogImages: {},
			loadError: ''
		};
	} catch (err) {
		console.error('[account load orders]', err);
		return {
			user,
			orders: [],
			catalogImages: {},
			loadError: err instanceof Error ? err.message : 'Could not load your orders.'
		};
	}
}

export const actions = {
	updateProfile: async ({ request, locals }) => {
		if (!locals?.user?.id) {
			return fail(401, {
				success: false,
				message: 'Please log in first.',
				fieldErrors: {}
			});
		}

		const formData = await request.formData();
		const checked = validateProfileInput({
			full_name: formData.get('full_name'),
			phone: formData.get('phone'),
			address: formData.get('address'),
			landmark: formData.get('landmark'),
			city: formData.get('city'),
			state: formData.get('state'),
			pincode: formData.get('pincode'),
			whatsapp_opt_in: formData.get('whatsapp_opt_in') === 'on'
		});

		if (!checked.valid) {
			const primaryMessage = checked.errors.phone
				? `Mobile number issue: ${checked.errors.phone}`
				: checked.errors.full_name ||
					checked.errors.pincode ||
					checked.errors.address ||
					checked.errors.city ||
					checked.errors.state ||
					'Please fix the highlighted fields.';

			return fail(400, {
				success: false,
				message: primaryMessage,
				fieldErrors: checked.errors,
				values: checked.values
			});
		}

		const v = checked.values;

		try {
			const sql = getSql();
			const [updatedUser] = await sql`
				UPDATE users
				SET
					full_name = ${v.full_name},
					phone = ${v.phone},
					address = ${v.address},
					landmark = ${v.landmark},
					city = ${v.city},
					state = ${v.state},
					pincode = ${v.pincode},
					whatsapp_opt_in = ${v.whatsapp_opt_in}
				WHERE id = ${locals.user.id}
				RETURNING
					id,
					email,
					full_name,
					phone,
					address,
					landmark,
					city,
					state,
					pincode,
					whatsapp_opt_in
			`;

			return {
				success: true,
				message: 'Profile and delivery address updated.',
				fieldErrors: {},
				user: updatedUser ? { ...locals.user, ...updatedUser } : { ...locals.user, ...v }
			};
		} catch (err) {
			console.error('[account updateProfile]', err);
			return fail(500, {
				success: false,
				message: err instanceof Error ? err.message : 'Failed to update profile.',
				fieldErrors: {}
			});
		}
	},

	changePassword: async ({ request, locals }) => {
		if (!locals?.user?.id) {
			return fail(401, {
				passwordSuccess: false,
				passwordMessage: 'Please log in first.',
				passwordFieldErrors: {}
			});
		}

		const formData = await request.formData();
		const currentPassword = String(formData.get('current_password') ?? '');
		const newPassword = String(formData.get('new_password') ?? '');
		const confirmPassword = String(formData.get('confirm_password') ?? '');

		const passwordFieldErrors = {};
		if (!currentPassword.trim()) {
			passwordFieldErrors.current_password = 'Enter your current password.';
		}
		if (!newPassword) {
			passwordFieldErrors.new_password = 'Enter a new password.';
		} else if (newPassword.length < 8) {
			passwordFieldErrors.new_password = 'Use at least 8 characters.';
		} else if (newPassword === currentPassword) {
			passwordFieldErrors.new_password = 'New password must be different from current password.';
		}
		if (!confirmPassword) {
			passwordFieldErrors.confirm_password = 'Confirm your new password.';
		} else if (confirmPassword !== newPassword) {
			passwordFieldErrors.confirm_password = 'Passwords do not match.';
		}

		if (Object.keys(passwordFieldErrors).length > 0) {
			return fail(400, {
				passwordSuccess: false,
				passwordMessage: 'Please fix the highlighted password fields.',
				passwordFieldErrors
			});
		}

		try {
			const sql = getSql();
			const rows = await sql`
				SELECT id, password_hash
				FROM users
				WHERE id = ${locals.user.id}
				LIMIT 1
			`;
			const dbUser = rows?.[0];

			if (!dbUser?.password_hash) {
				return fail(400, {
					passwordSuccess: false,
					passwordMessage: 'Password login is not enabled for this account.',
					passwordFieldErrors: {}
				});
			}

			const valid = await verifyPassword(currentPassword, dbUser.password_hash);
			if (!valid) {
				return fail(400, {
					passwordSuccess: false,
					passwordMessage: 'Current password is incorrect.',
					passwordFieldErrors: {
						current_password: 'Current password is incorrect.'
					}
				});
			}

			const nextHash = await hashPassword(newPassword);
			await sql`
				UPDATE users
				SET password_hash = ${nextHash}, updated_at = NOW()
				WHERE id = ${locals.user.id}
			`;

			return {
				passwordSuccess: true,
				passwordMessage: 'Password updated successfully.',
				passwordFieldErrors: {}
			};
		} catch (err) {
			console.error('[account changePassword]', err);
			return fail(500, {
				passwordSuccess: false,
				passwordMessage: err instanceof Error ? err.message : 'Could not update password.',
				passwordFieldErrors: {}
			});
		}
	},

	logout: async ({ cookies }) => {
		cookies.delete('session', { path: '/' });
		cookies.delete('sid', { path: '/' });
		throw redirect(303, '/login');
	}
};