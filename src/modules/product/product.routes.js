import { Router } from 'express';
import { createCrud, mountCrud } from '../../utils/crud.js';
import { Category, Product } from './products.model.js';
const router = Router();
const perms = { read: 'products.read', write: 'products.write' };
// Categories pehle (warna '/categories' ko '/:id' samajh liya jayega)
mountCrud(router, '/categories', createCrud(Category, {
    writeFields: ['name', 'description', 'isActive'],
    required: ['name'],
    searchFields: ['name'],
}), perms);
mountCrud(router, '', createCrud(Product, {
    writeFields: [
        'name', 'sku', 'barcode', 'category', 'unit', 'sellingPrice',
        'costPrice', 'taxPercent', 'minStock', 'description', 'isActive',
    ],
    required: ['name', 'sku'],
    searchFields: ['name', 'sku', 'barcode'],
    filterFields: ['category'],
    populate: { path: 'category', select: 'name' },
}), perms);
export const path = '/products';
export default router;