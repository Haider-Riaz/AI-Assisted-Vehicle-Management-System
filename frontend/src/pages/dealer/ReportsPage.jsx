import { useState } from 'react'
import { Download, FileText } from 'lucide-react'
import AppShell from '../../components/AppShell.jsx'
import Button from '../../components/Button.jsx'
import Facts from '../../components/Facts.jsx'
import Notice from '../../components/Notice.jsx'
import PageHead from '../../components/PageHead.jsx'
import Panel from '../../components/Panel.jsx'
import SelectField from '../../components/SelectField.jsx'
import { month_name, today } from '../../lib/dates.js'
import { full_date, millions, pkr, plural } from '../../lib/format.js'
import { api_blob } from '../../lib/api.js'
import { download_csv, save_blob } from '../../lib/csv.js'
import { all_sales } from '../../store/ledger.js'
import { useStore } from '../../store/Store.jsx'

function Line({ label, value, strong, minus }) {
  return (
    <div
      className={`flex justify-between gap-6 py-3 ${strong ? 'border-ink border-t text-base font-semibold' : 'border-line border-t text-sm'}`}
    >
      <dt className={strong ? '' : 'text-muted'}>{label}</dt>
      <dd className={`figures ${strong && value < 0 ? 'text-loss' : ''}`}>
        {minus ? `(${pkr(value)})` : value < 0 ? `−${pkr(-value)}` : pkr(value)}
      </dd>
    </div>
  )
}

const empty_month = { income: 0, cost: 0, gross: 0, spent: 0, net: 0, received: 0 }

export default function ReportsPage() {
  const { data } = useStore()
  const [month, set_month] = useState(today.slice(0, 7))
  const [pdf, set_pdf] = useState({ busy: false, failure: null })
  const months = [...new Set([today.slice(0, 7), ...Object.keys(data.months)])].sort().reverse()
  const report = data.months[month] ?? empty_month
  const { position } = data
  const sold = all_sales(data).filter((item) => item.date.startsWith(month))
  const bills = data.bills.filter((item) => item.date.startsWith(month))
  const cars = [...sold].sort((a, b) => b.profit - a.profit)
  const widest = Math.max(1, ...cars.map((item) => Math.abs(item.profit)))
  const name = `${month_name(month)} ${month.slice(0, 4)}`

  const download = () =>
    download_csv(
      `report-${month}`,
      ['Line', 'Amount (PKR)'],
      [
        ['Sales', report.income],
        ['Cost of cars sold', report.cost],
        ['Gross profit', report.gross],
        ['Showroom expenses', report.spent],
        ['Net profit', report.net],
        ['Payments received', report.received],
        [`Owed by customers on ${today}`, position.receivable],
        [`Owed to suppliers and bills on ${today}`, position.payable],
        ...cars.map((item) => [`Profit: ${item.name} (${item.code})`, item.profit]),
      ],
    )

  async function download_pdf() {
    set_pdf({ busy: true, failure: null })
    try {
      const blob = await api_blob(`dealer/reports/${month.replace('-', '/')}/`)
      save_blob(blob, `report-${month}.pdf`)
      set_pdf({ busy: false, failure: null })
    } catch (error) {
      set_pdf({ busy: false, failure: error.message })
    }
  }

  return (
    <AppShell role="dealer">
      <PageHead
        title={`Report for ${name}`}
        note="For managing the showroom. These are not certified accounts."
      >
        <div className="w-44">
          <SelectField
            label="Month"
            value={month}
            onChange={(event) => set_month(event.target.value)}
            options={months.map((key) => [key, `${month_name(key)} ${key.slice(0, 4)}`])}
          />
        </div>
        <Button variant="outline" onClick={download}>
          <Download className="size-4" /> Download CSV
        </Button>
        <Button onClick={download_pdf} disabled={pdf.busy}>
          <FileText className="size-4" /> {pdf.busy ? 'Preparing PDF' : 'Download PDF'}
        </Button>
      </PageHead>
      <Notice>{pdf.failure}</Notice>

      <div key={month} className="settle grid gap-x-14 gap-y-12 xl:grid-cols-[1fr_22rem]">
        <Panel
          title="Profit and loss"
          note={`${plural(sold.length, 'car')} sold and ${plural(bills.length, 'expense')} recorded`}
        >
          <dl>
            <Line label="Sales" value={report.income} />
            <Line label="Cost of cars sold" value={report.cost} minus />
            <Line label="Gross profit" value={report.gross} strong />
            <Line label="Showroom expenses" value={report.spent} minus />
            <Line label="Net profit" value={report.net} strong />
          </dl>
        </Panel>
        <Panel title="Money position" note={`On ${full_date(today)}`}>
          <Facts
            items={[
              [`Received in ${month_name(month)}`, millions(report.received)],
              ['Customers owe you', millions(position.receivable)],
              ['You owe', millions(position.payable)],
              ['Stock at cost', millions(position.stock)],
            ]}
          />
        </Panel>
      </div>

      <Panel
        title="Profit on each car sold"
        note="Sale price minus the car’s cost and any showroom expenses recorded against it"
        className="mt-12"
      >
        {cars.length === 0 && <p className="text-muted text-sm">No cars were sold in {name}.</p>}
        <ul className="space-y-4">
          {cars.map((item, i) => (
            <li
              key={item.id}
              className="grid items-center gap-x-6 gap-y-1.5 text-sm sm:grid-cols-[14rem_1fr_8rem]"
            >
              <span className="font-medium">{item.name}</span>
              <span className="relative h-5">
                <span className="bg-ink/40 absolute inset-y-0 left-1/4 w-px" />
                <span
                  className={`extend absolute inset-y-0.5 ${item.profit < 0 ? 'bg-loss !origin-right' : 'bg-accent'}`}
                  style={{
                    left:
                      item.profit < 0
                        ? `${25 - Math.min(25, (-item.profit / widest) * 75)}%`
                        : '25%',
                    width: `${item.profit < 0 ? Math.min(25, (-item.profit / widest) * 75) : (item.profit / widest) * 75}%`,
                    animationDelay: `${i * 130}ms`,
                  }}
                />
              </span>
              <span
                className={`figures sm:text-right ${item.profit < 0 ? 'text-loss' : 'text-accent-ink'}`}
              >
                {millions(item.profit)}
              </span>
            </li>
          ))}
        </ul>
      </Panel>
    </AppShell>
  )
}
