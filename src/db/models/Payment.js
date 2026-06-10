import mongoose from 'mongoose';

const { Schema } = mongoose;

const paymentSchema = new Schema(
  {
    // CryptoPay invoice_id, stored as string. Unique => idempotent crediting.
    invoiceId: { type: String, required: true, unique: true, index: true },
    telegramId: { type: Number, required: true, index: true },

    // Amount to credit on success, in kopecks (the RUB amount the user chose).
    amountKopecks: { type: Number, required: true },

    asset: { type: String, default: null },
    paidAmount: { type: String, default: null },

    status: {
      type: String,
      enum: ['pending', 'credited', 'expired'],
      default: 'pending',
      index: true,
    },

    payUrl: { type: String, default: null },
    creditedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

export const Payment = mongoose.model('Payment', paymentSchema);
