const BLOCKED_WORDS = ['test', 'asdf', 'qwerty', 'dummy', 'fake', 'none', 'na', 'n/a'];

export function normalizePhoneDigits(value) {
	return String(value ?? '').replace(/\D/g, '').slice(0, 10);
}

export function normalizePincodeDigits(value) {
	return String(value ?? '').replace(/\D/g, '').slice(0, 6);
}

export function validateProfileInput(input) {
	const fullName = String(input.full_name ?? '').trim().replace(/\s+/g, ' ');
	const phoneDigits = normalizePhoneDigits(input.phone);
	const address = String(input.address ?? '').trim().replace(/\s+/g, ' ');
	const landmark = String(input.landmark ?? '').trim().replace(/\s+/g, ' ');
	const city = String(input.city ?? '').trim().replace(/\s+/g, ' ');
	const state = String(input.state ?? '').trim().replace(/\s+/g, ' ');
	const pincode = normalizePincodeDigits(input.pincode);
	const whatsappOptIn = Boolean(input.whatsapp_opt_in);

	const errors = {};

	// Full Name: required, letters/spaces/dots/hyphens, min 2 chars, no placeholder junk
	if (!fullName) {
		errors.full_name = 'Full name is required.';
	} else if (fullName.length < 2) {
		errors.full_name = 'Enter at least 2 characters.';
	} else if (fullName.length > 80) {
		errors.full_name = 'Full name must be 80 characters or fewer.';
	} else if (!/^[A-Za-z][A-Za-z .'-]*$/.test(fullName)) {
		errors.full_name = 'Use letters, spaces, dots, or hyphens only.';
	} else if (BLOCKED_WORDS.includes(fullName.toLowerCase())) {
		errors.full_name = 'Enter your real full name.';
	}

	// Phone Number: required 10-digit Indian mobile starting with 6-9
	if (!phoneDigits) {
		errors.phone = 'Phone number is required.';
	} else if (!/^[6-9]\d{9}$/.test(phoneDigits)) {
		errors.phone = 'Enter a valid 10-digit mobile number starting with 6–9.';
	}

	// Delivery Address: required, meaningful street/area details
	if (!address) {
		errors.address = 'Delivery address is required.';
	} else if (address.length < 8) {
		errors.address = 'Include house/plot, street, and area (at least 8 characters).';
	} else if (address.length > 220) {
		errors.address = 'Address must be 220 characters or fewer.';
	} else if (!/[A-Za-z]/.test(address)) {
		errors.address = 'Address must include street or area names.';
	}

	// Landmark: optional, if provided must be sensible
	if (landmark) {
		if (landmark.length < 3) {
			errors.landmark = 'Landmark must be at least 3 characters.';
		} else if (landmark.length > 100) {
			errors.landmark = 'Landmark must be 100 characters or fewer.';
		}
	}

	// Pincode: required 6-digit Indian PIN (first digit 1-9)
	if (!pincode) {
		errors.pincode = 'Pincode is required.';
	} else if (!/^[1-9]\d{5}$/.test(pincode)) {
		errors.pincode = 'Enter a valid 6-digit pincode (cannot start with 0).';
	}

	// City: required, letters/spaces/hyphens
	if (!city) {
		errors.city = 'City is required.';
	} else if (city.length < 2 || city.length > 60) {
		errors.city = 'City must be 2–60 characters.';
	} else if (!/^[A-Za-z][A-Za-z .'-]*$/.test(city)) {
		errors.city = 'City should contain letters only.';
	}

	// State: required, letters/spaces/hyphens
	if (!state) {
		errors.state = 'State is required.';
	} else if (state.length < 2 || state.length > 60) {
		errors.state = 'State must be 2–60 characters.';
	} else if (!/^[A-Za-z][A-Za-z .'-]*$/.test(state)) {
		errors.state = 'State should contain letters only.';
	}

	return {
		valid: Object.keys(errors).length === 0,
		errors,
		values: {
			full_name: fullName,
			phone: phoneDigits,
			address,
			landmark: landmark || null,
			city,
			state,
			pincode,
			whatsapp_opt_in: whatsappOptIn
		}
	};
}