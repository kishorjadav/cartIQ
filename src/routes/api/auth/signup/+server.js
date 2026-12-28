import { json } from '@sveltejs/kit';
import { getSql } from '$lib/server/db.js';
import {
	createUserSession,
	hashPassword,
	normalizeEmail,
	normalizePhone
} from '$lib/server/auth.js';

export async function POST({ request, cookies }) {
	const body = await request.json().catch(() => null);
	if (!body) {
		return json({ message: 'Invalid request payload.' }, { status: 400 });
	}

	const fullName = String(body.fullName ?? '').trim();
	const email = normalizeEmail(body.email);
	const phone = normalizePhone(body.phone);
	const password = String(body.password ?? '');

	if (fullName.length < 2) {
		return json({ message: 'Full name must be at least 2 characters.' }, { status: 400 });
	}
	if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
		return json({ message: 'Please enter a valid email address.' }, { status: 400 });
	}
	if (phone && (phone.length < 10 || phone.length > 15)) {
		return json({ message: 'Please enter a valid phone number.' }, { status: 400 });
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
		return json({ message: 'An account with this email already exists.' }, { status: 409 });
	}

	const passwordHash = hashPassword(password);

	const created = await sql`
		INSERT INTO users (full_name, email, phone, password_hash)
		VALUES (${fullName}, ${email}, ${phone}, ${passwordHash})
		RETURNING id, full_name, email, phone
	`;

	const user = created[0];
	await createUserSession(user.id, cookies);

	return json({ ok: true, user }, { status: 201 });
}
