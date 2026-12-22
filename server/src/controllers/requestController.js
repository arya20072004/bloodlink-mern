const AppError = require('../utils/AppError');
const { DonorProfile, Request } = require('../models');
const { parseRequestText } = require('../services/aiParseService');
const { emptyDraft } = require('../services/aiResponseValidator');
const { findMatchingDonors, isMatch } = require('../services/matchingService');
const { checkedBody } = require('../utils/rules');
const {
  serializeMatch,
  serializeRequestForDonor,
  serializeRequestSummary,
  serializeResponder,
} = require('../utils/serializers');

async function loadRequest(id) {
  const request = await Request.findById(id).populate('hospital', 'name');
  if (!request) throw new AppError(404, 'Request not found');
  return request;
}

const isOwner = (request, user) => Boolean(request.hospital) && request.hospital._id.equals(user._id);

async function loadOwnRequest(req) {
  const request = await loadRequest(req.params.id);
  if (!isOwner(request, req.user)) {
    throw new AppError(403, 'This request belongs to another hospital');
  }
  return request;
}

const hasResponded = (request, user) =>
  request.responders.some(({ donor }) => donor.equals(user._id));

async function matchesDonor(request, user) {
  const profile = await DonorProfile.findOne({ user: user._id });
  return Boolean(profile) && isMatch(profile, request);
}

// The full view for the owning hospital, including how to contact each responder.
async function serializeForOwner(request) {
  const profiles = await DonorProfile.find({
    user: { $in: request.responders.map(({ donor }) => donor) },
  }).populate('user', 'name');
  const profileByUser = new Map(
    profiles.filter(({ user }) => user).map((profile) => [profile.user.id, profile])
  );

  // Skips responders whose account has since been deleted, and counts only those shown.
  const responders = request.responders
    .filter(({ donor }) => profileByUser.has(donor.toString()))
    .map(({ donor, respondedAt }) =>
      serializeResponder(profileByUser.get(donor.toString()), respondedAt)
    );

  return { ...serializeRequestSummary(request), responderCount: responders.length, responders };
}

// Turns plain text into a draft for the hospital to review. Saves nothing. If the AI can't
// help, this still succeeds, with an empty draft to fill in by hand.
async function parseRequest(req, res) {
  const draft = await parseRequestText(checkedBody(req).rawText);
  res.json({
    draft: draft || emptyDraft(),
    parsedByAI: Boolean(draft),
    message: draft
      ? 'Please check these details before you submit.'
      : 'We could not read your request automatically. Please fill in the details below.',
  });
}

async function createRequest(req, res) {
  const request = await Request.create({ ...checkedBody(req), hospital: req.user._id });
  const matches = await findMatchingDonors(request);
  res.status(201).json({
    request: serializeRequestSummary(request),
    matches: matches.map(serializeMatch),
  });
}

async function getMyRequests(req, res) {
  const requests = await Request.find({ hospital: req.user._id }).sort({ createdAt: -1 });
  res.json({ requests: requests.map(serializeRequestSummary) });
}

// For the owning hospital, or a donor who matches or has already responded.
async function getRequest(req, res) {
  const request = await loadRequest(req.params.id);

  if (isOwner(request, req.user)) {
    return res.json({ request: await serializeForOwner(request) });
  }
  if (
    req.user.role === 'donor' &&
    (hasResponded(request, req.user) || (await matchesDonor(request, req.user)))
  ) {
    return res.json({ request: serializeRequestForDonor(request, req.user._id) });
  }
  throw new AppError(403, 'You do not have access to this request');
}

async function getMatches(req, res) {
  const request = await loadOwnRequest(req);
  const matches = await findMatchingDonors(request);
  res.json({ matches: matches.map(serializeMatch) });
}

async function respondToRequest(req, res) {
  const request = await loadRequest(req.params.id);
  const alreadyResponded = () => new AppError(409, 'You have already responded to this request');

  if (hasResponded(request, req.user)) throw alreadyResponded();
  if (!(await matchesDonor(request, req.user))) {
    throw new AppError(403, 'Your blood group, area or eligibility does not match this request');
  }

  // Checked and saved in one step, so two quick clicks cannot both be recorded.
  const updated = await Request.findOneAndUpdate(
    { _id: request._id, status: 'open', 'responders.donor': { $ne: req.user._id } },
    { $push: { responders: { donor: req.user._id, respondedAt: new Date() } } },
    { returnDocument: 'after' }
  ).populate('hospital', 'name');

  if (!updated) {
    const latest = await loadRequest(request._id);
    if (hasResponded(latest, req.user)) throw alreadyResponded();
    throw new AppError(409, 'This request is no longer open');
  }
  res.json({ request: serializeRequestForDonor(updated, req.user._id) });
}

async function updateStatus(req, res) {
  const request = await loadOwnRequest(req);

  // Matching on "open" means a closed request can never change again.
  const updated = await Request.findOneAndUpdate(
    { _id: request._id, status: 'open' },
    { $set: { status: checkedBody(req).status } },
    { returnDocument: 'after', runValidators: true }
  );
  if (!updated) throw new AppError(409, 'This request is no longer open');

  res.json({ request: await serializeForOwner(updated) });
}

module.exports = {
  parseRequest,
  createRequest,
  getMyRequests,
  getRequest,
  getMatches,
  respondToRequest,
  updateStatus,
};
