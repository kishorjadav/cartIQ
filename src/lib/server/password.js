import crypto from 'node:crypto';

export function hashPassword(password) {
	const salt = crypto.randomBytes(16).toString('hex');
	const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
	return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
	if (!password || !storedHash || typeof storedHash !== 'string') return false;
	const parts = storedHash.split(':');
	if (parts.length !== 2) return false;
	const [salt, expectedHex] = parts;
	if (!salt || !expectedHex) return false;

	const derived = crypto.scryptSync(String(password), salt, 64);
	const expected = Buffer.from(expectedHex, 'hex');
	if (derived.length !== expected.length) return false;
	return crypto.timingSafeEqual(derived, expected);
}