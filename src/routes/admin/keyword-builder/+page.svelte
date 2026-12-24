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

<div
	class="relative min-h-screen w-full mt-20 overflow-x-hidden px-4 py-8 text-[#2c1f17] sm:px-6 sm:py-10"
	style="background: radial-gradient(circle at 12% 8%, #F4D5B8 0%, transparent 42%), radial-gradient(circle at 88% 92%, #DCE6D8 0%, transparent 44%), #F5F2EC;"
>
	<div class="relative z-10 mx-auto max-w-4xl">
		<!-- Top navigation -->
		<div class="mb-6 flex flex-wrap items-center justify-between gap-3">
			<a
				href="/admin/products"
				class="inline-flex h-10 items-center gap-2 rounded-full border border-[#2c1f17]/15 bg-white/75 px-4 text-xs font-medium text-[#2c1f17]/80 no-underline backdrop-blur-md transition hover:bg-white hover:text-[#2c1f17]"
			>
				<span aria-hidden="true">←</span>
				<span>Back to Products</span>
			</a>

			<span
				class="inline-flex items-center gap-2 rounded-full border border-[#2c1f17]/12 bg-white/70 px-3 py-1 text-[10px] font-semibold tracking-[0.16em] uppercase text-[#2c1f17]/70"
			>
				<span class="h-1.5 w-1.5 rounded-full bg-[#4F8A5B]"></span>
				SEO Studio
			</span>
		</div>

		<!-- Header -->
		<div class="mb-7">
			<h1 class="font-serif text-3xl font-medium tracking-tight text-[#2c1f17] sm:text-4xl">
				SEO Keyword &amp; Product Builder
			</h1>
			<p class="mt-2 max-w-2xl text-sm leading-relaxed text-[#2c1f17]/65">
				Paste your product name and raw details to find low/medium competition keywords and generate copy-ready catalog fields.
			</p>
		</div>

		<!-- Input form card -->
		<div
			class="space-y-5 rounded-[28px] border border-[#2c1f17]/10 bg-[#FAF8F4]/90 p-6 shadow-[0_20px_50px_rgba(44,31,23,0.06)] backdrop-blur-xl sm:p-7"
		>
			<div class="grid gap-4 sm:grid-cols-3">
				<div class="sm:col-span-2">
					<label
						for="prod-name"
						class="mb-2 block text-[11px] font-semibold tracking-[0.14em] uppercase text-[#2c1f17]/70"
					>
						Product Name *
					</label>
					<input
						id="prod-name"
						type="text"
						bind:value={productName}
						placeholder="e.g. Deconstruct Gel Sunscreen SPF 50 PA++++"
						class="h-11 w-full rounded-full border border-[#2c1f17]/15 bg-white px-4 text-sm text-[#2c1f17] placeholder-[#2c1f17]/35 outline-none transition focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
					/>
				</div>

				<div>
					<label
						for="market-select"
						class="mb-2 block text-[11px] font-semibold tracking-[0.14em] uppercase text-[#2c1f17]/70"
					>
						Target Market
					</label>
					<select
						id="market-select"
						bind:value={market}
						class="h-11 w-full rounded-full border border-[#2c1f17]/15 bg-white px-4 text-sm text-[#2c1f17] outline-none transition focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
					>
						<option value="IN">India (Amazon.in)</option>
						<option value="US">United States (Amazon.com)</option>
					</select>
				</div>
			</div>

			<div>
				<label
					for="raw-details"
					class="mb-2 block text-[11px] font-semibold tracking-[0.14em] uppercase text-[#2c1f17]/70"
				>
					Raw Product Details (specs, ingredients, how to use)
				</label>
				<textarea
					id="raw-details"
					rows="6"
					bind:value={rawDetails}
					placeholder="Paste the brand description, ingredients, skin types, and how to use..."
					class="w-full rounded-2xl border border-[#2c1f17]/15 bg-white px-4 py-3 text-sm leading-relaxed text-[#2c1f17] placeholder-[#2c1f17]/35 outline-none transition focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
				></textarea>
			</div>

			{#if errorMsg}
				<div
					role="alert"
					class="flex items-center gap-2.5 rounded-2xl border border-[#C77D72]/35 bg-[#F7E6E3] px-4 py-2.5 text-xs font-medium text-[#8C3B32]"
				>
					<span class="h-1.5 w-1.5 shrink-0 rounded-full bg-[#C04C3E]"></span>
					<span>{errorMsg}</span>
				</div>
			{/if}

			<button
				type="button"
				onclick={runResearch}
				disabled={loading}
				class="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#2c1f17] px-7 text-sm font-medium tracking-wide text-[#FAF8F4] shadow-[0_8px_20px_rgba(44,31,23,0.18)] transition hover:bg-[#1e1510] disabled:cursor-not-allowed disabled:opacity-55"
			>
				<span>{loading ? 'Researching Keywords & Generating...' : 'Research & Generate Fields'}</span>
				{#if !loading}
					<span aria-hidden="true">→</span>
				{/if}
			</button>
		</div>

		{#if result}
			<div class="mt-8 space-y-6">
				<!-- Selected Keywords Card -->
				<div
					class="rounded-[28px] border border-[#2c1f17]/10 bg-[#FAF8F4]/90 p-6 shadow-[0_20px_50px_rgba(44,31,23,0.06)] backdrop-blur-xl sm:p-7"
				>
					<div class="mb-4 flex flex-wrap items-center justify-between gap-3">
						<div class="flex items-center gap-2.5">
							<h2 class="text-xs font-semibold tracking-[0.14em] uppercase text-[#2c1f17]">
								Selected Keywords
							</h2>
							<span
								class="rounded-full border border-[#2c1f17]/12 bg-white px-2.5 py-0.5 text-[10px] font-semibold tracking-wider uppercase text-[#2c1f17]/70"
							>
								{result.keywordSource?.startsWith('dataforseo') ? 'Live DataForSEO' : 'AI Estimate'}
							</span>
						</div>

						<button
							type="button"
							onclick={() =>
								copyText('all_kw', (result.keywords || []).map((k) => k.keyword).join('\n'))}
							class="rounded-full border border-[#2c1f17]/15 bg-white px-3.5 py-1.5 text-xs font-medium text-[#2c1f17]/80 transition hover:bg-[#2c1f17] hover:text-[#FAF8F4]"
						>
							{copiedKey === 'all_kw' ? 'Copied!' : 'Copy All'}
						</button>
					</div>

					<div class="overflow-x-auto rounded-2xl border border-[#2c1f17]/10 bg-white">
						<table class="w-full text-left text-xs">
							<thead
								class="border-b border-[#2c1f17]/10 bg-[#F5F2EC]/70 text-[10px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/60"
							>
								<tr>
									<th class="px-4 py-3">Keyword</th>
									<th class="px-4 py-3">Monthly</th>
									<th class="px-4 py-3">Yearly</th>
									<th class="px-4 py-3">Competition</th>
									<th class="px-4 py-3">Top Competitors</th>
								</tr>
							</thead>
							<tbody class="divide-y divide-[#2c1f17]/8">
								{#each result.keywords || [] as kw}
									<tr class="transition hover:bg-[#FAF8F4]">
										<td class="px-4 py-3 font-semibold text-[#2c1f17]">{kw.keyword}</td>
										<td class="px-4 py-3 text-[#2c1f17]/75">
											{kw.monthly_searches != null
												? Number(kw.monthly_searches).toLocaleString()
												: '—'}
										</td>
										<td class="px-4 py-3 text-[#2c1f17]/75">
											{kw.yearly_searches != null
												? Number(kw.yearly_searches).toLocaleString()
												: '—'}
										</td>
										<td class="px-4 py-3">
											<span
												class="inline-flex rounded-full border border-[#2c1f17]/12 bg-[#F5F2EC] px-2.5 py-0.5 text-[11px] font-medium text-[#2c1f17]/80"
											>
												{kw.competition}{kw.competition_index != null
													? ` (${kw.competition_index})`
													: ''}
											</span>
										</td>
										<td class="px-4 py-3 text-[#2c1f17]/60">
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

				<!-- Ready-to-Paste Fields Card -->
				<div
					class="space-y-4 rounded-[28px] border border-[#2c1f17]/10 bg-[#FAF8F4]/90 p-6 shadow-[0_20px_50px_rgba(44,31,23,0.06)] backdrop-blur-xl sm:p-7"
				>
					<div class="mb-2 flex flex-wrap items-center justify-between gap-3">
						<h2 class="text-xs font-semibold tracking-[0.14em] uppercase text-[#2c1f17]">
							Ready-to-Paste Product Fields
						</h2>
						<button
							type="button"
							onclick={() => copyText('json', JSON.stringify(result.fields, null, 2))}
							class="rounded-full border border-[#2c1f17]/15 bg-white px-3.5 py-1.5 text-xs font-medium text-[#2c1f17]/80 transition hover:bg-[#2c1f17] hover:text-[#FAF8F4]"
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
						<div class="rounded-2xl border border-[#2c1f17]/10 bg-white p-4">
							<div class="mb-2 flex items-center justify-between gap-2">
								<span class="text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/60">
									{field.label}
								</span>
								<button
									type="button"
									onclick={() => copyText(field.key, field.value)}
									class="rounded-full border border-[#2c1f17]/12 bg-[#F5F2EC] px-3 py-1 text-[11px] font-medium text-[#2c1f17]/80 transition hover:bg-[#2c1f17] hover:text-[#FAF8F4]"
								>
									{copiedKey === field.key ? 'Copied!' : 'Copy'}
								</button>
							</div>

							{#if field.key === 'description'}
								{#if Array.isArray(result?.keywordsInDescription) && Array.isArray(result?.keywords)}
									<div class="mb-2.5">
										<span
											class="inline-flex items-center gap-1.5 rounded-full border border-[#2c1f17]/10 bg-[#DCE6D8]/60 px-2.5 py-0.5 text-[11px] font-medium text-[#2c1f17]/80"
										>
											<span class="h-1.5 w-1.5 rounded-full bg-[#4F8A5B]"></span>
											Keywords in description: {result.keywordsInDescription.length}/{result.keywords.length}
										</span>
									</div>
								{/if}

								{#if descriptionBullets.length > 0}
									<ul class="list-disc space-y-2 pl-5 text-sm leading-relaxed text-[#2c1f17]/85">
										{#each descriptionBullets as item, i (i)}
											<li>
												{#if item.label}
													<span class="font-semibold text-[#2c1f17]">{item.label}:</span>
													<span> {item.body}</span>
												{:else}
													<span>{item.body}</span>
												{/if}
											</li>
										{/each}
									</ul>
								{:else}
									<pre class="font-sans text-sm leading-relaxed whitespace-pre-wrap text-[#2c1f17]/85">{field.value || '—'}</pre>
								{/if}
							{:else}
								<pre class="font-sans text-sm leading-relaxed whitespace-pre-wrap text-[#2c1f17]/85">{field.value || '—'}</pre>
							{/if}
						</div>
					{/each}
				</div>
			</div>
		{/if}
	</div>
</div>