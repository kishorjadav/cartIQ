export const FREE_SHIPPING_THRESHOLD = 600;
export const STANDARD_SHIPPING_FEE = 99;

export function computeOrderTotals(items = []) {
	const subtotal = items.reduce((sum, item) => {
		const price = Number(item?.price ?? item?.unit_price ?? 0) || 0;
		const qty = Math.max(Number(item?.quantity ?? item?.qty ?? 1) || 1, 1);
		return sum + price * qty;
	}, 0);

	const shippingFee =
		subtotal <= 0 || subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING_FEE;

	return {
		subtotal,
		shippingFee,
		totalAmount: subtotal + shippingFee
	};
}