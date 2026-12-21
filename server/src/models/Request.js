const mongoose = require('mongoose');
const { BLOOD_GROUPS, URGENCY_LEVELS, REQUEST_STATUSES } = require('../utils/constants');

const responderSchema = new mongoose.Schema(
  {
    donor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    respondedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const requestSchema = new mongoose.Schema(
  {
    hospital: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // What the hospital typed. Empty when the form was filled in by hand.
    rawText: { type: String, trim: true, default: '' },
    bloodGroup: { type: String, required: true, enum: BLOOD_GROUPS },
    units: {
      type: Number,
      required: true,
      min: 1,
      validate: { validator: Number.isInteger, message: 'Units must be a whole number' },
    },
    // Lowercase so that matching ignores case.
    area: { type: String, required: true, trim: true, lowercase: true },
    urgency: { type: String, required: true, enum: URGENCY_LEVELS },
    neededBy: { type: Date, default: null },
    status: { type: String, enum: REQUEST_STATUSES, default: 'open' },
    responders: { type: [responderSchema], default: [] },
    parsedByAI: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Supports finding the open requests a donor can help with.
requestSchema.index({ status: 1, area: 1, bloodGroup: 1 });

module.exports = mongoose.model('Request', requestSchema);
