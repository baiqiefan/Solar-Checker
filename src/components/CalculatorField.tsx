import { CircleHelp } from 'lucide-react'
import type { ReactNode } from 'react'

interface FieldProps {
  name: string
  label: string
  help: string
  optional?: boolean
  error?: string
  children: ReactNode
}

export function CalculatorField({ name, label, help, optional, error, children }: FieldProps) {
  return (
    <div className="calc-field">
      <div className="calc-label-row">
        <label htmlFor={name}>
          {label}{optional && <span className="calc-optional"> (optional)</span>}
        </label>
        <details
          className="calc-help"
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') event.currentTarget.open = false
          }}
        >
          <summary aria-label={`Help for ${label}`}><CircleHelp size={16} aria-hidden="true" /></summary>
          <span role="tooltip">{help}</span>
        </details>
      </div>
      {children}
      {error && <p id={`${name}-error`} className="calc-error">{error}</p>}
    </div>
  )
}

interface AmountFieldProps extends Omit<FieldProps, 'children'> {
  value: string
  unit: string
  onChange: (value: string) => void
}

export function AmountField({ value, unit, onChange, ...field }: AmountFieldProps) {
  return (
    <CalculatorField {...field}>
      <div className="calc-amount" data-invalid={Boolean(field.error)}>
        <input
          id={field.name}
          name={field.name}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={value}
          required={!field.optional}
          aria-invalid={Boolean(field.error)}
          aria-describedby={[field.name + '-unit', field.error && field.name + '-error'].filter(Boolean).join(' ')}
          onChange={(event) => onChange(event.target.value)}
        />
        <span id={field.name + '-unit'} className="calc-unit">{unit}</span>
      </div>
    </CalculatorField>
  )
}
