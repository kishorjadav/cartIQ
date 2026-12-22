<script>
	let productName = $state('');
	let rawDetails = $state('');
	let market = $state('IN');

	let loading = $state(false);
	let errorMsg = $state('');
	/** @type {any} */
	let result = $state(null);
	let copiedKey = $state('');

	function parseDescriptionBullets(raw) {
		const text = String(raw ?? '').trim();
		if (!text) return [];

		return text
			.replace(/\r\n/g, '\n')
			.split(/\n+/)
			.map((line) =>
				line
					.replace(/^\s*(?:[-•*]+|\d+[.)])\s*/g, '')
					.replace(/\*\*/g, '')
					.trim()
			)
			.filter(Boolean)
			.map((line) => {
				const idx = line.indexOf(':');
				if (idx > 0 && idx < 60) {
					return {
						label: line.slice(0, idx).trim(),
						body: line.slice(idx + 1).trim()
					};
				}
				return { label: '', body: line };
			});
	}

	let descriptionBullets = $derived(parseDescriptionBullets(result?.fields?.description ?? ''));

	async function runResearch() {
		if (!productName.trim()) {
			errorMsg = 'Please enter a product name.';
			return;
		}
		loading = true;
		errorMsg = '';
		result = null;

		try {
			const res = await fetch('', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ productName, rawDetails, market })
			});

			const data = await res.json();
			if (!res.ok) {
				throw new Error(data?.message || 'Failed to generate product fields.');
			}
			result = data;
		} catch (err) {
			errorMsg = err?.message || 'Something went wrong.';
		} finally {
			loading = false;
		}
	}

	async function copyText(key, value) {
		const text = String(value ?? '');
		if (typeof navigator !== 'undefined' && navigator?.clipboard?.writeText) {
			try {
				await navigator.clipboard.writeText(text);
			} catch {
				// ignore clipboard errors in restricted contexts
			}
		}
		copiedKey = key;
		setTimeout(() => {
			if (copiedKey === key) copiedKey = '';
		}, 1500);
	}
</script>

