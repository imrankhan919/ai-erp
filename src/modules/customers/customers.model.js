import mongoose from 'mongoose';
const { Schema } = mongoose;
const customerSchema = new Schema(
    {
        name: { type: String, required: true, trim: true },
        email: { type: String, lowercase: true, trim: true },
        phone: { type: String, trim: true },
        company: String,
        address: String,
        city: String,
        type: { type: String, enum: ['individual', 'business'], default: 'individual' },
        // lead -> prospect -> customer (ya lost)
        status: { type: String, enum: ['lead', 'prospect', 'customer', 'lost'], default: 'lead' },
        source: { type: String, default: 'walk-in' }, // kahan se aaya: walk-in, website, referral...
        assignedTo: { type: Schema.Types.ObjectId, ref: 'User' }, // kaun sa sales executive dekhega
        // Embedded array: customer ke andar hi chhote contact persons
        contacts: [
            {
                name: String,
                phone: String,
                email: String,
                designation: String,
                _id: false,
            },
        ],
        notes: String,
        isActive: { type: Boolean, default: true },
        createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    },
    { timestamps: true }
);
customerSchema.index({ name: 'text' });
// Har baatcheet ka record: call, meeting, whatsapp...
const interactionSchema = new Schema(
    {
        customer: { type: Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
        type: { type: String, enum: ['call', 'meeting', 'whatsapp', 'email', 'note'], default: 'note' },
        summary: { type: String, required: true },
        followUpDate: Date, // agli baar kab baat karni hai
        isDone: { type: Boolean, default: false },
        createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    },
    { timestamps: true }
);
export const Customer = mongoose.model('Customer', customerSchema);
export const Interaction = mongoose.model('Interaction', interactionSchema);
