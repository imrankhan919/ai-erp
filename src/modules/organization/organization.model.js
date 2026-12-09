import mongoose from 'mongoose';
const { Schema } = mongoose;
const branchSchema = new Schema(
    {
        name: { type: String, required: true, trim: true },
        code: { type: String, required: true, unique: true, uppercase: true, trim: true },
        address: String,
        city: String,
        phone: String,
        isActive: { type: Boolean, default: true },
    },
    { timestamps: true }
);
const departmentSchema = new Schema(
    {
        name: { type: String, required: true, unique: true, trim: true },
        isActive: { type: Boolean, default: true },
    },
    { timestamps: true }
);
const warehouseSchema = new Schema(
    {
        name: { type: String, required: true, trim: true },
        code: { type: String, required: true, unique: true, uppercase: true, trim: true },
        branch: { type: Schema.Types.ObjectId, ref: 'Branch', required: true },
        address: String,
        isActive: { type: Boolean, default: true },
    },
    { timestamps: true }
);
// Poori company ki ek hi settings document (singleton)
const settingSchema = new Schema(
    {
        key: { type: String, default: 'main', unique: true },
        companyName: { type: String, default: 'My Company' },
        currency: { type: String, default: 'INR' },
        taxName: { type: String, default: 'GST' },
        defaultTaxPercent: { type: Number, default: 0, min: 0, max: 100 },
        fiscalYearStartMonth: { type: Number, default: 4, min: 1, max: 12 }, // 4 = April
        invoiceDueDays: { type: Number, default: 15, min: 0 },
    },
    { timestamps: true }
);
export const Branch = mongoose.model('Branch', branchSchema);
export const Department = mongoose.model('Department', departmentSchema);
export const Warehouse = mongoose.model('Warehouse', warehouseSchema);
export const Setting = mongoose.model('Setting', settingSchema);
// Settings nahi hai to default bana do
export async function getSettings() {
    return Setting.findOneAndUpdate(
        { key: 'main' },
        { $setOnInsert: { key: 'main' } },
        { upsert: true, new: true, setDefaultsOnInsert: true }
    );
}
