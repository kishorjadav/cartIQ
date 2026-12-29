import { json } from '@sveltejs/kit';
import { getSql } from '$lib/server/db.js';
import { hashPassword } from '$lib/server/password.js';
import {
	createUserSession,
	normalizeEmail,
	normalizePhone
} from '$lib/server/auth.js';

export async function POST({ request, cookies }) {
	const body = await request.json().catch(() => null);
	if (!body || typeof body !== 'object') {
		return json({ message: 'Invalid request payload.' }, { status: 400 });
	}

	const fullName = String(body.fullName ?? '').trim();
	const email = normalizeEmail(body.email);
	const phone = normalizePhone(body.phone);
	const password = typeof body.password === 'string' ? body.password : '';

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

	try {
		const sql = getSql();

		const existingEmail = await sql`
			SELECT id FROM users WHERE LOWER(TRIM(email)) = ${email} LIMIT 1
		`;
		if (existingEmail?.[0]) {
			return json({ message: 'An account with this email already exists.' }, { status: 409 });
		}

		if (phone) {
			const phoneLast10 = phone.slice(-10);
			const existingPhone = await sql`
				SELECT id FROM users
				WHERE RIGHT(REGEXP_REPLACE(COALESCE(phone, ''), '[^0-9]', '', 'g'), 10) = ${phoneLast10}
				LIMIT 1
			`;
			if (existingPhone?.[0]) {
				return json({ message: 'An account with this phone number already exists.' }, { status: 409 });
			}
		}

		const passwordHash = hashPassword(password);

		const created = await sql`
			INSERT INTO users (full_name, email, phone, password_hash)
			VALUES (${fullName}, ${email}, ${phone || null}, ${passwordHash})
			RETURNING id, full_name, email, phone
		`;

		const user = created[0];
		await createUserSession(user.id, cookies);

		return json({ ok: true, user }, { status: 201 });
	} catch (err) {
		if (err?.code === '23505') {
			return json({ message: 'An account with these details already exists.' }, { status: 409 });
		}
		console.error('[api/auth/signup POST]', err);
		return json({ message: 'Unable to create account right now.' }, { status: 500 });
	}
}