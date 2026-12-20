import { redirect } from '@sveltejs/kit';

export function load({ locals, url }) {
	const isAuthed = Boolean(locals?.isAdmin);
	if (!isAuthed && url.pathname !== '/admin/login') {
		throw redirect(303, '/admin/login');
	}
	return { isAuthed };
}