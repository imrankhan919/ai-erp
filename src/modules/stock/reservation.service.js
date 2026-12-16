import { ApiError } from '../../utils/ApiError.js';
import { StockLevel, StockMovement } from './stock.model.js';
import { Product } from '../product/products.model.js';
// "Reserve" = order confirm hua, stock shelf par hai par kisi aur ko nahi bechna
export async function reserveStock({ product, warehouse, qty, refType = 'SALE', refId = null, userId = null }) {
    if (!Number.isInteger(qty) || qty <= 0) throw new ApiError(400, 'Quantity whole number honi chahiye');
    const level = await StockLevel.findOneAndUpdate(
        {
            product,
            warehouse,
            $expr: { $gte: [{ $subtract: ['$onHand', '$reserved'] }, qty] }, // available >= qty
        },
        { $inc: { reserved: qty } },
        { new: true }
    );
    if (!level) {
        // Fail hua - ab batao kitna available tha aur kitni kami hai
        const current = await StockLevel.findOne({ product, warehouse });
        const available = current ? current.onHand - current.reserved : 0;
        const p = await Product.findById(product).select('name');
        throw new ApiError(400, `Stock kam hai: ${p ? p.name : product}`, {
            product: String(product),
            requested: qty,
            available,
            shortage: qty - available,
        });
    }
    await StockMovement.create({
        product, warehouse, type: 'RESERVE', reservedChange: qty,
        balanceAfter: level.onHand, refType, refId, createdBy: userId,
    });
    return level;
}
export async function releaseStock({ product, warehouse, qty, refType = 'SALE', refId = null, userId = null }) {
    const level = await StockLevel.findOneAndUpdate(
        { product, warehouse, reserved: { $gte: qty } },
        { $inc: { reserved: -qty } },
        { new: true }
    );
    if (!level) throw new ApiError(400, 'Itna reserved stock hai hi nahi');
    await StockMovement.create({
        product, warehouse, type: 'RELEASE', reservedChange: -qty,
        balanceAfter: level.onHand, refType, refId, createdBy: userId,
    });
    return level;
}
export async function getAvailability(product, warehouse) {
    const level = await StockLevel.findOne({ product, warehouse });
    return {
        onHand: level?.onHand || 0,
        reserved: level?.reserved || 0,
        available: level ? level.onHand - level.reserved : 0,
    };
}