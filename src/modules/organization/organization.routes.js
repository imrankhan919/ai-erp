import { Router } from 'express';
import { createCrud, mountCrud } from '../../utils/crud.js';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { ok } from '../../utils/respond.js';
import { pick } from '../../utils/validate.js';
import { Branch, Department, Warehouse, getSettings } from './organization.model.js';
const router = Router();
const perms = { read: 'org.read', write: 'org.write' };
// ---- Settings (company profile, currency, tax, fiscal year) ----
router.get('/settings', authenticate, authorize('org.read'), asyncHandler(async (req, res) => {
    ok(res, await getSettings());
}));
router.put('/settings', authenticate, authorize('org.write'), asyncHandler(async (req, res) => {
    const settings = await getSettings();
    Object.assign(settings, pick(req.body, [
        'companyName', 'currency', 'taxName', 'defaultTaxPercent',
        'fiscalYearStartMonth', 'invoiceDueDays',
    ]));
    await settings.save();
    ok(res, settings, 'Settings save ho gayi');
}));
// ---- Branches, Departments, Warehouses ----
mountCrud(router, '/branches', createCrud(Branch, {
    writeFields: ['name', 'code', 'address', 'city', 'phone', 'isActive'],
    required: ['name', 'code'],
    searchFields: ['name', 'code', 'city'],
}), perms);
mountCrud(router, '/departments', createCrud(Department, {
    writeFields: ['name', 'isActive'],
    required: ['name'],
    searchFields: ['name'],
}), perms);
mountCrud(router, '/warehouses', createCrud(Warehouse, {
    writeFields: ['name', 'code', 'branch', 'address', 'isActive'],
    required: ['name', 'code', 'branch'],
    searchFields: ['name', 'code'],
    filterFields: ['branch'],
    populate: 'branch',
}), perms);
export const path = '/org';
export default router;