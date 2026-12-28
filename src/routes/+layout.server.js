export function load({ locals }) {
	return {
		user: locals.user ?? null,
		isAdmin: Boolean(locals.isAdmin),
		region: locals.region ?? 'IN',
		regionSource: locals.regionSource ?? 'default'
	};
}
