export const pkr = (value) => `PKR ${Math.round(value).toLocaleString('en-US')}`

// halves round up, as on paper
export const short_millions = (value) => `${(Math.round(Math.abs(value) / 1e4) / 100).toFixed(2)}m`

export const millions = (value) => `${value < 0 ? '−' : ''}PKR ${short_millions(value)}`

export const number = (value) => Math.round(value).toLocaleString('en-US')

export const short_date = (value) =>
  new Date(`${value}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })

export const full_date = (value) =>
  new Date(`${value}T00:00:00`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

export const plural = (count, word, many = `${word}s`) => `${count} ${count === 1 ? word : many}`
