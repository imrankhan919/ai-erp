import mongoose from 'mongoose';
const auditSchema = new mongoose.Schema(
    {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        userEmail: String,
        role: String,
        method: String,
        path: String,
        statusCode: Number,
        ip: String,
        userAgent: String,
        body: mongoose.Schema.Types.Mixed, // Mixed = koi bhi shape
        durationMs: Number,
    },
    { timestamps: { createdAt: true, updatedAt: false } }
);
auditSchema.index({ createdAt: -1 });
auditSchema.index({ user: 1, createdAt: -1 });
// 180 din ke baad logs khud delete (database bharta nahi)
auditSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 180 });
export const AuditLog = mongoose.model('AuditLog', auditSchema);