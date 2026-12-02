export const ROLES = [
    'super_admin',
    'owner',
    'branch_manager',
    'sales_manager',
    'sales_executive',
    'inventory_manager',
    'purchase_manager',
    'finance_manager',
    'employee',
];
const rolePermissions = {
    super_admin: ['*'],
    owner: ['*.read', 'purchase.approve', 'expenses.approve', 'ai.use'],
    branch_manager: [
        'customers.*', 'products.read', 'stock.*', 'sales.*', 'payments.*', 'org.read', 'expenses.read', 'expenses.write', 'vendors.read',
        'purchase.read', 'purchase.approve', 'reports.read', 'ai.use',
    ],
    sales_manager: [
        'customers.*', 'products.read', 'stock.read', 'sales.*', 'payments.*',
        'org.read', 'reports.read', 'ai.use',
    ],
    sales_executive: [
        'customers.read', 'customers.write', 'products.read', 'stock.read',
        'sales.read', 'sales.write', 'payments.read', 'org.read', 'ai.use',
    ],
    inventory_manager: [
        'products.*', 'stock.*', 'org.read', 'vendors.read', 'purchase.read',
        'reports.read', 'ai.use',
    ],
    purchase_manager: [
        'vendors.*', 'purchase.read', 'purchase.write', 'products.read',
        'stock.read', 'org.read', 'ai.use',
    ],
    finance_manager: [
        'expenses.*', 'income.*', 'payments.*', 'reports.read', 'sales.read',
        'customers.read', 'vendors.read', 'purchase.read', 'org.read', 'ai.use',
    ],
    employee: ['org.read'],
};


export function can(role, permission) {
    const list = rolePermissions[role] || [];
    const [area, action] = permission.split('.');
    return (
        list.includes('*') ||
        list.includes(permission) ||
        list.includes(`${area}.*`) ||
        list.includes(`*.${action}`)
    );
}

export function rolesWithPermission(permission) {
    return ROLES.filter((role) => can(role, permission));
}


export const permissionsOf = (role) => rolePermissions[role] || [];
