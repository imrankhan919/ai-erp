import mongoose from 'mongoose';
import { money } from '../../utils/money.js';
const { Schema } = mongoose;
// Ek product + ek warehouse = ek row. Isme "abhi kitna hai" rehta hai.
const stockLevelSchema = new Schema(
    {
        product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
        warehouse: { type: Schema.Types.ObjectId, ref: 'Warehouse', required: true },
        onHand: { type: Number, default: 0, min: 0 }, // physically shelf par
        reserved: { type: Number, default: 0, min: 0 }, // orders ke liye roka hua
    },
    { timestamps: true }
);
stockLevelSchema.index({ product: 1, warehouse: 1 }, { unique: true });
// available = onHand - reserved (jitna aur becha ja sakta hai)
stockLevelSchema.virtual('available').get(function () {
    return this.onHand - this.reserved;
});
stockLevelSchema.set('toJSON', { virtuals: true });
// STOCK LEDGER: har badlav ki ek line. Ye kabhi edit/delete nahi hoti, sirf nayi line judti hai.
const stockMovementSchema = new Schema(
    {
        product: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
        warehouse: { type: Schema.Types.ObjectId, ref: 'Warehouse', required: true },
        type: {
            type: String,
            required: true,
            enum: ['IN', 'OUT', 'ADJUST', 'TRANSFER_IN', 'TRANSFER_OUT', 'RESERVE', 'RELEASE', 'FULFIL'],
        },
        onHandChange: { type: Number, default: 0 }, // +10 ya -3
        reservedChange: { type: Number, default: 0 },
        balanceAfter: Number, // is badlav ke baad onHand
        unitCost: money, // us waqt ka cost (COGS isi se banta hai)
        refType: String, // GRN, SALE, SALE_RETURN, MANUAL...
        refId: Schema.Types.ObjectId,
        note: String,
        createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    },
    { timestamps: { createdAt: true, updatedAt: false } }
);
stockMovementSchema.index({ createdAt: -1 });
export const StockLevel = mongoose.model('StockLevel', stockLevelSchema);
export const StockMovement = mongoose.model('StockMovement', stockMovementSchema);