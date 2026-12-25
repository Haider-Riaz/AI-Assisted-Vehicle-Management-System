import { Link } from 'react-router-dom'

export default function Empty({ title, children, to, action }) {
  return (
    <div className="border-ink settle max-w-xl border-t pt-6">
      <h2 className="display text-2xl">{title}</h2>
      <p className="text-muted mt-3 leading-relaxed">{children}</p>
      <Link
        to={to}
        className="bg-button text-button-ink hover:bg-button-hover mt-6 inline-block rounded px-4 py-2.5 text-sm font-semibold transition-colors duration-300"
      >
        {action}
      </Link>
    </div>
  )
}

export const NoStock = () => (
  <Empty title="Add your first car to stock" to="/dealer/inventory?new=1" action="Add car">
    Costs, sales and reports all start from a car, so begin with one you have bought.
  </Empty>
)

export const NoCars = () => (
  <Empty title="Add your first car" to="/personal/vehicles?new=1" action="Add car">
    Expenses and reminders belong to a car, so start with its company, model and mileage.
  </Empty>
)