<div class="mx-auto max-w-4xl px-4 py-8 text-[#eef2ec]">
	<a
		href="/admin/products"
		class="inline-flex h-10 items-center rounded-full border border-emerald-400/30 bg-emerald-500/10 px-4 text-xs font-medium text-emerald-100 no-underline transition hover:bg-emerald-500/20"
	>
		Back to Products
	</a>

	<div class="my-6">
		<h1 class="text-2xl font-bold">SEO Keyword &amp; Product Builder</h1>
		<p class="mt-1 text-sm text-[#9ab094]">
			Paste your product name and raw details to find low/medium competition keywords and generate copy-ready catalog fields.
		</p>
	</div>

	<div class="space-y-4 rounded-2xl border border-[#2c3a28] bg-[#141c13] p-5">
		<div class="grid gap-4 sm:grid-cols-3">
			<div class="sm:col-span-2">
				<label
					for="prod-name"
					class="mb-1 block text-xs font-semibold tracking-wider text-[#9ab094] uppercase"
				>
					Product Name *
				</label>
				<input
					id="prod-name"
					type="text"
					bind:value={productName}
					placeholder="e.g. Deconstruct Gel Sunscreen SPF 50 PA++++"
					class="w-full rounded-xl border border-[#2f3d2b] bg-[#0d130c] px-3 py-2.5 text-sm outline-none focus:border-[#8fbd7f]"
				/>
			</div>

			<div>
				<label
					for="market-select"
					class="mb-1 block text-xs font-semibold tracking-wider text-[#9ab094] uppercase"
				>
					Target Market
				</label>
				<select
					id="market-select"
					bind:value={market}
					class="w-full rounded-xl border border-[#2f3d2b] bg-[#0d130c] px-3 py-2.5 text-sm outline-none focus:border-[#8fbd7f]"
				>
					<option value="IN">India (Amazon.in)</option>
					<option value="US">United States (Amazon.com)</option>
				</select>
			</div>
		</div>

		<div>
			<label
				for="raw-details"
				class="mb-1 block text-xs font-semibold tracking-wider text-[#9ab094] uppercase"
			>
				Raw Product Details (specs, ingredients, how to use)
			</label>
			<textarea
				id="raw-details"
				rows="6"
				bind:value={rawDetails}
				placeholder="Paste the brand description, ingredients, skin types, and how to use..."
				class="w-full rounded-xl border border-[#2f3d2b] bg-[#0d130c] px-3 py-2.5 text-sm outline-none focus:border-[#8fbd7f]"
			></textarea>
		</div>

		{#if errorMsg}
			<p class="text-sm text-red-400">{errorMsg}</p>
		{/if}

		<button
			type="button"
			onclick={runResearch}
			disabled={loading}
			class="rounded-xl bg-[#92c582] px-5 py-2.5 text-sm font-bold text-[#0f170d] transition hover:bg-[#a6d497] disabled:opacity-50"
		>
			{loading ? 'Researching Keywords & Generating...' : 'Research & Generate Fields'}
		</button>
	</div>

	{#if result}
		<div class="mt-8 space-y-6">
			<div class="rounded-2xl border border-[#2c3a28] bg-[#141c13] p-5">
				<div class="mb-3 flex items-center justify-between">
					<h2 class="text-sm font-bold tracking-wider text-[#b9d4ae] uppercase">
						Selected Keywords ({result.keywordSource?.startsWith('dataforseo')
							? 'Live DataForSEO'
							: 'AI Estimate'})
					</h2>
					<button
						type="button"
						onclick={() =>
							copyText('all_kw', (result.keywords || []).map((k) => k.keyword).join('\n'))}
						class="rounded-lg border border-[#3a4d35] px-2.5 py-1 text-xs hover:bg-[#1e291c]"
					>
						{copiedKey === 'all_kw' ? 'Copied!' : 'Copy All'}
					</button>
				</div>

				<div class="overflow-x-auto">
					<table class="w-full text-left text-xs">
						<thead class="border-b border-[#283625] text-[#9ab094]">
							<tr>
								<th class="py-2 pr-3">Keyword</th>
								<th class="py-2 pr-3">Monthly</th>
								<th class="py-2 pr-3">Yearly</th>
								<th class="py-2 pr-3">Competition</th>
								<th class="py-2">Top Competitors</th>
							</tr>
						</thead>
						<tbody class="divide-y divide-[#1f2b1d]">
							{#each result.keywords || [] as kw}
								<tr>
									<td class="py-2.5 pr-3 font-semibold text-[#eef2ec]">{kw.keyword}</td>
									<td class="py-2.5 pr-3 text-[#cfe0c9]">
										{kw.monthly_searches != null ? Number(kw.monthly_searches).toLocaleString() : '—'}
									</td>
									<td class="py-2.5 pr-3 text-[#cfe0c9]">
										{kw.yearly_searches != null ? Number(kw.yearly_searches).toLocaleString() : '—'}
									</td>
									<td class="py-2.5 pr-3">
										<span class="rounded-full border border-[#354830] bg-[#0d130c] px-2 py-0.5 text-[11px]">
											{kw.competition}{kw.competition_index != null ? ` (${kw.competition_index})` : ''}
										</span>
									</td>
									<td class="py-2.5 text-[#9ab094]">
										{Array.isArray(kw.competitors) && kw.competitors.length > 0
											? kw.competitors.slice(0, 3).join(', ')
											: '—'}
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			</div>

			<div class="space-y-4 rounded-2xl border border-[#2c3a28] bg-[#141c13] p-5">
				<div class="flex items-center justify-between">
					<h2 class="text-sm font-bold tracking-wider text-[#b9d4ae] uppercase">
						Ready-to-Paste Product Fields
					</h2>
					<button
						type="button"
						onclick={() => copyText('json', JSON.stringify(result.fields, null, 2))}
						class="rounded-lg border border-[#3a4d35] px-2.5 py-1 text-xs hover:bg-[#1e291c]"
					>
						{copiedKey === 'json' ? 'Copied JSON!' : 'Copy Full JSON'}
					</button>
				</div>

				{#each [
					{ key: 'title', label: 'Product Title', value: result.fields?.title ?? '' },
					{ key: 'brand', label: 'Brand', value: result.fields?.brand ?? '' },
					{ key: 'slug', label: 'Slug', value: result.fields?.slug ?? '' },
					{ key: 'meta_title', label: 'Meta Title', value: result.fields?.meta_title ?? '' },
					{
						key: 'meta_description',
						label: 'Meta Description',
						value: result.fields?.meta_description ?? ''
					},
					{ key: 'summary', label: 'Summary', value: result.fields?.summary ?? '' },
					{ key: 'description', label: 'Description', value: result.fields?.description ?? '' },
					{ key: 'skin_types', label: 'Skin / Fit Types', value: result.fields?.skin_types ?? '' },
					{ key: 'concerns', label: 'Concerns', value: result.fields?.concerns ?? '' },
					{ key: 'actives', label: 'Actives / Specs', value: result.fields?.actives ?? '' },
					{
						key: 'benefits',
						label: 'Benefits (one per line)',
						value: Array.isArray(result.fields?.benefits)
							? result.fields.benefits.join('\n')
							: String(result.fields?.benefits ?? '')
					}
				] as field}
					<div class="rounded-xl border border-[#273324] bg-[#0d130c] p-3.5">
						<div class="mb-1.5 flex items-center justify-between">
							<span class="text-xs font-semibold text-[#9ab094]">{field.label}</span>
							<button
								type="button"
								onclick={() => copyText(field.key, field.value)}
								class="text-xs font-medium text-[#92c582] hover:underline"
							>
								{copiedKey === field.key ? 'Copied!' : 'Copy'}
							</button>
						</div>

						{#if field.key === 'description'}
							{#if Array.isArray(result?.keywordsInDescription) && Array.isArray(result?.keywords)}
								<p class="mb-2 text-[11px] text-[#9ab094]">
									Keywords in description: {result.keywordsInDescription.length}/{result.keywords.length}
								</p>
							{/if}

							{#if descriptionBullets.length > 0}
								<ul class="list-disc space-y-2.5 pl-5 text-sm leading-relaxed text-[#dcefd4]">
									{#each descriptionBullets as item, i (i)}
										<li>
											{#if item.label}
												<span class="font-semibold text-[#92c582]">{item.label}:</span>
												<span class="text-[#eef2ec]"> {item.body}</span>
											{:else}
												<span class="text-[#eef2ec]">{item.body}</span>
											{/if}
										</li>
									{/each}
								</ul>
							{:else}
								<pre class="font-sans text-sm whitespace-pre-wrap text-[#eef2ec]">{field.value || '—'}</pre>
							{/if}
						{:else}
							<pre class="font-sans text-sm whitespace-pre-wrap text-[#eef2ec]">{field.value || '—'}</pre>
						{/if}
					</div>
				{/each}
			</div>
		</div>
	{/if}
</div>