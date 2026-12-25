import { CarFront, LayoutDashboard } from 'lucide-react'

const link = (label, path, icon) => ({ label, path, icon })

export const profiles = {
  personal: {
    home: '/personal',
    kind: 'Personal owner',
    search: 'Find an expense',
    nav: [
      link('Dashboard', '/personal', LayoutDashboard),
      link('Vehicles', '/personal/vehicles', CarFront),
    ],
  },
  dealer: {
    home: '/dealer',
    kind: 'Dealership',
    search: 'Find a sale or customer',
    nav: [link('Dashboard', '/dealer', LayoutDashboard)],
  },
}
