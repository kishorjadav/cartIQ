import nodemailer from 'nodemailer';
import { env } from '$env/dynamic/private';

export async function sendResetEmail({ to, resetUrl }) {
	if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) {
		console.log(`[DEV RESET LINK] ${to} -> ${resetUrl}`);
		return;
	}

	const port = Number(env.SMTP_PORT || 587);
	const transporter = nodemailer.createTransport({
		host: env.SMTP_HOST,
		port,
		secure: port === 465,
		auth: {
			user: env.SMTP_USER,
			pass: env.SMTP_PASS
		}
	});

	await transporter.sendMail({
		from: env.MAIL_FROM || env.SMTP_USER,
		to,
		subject: 'Reset your The Order Loft password',
		text: `Reset your password within 30 minutes: ${resetUrl}`,
		html: `<p>Click below to reset your password (expires in 30 minutes):</p><p><a href="${resetUrl}">${resetUrl}</a></p>`
	});
}