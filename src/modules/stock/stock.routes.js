import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { ok, created } from '../../utils/respond.js';
import { need } from '../../utils/validate.js';
import { parsePage, paged, dateRange } from '../../utils/query.js';
import { StockLevel, StockMovement } from './stock.model.js';
import { addStock, adjustStock, transferStock } from './stock.service.js';
import { reserveStock, releaseStock, getAvailability } from './reservation.service.js';
import { findLowStock, stockValuation } from './stock.reports.js';

const router = Router();
router.use(authenticate);

// GET /api/stock?product=&warehouse= -> abhi ka stock
router.get('/', authorize('stock.read'), asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePage(req.query);
    const filter = {};
    if (typeof req.query.product === 'string') filter.product = req.query.product;
    if (typeof req.query.warehouse === 'string') filter.warehouse = req.query.warehouse;
    const [items, total] = await Promise.all([
        StockLevel.find(filter)
            .populate('product', 'name sku minStock')
            .populate('warehouse', 'name code')
            .skip(skip).limit(limit),
        StockLevel.countDocuments(filter),
    ]);
    paged(res, items, total, page, limit);
}));
// GET /api/stock/movements?product=&warehouse=&type=&from=&to= -> history (ledger)
router.get('/movements', authorize('stock.read'), asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePage(req.query);
    const filter = { ...dateRange(req.query) };
    for (const f of ['product', 'warehouse', 'type', 'refType']) {
        if (typeof req.query[f] === 'string') filter[f] = req.query[f];
    }
    const [items, total] = await Promise.all([
        StockMovement.find(filter)
            .populate('product', 'name sku')
            .populate('warehouse', 'name')
            .sort('-createdAt').skip(skip).limit(limit),
        StockMovement.countDocuments(filter),
    ]);
    paged(res, items, total, page, limit);
}));
// POST /api/stock/in (opening stock / manual stock in)
router.post('/in', authorize('stock.write'), asyncHandler(async (req, res) => {
    need(req.body, ['product', 'warehouse', 'qty']);
    const { product, warehouse, qty, unitCost, note } = req.body;
    const level = await addStock({
        product, warehouse, qty, unitCost: unitCost || 0,
        updateCost: Boolean(unitCost), refType: 'OPENING', note, userId: req.user._id,
    });
    created(res, level, 'Stock add ho gaya');
}));
// POST /api/stock/adjust body: { product, warehouse, change: -2, note }
router.post('/adjust', authorize('stock.write'), asyncHandler(async (req, res) => {
    need(req.body, ['product', 'warehouse', 'change', 'note']);
    const level = await adjustStock({ ...req.body, userId: req.user._id });
    ok(res, level, 'Stock adjust ho gaya');
}));
// POST /api/stock/transfer body: { product, fromWarehouse, toWarehouse, qty }
router.post('/transfer', authorize('stock.write'), asyncHandler(async (req, res) => {
    need(req.body, ['product', 'fromWarehouse', 'toWarehouse', 'qty']);
    const level = await transferStock({ ...req.body, userId: req.user._id });
    ok(res, level, 'Transfer ho gaya');
}));


router.get('/low', authorize('stock.read'), asyncHandler(async (req, res) => {
    ok(res, await findLowStock({ warehouse: req.query.warehouse }));
}));
router.get('/valuation', authorize('stock.read'), asyncHandler(async (req, res) => {
    ok(res, await stockValuation());
}));
router.get('/availability', authorize('stock.read'), asyncHandler(async (req, res) => {
    need(req.query, ['product', 'warehouse']);
    ok(res, await getAvailability(req.query.product, req.query.warehouse));
}));
router.post('/reserve', authorize('stock.write'), asyncHandler(async (req, res) => {
    need(req.body, ['product', 'warehouse', 'qty']);
    const level = await reserveStock({ ...req.body, refType: 'MANUAL', userId: req.user._id });
    ok(res, level, 'Stock reserve ho gaya');
}));
router.post('/release', authorize('stock.write'), asyncHandler(async (req, res) => {
    need(req.body, ['product', 'warehouse', 'qty']);
    const level = await releaseStock({ ...req.body, refType: 'MANUAL', userId: req.user._id });
    ok(res, level, 'Reservation hat gayi');
}));


export const path = '/stock';
export default router;
