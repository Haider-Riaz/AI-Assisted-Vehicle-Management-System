// spreadsheet formula guard
function cell(value) {
  const text =
    typeof value === 'string' && /^[=+\-@\t\r]/.test(value) ? `'${value}` : String(value ?? '')
  return `"${text.replaceAll('"', '""')}"`
}

export function download_csv(name, heads, rows) {
  const text = [heads, ...rows].map((row) => row.map(cell).join(',')).join('\r\n')
  save_blob(new Blob([`\ufeff${text}`], { type: 'text/csv;charset=utf-8' }), `${name}.csv`)
}

export function save_blob(blob, name) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
