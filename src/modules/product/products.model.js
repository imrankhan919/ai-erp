import mongoose from 'mongoose';
import { money } from '../../utils/money.js';
const { Schema } = mongoose;
const categorySchema = new Schema(
    {
        name: { type: String, required: true, unique: true, trim: true },
        description: String,
        isActive: { type: Boolean, default: true },
    },
    { timestamps: true }
);
const productSchema = new Schema(
    {
        name: { type: String, required: true, trim: true },
        sku: { type: String, required: true, unique: true, uppercase: true, trim: true },
        barcode: { type: String, trim: true, index: true },
        category: { type: Schema.Types.ObjectId, ref: 'Category' },
        unit: { type: String, default: 'pcs' },
        sellingPrice: money, // paise me
        costPrice: money, // average cost, paise me (GRN se apne aap update hoga - Day 13)
        taxPercent: { type: Number, default: 0, min: 0, max: 100 },
        minStock: { type: Number, default: 0, min: 0 }, // isse kam hua to low-stock alert
        description: String,
        isActive: { type: Boolean, default: true },
        createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    },
    { timestamps: true }
);
export const Category = mongoose.model('Category', categorySchema);
export const Product = mongoose.model('Product', productSchema);