import {
  BellRing,
  Calculator,
  CarFront,
  ChartNoAxesColumn,
  FileText,
  HandCoins,
  LayoutDashboard,
  ReceiptText,
  Users,
  Warehouse,
} from 'lucide-react'

const link = (label, path, icon) => ({ label, path, icon })

export const profiles = {
  personal: {
    home: '/personal',
    kind: 'Personal owner',
    search: 'Find an expense',
    nav: [
      link('Dashboard', '/personal', LayoutDashboard),
      link('Vehicles', '/personal/vehicles', CarFront),
      link('Expenses', '/personal/expenses', ReceiptText),
      link('Reminders', '/personal/reminders', BellRing),
      link('Documents', '/personal/documents', FileText),
    ],
  },
  dealer: {
    home: '/dealer',
    kind: 'Dealership',
    search: 'Find a sale or customer',
    nav: [
      link('Dashboard', '/dealer', LayoutDashboard),
      link('Inventory', '/dealer/inventory', Warehouse),
      link('Import costs', '/dealer/import-costs', Calculator),
      link('Sales', '/dealer/sales', HandCoins),
      link('Customers', '/dealer/customers', Users),
      link('Expenses', '/dealer/expenses', ReceiptText),
      link('Reports', '/dealer/reports', ChartNoAxesColumn),
    ],
  },
}
