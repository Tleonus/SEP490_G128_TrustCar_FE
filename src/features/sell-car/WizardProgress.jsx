import { CheckOutlined } from '@ant-design/icons'
import { STEPS } from './wizardSteps'
import styles from './SellWizard.module.css'

/**
 * Thanh bước: số bước, tên bước và các bước đã qua bấm lại được.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F105
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F107
 */
export default function WizardProgress({ step, reached, disabled, onSelect }) {
  return (
    <nav className={styles.progress} aria-label="Các bước gửi hồ sơ">
      <p className={styles.position} aria-live="polite"><strong>Bước {step + 1}/{STEPS.length}</strong> {STEPS[step].label}</p>
      <ol>
        {STEPS.map(({ id, label }, index) => {
          const done = index < reached && index !== step
          return (
            <li key={id} data-done={index < step || done}>
              <button type="button" aria-current={index === step ? 'step' : undefined} aria-label={`Bước ${index + 1}: ${label}`}
                disabled={disabled || index > reached} onClick={() => index !== step && onSelect(index)}>
                <span className={styles.dot} aria-hidden="true">{done ? <CheckOutlined /> : index + 1}</span>
                <span className={styles.name}>{label}</span>
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
