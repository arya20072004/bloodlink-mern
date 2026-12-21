const { DonorProfile } = require('../models');
const {
  daysUntilEligible,
  isEligible,
  findMatchingRequests,
} = require('../services/matchingService');
const { checkedBody } = require('../utils/rules');
const { serializeOwnProfile, serializeRequestForDonor } = require('../utils/serializers');

function profileResponse(profile) {
  if (!profile) return { profile: null, eligibility: null };
  return {
    profile: serializeOwnProfile(profile),
    eligibility: {
      eligible: isEligible(profile),
      daysUntilEligible: daysUntilEligible(profile.lastDonationDate),
    },
  };
}

// A donor who has just registered has no profile yet, which is not an error.
async function getMyProfile(req, res) {
  const profile = await DonorProfile.findOne({ user: req.user._id });
  res.json(profileResponse(profile));
}

// Creates the profile or updates it. Optional fields that are not sent keep their value.
async function saveMyProfile(req, res) {
  const profile = await DonorProfile.findOneAndUpdate(
    { user: req.user._id },
    { $set: checkedBody(req) },
    { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true }
  );
  res.json(profileResponse(profile));
}

async function getMyMatchingRequests(req, res) {
  const profile = await DonorProfile.findOne({ user: req.user._id });
  const requests = profile ? await findMatchingRequests(profile) : [];
  res.json({
    requests: requests.map((request) => serializeRequestForDonor(request, req.user._id)),
  });
}

module.exports = { getMyProfile, saveMyProfile, getMyMatchingRequests };
