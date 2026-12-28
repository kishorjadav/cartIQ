import { json } from '@sveltejs/kit';
import { getSql } from '$lib/server/db.js';
import {
	createUserSession,
	normalizeEmail,
	normalizePhone,
	verifyPassword
} from '$lib/server/auth.js';

export async function POST({ request, cookies }) {
	const body = await request.json().catch(() => null);
	if (!body) {
		return json({ message: 'Invalid request payload.' }, { status: 400 });
	}

	const rawIdentifier = String(body.identifier ?? body.email ?? '').trim();
	const password = String(body.password ?? '');

	if (!rawIdentifier || !password) {
		return json({ message: 'Email/phone and password are required.' }, { status: 400 });
	}

	const sql = getSql();
	const isEmail = rawIdentifier.includes('@');
	const email = normalizeEmail(rawIdentifier);
	const phone = normalizePhone(rawIdentifier);

	const rows = isEmail
		? await sql`
				SELECT id, full_name, email, phone, password_hash
				FROM users
				WHERE LOWER(email) = ${email}
				LIMIT 1
			`
		: await sql`
				SELECT id, full_name, email, phone, password_hash
				FROM users
				WHERE phone = ${phone}
				LIMIT 1
			`;

	const user = rows?.[0];
	if (!user || !verifyPassword(password, user.password_hash)) {
		return json({ message: 'Invalid credentials.' }, { status: 401 });
	}

	await createUserSession(user.id, cookies);

	return json({
		ok: true,
		user: {
			id: user.id,
			full_name: user.full_name,
			email: user.email,
			phone: user.phone
		}
	});
}
