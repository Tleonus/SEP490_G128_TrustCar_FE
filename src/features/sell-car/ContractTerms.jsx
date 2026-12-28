import { TERM_FIELDS, termText } from './contractRules'
import styles from './Contract.module.css'

/** Điều khoản dạng chỉ đọc. `names` chọn và sắp xếp các mục cần hiện. */
export default function ContractTerms({ terms, names }) {
  const fields = names ? names.map((name) => TERM_FIELDS.find((field) => field.name === name)) : TERM_FIELDS
  return (
    <dl className={styles.terms}>
      {fields.map(({ name, label }) => (
        <div key={name} className={name === 'extraTerms' ? styles.wide : undefined}><dt>{label}</dt><dd>{termText(name, terms[name])}</dd></div>
      ))}
    </dl>
  )
}
