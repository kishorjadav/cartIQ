import { neon } from '@neondatabase/serverless';
import { env } from '$env/dynamic/private';

const PLACEHOLDERS = ['YOUR_USER', 'YOUR_HOST', 'example.com'];

export function getSql() {
	const url = (env.DATABASE_URL || process.env.DATABASE_URL || '').trim();
	if (!url || PLACEHOLDERS.some((p) => url.includes(p))) {
		return null;
	}
	return neon(url);
}