// number plate
export default function Plate({ children, className = '' }) {
  return (
    <span
      className={`inline-block rounded-[5px] border-2 border-[#0c1f33] bg-[#f6fafc] px-3 py-1 font-mono font-bold tracking-[0.04em] whitespace-nowrap text-[#0c1f33] outline-2 outline-[#f6fafc] ${className}`}
    >
      {children}
    </span>
  )
}
