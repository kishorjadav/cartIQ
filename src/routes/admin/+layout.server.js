import { redirect } from '@sveltejs/kit';

export async function load({ locals, url }) {
	const admin =
		locals.admin ??
		locals.adminUser ??
		locals.user ??
		(locals.isAdmin ? { email: locals.adminEmail ?? 'theorderloft@gmail.com', role: 'admin' } : null);

	// Skip the redirect on /admin/login so it doesn't loop back into itself
	if (!admin && url.pathname !== '/admin/login') {
		throw redirect(302, '/admin/login');
	}

	return {
		admin: admin
			? {
					name: admin.name ?? admin.full_name ?? 'Admin',
					email: admin.email ?? ''
				}
			: null
	};
}