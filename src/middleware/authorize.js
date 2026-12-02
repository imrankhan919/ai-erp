import { ApiError } from '../utils/ApiError.js';
import { can } from '../config/permissions.js';
// Use: router.post('/', authenticate, authorize('customers.write'), handler)
export const authorize = (permission) => (req, res, next) => {
    if (!req.user) return next(new ApiError(401, 'Login For Access'));
    if (!can(req.user.role, permission)) {
        return next(new ApiError(403, `Permission nahi hai: ${permission}`));
    }
    next();
};