import { Router } from 'express';
import * as c from './auth.controller.js';
import { authenticate } from '../../middleware/authenticate.js';
const router = Router();

// Public routes
router.post('/setup', c.setup);
router.post('/login', c.login);
router.post('/refresh', c.refresh);
router.post('/logout', c.logout);
router.post('/forgot-password', c.forgotPassword);
router.post('/reset-password', c.resetPassword);
// Login Needed
router.get('/me', authenticate, c.me);
router.post('/logout-all', authenticate, c.logoutAll);
router.get('/sessions', authenticate, c.listSessions);
router.delete('/sessions/:id', authenticate, c.revokeSession);
router.post('/change-password', authenticate, c.changePassword);

router.get('/me', authenticate, c.me);
export const path = '/auth';

export default router;
