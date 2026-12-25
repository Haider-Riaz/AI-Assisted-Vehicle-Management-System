export const find = (items, id) => items.find((item) => item.id === id)

export const car_name = (car) => (car ? `${car.make} ${car.model}` : '')
