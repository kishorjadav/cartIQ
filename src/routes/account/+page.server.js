import { fail, redirect } from '@sveltejs/kit';
import { getSql } from '$lib/server/db.js';
import { validateProfileInput } from '$lib/validation/profile.js';
import { hashPassword, verifyPassword } from '$lib/server/password.js';

const DEFAULT_ORDER_IMAGE = '/images/acrylic-frame-default.jpg';

function extractImageFromNotes(notes) {
	if (!notes || typeof notes !== 'string') return '';
	const trimmed = notes.trim();
	if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
		try {
			const parsed = JSON.parse(trimmed);
			if (Array.isArray(parsed)) {
				const first = parsed[0];
				return first?.image || first?.image_url || first?.thumbnail || '';
			}
			return parsed?.image || parsed?.image_url || parsed?.thumbnail || '';
		} catch {
			return '';
		}
	}
	const match = trimmed.match(/https?:\/\/\S+\.(?:png|jpe?g|webp|gif)(?:\?\S*)?/i);
	return match ? match[0] : '';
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
				total_amount,
				currency,
				items_count,
				tracking_number,
				notes,
				created_at
			FROM orders
			WHERE user_id = ${user.id}
			   OR (customer_email IS NOT NULL AND LOWER(customer_email) = LOWER(${user.email ?? ''}))
			ORDER BY created_at DESC NULLS LAST, id DESC
			LIMIT 25
		`;

		return {
			user,
			orders: (orders ?? []).map((o) => {
				const notesImage = extractImageFromNotes(o.notes);
				return {
					...o,
					image_url: notesImage || DEFAULT_ORDER_IMAGE,
					total_amount: Number(o.total_amount ?? 0),
					created_at: o.created_at ? new Date(o.created_at).toISOString() : null
				};
			}),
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

			if (!verifyPassword(currentPassword, dbUser.password_hash)) {
				return fail(400, {
					passwordSuccess: false,
					passwordMessage: 'Current password is incorrect.',
					passwordFieldErrors: {
						current_password: 'Current password is incorrect.'
					}
				});
			}

			const nextHash = hashPassword(newPassword);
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