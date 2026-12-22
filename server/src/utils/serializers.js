// The only place that decides which fields leave the API.

function serializeUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

// A donor's own profile, shown only to that donor.
function serializeOwnProfile(profile) {
  return {
    bloodGroup: profile.bloodGroup,
    area: profile.area,
    city: profile.city || '',
    phone: profile.phone,
    lastDonationDate: profile.lastDonationDate
      ? profile.lastDonationDate.toISOString().slice(0, 10)
      : null,
    available: profile.available,
  };
}

function requestFields(request) {
  return {
    id: request._id.toString(),
    bloodGroup: request.bloodGroup,
    units: request.units,
    area: request.area,
    urgency: request.urgency,
    neededBy: request.neededBy,
    status: request.status,
    createdAt: request.createdAt,
  };
}

// What a donor sees. Leaves out the other responders and the hospital's original text.
// Expects request.hospital to be populated with its name.
function serializeRequestForDonor(request, donorId) {
  return {
    ...requestFields(request),
    hospitalName: request.hospital ? request.hospital.name : null,
    hasResponded: request.responders.some(({ donor }) => donor.equals(donorId)),
  };
}

// What the owning hospital sees in its list of requests.
function serializeRequestSummary(request) {
  return {
    ...requestFields(request),
    rawText: request.rawText,
    parsedByAI: request.parsedByAI,
    responderCount: request.responders.length,
  };
}

// A donor who could help, whether or not they have responded. Name and area only: never add the
// phone number or the exact blood group, which any hospital could otherwise collect for an area
// by posting an AB+ request. Expects profile.user to be populated with its name.
function serializeMatch(profile) {
  return {
    id: profile.user._id.toString(),
    name: profile.user.name,
    area: profile.area,
  };
}

// A donor who responded, and so chose to share their details. Only for the hospital that owns the request.
function serializeResponder(profile, respondedAt) {
  return {
    ...serializeMatch(profile),
    bloodGroup: profile.bloodGroup,
    phone: profile.phone,
    respondedAt,
  };
}

module.exports = {
  serializeUser,
  serializeOwnProfile,
  serializeRequestForDonor,
  serializeRequestSummary,
  serializeMatch,
  serializeResponder,
};
