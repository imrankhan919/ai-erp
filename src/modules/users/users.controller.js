import { asyncHandler } from '../../utils/asyncHandler.js';
import { ApiError } from '../../utils/ApiError.js';
import { ok, created } from '../../utils/respond.js';
import { need, pick } from '../../utils/validate.js';
import { parsePage, paged, escapeRegex } from '../../utils/query.js';
import { ROLES, permissionsOf } from '../../config/permissions.js';
import { User, hashPassword } from './user.model.js';
import { revokeAllSessions } from '../auth/token.service.js';


function checkRole(role, actor) {
    if (!ROLES.includes(role)) throw new ApiError(400, `Invalid Role. Allowed: ${ROLES.join(', ')}`);
    if (role === 'super_admin' && actor.role !== 'super_admin') {
        throw new ApiError(403, 'Only Super Admin Can Create Super Admin');
    }
}



// GET /api/users?search=&role=&page=&limit=
export const listUsers = asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePage(req.query);
    const filter = {};
    if (typeof req.query.role === 'string') filter.role = req.query.role;
    if (req.query.includeInactive !== 'true') filter.isActive = true;
    if (typeof req.query.search === 'string' && req.query.search) {
        const rx = new RegExp(escapeRegex(req.query.search), 'i');
        filter.$or = [{ name: rx }, { email: rx }];
    }
    const [items, total] = await Promise.all([
        User.find(filter).sort('-createdAt').skip(skip).limit(limit),
        User.countDocuments(filter),
    ]);
    paged(res, items, total, page, limit);
});
// GET /api/users/roles -> role list + unki permissions (admin screen ke liye)
export const listRoles = asyncHandler(async (req, res) => {
    ok(res, ROLES.map((role) => ({ role, permissions: permissionsOf(role) })));
});

// GET /api/users/:id
export const getUser = asyncHandler(async (req, res) => {
    const user = await User.findById(req.params.id);
    if (!user) throw new ApiError(404, 'User nahi mila');
    ok(res, user);
});


// POST /api/users
export const createUser = asyncHandler(async (req, res) => {
    need(req.body, ['name', 'email', 'password', 'role']);
    const { password, ...rest } = pick(req.body, ['name', 'email', 'password', 'role', 'branch', 'department']);
    if (password.length < 8) throw new ApiError(400, 'Password must be 8 characters long');
    checkRole(rest.role, req.user);
    const user = await User.create({ ...rest, passwordHash: await hashPassword(password) });
    created(res, user, 'User ban gaya');
});


// PATCH /api/users/:id
export const updateUser = asyncHandler(async (req, res) => {
    const user = await User.findById(req.params.id);
    if (!user) throw new ApiError(404, 'User nahi mila');
    const changes = pick(req.body, ['name', 'role', 'isActive', 'branch', 'department']);
    const isSelf = String(user._id) === String(req.user._id);
    if (changes.role !== undefined) {
        checkRole(changes.role, req.user);
        if (isSelf) throw new ApiError(400, 'Apna role khud nahi badal sakte');
    }
    if (changes.isActive === false && isSelf) {
        throw new ApiError(400, 'Khud ko deactivate nahi kar sakte');
    }
    Object.assign(user, changes);
    await user.save();
    // Deactivate kiya to uske saare login sessions bhi band
    if (changes.isActive === false) await revokeAllSessions(user._id);
    ok(res, user, 'User update ho gaya');
});
// POST /api/users/:id/set-password (admin kisi ka password reset kare)
export const setPassword = asyncHandler(async (req, res) => {
    need(req.body, ['newPassword']);
    if (req.body.newPassword.length < 8) throw new ApiError(400, 'Password kam se kam 8 characters ka ho');
    const user = await User.findById(req.params.id).select('+passwordHash');
    if (!user) throw new ApiError(404, 'User nahi mila');
    user.passwordHash = await hashPassword(req.body.newPassword);
    await user.save();
    await revokeAllSessions(user._id);
    ok(res, null, 'Password set ho gaya');
});