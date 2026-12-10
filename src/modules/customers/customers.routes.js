import { Router } from 'express';
import { createCrud, mountCrud } from '../../utils/crud.js';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { ApiError } from '../../utils/ApiError.js';
import { ok, created } from '../../utils/respond.js';
import { need, pick } from '../../utils/validate.js';
import { Customer, Interaction } from './customers.model.js';
const router = Router();
const crud = createCrud(Customer, {
    writeFields: [
        'name', 'email', 'phone', 'company', 'address', 'city', 'type',
        'status', 'source', 'assignedTo', 'contacts', 'notes', 'isActive',
    ],
    required: ['name'],
    searchFields: ['name', 'email', 'phone', 'company'],
    filterFields: ['status', 'type', 'assignedTo', 'city'],
    populate: { path: 'assignedTo', select: 'name email' },
});
// ---- Follow-ups: ye routes '/:id' se PEHLE likhne zaroori hain ----
// GET /api/customers/followups -> aaj tak ke pending follow-ups
router.get('/followups', authenticate, authorize('customers.read'), asyncHandler(async (req, res) => {
    const items = await Interaction.find({
        isDone: false,
        followUpDate: { $lte: new Date() },
    })
        .populate('customer', 'name phone')
        .sort('followUpDate');
    ok(res, items);
}));
// PATCH /api/customers/interactions/:id/done
router.patch('/interactions/:id/done', authenticate, authorize('customers.write'), asyncHandler(async (req, res) => {
    const item = await Interaction.findByIdAndUpdate(req.params.id, { isDone: true }, { new: true });
    if (!item) throw new ApiError(404, 'Interaction nahi mila');
    ok(res, item, 'Follow-up done');
}));
// ---- Customer ke andar interactions ----
router.get('/:id/interactions', authenticate, authorize('customers.read'), asyncHandler(async (req, res) => {
    const items = await Interaction.find({ customer: req.params.id }).sort('-createdAt');
    ok(res, items);
}));
router.post('/:id/interactions', authenticate, authorize('customers.write'), asyncHandler(async (req, res) => {
    need(req.body, ['summary']);
    if (!(await Customer.exists({ _id: req.params.id }))) throw new ApiError(404, 'Customer nahi mila');
    const item = await Interaction.create({
        ...pick(req.body, ['type', 'summary', 'followUpDate']),
        customer: req.params.id,
        createdBy: req.user._id,
    });
    created(res, item, 'Interaction save ho gaya');
}));
// ---- Normal CRUD (/, /:id) ----
mountCrud(router, '', crud, { read: 'customers.read', write: 'customers.write' });
export const path = '/customers';
export default router;
