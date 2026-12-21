const mongoose = require('mongoose');
const { BLOOD_GROUPS, PHONE_PATTERN } = require('../utils/constants');

const donorProfileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    bloodGroup: { type: String, required: true, enum: BLOOD_GROUPS },
    // Lowercase so that matching ignores case.
    area: { type: String, required: true, trim: true, lowercase: true },
    city: { type: String, trim: true },
    phone: {
      type: String,
      required: true,
      match: [PHONE_PATTERN, 'Phone must be a 10-digit number'],
    },
    lastDonationDate: { type: Date, default: null },
    available: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('DonorProfile', donorProfileSchema);
