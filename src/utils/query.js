export function parsePage(query) {
    const page = Math.max(parseInt(query.page) || 1, 1);
    const limit = Math.min(Math.max(parseInt(query.limit) || 20, 1), 100);
    return { page, limit, skip: (page - 1) * limit };
}


export function paged(res, items, total, page, limit) {
    res.json({
        success: true,
        message: 'OK',
        data: items,
        meta: { page, limit, total, pages: Math.ceil(total / limit) },
    });
}

// Search text me regex ke special characters ko safe banao
export const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// ?from=2026-01-01&to=2026-01-31 -> { date: { $gte, $lte } }
export function dateRange(query, field = 'createdAt') {
    const range = {};
    if (typeof query.from === 'string') range.$gte = new Date(query.from);
    if (typeof query.to === 'string') {
        const to = new Date(query.to);
        to.setHours(23, 59, 59, 999); // poora last din include
        range.$lte = to;
    }
    return Object.keys(range).length ? { [field]: range } : {};
}
