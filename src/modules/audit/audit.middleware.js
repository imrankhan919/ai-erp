import { AuditLog } from './audit.model.js';
const SECRET_KEYS = [
    'password', 'newPassword', 'currentPassword', 'token',
    'refreshToken', 'accessToken', 'passwordHash',
];
// Body ke andar jahan bhi secret key ho, uski value chhupa do
function redact(value) {
    if (Array.isArray(value)) return value.map(redact);
    if (value && typeof value === 'object') {
        const out = {};
        for (const [k, v] of Object.entries(value)) {
            out[k] = SECRET_KEYS.includes(k) ? '***' : redact(v);
        }
        return out;
    }
    return value;
}

// Har POST/PATCH/PUT/DELETE ka record: kisne, kya, kab, result kya.
// res.on('finish') = response bhej dene ke BAAD chalta hai, isliye user ko slow nahi karta.
export function auditLogger(req, res, next) {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    const started = Date.now();
    res.on('finish', () => {
        AuditLog.create({
            user: req.user?._id,
            userEmail: req.user?.email || req.body?.email, // login fail me bhi email dikhega
            role: req.user?.role,
            method: req.method,
            path: req.originalUrl,
            statusCode: res.statusCode,
            ip: req.ip,
            userAgent: req.headers['user-agent'],
            body: redact(req.body),
            durationMs: Date.now() - started,
        }).catch((err) => console.error('Audit log save failed:', err.message));
    });
    next();
}