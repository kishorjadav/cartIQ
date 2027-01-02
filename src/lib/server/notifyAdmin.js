import { env } from '$env/dynamic/private';

function formatMoney(amount, region) {
	const symbol = region === 'US' ? '$' : '₹';
	const num = Number(amount) || 0;
	return `${symbol}${region === 'US' ? num.toFixed(2) : num}`;
}

export async function notifyAdminDiscord(order) {
	const webhookUrl = env.DISCORD_ORDER_WEBHOOK_URL;
	if (!webhookUrl) return;

	const region = order.region === 'US' ? 'US' : 'IN';
	const items = Array.isArray(order.items) ? order.items : [];

	const itemsValue =
		items
			.slice(0, 15)
			.map((i) => {
				const meta = [i.color, i.size].filter(Boolean).join(' / ');
				const variantText = meta ? ` (${meta})` : '';
				return `• **${i.title}**${variantText} × ${i.qty || 1} — ${formatMoney(i.unitPrice, region)}`;
			})
			.join('\n') || 'No item details';

	const fields = [
		{
			name: 'Customer',
			value: [order.customerName || 'Guest', order.customerPhone, order.customerEmail]
				.filter(Boolean)
				.join(' · ') || 'N/A',
			inline: false
		},
		{
			name: 'Total',
			value: formatMoney(order.total, region),
			inline: true
		},
		{
			name: 'Region',
			value: region,
			inline: true
		},
		{
			name: 'Shipping',
			value: order.freeShipping
				? 'Free'
				: formatMoney(order.shippingCharge ?? 0, region),
			inline: true
		},
		{
			name: 'Items',
			value: itemsValue.slice(0, 1024),
			inline: false
		}
	];

	if (order.orderRef) {
		fields.push({ name: 'Marketplace Ref', value: String(order.orderRef), inline: true });
	}
	if (order.mediaNote) {
		fields.push({ name: 'Media / Note', value: String(order.mediaNote).slice(0, 512), inline: false });
	}

	const payload = {
		username: 'Order Bot',
		embeds: [
			{
				title: `New Order #${order.orderNumber || order.id}`,
				color: 0x2e3b29,
				fields,
				timestamp: new Date().toISOString()
			}
		]
	};

	const res = await fetch(webhookUrl, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(payload)
	});

	if (!res.ok) {
		const body = await res.text().catch(() => '');
		throw new Error(`Discord webhook failed (${res.status}): ${body}`);
	}
}