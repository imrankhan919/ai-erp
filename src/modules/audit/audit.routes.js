import { Router } from 'express';
import { AuditLog } from './audit.model.js';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { parsePage, paged, dateRange, escapeRegex } from '../../utils/query.js';
const router = Router();
router.use(authenticate, authorize('audit.read'));


function buildFilter(query) {
    const filter = { ...dateRange(query) };
    if (typeof query.user === 'string') filter.user = query.user;
    if (typeof query.method === 'string') filter.method = query.method.toUpperCase();
    if (typeof query.statusCode === 'string') filter.statusCode = Number(query.statusCode);
    if (typeof query.path === 'string') filter.path = new RegExp(escapeRegex(query.path), 'i');
    return filter;
}


async function list(req, res, extra = {}) {
    const { page, limit, skip } = parsePage(req.query);
    const filter = { ...buildFilter(req.query), ...extra };
    const [items, total] = await Promise.all([
        AuditLog.find(filter).sort('-createdAt').skip(skip).limit(limit),
        AuditLog.countDocuments(filter),
    ]);
    paged(res, items, total, page, limit);
}
// GET /api/audit/logins -> login activity (success = 200, fail = 401)
router.get('/logins', asyncHandler((req, res) => list(req, res, { path: /\/api\/auth\/login/ })));
// GET /api/audit?user=&method=&statusCode=&path=&from=&to=
router.get('/', asyncHandler((req, res) => list(req, res)));
export const path = '/audit';
export default router;