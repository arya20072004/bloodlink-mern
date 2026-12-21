const { DonorProfile, Request } = require('../models');
const { BLOOD_GROUPS } = require('../utils/constants');
const { todayInIndia, addDays, daysBetween } = require('../utils/dates');

const MIN_DAYS_BETWEEN_DONATIONS = 90;

// Donor group -> the groups that can receive it.
const CAN_DONATE_TO = Object.freeze({
  'O-': BLOOD_GROUPS,
  'O+': ['O+', 'A+', 'B+', 'AB+'],
  'A-': ['A-', 'A+', 'AB-', 'AB+'],
  'A+': ['A+', 'AB+'],
  'B-': ['B-', 'B+', 'AB-', 'AB+'],
  'B+': ['B+', 'AB+'],
  'AB-': ['AB-', 'AB+'],
  'AB+': ['AB+'],
});

function canDonate(donorGroup, recipientGroup) {
  return CAN_DONATE_TO[donorGroup].includes(recipientGroup);
}

function compatibleDonorGroups(recipientGroup) {
  return BLOOD_GROUPS.filter((donorGroup) => canDonate(donorGroup, recipientGroup));
}

// Days left until the 90-day gap has passed; 0 once it has.
function daysUntilEligible(lastDonationDate, now = new Date()) {
  if (!lastDonationDate) return 0;
  const daysSince = daysBetween(lastDonationDate, todayInIndia(now));
  return Math.max(0, MIN_DAYS_BETWEEN_DONATIONS - daysSince);
}

function isEligible(profile, now = new Date()) {
  return profile.available && daysUntilEligible(profile.lastDonationDate, now) === 0;
}

function isMatch(profile, request, now = new Date()) {
  return (
    canDonate(profile.bloodGroup, request.bloodGroup) &&
    profile.area === request.area &&
    isEligible(profile, now)
  );
}

// The database version of isMatch: every donor who can help with this request.
async function findMatchingDonors(request, now = new Date()) {
  const lastEligibleDay = addDays(todayInIndia(now), -MIN_DAYS_BETWEEN_DONATIONS);

  const profiles = await DonorProfile.find({
    area: request.area,
    bloodGroup: { $in: compatibleDonorGroups(request.bloodGroup) },
    available: true,
    $or: [{ lastDonationDate: null }, { lastDonationDate: { $lt: addDays(lastEligibleDay, 1) } }],
  })
    .sort({ _id: 1 })
    .populate('user', 'name');

  // Skip profiles whose account has been deleted.
  return profiles.filter((profile) => profile.user);
}

// The open requests this donor can help with, newest first.
async function findMatchingRequests(profile, now = new Date()) {
  if (!isEligible(profile, now)) return [];

  return Request.find({
    status: 'open',
    area: profile.area,
    bloodGroup: { $in: CAN_DONATE_TO[profile.bloodGroup] },
  })
    .sort({ createdAt: -1 })
    .populate('hospital', 'name');
}

module.exports = {
  canDonate,
  daysUntilEligible,
  isEligible,
  isMatch,
  findMatchingDonors,
  findMatchingRequests,
};
