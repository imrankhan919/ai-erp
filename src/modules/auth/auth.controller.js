import crypto from 'node:crypto'
import { asyncHandler } from '../../utils/asyncHandler.js';
import { ApiError } from '../../utils/ApiError.js';
import { ok, created } from '../../utils/respond.js';
import { need } from '../../utils/validate.js';
import { User, hashPassword } from '../users/user.model.js';
import { issueTokenPair, revokeAllSessions, rotateRefreshToken, sha256, signAccessToken } from './token.service.js';
import { RefreshToken } from './refreshToken.model.js';
import { PasswordReset } from './passwordReset.model.js';
import { env } from "../../config/env.js"
// POST /api/auth/setup -> sirf PEHLA user (super admin). Baad me 403.


const checkNewPassword = (pw) => {
    if (typeof pw !== 'string' || pw.length < 8) {
        throw new ApiError(400, 'Password must be atleast 8 characters long!');
    }
};


export const setup = asyncHandler(async (req, res) => {
    need(req.body, ['name', 'email', 'password']);
    const { name, email, password } = req.body;
    if (password.length < 8) throw new ApiError(400, 'Password Should Have 8 Characters Atleast');
    if ((await User.countDocuments()) > 0) throw new ApiError(403, 'Already Setup');
    const user = await User.create({
        name,
        email,
        passwordHash: await hashPassword(password),
        role: 'super_admin',
    });
    created(res, { user }, 'Super admin ban gaya');
});


// POST /api/auth/login
export const login = asyncHandler(async (req, res) => {
    need(req.body, ['email', 'password']);
    const { email, password } = req.body;
    // passwordHash select:false hai, isliye +passwordHash se maangna padega
    const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
    const valid = user && user.isActive && (await user.checkPassword(password));
    // Dono case ka same message: attacker ko pata na chale email sahi hai ya nahi
    if (!valid) throw new ApiError(401, 'Invlaid Credentials');
    user.lastLoginAt = new Date();
    await user.save();

    const tokens = await issueTokenPair(user, req);
    ok(res, { ...tokens, user }, 'Login successful');
});


// GET /api/auth/me
export const me = asyncHandler(async (req, res) => {
    ok(res, { user: req.user });
});

// POST /api/auth/refresh body: { refreshToken }
export const refresh = asyncHandler(async (req, res) => {
    need(req.body, ['refreshToken']);
    const { accessToken, refreshToken, user } = await rotateRefreshToken(req.body.refreshToken, req);
    ok(res, { accessToken, refreshToken, user }, 'Token refresh ho gaya');
});


// POST /api/auth/logout body: { refreshToken } -> sirf ye device logout
export const logout = asyncHandler(async (req, res) => {
    need(req.body, ['refreshToken']);
    await RefreshToken.updateOne(
        { tokenHash: sha256(req.body.refreshToken), revokedAt: null },
        { revokedAt: new Date() }
    );
    ok(res, null, 'Logout ho gaya');
});


// POST /api/auth/logout-all -> saare devices
export const logoutAll = asyncHandler(async (req, res) => {
    await revokeAllSessions(req.user._id);
    ok(res, null, 'All sessions loggedout');
});


// GET /api/auth/sessions -> mere active sessions
export const listSessions = asyncHandler(async (req, res) => {
    const sessions = await RefreshToken.find({
        user: req.user._id,
        revokedAt: null,
        expiresAt: { $gt: new Date() },
    })
        .select('userAgent ip createdAt expiresAt')
        .sort('-createdAt');
    ok(res, sessions);
});


// DELETE /api/auth/sessions/:id
export const revokeSession = asyncHandler(async (req, res) => {
    const result = await RefreshToken.updateOne(
        { _id: req.params.id, user: req.user._id, revokedAt: null },
        { revokedAt: new Date() }
    );
    if (!result.matchedCount) throw new ApiError(404, 'Session not found!');
    ok(res, null, 'Session band kar diya');
});


// POST /api/auth/change-password body: { currentPassword, newPassword }
export const changePassword = asyncHandler(async (req, res) => {
    need(req.body, ['currentPassword', 'newPassword']);
    checkNewPassword(req.body.newPassword);
    const user = await User.findById(req.user._id).select('+passwordHash');
    if (!(await user.checkPassword(req.body.currentPassword))) {
        throw new ApiError(400, 'Current password wrong!');
    }
    user.passwordHash = await hashPassword(req.body.newPassword);
    await user.save();
    await revokeAllSessions(user._id);
    ok(res, null, 'Password Changed, Login Again!');
});


// POST /api/auth/forgot-password body: { email }
// Email service abhi nahi hai, isliye token development me response + console me dikhega.
export const forgotPassword = asyncHandler(async (req, res) => {
    need(req.body, ['email']);
    const user = await User.findOne({ email: req.body.email.toLowerCase(), isActive: true });
    let devToken;
    if (user) {
        const rawToken = crypto.randomBytes(32).toString('hex');
        await PasswordReset.create({
            user: user._id,
            tokenHash: sha256(rawToken),
            expiresAt: new Date(Date.now() + 15 * 60 * 1000), // 15 minute
        });
        if (env.nodeEnv === 'development') {
            devToken = rawToken;
            console.log(`[DEV] Password reset token for ${user.email}: ${rawToken}`);
        }
    }
    // Email mila ya nahi - response same (account enumeration se bachne ke liye)
    ok(res, devToken ? { devToken } : null, 'Agar email registered hai to reset link bhej diya gaya');
});




// POST /api/auth/reset-password body: { token, newPassword }
export const resetPassword = asyncHandler(async (req, res) => {
    need(req.body, ['token', 'newPassword']);
    checkNewPassword(req.body.newPassword);
    const reset = await PasswordReset.findOne({
        tokenHash: sha256(req.body.token),
        usedAt: null,
        expiresAt: { $gt: new Date() },
    });
    if (!reset) throw new ApiError(400, 'Reset Token Expored or Invalid!');
    const user = await User.findById(reset.user).select('+passwordHash');
    user.passwordHash = await hashPassword(req.body.newPassword);
    await user.save();
    reset.usedAt = new Date();
    await reset.save();
    await revokeAllSessions(user._id);
    ok(res, null, 'Password Reset!');
});