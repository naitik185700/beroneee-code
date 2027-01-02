export const ALL_PERMISSIONS = [
  'products.read', 'products.create', 'products.update', 'products.delete',
  'categories.manage', 'collections.manage', 'media.manage',
  'orders.read', 'orders.update', 'orders.cancel',
  'payments.read', 'refunds.create',
  'inventory.read', 'inventory.adjust',
  'customers.read', 'customers.update', 'customers.export',
  'returns.read', 'returns.manage',
  'shipping.manage',
  'marketing.manage', 'coupons.manage',
  'reviews.moderate',
  'cms.read', 'cms.update', 'cms.publish',
  'reports.read', 'reports.export',
  'dashboard.read',
  'users.manage', 'settings.manage', 'audit.read',
  // Phase 1 Edition Engine permissions (total: 42)
  'editions.read',
  'editions.create',
  'editions.update',
  'editions.publish',
  'editions.close',
  'editions.archive',
  'editions.ledger.read',
  'editions.ownership.read',
  'editions.ownership.manage',
] as const;

export type PermissionKey = (typeof ALL_PERMISSIONS)[number];

export const ROLE_PERMISSIONS: Record<string, readonly PermissionKey[]> = {
  SUPER_ADMIN: ALL_PERMISSIONS,
  ADMIN: ALL_PERMISSIONS.filter((p) => p !== 'users.manage' && p !== 'settings.manage'),
  PRODUCT_MANAGER: [
    'dashboard.read', 'products.read', 'products.create', 'products.update', 'products.delete',
    'categories.manage', 'collections.manage', 'media.manage', 'inventory.read',
    'editions.read', 'editions.create', 'editions.update',
  ],
  ORDER_MANAGER: [
    'dashboard.read', 'orders.read', 'orders.update', 'orders.cancel', 'shipping.manage',
    'returns.read', 'returns.manage', 'payments.read', 'refunds.create', 'customers.read',
    'editions.read', 'editions.ledger.read', 'editions.ownership.read',
  ],
  INVENTORY_MANAGER: [
    'dashboard.read', 'products.read', 'inventory.read', 'inventory.adjust', 'reports.read',
    'editions.read', 'editions.ledger.read',
  ],
  MARKETING_MANAGER: [
    'dashboard.read', 'marketing.manage', 'coupons.manage', 'cms.read', 'cms.update',
    'media.manage', 'reviews.moderate',
    'editions.read',
  ],
  CUSTOMER_SUPPORT: [
    'dashboard.read', 'customers.read', 'orders.read', 'returns.read', 'reviews.moderate',
    'editions.read', 'editions.ownership.read',
  ],
};
