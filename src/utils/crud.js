import { asyncHandler } from './asyncHandler.js';
import { ApiError } from './ApiError.js';
import { ok, created } from './respond.js';
import { need, pick } from './validate.js';
import { parsePage, paged, escapeRegex } from './query.js';
import { authenticate } from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';

export function createCrud(Model, options) {
    const {
        writeFields,
        required = [],
        searchFields = [],
        filterFields = [],
        populate = '',
        sort = '-createdAt',
        extraFilter = null,
    } = options;

    const hasIsActive = Boolean(Model.schema.path('isActive'));
    const hasCreatedBy = Boolean(Model.schema.path('createdBy'));
    const withPopulate = (query) => (populate ? query.populate(populate) : query);
    const list = asyncHandler(async (req, res) => {
        const { page, limit, skip } = parsePage(req.query);
        const filter = extraFilter ? extraFilter(req) : {};
        for (const f of filterFields) {
            // typeof string check: ?status[$ne]=x jaise NoSQL injection se bachata hai
            if (typeof req.query[f] === 'string') filter[f] = req.query[f];
        }
        if (typeof req.query.search === 'string' && req.query.search && searchFields.length) {
            const rx = new RegExp(escapeRegex(req.query.search), 'i');
            filter.$or = searchFields.map((f) => ({ [f]: rx }));
        }
        if (hasIsActive && req.query.includeInactive !== 'true') filter.isActive = true;
        const [items, total] = await Promise.all([
            withPopulate(Model.find(filter)).sort(sort).skip(skip).limit(limit),
            Model.countDocuments(filter),
        ]);
        paged(res, items, total, page, limit);
    });
    const getOne = asyncHandler(async (req, res) => {
        const doc = await withPopulate(Model.findById(req.params.id));
        if (!doc) throw new ApiError(404, `${Model.modelName} nahi mila`);
        ok(res, doc);
    });
    const create = asyncHandler(async (req, res) => {
        need(req.body, required);
        const data = pick(req.body, writeFields);
        if (hasCreatedBy) data.createdBy = req.user._id;
        const doc = await Model.create(data);
        created(res, doc, `${Model.modelName} ban gaya`);
    });
    const update = asyncHandler(async (req, res) => {
        const doc = await Model.findById(req.params.id);
        if (!doc) throw new ApiError(404, `${Model.modelName} not found`);
        Object.assign(doc, pick(req.body, writeFields));
        await doc.save(); // save() se validations dobara chalti hain
        ok(res, doc, `${Model.modelName} update ho gaya`);
    });
    // isActive field ho to soft delete (data bachta hai), warna sach me delete
    const remove = asyncHandler(async (req, res) => {
        const doc = await Model.findById(req.params.id);
        if (!doc) throw new ApiError(404, `${Model.modelName} not found`);
        if (hasIsActive) {
            doc.isActive = false;
            await doc.save();
        } else {
            await doc.deleteOne();
        }
        ok(res, null, `${Model.modelName} hata diya`);
    });
    return { list, getOne, create, update, remove };


}


export function mountCrud(router, base, crud, perms) {
    router.get(base || '/', authenticate, authorize(perms.read), crud.list);
    router.post(base || '/', authenticate, authorize(perms.write), crud.create);
    router.get(`${base}/:id`, authenticate, authorize(perms.read), crud.getOne);
    router.patch(`${base}/:id`, authenticate, authorize(perms.write), crud.update);
    router.delete(`${base}/:id`, authenticate, authorize(perms.write), crud.remove);
}