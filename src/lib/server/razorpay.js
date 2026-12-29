import crypto from 'node:crypto';
import { env } from '$env/dynamic/private';
import { env as publicEnv } from '$env/dynamic/public';

export function getRazorpayKeyId() {
	return publicEnv.PUBLIC_RAZORPAY_KEY_ID || env.RAZORPAY_KEY_ID || '';
}

function getRazorpayKeySecret() {
	return env.RAZORPAY_KEY_SECRET || '';
}

function timingSafeEqualHex(expectedHex, actualHex) {
	if (!expectedHex || !actualHex) return false;
	const a = Buffer.from(expectedHex, 'utf8');
	const b = Buffer.from(actualHex, 'utf8');
	if (a.length !== b.length) return false;
	return crypto.timingSafeEqual(a, b);
}

export async function createRazorpayOrder({ amountPaise, currency = 'INR', receipt, notes = {} }) {
	const keyId = getRazorpayKeyId();
	const keySecret = getRazorpayKeySecret();
	if (!keyId || !keySecret) {
		throw new Error('Razorpay credentials are not configured.');
	}

	const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
	const res = await fetch('https://api.razorpay.com/v1/orders', {
		method: 'POST',
		headers: {
			Authorization: `Basic ${auth}`,
			'Content-Type': 'application/json'
		},
		body: JSON.stringify({
			amount: Math.round(amountPaise),
			currency,
			receipt: String(receipt).slice(0, 40),
			notes
		})
	});

	const data = await res.json().catch(() => ({}));
	if (!res.ok) {
		throw new Error(data?.error?.description || `Razorpay order creation failed (${res.status}).`);
	}
	return data;
}

export function verifyCheckoutSignature({ orderId, paymentId, signature }) {
	const secret = getRazorpayKeySecret();
	if (!secret || !orderId || !paymentId || !signature) return false;
	const expected = crypto
		.createHmac('sha256', secret)
		.update(`${orderId}|${paymentId}`)
		.digest('hex');
	return timingSafeEqualHex(expected, String(signature).trim());
}

export function verifyWebhookSignature(rawBody, signature) {
	const secret = env.RAZORPAY_WEBHOOK_SECRET || '';
	if (!secret || !rawBody || !signature) return false;
	const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
	return timingSafeEqualHex(expected, String(signature).trim());
}

function getRazorpayAuthHeader() {
	const keyId = getRazorpayKeyId();
	const keySecret = getRazorpayKeySecret();
	if (!keyId || !keySecret) {
		throw new Error('Razorpay credentials are not configured.');
	}
	return `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`;
}

export async function fetchRazorpayOrderPayments(razorpayOrderId) {
	const res = await fetch(
		`https://api.razorpay.com/v1/orders/${encodeURIComponent(razorpayOrderId)}/payments`,
		{
			method: 'GET',
			headers: { Authorization: getRazorpayAuthHeader() }
		}
	);
	const data = await res.json().catch(() => ({}));
	if (!res.ok) {
		throw new Error(data?.error?.description || `Razorpay status lookup failed (${res.status}).`);
	}
	return Array.isArray(data?.items) ? data.items : [];
}

export async function refundRazorpayPayment({ paymentId, amountPaise = null, notes = {} }) {
	const payload = { notes };
	if (Number.isInteger(amountPaise) && amountPaise > 0) {
		payload.amount = amountPaise;
	}

	const res = await fetch(
		`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}/refund`,
		{
			method: 'POST',
			headers: {
				Authorization: getRazorpayAuthHeader(),
				'Content-Type': 'application/json'
			},
			body: JSON.stringify(payload)
		}
	);
	const data = await res.json().catch(() => ({}));
	if (!res.ok) {
		throw new Error(data?.error?.description || `Razorpay refund failed (${res.status}).`);
	}
	return data;
}