<script>
	import { noticeState, acknowledgeCalculation } from '$lib/storage/calculationNotice.js';
	/** @type {HTMLDialogElement} */
	let notice;
	let returning = $state(false);
	let today = $state(new Date());
	const expired = $derived((getCompletedAgeMonths($setup.birthDate, today) ?? 0) >= 12);
	function refreshDate() {
		today = new Date();
	}

	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import DailyInput from '$lib/components/DailyInput.svelte';
	import StepperInput from '$lib/components/StepperInput.svelte';
	import { setup, updateSetup } from '$lib/stores/setupStore.js';
	import { getCompletedAgeMonths } from '$lib/calculations/age.js';
	import { getDailyEnergyTarget } from '$lib/calculations/dailyEnergyTarget.js';
	import { getDailyFormulaTargetMl } from '$lib/calculations/dailyFormulaTarget.js';
	import {
		getRemainingFormulaMl,
		isFormulaConsumedAboveEstimate
	} from '$lib/calculations/remainingFormula.js';
	import { getBottleDistributionSuggestions } from '$lib/calculations/bottleDistribution.js';
	import { createDailyInputState } from '$lib/state/dailyInputState.svelte.js';
	import { validateSetup } from '$lib/validation/setupValidation.js';
	import { validateDailyInput } from '$lib/validation/dailyInputValidation.js';

	const appName = 'FeedCount';

	const dailyInputState = createDailyInputState();

	const setupValidation = $derived(validateSetup($setup, today));
	const dailyInputValidation = $derived(validateDailyInput(dailyInputState.dailyInput));
	const canShowResults = $derived(setupValidation.isValid && dailyInputValidation.isValid);

	const dailyEnergyTarget = $derived(canShowResults ? getDailyEnergyTarget($setup, today) : null);
	const dailyFormulaTargetMl = $derived(
		canShowResults
			? getDailyFormulaTargetMl(dailyEnergyTarget?.kcalPerDay, $setup.formulaKcalPer100ml)
			: null
	);
	const remainingFormulaMl = $derived(
		dailyFormulaTargetMl === null
			? null
			: getRemainingFormulaMl(dailyFormulaTargetMl, dailyInputState.dailyInput.formulaConsumedMl)
	);
	const isAboveFormulaEstimate = $derived(
		dailyFormulaTargetMl === null
			? false
			: isFormulaConsumedAboveEstimate(
					dailyFormulaTargetMl,
					dailyInputState.dailyInput.formulaConsumedMl
				)
	);
	const bottleDistributionSuggestions = $derived(
		remainingFormulaMl === null
			? []
			: getBottleDistributionSuggestions({
					remainingFormulaMl,
					bottleSizesMl: $setup.bottleSizesMl,
					feedCount: dailyInputState.dailyInput.formulaFeedsLeftToday
				})
	);
	const primaryBottleDistributionSuggestion = $derived(bottleDistributionSuggestions[0] ?? null);
	const otherBottleDistributionSuggestions = $derived(bottleDistributionSuggestions.slice(1));
	const dailyEstimateMetadata = $derived(
		[
			formatBabySexLabel($setup.babySex),
			formatAgeLabel($setup.birthDate),
			formatWeightLabel($setup.currentWeightKg),
			'formula only'
		].filter(Boolean)
	);

	onMount(() => {
		dailyInputState.load();
		const status = noticeState();
		returning = status !== 'new';
		if (status === 'pending' && setupValidation.isValid) notice.showModal();
		document.addEventListener('visibilitychange', refreshDate);
		const timer = setInterval(refreshDate, 60000);
		return () => {
			clearInterval(timer);
			document.removeEventListener('visibilitychange', refreshDate);
		};
	});

	/**
	 * @param {number} currentWeightKg
	 */
	function handleCurrentWeightChange(currentWeightKg) {
		updateSetup({
			...$setup,
			currentWeightKg
		});
	}

	/**
	 * @param {number[]} bottlesMl
	 * @returns {string}
	 */
	function formatBottleCombination(bottlesMl) {
		return bottlesMl.map((bottleMl) => `${bottleMl} ml`).join(' + ');
	}

	/**
	 * @param {number} differenceMl
	 * @returns {string}
	 */
	function formatDifference(differenceMl) {
		if (differenceMl === 0) {
			return 'Matches today’s estimate';
		}

		if (differenceMl > 0) {
			return `About ${differenceMl} ml above today’s estimate`;
		}

		return `About ${Math.abs(differenceMl)} ml below today’s estimate`;
	}

	/**
	 * @param {import('$lib/data/setupDefaults.js').BabySex} babySex
	 * @returns {string}
	 */
	function formatBabySexLabel(babySex) {
		if (babySex === 'female') {
			return 'Girl';
		}

		if (babySex === 'male') {
			return 'Boy';
		}

		return 'Sex unspecified';
	}

	/**
	 * @param {string} birthDate
	 * @returns {string}
	 */
	function formatAgeLabel(birthDate) {
		const completedAgeMonths = getCompletedAgeMonths(birthDate, today);

		if (completedAgeMonths === null) {
			return '';
		}

		if (completedAgeMonths === 1) {
			return '1 month';
		}

		return `${completedAgeMonths} months`;
	}

	/**
	 * @param {number} weightKg
	 * @returns {string}
	 */
	function formatWeightLabel(weightKg) {
		if (!Number.isFinite(weightKg) || weightKg <= 0) {
			return '';
		}

		return `${weightKg.toFixed(1)} kg`;
	}
