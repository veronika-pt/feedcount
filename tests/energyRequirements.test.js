import assert from 'node:assert/strict';
import { test } from 'node:test';
import { registerHooks } from 'node:module';

// Match SvelteKit's $lib alias without adding a test framework or changing app imports.
registerHooks({
	resolve(specifier, context, nextResolve) {
		if (specifier.startsWith('$lib/')) {
			return nextResolve(
				new URL(`../src/lib/${specifier.slice(5)}`, import.meta.url).href,
				context
			);
		}
		return nextResolve(specifier, context);
	}
});
const { getDailyEnergyTarget } = await import('../src/lib/calculations/dailyEnergyTarget.js');
const { getDailyFormulaTargetMl } = await import('../src/lib/calculations/dailyFormulaTarget.js');
const { getRemainingFormulaMl, isFormulaConsumedAboveEstimate } =
	await import('../src/lib/calculations/remainingFormula.js');
const { getBottleDistributionSuggestions } =
	await import('../src/lib/calculations/bottleDistribution.js');
const baby = {
	birthDate: '2026-01-16',
	babySex: /** @type {const} */ ('female'),
	currentWeightKg: 5.8,
	feedingMode: undefined
};
test('zero remaining at and above the estimate never produces a bottle split', () => {
	const energy = getDailyEnergyTarget(baby, new Date(2026, 3, 16));
	assert.equal(energy?.kcalPerDay, 458);
	const ml = getDailyFormulaTargetMl(energy?.kcalPerDay, 68);
	assert.equal(ml, 674);
	for (const intake of [674, 700]) {
		const remainingFormulaMl = getRemainingFormulaMl(ml, intake);
		assert.equal(remainingFormulaMl, 0);
		assert.equal(isFormulaConsumedAboveEstimate(ml, intake), intake > 674);
		assert.deepEqual(
			getBottleDistributionSuggestions({
				remainingFormulaMl,
				feedCount: 2,
				bottleSizesMl: [90, 120]
			}),
			[]
		);
	}
	assert.equal(getRemainingFormulaMl(ml, 673), 1);
});
test('birth, every month boundary and first birthday', () => {
	assert.equal(
		getDailyEnergyTarget({ ...baby, currentWeightKg: 3 }, new Date(2026, 0, 16))?.kcalPerDay,
		309
	);
	for (let m = 1; m <= 12; m++) {
		assert.equal(getDailyEnergyTarget(baby, new Date(2026, m, 15, 23, 59))?.ageMonths, m - 1);
		assert.equal(
			getDailyEnergyTarget(baby, new Date(2026, m, 16))?.ageMonths,
			m === 12 ? undefined : m
		);
	}
	for (const birthDate of ['2026-01-17', '2025-02-29', '2025-02-30', 'invalid']) {
		assert.equal(getDailyEnergyTarget({ ...baby, birthDate }, new Date(2026, 0, 16)), null);
	}
});
test('short months preserve completed calendar month semantics', () => {
	for (const birthDate of ['2024-01-30', '2024-01-31']) {
		assert.equal(getDailyEnergyTarget({ ...baby, birthDate }, new Date(2024, 1, 29))?.ageMonths, 0);
		assert.equal(getDailyEnergyTarget({ ...baby, birthDate }, new Date(2024, 2, 1))?.ageMonths, 1);
	}
	assert.equal(
		getDailyEnergyTarget({ ...baby, birthDate: '2024-02-29' }, new Date(2025, 2, 1)),
		null
	);
});
test('Average keeps half units through multiplication', () => {
	assert.equal(
		getDailyEnergyTarget({ ...baby, babySex: 'unspecified' }, new Date(2026, 3, 16))?.kcalPerDay,
		455
	);
});
