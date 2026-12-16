import { StockLevel } from './stock.model.js';
import { Warehouse } from '../organization/organization.model.js';
import { oid } from './stock.service.js';
// Low stock: available <= product.minStock
export async function findLowStock({ warehouse } = {}) {
    const pipeline = [];
    if (warehouse) pipeline.push({ $match: { warehouse: oid(warehouse) } });
    pipeline.push(
        { $lookup: { from: 'products', localField: 'product', foreignField: '_id', as: 'p' } },
        { $unwind: '$p' },
        { $match: { 'p.isActive': true } },
        { $addFields: { available: { $subtract: ['$onHand', '$reserved'] } } },
        { $match: { $expr: { $lte: ['$available', '$p.minStock'] } } },
        {
            $project: {
                _id: 0, product: '$p._id', name: '$p.name', sku: '$p.sku',
                warehouse: 1, onHand: 1, reserved: 1, available: 1, minStock: '$p.minStock',
            },
        },
        { $sort: { available: 1 } }
    );
    return StockLevel.aggregate(pipeline);
}
// Inventory valuation = onHand x average cost
export async function stockValuation() {
    const rows = await StockLevel.aggregate([
        { $lookup: { from: 'products', localField: 'product', foreignField: '_id', as: 'p' } },
        { $unwind: '$p' },
        {
            $group: {
                _id: '$warehouse',
                items: { $sum: 1 },
                qty: { $sum: '$onHand' },
                value: { $sum: { $multiply: ['$onHand', '$p.costPrice'] } },
            },
        },
    ]);
    const warehouses = await Warehouse.find({ _id: { $in: rows.map((r) => r._id) } }).select('name');
    const nameOf = Object.fromEntries(warehouses.map((w) => [String(w._id), w.name]));
    const byWarehouse = rows.map((r) => ({
        warehouse: r._id, name: nameOf[String(r._id)], items: r.items, qty: r.qty, value: r.value,
    }));
    return { totalValue: byWarehouse.reduce((sum, r) => sum + r.value, 0), byWarehouse };
}
