import type { CarbonIconType } from '@carbon/icons-react';
import {
  Chemistry,
  Industry,
  InventoryManagement,
  Money,
  ShoppingCart,
} from '@carbon/icons-react';

export type ModuleSlug =
  | 'inventory'
  | 'production'
  | 'sales'
  | 'wages'
  | 'sampling';

export type ModuleAccent = 'blue' | 'cyan' | 'teal' | 'purple' | 'green';

export interface ModuleNavItem {
  label: string;
  href: string;
}

export interface ModuleDefinition {
  slug: ModuleSlug;
  title: string;
  description: string;
  href: string;
  accent: ModuleAccent;
  icon: CarbonIconType;
  navItems: ModuleNavItem[];
}

export const MODULES: ModuleDefinition[] = [
  {
    slug: 'inventory',
    title: 'Inventory',
    description:
      'Leather hides, linings, soles, hardware, and adhesives with stock levels in their native units.',
    href: '/inventory',
    accent: 'teal',
    icon: InventoryManagement,
    navItems: [
      { label: 'Overview', href: '/inventory' },
      { label: 'Raw materials', href: '/inventory?view=materials' },
      { label: 'Components', href: '/inventory?view=components' },
    ],
  },
  {
    slug: 'production',
    title: 'Production',
    description:
      'Work orders, batch lots, and work-in-progress across clicking, stitching, lasting, soling, and QC.',
    href: '/production',
    accent: 'blue',
    icon: Industry,
    navItems: [
      { label: 'Overview', href: '/production' },
      { label: 'Work orders', href: '/production#work-orders' },
      { label: 'Floor stages', href: '/production#stages' },
    ],
  },
  {
    slug: 'sales',
    title: 'Sales',
    description:
      'Customer orders, distributor fulfilment, dispatch, and finished-goods sales tracking.',
    href: '/sales',
    accent: 'purple',
    icon: ShoppingCart,
    navItems: [
      { label: 'Overview', href: '/sales' },
      { label: 'Orders', href: '/sales?view=orders' },
      { label: 'Customers', href: '/sales?view=customers' },
    ],
  },
  {
    slug: 'wages',
    title: 'Wages',
    description:
      'Payroll runs, piece-rate earnings, and operator attendance for the production floor.',
    href: '/wages',
    accent: 'green',
    icon: Money,
    navItems: [
      { label: 'Overview', href: '/wages' },
      { label: 'Payroll runs', href: '/wages?view=runs' },
      { label: 'Employees', href: '/wages?view=employees' },
    ],
  },
  {
    slug: 'sampling',
    title: 'Sampling',
    description:
      'Sample requests, prototype rounds, fit feedback, and approval sign-off before bulk production.',
    href: '/sampling',
    accent: 'cyan',
    icon: Chemistry,
    navItems: [
      { label: 'Overview', href: '/sampling' },
      { label: 'Requests', href: '/sampling?view=requests' },
      { label: 'Approvals', href: '/sampling?view=approvals' },
    ],
  },
];

export function getModuleBySlug(
  slug: string
): ModuleDefinition | undefined {
  return MODULES.find((module) => module.slug === slug);
}