</script>

<svelte:head>
	<title>{appName}</title>
	<meta name="description" content="A small app for estimating remaining formula feeds today." />
</svelte:head>

<main class="page">
	<header class="app-header">
		<div>
			<h1>{appName}</h1>
			<p class="intro">Practical estimates for planning today’s feeds. Not medical advice.</p>
		</div>

		<a class="settings-link" href={resolve('/settings')}>Settings</a>
	</header>

	<DailyInput dailyInput={dailyInputState.dailyInput} onChange={dailyInputState.update} />

	{#if expired}
		<section class="card">
			<h2>For babies under 12 months</h2>
			<p class="body-text">
				Estimates and bottle suggestions end on the first birthday. Your saved settings are still
				available.
			</p>
			<a href={resolve('/settings')}>Open Settings</a>
		</section>
	{:else if !setupValidation.isValid}
		<section class="card">
			<p class="card-title">Complete your setup</p>
			<p class="body-text">Add the missing setup details in Settings to see today’s estimate.</p>

			<ul class="message-list">
				{#each setupValidation.messages as message (message)}
					<li>{message}</li>
				{/each}
			</ul>

			<a class="inline-settings-link" href={resolve('/settings')}>Open Settings</a>
		</section>
	{:else if !dailyInputValidation.isValid}
		<section class="card">
			<p class="card-title">Check today’s input</p>
			<p class="body-text">Check today’s formula intake to update the estimate.</p>

			<ul class="message-list">
				{#each dailyInputValidation.messages as message (message)}
					<li>{message}</li>
				{/each}
			</ul>
		</section>
	{:else if dailyFormulaTargetMl !== null}
		<section class="card remaining-card">
			<p class="card-title">Remaining formula today</p>
			<p class="remaining-value">{remainingFormulaMl} ml</p>

			{#if isAboveFormulaEstimate}
				<p class="body-text">
					Today’s intake is above the estimate. This is not a feeding limit. Follow your baby’s
					hunger and fullness cues.
				</p>
			{:else}
				<p class="body-text">This is an estimate, not a medical target.</p>
			{/if}
		</section>

		<section class="card quiet-card">
			<p class="card-title">Suggested bottle split</p>

			{#if remainingFormulaMl === 0}
				<p class="body-text">
					There’s no remaining estimate to split. Zero does not mean you need to stop feeding.
				</p>
			{:else if dailyInputState.dailyInput.formulaFeedsLeftToday <= 0}
				<p class="body-text">Add feeds left to see bottle ideas.</p>
			{:else if primaryBottleDistributionSuggestion}
				<div class="suggestions">
					<div class="suggestion">
						<p class="suggestion-value">
							{formatBottleCombination(primaryBottleDistributionSuggestion.bottlesMl)}
						</p>
						<p class="body-text">
							Total: {primaryBottleDistributionSuggestion.totalMl} ml • {formatDifference(
								primaryBottleDistributionSuggestion.differenceMl
							)}
						</p>
					</div>
				</div>

				{#if otherBottleDistributionSuggestions.length > 0}
					<details class="other-options">
						<summary>See other options</summary>

						<div class="other-suggestions">
							{#each otherBottleDistributionSuggestions as suggestion (suggestion.bottlesMl.join(','))}
								<div class="suggestion secondary-suggestion">
									<p class="suggestion-value">
										{formatBottleCombination(suggestion.bottlesMl)}
									</p>
									<p class="body-text">
										Total: {suggestion.totalMl} ml • {formatDifference(suggestion.differenceMl)}
									</p>
								</div>
							{/each}
						</div>
					</details>
				{/if}
			{:else}
				<p class="body-text">Check saved bottle sizes in Settings.</p>
			{/if}
		</section>

		<section class="card weight-card" aria-labelledby="current-weight-title">
			<div class="weight-copy">
				<p id="current-weight-title" class="card-title">Current weight, kg</p>
				<p class="weight-helper">Adjusts the daily estimate.</p>
			</div>

			<StepperInput
				value={$setup.currentWeightKg}
				min={0.1}
				step={0.1}
				wideValue={true}
				decimalPlaces={1}
				useDecimalComma={true}
				enforceInteger={false}
				ariaLabel="Current weight in kilograms"
				decreaseAriaLabel="Decrease current weight by 100 grams"
				increaseAriaLabel="Increase current weight by 100 grams"
				onChange={handleCurrentWeightChange}
			/>
		</section>

		<section class="card reference-card">
			<p class="card-title">Daily estimate</p>
			<p class="secondary-value">{dailyFormulaTargetMl} ml</p>

			{#if dailyEstimateMetadata.length > 0}
				<p class="estimate-metadata">{dailyEstimateMetadata.join(' • ')}</p>
			{/if}
			<button class="explain" onclick={() => notice.showModal()}
				>{returning ? 'Why has my estimate changed?' : 'How is this calculated?'}</button
			>
		</section>
	{:else}
		<section class="card">
			<p class="card-title">Formula estimate is not ready yet</p>
			<p class="body-text">Check Settings, then save again.</p>

			<a class="inline-settings-link" href={resolve('/settings')}>Open Settings</a>
		</section>
	{/if}

	<dialog
		bind:this={notice}
		aria-labelledby="notice-title"
		onclose={() => {
			if (returning) acknowledgeCalculation();
		}}
		onpointerdown={(event) => {
			if (event.target === notice) notice.close();
		}}
	>
		<div class="notice-body">
			<button class="dismiss" aria-label="Close" onclick={() => notice.close()}>×</button>
			<h2 id="notice-title">
				{returning ? 'We’ve updated our calculations' : 'How we calculate your estimate'}
			</h2>
			{#if returning}
				<p>
					FeedCount now uses energy reference values from the <a
						href="https://onlinelibrary.wiley.com/doi/pdfdirect/10.2903/j.efsa.2013.3408#page=14"
						target="_blank"
						rel="noopener noreferrer"
						title="Table 1, page 14 (PDF, opens in a new tab)"
						>European Food Safety Authority (EFSA)</a
					>
					in place of FAO values.
				</p>
				<p>Your estimate may have changed. Your saved settings and feeding data are unchanged.</p>
			{:else}
				<p>
					We multiply an <a
						href="https://onlinelibrary.wiley.com/doi/pdfdirect/10.2903/j.efsa.2013.3408#page=14"
						target="_blank"
						rel="noopener noreferrer"
						title="Table 1, page 14 (PDF, opens in a new tab)">EFSA</a
					> average for age and sex by your baby’s weight, then convert the estimated daily calories to
					ml using the calories per 100 ml of prepared formula.
				</p>
			{/if}
			<p>This estimate is a guide, not a feeding limit.</p>
			<button class="confirm" onclick={() => notice.close()}>Got it</button>
		</div>
	</dialog>
	<details class="card about-card">
		<summary>About FeedCount</summary>

		<div class="about-content">
			<p>
				FeedCount estimates the formula volume equivalent of daily energy needs based on your baby’s
				weight, age, sex, and the energy content of the formula.
			</p>

			<p>
				FeedCount applies population averages from <a
					href="https://doi.org/10.2903/j.efsa.2013.3408"
					target="_blank"
					rel="noreferrer">EFSA Table 1</a
				> to your baby’s current weight. This is our approximation. Average uses the mean of the boys’
				and girls’ values.
			</p>

			<p>
				FeedCount then compares this estimate with today’s entered formula intake, feeds left, and
				saved bottle sizes to suggest a practical bottle split for the rest of the day. Energy from
				complementary foods is not subtracted, so this is not a required milk intake when solids are
				part of the diet.
			</p>

			<p>
				The numbers are planning estimates only. They are not medical targets and do not replace
				advice from a clinician.
			</p>
		</div>
	</details>
</main>

<style>
	.notice-body a {
		color: inherit;
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	dialog {
		padding: 0;
		border: none;
		border-radius: 22px;
		width: min(90vw, 390px);
		max-height: 85dvh;
		background: var(--color-surface);
		color: var(--color-text);
	}
	dialog::backdrop {
		background: rgb(18 28 26 / 52%);
	}
	.notice-body {
		padding: 26px;
		line-height: 1.5;
	}
	.notice-body h2 {
		margin: 0 32px 16px 0;
		font-size: 1.35rem;
		line-height: 1.2;
	}
	.notice-body p {
		margin: 14px 0;
	}
	.dismiss,
	.confirm,
	.explain {
		cursor: pointer;
		background: transparent;
		color: inherit;
		border: none;
		font: inherit;
		min-height: 44px;
	}
	.dismiss {
		position: absolute;
		right: 9px;
		top: 9px;
		width: 44px;
		font-size: 26px;
	}
	.confirm {
		width: 100%;
		border-radius: 14px;
		background: var(--color-text);
		color: var(--color-surface);
		font-weight: 600;
	}
	.explain {
		text-decoration: underline;
		text-underline-offset: 3px;
		font-size: 0.9rem;
		padding: 0;
	}

	.page {
		min-height: 100vh;
		padding: 24px var(--space-page-x) 36px;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 14px;
		background: var(--color-background);
	}

	.app-header {
		width: 100%;
		max-width: 420px;
		padding: 6px 2px 14px;
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 16px;
	}

	h1 {
		margin: 0;
		font-size: clamp(2.25rem, 9vw, 2.9rem);
		font-weight: 650;
		line-height: 1.1;
		letter-spacing: -0.02em;
		color: var(--color-text);
	}

	.intro {
		margin: 14px 0 0;
		font-size: 0.96rem;
		font-weight: 400;
		line-height: 1.45;
		color: var(--color-muted-text);
	}

	.settings-link {
		flex: 0 0 auto;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-height: 34px;
		padding: 0 12px;
		border: 1px solid color-mix(in srgb, var(--color-info) 24%, var(--color-border));
		border-radius: 999px;
		background: color-mix(in srgb, var(--color-info) 8%, var(--color-surface));
		color: var(--color-muted-text);
		font-size: 0.86rem;
		font-weight: 600;
		line-height: 1;
		text-decoration: none;
		box-shadow: 0 4px 14px var(--color-shadow);
	}

	.settings-link:hover {
		color: var(--color-text);
	}

	.inline-settings-link {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-height: 38px;
		margin-top: 14px;
		padding: 0 14px;
		border: 1px solid color-mix(in srgb, var(--color-warm-accent) 36%, var(--color-border));
		border-radius: 999px;
		background: color-mix(in srgb, var(--color-warm-accent) 18%, var(--color-surface));
		color: var(--color-text);
		font-size: 0.9rem;
		font-weight: 650;
		line-height: 1;
		text-decoration: none;
	}

	.card {
		width: 100%;
		max-width: 420px;
		padding: 18px;
		border: 1px solid var(--color-border);
		border-radius: 24px;
		background: var(--color-surface);
		box-shadow: 0 8px 24px var(--color-shadow);
	}

	.remaining-card,
	.quiet-card,
	.reference-card,
	.about-card {
		box-shadow: none;
	}

	.weight-card {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 14px;
		padding: 14px 16px;
		background: color-mix(in srgb, var(--color-warm-accent) 8%, var(--color-surface));
		border-color: color-mix(in srgb, var(--color-warm-accent) 24%, var(--color-border));
		box-shadow: none;
	}

	.weight-copy {
		display: grid;
		gap: 3px;
		min-width: 0;
	}

	.weight-helper {
		margin: 0;
		font-size: 0.84rem;
		font-weight: 400;
		line-height: 1.35;
		color: var(--color-muted-text);
	}

	.remaining-card {
		padding: 16px 18px;
		background: color-mix(in srgb, var(--color-success) 20%, var(--color-surface));
		border-color: color-mix(in srgb, var(--color-success) 34%, var(--color-border));
	}

	.quiet-card {
		background: color-mix(in srgb, var(--color-info) 8%, var(--color-muted-surface));
	}

	.reference-card {
		background: transparent;
	}

	.card-title {
		margin: 0;
		font-size: 1rem;
		font-weight: 650;
		line-height: 1.3;
		letter-spacing: -0.015em;
		color: var(--color-text);
	}

	.remaining-value {
		margin: 8px 0 0;
		font-size: 1.45rem;
		font-weight: 600;
		line-height: 1;
		letter-spacing: -0.015em;
		color: var(--color-text);
	}

	.secondary-value {
		margin: 10px 0 0;
		font-size: 1.4rem;
		font-weight: 600;
		line-height: 1;
		letter-spacing: -0.015em;
		color: var(--color-text);
	}

	.estimate-metadata {
		margin: 8px 0 0;
		font-size: 0.85rem;
		font-weight: 400;
		line-height: 1.45;
		color: var(--color-muted-text);
		overflow-wrap: anywhere;
	}

	.body-text {
		margin: 10px 0 0;
		font-size: 0.9rem;
		font-weight: 400;
		line-height: 1.45;
		color: var(--color-muted-text);
	}

	.message-list {
		margin: 12px 0 0;
		padding-left: 20px;
		font-size: 0.9rem;
		line-height: 1.5;
		color: var(--color-muted-text);
	}

	.suggestions {
		display: grid;
		gap: 0;
		margin-top: 12px;
		border-top: 1px solid var(--color-border);
	}

	.suggestion {
		padding: 14px 0;
		border-bottom: 1px solid var(--color-border);
	}

	.suggestion-value {
		margin: 0;
		font-size: 1.25rem;
		font-weight: 560;
		line-height: 1.2;
		letter-spacing: 0;
		color: var(--color-text);
	}

	.other-options {
		margin-top: 12px;
	}

	.other-options > summary {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-height: auto;
		padding: 0;
		font-size: 0.9rem;
		font-weight: 550;
		line-height: 1.4;
		color: var(--color-muted-text);
		cursor: pointer;
		list-style: none;
	}

	.other-options > summary::-webkit-details-marker {
		display: none;
	}

	.other-options > summary::after {
		content: '⌄';
		font-size: 0.95rem;
		font-weight: 400;
		color: var(--color-muted-text);
		transition: transform 0.15s ease;
	}

	.other-options[open] > summary::after {
		transform: rotate(180deg);
	}

	.other-suggestions {
		margin-top: 10px;
		border-top: 1px solid var(--color-border);
	}

	.secondary-suggestion .suggestion-value {
		font-size: 1.05rem;
	}

	.about-card {
		padding: 0;
		overflow: hidden;
		background: var(--color-surface);
	}

	.about-card > summary {
		min-height: 58px;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		padding: 0 18px;
		font-size: 1rem;
		font-weight: 600;
		letter-spacing: -0.005em;
		line-height: 1.3;
		color: var(--color-text);
		cursor: pointer;
		list-style: none;
	}

	.about-card > summary::-webkit-details-marker {
		display: none;
	}

	.about-card > summary::after {
		content: '⌄';
		font-size: 1.1rem;
		font-weight: 400;
		color: var(--color-muted-text);
		transition: transform 0.15s ease;
	}

	.about-card[open] > summary::after {
		transform: rotate(180deg);
	}

	.about-content {
		padding: 0 18px 18px;
	}

	.about-content p {
		margin: 0;
		font-size: 0.9rem;
		font-weight: 400;
		line-height: 1.5;
		color: var(--color-muted-text);
	}

	.about-content p + p {
		margin-top: 10px;
	}

	@media (max-width: 389px) {
		.weight-card {
			align-items: flex-start;
			flex-direction: column;
		}
	}
</style>
