import mongoose from 'mongoose';
import { ApiError } from '../../utils/ApiError.js';
import { Product } from '../products/products.model.js';
import { Warehouse } from '../organization/organization.model.js';
import { StockLevel, StockMovement } from './stock.model.js';
// ---------- chhote helpers ----------
export const oid = (id) => new mongoose.Types.ObjectId(String(id));
function assertQty(qty) {
    if (!Number.isInteger(qty) || qty <= 0) throw new ApiError(400, 'Quantity 1 ya usse badi whole number honi chahiye')
        ;
}
async function loadProductAndWarehouse(productId, warehouseId) {
    const [product, warehouse] = await Promise.all([
        Product.findById(productId),
        Warehouse.findById(warehouseId),
    ]);
    if (!product) throw new ApiError(404, 'Product nahi mila');
    if (!warehouse) throw new ApiError(404, 'Warehouse nahi mila');
    return { product, warehouse };
}
// Weighted average cost:
// naya cost = (purana_qty x purana_cost + aaya_qty x naya_cost) / (purana_qty + aaya_qty)
async function updateAverageCost(product, qty, unitCost) {
    const totals = await StockLevel.aggregate([
        { $match: { product: product._id } },
        { $group: { _id: null, total: { $sum: '$onHand' } } },
    ]);
    const oldQty = totals[0]?.total || 0;
    product.costPrice = Math.round((oldQty * product.costPrice + qty * unitCost) / (oldQty + qty));
    await product.save();
}
// ---------- stock andar aaya ----------
export async function addStock({
    product: productId, warehouse: warehouseId, qty,
    type = 'IN', unitCost = 0, updateCost = false,
    refType = 'MANUAL', refId = null, note = '', userId = null,
}) {
    assertQty(qty);
    if (!Number.isInteger(unitCost) || unitCost < 0) throw new ApiError(400, 'unitCost paise me (whole number) do');
    const { product, warehouse } = await loadProductAndWarehouse(productId, warehouseId);
    // Average cost PEHLE update karo (purani quantity chahiye hoti hai)
    if (updateCost && unitCost > 0) await updateAverageCost(product, qty, unitCost);
    const level = await StockLevel.findOneAndUpdate(
        { product: product._id, warehouse: warehouse._id },
        { $inc: { onHand: qty } },
        { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    await StockMovement.create({
        product: product._id, warehouse: warehouse._id, type,
        onHandChange: qty, balanceAfter: level.onHand,
        unitCost: unitCost || product.costPrice,
        refType, refId, note, createdBy: userId,
    });
    return level;
}


// ---------- stock bahar gaya ----------
// fromReserved = true -> pehle se reserved stock me se nikalo (order fulfil hote waqt)
export async function removeStock({
    product: productId, warehouse: warehouseId, qty,
    type = 'OUT', fromReserved = false,
    refType = 'MANUAL', refId = null, note = '', userId = null,
}) {
    assertQty(qty);
    const { product, warehouse } = await loadProductAndWarehouse(productId, warehouseId);
    let filter;
    let update;
    if (fromReserved) {
        filter = { product: product._id, warehouse: warehouse._id, reserved: { $gte: qty }, onHand: { $gte: qty } };
        update = { $inc: { onHand: -qty, reserved: -qty } };
    } else {
        // Sirf "available" (onHand - reserved) me se nikal sakte hain
        filter = {
            product: product._id,
            warehouse: warehouse._id,
            $expr: { $gte: [{ $subtract: ['$onHand', '$reserved'] }, qty] },
        };
        update = { $inc: { onHand: -qty } };
    }
    // Ek hi query me "check + update": do log ek saath nikalen to bhi stock minus nahi hoga
    const level = await StockLevel.findOneAndUpdate(filter, update, { new: true });
    if (!level) throw new ApiError(400, `Stock kam hai: ${product.name}`, {
        product: String(product._id), requested: qty
    });
    await StockMovement.create({
        product: product._id, warehouse: warehouse._id,
        type: fromReserved ? 'FULFIL' : type,
        onHandChange: -qty, reservedChange: fromReserved ? -qty : 0,
        balanceAfter: level.onHand, unitCost: product.costPrice,
        refType, refId, note, createdBy: userId,
    });
    return { level, unitCost: product.costPrice };
}


// ---------- manual adjustment (+ ya -) ----------
export async function adjustStock({ product, warehouse, change, note = '', userId = null }) {
    if (!Number.isInteger(change) || change === 0) throw new ApiError(400, 'change 0 nahi ho sakta (whole number do)');
    if (change > 0) {
        return addStock({ product, warehouse, qty: change, type: 'ADJUST', refType: 'ADJUSTMENT', note, userId });
    }
    const { level } = await removeStock({
        product, warehouse, qty: -change, type: 'ADJUST', refType: 'ADJUSTMENT', note,
        userId
    });
    return level;
}


// ---------- ek warehouse se doosre me ----------
export async function transferStock({ product, fromWarehouse, toWarehouse, qty, note = '', userId = null }) {
    if (String(fromWarehouse) === String(toWarehouse)) throw new ApiError(400, 'Source aur destination same hain');
    await removeStock({ product, warehouse: fromWarehouse, qty, type: 'TRANSFER_OUT', refType: 'TRANSFER', note, userId });
    try {
        return await addStock({ product, warehouse: toWarehouse, qty, type: 'TRANSFER_IN', refType: 'TRANSFER', note, userId });
    } catch (err) {
        // Destination me dalna fail hua to source me wapas daal do (compensation)
        await addStock({ product, warehouse: fromWarehouse, qty, type: 'ADJUST', refType: 'TRANSFER_ROLLBACK', note: 'Transfer fail - wapas', userId });
        throw err;
    }
}