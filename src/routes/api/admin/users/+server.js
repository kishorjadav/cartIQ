import { json } from '@sveltejs/kit';
import { getSql } from '$lib/server/db.js';
import { hashPassword, normalizeEmail, normalizePhone } from '$lib/server/auth.js';

function requireAdmin(locals) {
	return Boolean(locals?.isAdmin);
}

export async function GET({ locals, url }) {
	if (!requireAdmin(locals)) {
		return json({ message: 'Unauthorized' }, { status: 401 });
	}

	const q = String(url.searchParams.get('q') ?? '').trim().toLowerCase();
	const page = Math.max(Number.parseInt(url.searchParams.get('page') || '1', 10) || 1, 1);
	const pageSize = Math.min(
		Math.max(Number.parseInt(url.searchParams.get('pageSize') || '10', 10) || 10, 5),
		100
	);
	const offset = (page - 1) * pageSize;

	const sql = getSql();
	const pattern = `%${q}%`;

	const countRows = q
		? await sql`
				SELECT COUNT(*)::int AS total
				FROM users u
				WHERE LOWER(COALESCE(u.full_name, '')) LIKE ${pattern}
				   OR LOWER(COALESCE(u.email, '')) LIKE ${pattern}
				   OR COALESCE(u.phone, '') LIKE ${pattern}
			`
		: await sql`
				SELECT COUNT(*)::int AS total
				FROM users u
			`;

	const total = countRows?.[0]?.total ?? 0;

	const rows = q
		? await sql`
				SELECT
					u.id,
					u.full_name,
					u.email,
					u.phone,
					u.created_at,
					u.updated_at,
					COUNT(s.id) FILTER (WHERE s.expires_at > NOW())::int AS active_sessions
				FROM users u
				LEFT JOIN sessions s ON s.user_id = u.id
				WHERE LOWER(COALESCE(u.full_name, '')) LIKE ${pattern}
				   OR LOWER(COALESCE(u.email, '')) LIKE ${pattern}
				   OR COALESCE(u.phone, '') LIKE ${pattern}
				GROUP BY u.id, u.full_name, u.email, u.phone, u.created_at, u.updated_at
				ORDER BY u.created_at DESC NULLS LAST, u.email ASC
				LIMIT ${pageSize} OFFSET ${offset}
			`
		: await sql`
				SELECT
					u.id,
					u.full_name,
					u.email,
					u.phone,
					u.created_at,
					u.updated_at,
					COUNT(s.id) FILTER (WHERE s.expires_at > NOW())::int AS active_sessions
				FROM users u
				LEFT JOIN sessions s ON s.user_id = u.id
				GROUP BY u.id, u.full_name, u.email, u.phone, u.created_at, u.updated_at
				ORDER BY u.created_at DESC NULLS LAST, u.email ASC
				LIMIT ${pageSize} OFFSET ${offset}
			`;

	return json({
		ok: true,
		users: rows ?? [],
		pagination: {
			page,
			pageSize,
			total,
			totalPages: Math.max(Math.ceil(total / pageSize), 1)
		}
	});
}

export async function POST({ locals, request }) {
	if (!requireAdmin(locals)) {
		return json({ message: 'Unauthorized' }, { status: 401 });
	}

	const body = await request.json().catch(() => null);
	if (!body) {
		return json({ message: 'Invalid request payload.' }, { status: 400 });
	}

	const fullName = String(body.fullName ?? body.full_name ?? '').trim();
	const email = normalizeEmail(body.email);
	const phone = normalizePhone(body.phone);
	const password = String(body.password ?? '');

	if (fullName.length < 2) {
		return json({ message: 'Full name must be at least 2 characters.' }, { status: 400 });
	}
	if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
		return json({ message: 'Enter a valid email address.' }, { status: 400 });
	}
	if (phone && (phone.length < 10 || phone.length > 15)) {
		return json({ message: 'Enter a valid phone number.' }, { status: 400 });
	}
	if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
		return json(
			{ message: 'Password must be 8+ characters with letters and a number.' },
			{ status: 400 }
		);
	}

	const sql = getSql();

	const existing = await sql`
		SELECT id FROM users WHERE LOWER(email) = ${email} LIMIT 1
	`;
	if (existing?.[0]) {
		return json({ message: 'A user with this email already exists.' }, { status: 409 });
	}

	const passwordHash = hashPassword(password);

	const created = await sql`
		INSERT INTO users (full_name, email, phone, password_hash)
		VALUES (${fullName}, ${email}, ${phone}, ${passwordHash})
		RETURNING id, full_name, email, phone, created_at, updated_at
	`;

	return json({ ok: true, user: { ...created[0], active_sessions: 0 } }, { status: 201 });
}