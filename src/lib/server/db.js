import { neon } from '@neondatabase/serverless';
import { loadEnv } from 'vite';

let cachedFileUrl;
const PLACEHOLDERS = ['YOUR_USER', 'YOUR_HOST', 'example.com'];

function getFileDatabaseUrl() {
	if (cachedFileUrl !== undefined) return cachedFileUrl;
	try {
		const mode = process.env.NODE_ENV || 'development';
		const loaded = loadEnv(mode, process.cwd(), '');
		cachedFileUrl = loaded.DATABASE_URL?.trim() || '';
	} catch {
		cachedFileUrl = '';
	}
	return cachedFileUrl;
}

export function getSql() {
	const url = (process.env.DATABASE_URL || getFileDatabaseUrl() || '').trim();
	if (!url || PLACEHOLDERS.some((p) => url.includes(p))) {
		return null;
	}
	return neon(url);
}