import Segmented from './Segmented.jsx'
import SelectField from './SelectField.jsx'

export default function CarFilter({ cars, value, on_change }) {
  if (cars.length < 2) return null
  if (cars.length <= 3)
    return (
      <Segmented
        label="Filter by car"
        value={value}
        on_change={on_change}
        options={[['', 'All cars'], ...cars.map((car) => [car.id, car.model])]}
      />
    )
  return (
    <div className="w-56">
      <SelectField
        label="Car"
        blank="All cars"
        value={value}
        onChange={(event) => on_change(event.target.value)}
        options={cars.map((car) => [car.id, `${car.make} ${car.model}, ${car.plate}`])}
      />
    </div>
  )
}
