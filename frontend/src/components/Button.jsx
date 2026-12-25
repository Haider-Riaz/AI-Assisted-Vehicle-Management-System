const variants = {
  primary: 'bg-button text-button-ink hover:bg-button-hover',
  outline: 'border border-line text-ink hover:border-accent hover:bg-accent-soft',
}

export default function Button({ variant = 'primary', className = '', ...rest }) {
  return (
    <button
      className={`ease-glide inline-flex items-center justify-center gap-2 rounded px-4 py-2.5 text-sm font-semibold transition-colors duration-300 disabled:cursor-not-allowed disabled:opacity-60 ${variants[variant]} ${className}`}
      {...rest}
    />
  )
}
