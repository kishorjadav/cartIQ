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
<div class="flex min-h-[calc(100vh-64px)] items-center justify-center bg-[#FAF5EE] px-4 pt-6 pb-12 text-[#1E251A]">
	<div
		role="region"
		aria-label={title || 'Authentication'}
		class="w-full max-w-[396px] overflow-hidden rounded-[42px] border-[6px] border-[#FFFFFF] bg-gradient-to-b from-[#E9E3D6]/85 via-[#FAF5EE] to-[#FFFFFF] shadow-[0_26px_60px_-22px_rgba(30,37,26,0.26),0_0_0_1px_rgba(30,37,26,0.08)]"
	>
		<div class="mx-auto mt-2.5 h-[22px] w-[108px] rounded-full bg-[#1E251A]" aria-hidden="true"></div>

		<div class="px-6 pt-3.5 pb-2 text-left">
			{#if eyebrow}
				<p class="m-0 text-[11px] font-bold tracking-[0.18em] text-[#4E5C46] uppercase">
					{eyebrow}
				</p>
			{/if}

			<h1 class="mt-1 text-[30px] leading-[1.12] font-semibold tracking-[-0.03em] text-[#1E251A]">
				{title}
				{#if accent}
					<span class="font-normal text-[#2E3B29]">{accent}</span>
				{/if}
			</h1>

			{#if subtitle}
				<p class="mt-1.5 max-w-[260px] text-[13px] leading-[1.45] text-[#4E5C46]">
					{subtitle}
				</p>
			{/if}

			<div class="relative mx-auto mt-3.5 mb-1 flex h-[164px] w-[164px] items-center justify-center">
				{#if badgeText}
					<span
						class="absolute top-3 -right-3 rounded-full border border-[#1E251A]/[0.1] bg-[#FFFFFF] px-2.5 py-0.5 text-[11px] font-bold text-[#2E3B29] shadow-[0_6px_14px_rgba(30,37,26,0.12)]"
					>
						{badgeText}
					</span>
				{/if}

				{#if variant === 'signup'}
					<svg viewBox="0 0 180 180" class="h-full w-full" aria-hidden="true">
						<circle cx="90" cy="94" r="64" fill="#E9E3D6" />
						<path d="M56 154c4-24 18-36 34-36s30 12 34 36" fill="#2E3B29" />
						<circle cx="90" cy="84" r="24" fill="#D6AF91" />
						<path d="M64 81c0-18 11-31 26-31 16 0 27 12 27 30-6-7-15-10-27-10-12 0-20 4-26 11z" fill="#1E251A" />
						<circle cx="81" cy="86" r="2.6" fill="#1E251A" />
						<circle cx="99" cy="86" r="2.6" fill="#1E251A" />
						<path d="M83 96c4 4 10 4 14 0" stroke="#7A4B34" stroke-width="2.5" stroke-linecap="round" fill="none" />
						<rect x="44" y="88" width="22" height="36" rx="5" fill="#1E251A" />
						<rect x="47" y="92" width="16" height="26" rx="2" fill="#FAF5EE" />
						<path d="M126 132h30l-4 22h-22z" fill="#2E3B29" />
						<circle cx="38" cy="144" r="10" fill="#4E5C46" />
					</svg>
				{:else}
					<svg viewBox="0 0 180 180" class="h-full w-full" aria-hidden="true">
						<circle cx="90" cy="94" r="64" fill="#E9E3D6" />
						<path d="M54 154c5-24 19-36 36-36s31 12 36 36" fill="#2E3B29" />
						<circle cx="90" cy="83" r="24" fill="#D6AF91" />
						<path d="M65 78c3-16 14-26 27-26 14 0 24 9 26 23-9-4-18-5-28-3-10 2-18 4-25 6z" fill="#1E251A" />
						<circle cx="81" cy="86" r="2.6" fill="#1E251A" />
						<circle cx="99" cy="86" r="2.6" fill="#1E251A" />
						<path d="M83 96c4 4 10 4 14 0" stroke="#7A4B34" stroke-width="2.5" stroke-linecap="round" fill="none" />
						<rect x="114" y="84" width="22" height="38" rx="5" fill="#1E251A" />
						<rect x="117" y="88" width="16" height="28" rx="2" fill="#FAF5EE" />
						<ellipse cx="52" cy="145" rx="22" ry="9" fill="#FFFFFF" />
						<circle cx="144" cy="142" r="10" fill="#4E5C46" />
					</svg>
				{/if}
			</div>
		</div>

		<div class="px-[22px] pt-1.5 pb-3.5">
			{@render children()}

			{#if footer}
				<div class="mt-4 text-center text-xs text-[#4E5C46]">
					{@render footer()}
				</div>
			{/if}
		</div>

		<div class="mx-auto mt-1 mb-3 h-1 w-28 rounded-full bg-[#1E251A]/20" aria-hidden="true"></div>
	</div>
</div>