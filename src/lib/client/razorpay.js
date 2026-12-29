let scriptPromise = null;

function ensureRazorpayScript() {
	if (typeof window === 'undefined') {
		return Promise.reject(new Error('Razorpay checkout can only run in the browser.'));
	}
	if (window.Razorpay) {
		return Promise.resolve();
	}
	if (!scriptPromise) {
		scriptPromise = new Promise((resolve, reject) => {
			const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
			if (existing) {
				existing.addEventListener('load', () => resolve(), { once: true });
				existing.addEventListener('error', () => reject(new Error('Failed to load Razorpay script.')), { once: true });
				return;
			}
			const script = document.createElement('script');
			script.src = 'https://checkout.razorpay.com/v1/checkout.js';
			script.async = true;
			script.onload = () => resolve();
			script.onerror = () => reject(new Error('Failed to load Razorpay script.'));
			document.head.appendChild(script);
		});
	}
	return scriptPromise;
}

export async function payWithRazorpay(orderNumber, onSuccess) {
	const res = await fetch('/api/payments/razorpay/create-order', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ orderNumber })
	});
	const data = await res.json();
	if (!res.ok || !data.ok) {
		throw new Error(data.message || 'Unable to start Razorpay checkout.');
	}

	await ensureRazorpayScript();

	return new Promise((resolve, reject) => {
		const rzp = new window.Razorpay({
			key: data.keyId,
			amount: data.amountPaise,
			currency: data.currency,
			name: 'Treasure Of Memories',
			description: `Order ${data.orderNumber}`,
			order_id: data.razorpayOrderId,
			prefill: data.customer,
			theme: { color: '#5a4d24' },
			handler: async (response) => {
				try {
					const verifyRes = await fetch('/api/payments/razorpay/verify', {
						method: 'POST',
						headers: { 'content-type': 'application/json' },
						body: JSON.stringify({
							orderNumber: data.orderNumber,
							...response
						})
					});
					const verifyData = await verifyRes.json();
					if (!verifyRes.ok || !verifyData.ok) {
						reject(new Error(verifyData.message || 'Payment verification failed.'));
						return;
					}
					await onSuccess?.(verifyData.order);
					resolve(verifyData.order);
				} catch (err) {
					reject(err);
				}
			},
			modal: {
				ondismiss: () => reject(new Error('Payment cancelled. You can retry from My Orders.'))
			}
		});
		rzp.open();
	});
}