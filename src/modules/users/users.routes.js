import { Router } from 'express';
import * as c from './users.controller.js';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
const router = Router();
router.use(authenticate); // is file ke saare routes ke liye login zaroori
router.get('/roles', authorize('users.read'), c.listRoles);
router.get('/', authorize('users.read'), c.listUsers);
router.get('/:id', authorize('users.read'), c.getUser);
router.post('/', authorize('users.write'), c.createUser);
router.patch('/:id', authorize('users.write'), c.updateUser);
router.post('/:id/set-password', authorize('users.write'), c.setPassword);
export const path = '/users';
export default router;
