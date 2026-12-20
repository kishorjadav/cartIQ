import { isAdminAuthed } from '$lib/server/auth.js';

export function load({ cookies, locals }) {
	return {
		isAdmin: isAdminAuthed(cookies),
		region: locals.region ?? 'IN',
		regionSource: locals.regionSource ?? 'default'
	};
}