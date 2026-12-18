import type { ReactNode } from 'react'
import { Button, ButtonBase } from '@mui/material'
import { Check } from 'lucide-react'

export interface OptionItem<T extends string> {
  id: T
  label: string
  desc?: string
  leading?: ReactNode
}

interface OptionSelectorProps<T extends string> {
  options: Array<OptionItem<T>>
  value: T
  onChange: (value: T) => void
  ariaLabel?: string
  ariaLabelledBy?: string
  layout?: 'list' | 'pills'
  className?: string
}

/**
 * Shared single-select option group used for Settings theme/nav preferences
 * and Summary recording templates.
 */
export default function OptionSelector<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  ariaLabelledBy,
  layout = 'list',
  className,
}: OptionSelectorProps<T>) {
  if (layout === 'pills') {
    return (
      <div
        className={className ? `ui-option-pills ${className}` : 'ui-option-pills'}
        role="group"
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
      >
        {options.map((opt) => {
          const selected = opt.id === value
          return (
            <Button
              key={opt.id}
              type="button"
              size="small"
              variant={selected ? 'contained' : 'outlined'}
              className={selected ? 'bo-chip is-selected' : 'bo-chip'}
              aria-pressed={selected}
              onClick={() => onChange(opt.id)}
              startIcon={opt.leading}
              sx={{ borderRadius: '999px', minHeight: 36, px: 1.75 }}
            >
              {opt.label}
            </Button>
          )
        })}
      </div>
    )
  }

  return (
    <div
      className={className ? `theme-options ${className}` : 'theme-options'}
      role="radiogroup"
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
    >
      {options.map((opt) => {
        const selected = opt.id === value
        return (
          <ButtonBase
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={selected}
            className={selected ? 'theme-option is-selected' : 'theme-option'}
            onClick={() => onChange(opt.id)}
            sx={{ justifyContent: 'flex-start', textAlign: 'left', borderRadius: '14px' }}
          >
            {opt.leading}
            <span className="theme-option-text">
              <strong>{opt.label}</strong>
              {opt.desc && <span>{opt.desc}</span>}
            </span>
            {selected && <Check size={17} className="theme-check" aria-hidden="true" />}
          </ButtonBase>
        )
      })}
    </div>
  )
}
