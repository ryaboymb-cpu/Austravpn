import mongoose from 'mongoose';

const { Schema } = mongoose;

const userSchema = new Schema(
  {
    telegramId: { type: Number, required: true, unique: true, index: true },
    username: { type: String, default: null },
    firstName: { type: String, default: null },
    languageCode: { type: String, default: null },

    // Balance is stored in integer kopecks. Never goes below 0 (enforced by atomic ops).
    balanceKopecks: { type: Number, default: 0, min: 0 },

    // Link to the corresponding Remnawave panel user.
    panelUuid: { type: String, default: null, index: true },
    panelUsername: { type: String, default: null },
    subscriptionUrl: { type: String, default: null },
    expireAt: { type: Date, default: null },

    trialUsed: { type: Boolean, default: false },

    // Maintenance bookkeeping.
    expiryReminderSentFor: { type: Date, default: null },
    disabledForExpiry: { type: Boolean, default: false },
    isBlocked: { type: Boolean, default: false }, // user blocked the bot
  },
  { timestamps: true },
);

export const User = mongoose.model('User', userSchema);
