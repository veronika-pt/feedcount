import { infantEnergyRequirements } from '$lib/data/energyRequirements.js';
/**
 * @param {number} ageMonths
 * @param {import('$lib/data/setupDefaults.js').BabySex} babySex
 */
export function getEnergyRequirementKcalPerKg(ageMonths, babySex) {
	if (!Number.isInteger(ageMonths)) return null;
	const row = infantEnergyRequirements[ageMonths];
	if (!row) return null;
	// Average is derived by FeedCount. Keep half units until rounding daily kcal.
	if (babySex === 'unspecified') return (row.male + row.female) / 2;
	return babySex === 'male' || babySex === 'female' ? row[babySex] : null;
}
