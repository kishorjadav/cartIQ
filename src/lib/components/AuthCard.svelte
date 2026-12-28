<script>
	let {
		eyebrow = '',
		title = '',
		accent = '',
		subtitle = '',
		variant = 'login',
		badgeText = '',
		children,
		footer
	} = $props();
</script>

<div class="auth-page">
	<div class="phone-frame" role="region" aria-label={title || 'Authentication'}>
		<div class="phone-notch" aria-hidden="true"></div>

		<div class="hero-zone">
			{#if eyebrow}
				<p class="eyebrow">{eyebrow}</p>
			{/if}

			<h1 class="hero-title">
				{title}
				{#if accent}
					<span class="hero-accent">{accent}</span>
				{/if}
			</h1>

			{#if subtitle}
				<p class="hero-subtitle">{subtitle}</p>
			{/if}

			<div class="art-ring">
				{#if badgeText}
					<span class="art-badge">{badgeText}</span>
				{/if}

				{#if variant === 'signup'}
					<svg viewBox="0 0 180 180" class="art-svg" aria-hidden="true">
						<circle cx="90" cy="94" r="64" fill="#F8D6D1" />
						<path d="M56 154c4-24 18-36 34-36s30 12 34 36" fill="#E32613" />
						<circle cx="90" cy="84" r="24" fill="#F3C2A5" />
						<path d="M64 81c0-18 11-31 26-31 16 0 27 12 27 30-6-7-15-10-27-10-12 0-20 4-26 11z" fill="#231F20" />
						<circle cx="81" cy="86" r="2.6" fill="#1C1E1B" />
						<circle cx="99" cy="86" r="2.6" fill="#1C1E1B" />
						<path d="M83 96c4 4 10 4 14 0" stroke="#8C3B2B" stroke-width="2.5" stroke-linecap="round" fill="none" />
						<rect x="44" y="88" width="22" height="36" rx="5" fill="#1C1E1B" />
						<rect x="47" y="92" width="16" height="26" rx="2" fill="#FFF7F5" />
						<path d="M126 132h30l-4 22h-22z" fill="#E32613" />
						<circle cx="38" cy="144" r="10" fill="#5A8F5B" />
					</svg>
				{:else}
					<svg viewBox="0 0 180 180" class="art-svg" aria-hidden="true">
						<circle cx="90" cy="94" r="64" fill="#F8D6D1" />
						<path d="M54 154c5-24 19-36 36-36s31 12 36 36" fill="#E32613" />
						<circle cx="90" cy="83" r="24" fill="#F1BE9F" />
						<path d="M65 78c3-16 14-26 27-26 14 0 24 9 26 23-9-4-18-5-28-3-10 2-18 4-25 6z" fill="#1F1D1C" />
						<circle cx="81" cy="86" r="2.6" fill="#1C1E1B" />
						<circle cx="99" cy="86" r="2.6" fill="#1C1E1B" />
						<path d="M83 96c4 4 10 4 14 0" stroke="#8C3B2B" stroke-width="2.5" stroke-linecap="round" fill="none" />
						<rect x="114" y="84" width="22" height="38" rx="5" fill="#1C1E1B" />
						<rect x="117" y="88" width="16" height="28" rx="2" fill="#FFF7F5" />
						<ellipse cx="52" cy="145" rx="22" ry="9" fill="#FFFFFF" />
						<circle cx="144" cy="142" r="10" fill="#5A8F5B" />
					</svg>
				{/if}
			</div>
		</div>

		<div class="form-zone">
			{@render children()}

			{#if footer}
				<div class="footer-note">
					{@render footer()}
				</div>
			{/if}
		</div>

		<div class="phone-home-bar" aria-hidden="true"></div>
	</div>
</div>

<style>
	.auth-page {
		min-height: calc(100vh - 64px);
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 24px 16px 48px;
		background:
			radial-gradient(circle at 20% 10%, rgba(247, 206, 202, 0.75), transparent 45%),
			radial-gradient(circle at 85% 85%, rgba(244, 214, 208, 0.65), transparent 45%),
			#f7f3ee;
	}

	.phone-frame {
		width: 100%;
		max-width: 396px;
		border-radius: 42px;
		background: linear-gradient(180deg, #fce8e5 0%, #fff6f4 36%, #ffffff 62%, #ffffff 100%);
		border: 6px solid #ffffff;
		box-shadow:
			0 26px 60px -22px rgba(28, 30, 27, 0.26),
			0 0 0 1px rgba(28, 30, 27, 0.08);
		overflow: hidden;
	}

	.phone-notch {
		width: 108px;
		height: 22px;
		margin: 10px auto 0;
		border-radius: 999px;
		background: #141513;
	}

	.hero-zone {
		padding: 14px 24px 8px;
		text-align: left;
	}

	.eyebrow {
		margin: 0;
		font-size: 10px;
		font-weight: 700;
		letter-spacing: 0.18em;
		text-transform: uppercase;
		color: #c82514;
	}

	.hero-title {
		margin: 4px 0 0;
		font-family: Georgia, 'Times New Roman', serif;
		font-size: 30px;
		line-height: 1.12;
		font-weight: 700;
		color: #1c1e1b;
	}

	.hero-accent {
		color: #e12611;
	}

	.hero-subtitle {
		margin: 6px 0 0;
		font-size: 12.5px;
		line-height: 1.45;
		color: rgba(28, 30, 27, 0.65);
		max-width: 260px;
	}

	.art-ring {
		position: relative;
		width: 164px;
		height: 164px;
		margin: 14px auto 4px;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.art-svg {
		width: 100%;
		height: 100%;
	}

	.art-badge {
		position: absolute;
		top: 12px;
		right: -12px;
		background: #ffffff;
		color: #e12611;
		border: 1px solid rgba(225, 38, 17, 0.2);
		border-radius: 999px;
		padding: 3px 10px;
		font-size: 11px;
		font-weight: 700;
		box-shadow: 0 6px 14px rgba(225, 38, 17, 0.14);
	}

	.form-zone {
		padding: 6px 22px 14px;
	}

	.footer-note {
		margin-top: 16px;
		text-align: center;
		font-size: 12px;
		color: rgba(28, 30, 27, 0.65);
	}

	.phone-home-bar {
		width: 112px;
		height: 4px;
		margin: 4px auto 12px;
		border-radius: 999px;
		background: rgba(28, 30, 27, 0.2);
	}
</style>