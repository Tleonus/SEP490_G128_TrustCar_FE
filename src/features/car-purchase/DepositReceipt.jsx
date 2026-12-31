import { useState } from 'react'
import { Button } from 'antd'
import { FileDoneOutlined, PrinterOutlined } from '@ant-design/icons'
import PrintPortal from '../cpo-certificates/components/PrintPortal'
import { Section } from '../sell-car/SellCarCommon'
import { formatVisit } from '../sell-car/visitTime'
import { receiptFacts } from './policyRules'
import sell from '../sell-car/SellCar.module.css'
import styles from './CarPurchase.module.css'
import '../sell-car/contractPrint.css'
import './purchasePrint.css'

function ReceiptPrint({ request, customerName, onDone }) {
  const { receipt, policy } = request
  return (
    <PrintPortal onDone={onDone}>
      <article className="contract-paper purchase-paper">
        <header>
          <p><strong>{receipt.showroom.name}</strong></p>
          <p>{receipt.showroom.address}</p>
          <p>Điện thoại: {receipt.showroom.phone}</p>
          <h1>BIÊN NHẬN TIỀN CỌC</h1>
        </header>
        <dl>
          {customerName && <div><dt>Khách hàng</dt><dd>{customerName}</dd></div>}
          <div><dt>Số điện thoại</dt><dd>{request.contactPhone}</dd></div>
          {receiptFacts({ receipt, request, formatTime: formatVisit }).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
        {policy?.cases && <section className="contract-clause">
          <h2>Hoàn cọc và mất cọc</h2>
          {policy.cases.map(({ code, situation, result }) => <p key={code}>{situation}: <strong>{result}</strong></p>)}
        </section>}
        <footer>
          <div><strong>KHÁCH HÀNG</strong><span>(Ký, ghi rõ họ tên)</span></div>
          <div><strong>NGƯỜI NHẬN TIỀN</strong><span>(Ký, ghi rõ họ tên)</span></div>
        </footer>
      </article>
    </PrintPortal>
  )
}

/** @ears .sdd/features/car-purchase/SPEC.md#REQ-F21 */
export default function DepositReceipt({ request, customerName }) {
  const [printing, setPrinting] = useState(false)
  if (!request.receipt) return null
  return (
    <Section title="Biên nhận tiền cọc" icon={<FileDoneOutlined />}>
      <dl className={sell.definitionGrid}>
        {receiptFacts({ receipt: request.receipt, request, formatTime: formatVisit }).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
      <div className={styles.actionRow}><Button icon={<PrinterOutlined />} onClick={() => setPrinting(true)}>In biên nhận</Button></div>
      {printing && <ReceiptPrint request={request} customerName={customerName} onDone={() => setPrinting(false)} />}
    </Section>
  )
}
