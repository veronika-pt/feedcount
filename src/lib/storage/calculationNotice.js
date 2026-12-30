const key = 'feedcount:acknowledgedCalculationVersion';
const version = 'efsa-2013-v1';
export function noticeState() {
	try {
		const value = localStorage.getItem(key);
		if (value === version + ':new') return 'new';
		return value === version ? 'dismissed' : 'pending';
	} catch {
		return 'new';
	}
}
export function acknowledgeCalculation(newProfile = false) {
	try {
		localStorage.setItem(key, version + (newProfile ? ':new' : ''));
	} catch {
		/* Storage restrictions must not block the calculator. */
	}
}
