import type { CSSProperties, ReactNode } from 'react'
import { Box, Paper, Tab, Tabs, Typography } from '@mui/material'

interface PageContainerProps {
  children: ReactNode
  className?: string
}

/**
 * Shared outer page frame so Home, Explore, Reports, Settings, ModelGate,
 * ErrorBoundary, and all three apps share one consistent canvas width and rhythm.
 */
export function PageContainer({ children, className }: PageContainerProps) {
  return (
    <Box className={className ? `ui-page ${className}` : 'ui-page'}>
      {children}
    </Box>
  )
}

interface SurfaceCardProps {
  children: ReactNode
  className?: string
  style?: CSSProperties
  as?: 'div' | 'section' | 'main'
  inset?: boolean
  role?: string
  'aria-label'?: string
}

/**
 * The one raised surface card across the entire hub and every app.
 */
export function SurfaceCard({
  children,
  className,
  style,
  as = 'div',
  inset = false,
  role,
  'aria-label': ariaLabel,
}: SurfaceCardProps) {
  const cls = [
    'ui-card',
    inset ? 'ui-card-inset' : '',
    className ?? '',
  ].filter(Boolean).join(' ')
  return (
    <Paper
      component={as}
      variant="outlined"
      elevation={0}
      className={cls}
      style={style}
      role={role}
      aria-label={ariaLabel}
      sx={{
        borderRadius: inset ? '14px' : '20px',
        bgcolor: inset ? 'action.hover' : 'background.paper',
        borderColor: 'divider',
      }}
    >
      {children}
    </Paper>
  )
}

interface PageHeaderProps {
  title: ReactNode
  subtitle?: ReactNode
  kicker?: string
  actions?: ReactNode
  headingAs?: 'h1' | 'h2'
  headingRef?: React.Ref<HTMLHeadingElement>
  headingTabIndex?: number
  className?: string
}

/**
 * Shared page and panel header: serif display heading, optional mono kicker,
 * calm subtitle, and optional right-aligned actions.
 */
export function PageHeader({
  title,
  subtitle,
  kicker,
  actions,
  headingAs = 'h2',
  headingRef,
  headingTabIndex,
  className,
}: PageHeaderProps) {
  return (
    <div className={className ? `ui-pagehead ${className}` : 'ui-pagehead'}>
      <div className="ui-pagehead-main">
        {kicker && <p className="hub-kicker ui-kicker">{kicker}</p>}
        <Typography
          component={headingAs}
          ref={headingRef}
          tabIndex={headingTabIndex}
          className="ui-pagehead-title"
          sx={{
            fontFamily: "var(--serif)",
            fontWeight: 540,
            letterSpacing: '-0.015em',
            lineHeight: 1.16,
          }}
        >
          {title}
        </Typography>
        {subtitle && (
          <Typography color="text.secondary" className="ui-pagehead-sub" sx={{ fontSize: 14.5, lineHeight: 1.55, mt: 0.75 }}>
            {subtitle}
          </Typography>
        )}
      </div>
      {actions && <div className="ui-pagehead-actions">{actions}</div>}
    </div>
  )
}

interface SectionHeaderProps {
  title: ReactNode
  meta?: ReactNode
  actions?: ReactNode
  className?: string
}

/**
 * Shared section sub-header used across Reports, Summary Review, and detail views.
 */
export function SectionHeader({ title, meta, actions, className }: SectionHeaderProps) {
  return (
    <div className={className ? `ui-section-head g-panel-head ${className}` : 'ui-section-head g-panel-head'}>
      <h2>{title}</h2>
      <div className="ui-section-meta">
        {meta && <span>{meta}</span>}
        {actions}
      </div>
    </div>
  )
}

export interface DetailTabItem<T extends string> {
  id: T
  label: string
}

interface DetailTabsProps<T extends string> {
  tabs: Array<DetailTabItem<T>>
  value: T
  onChange: (value: T) => void
  ariaLabel: string
}

/**
 * Shared sub-tabs inside a detail card (e.g. Note / Summary / Action items).
 */
export function DetailTabs<T extends string>({ tabs, value, onChange, ariaLabel }: DetailTabsProps<T>) {
  return (
    <Tabs
      value={value}
      onChange={(_e, next: T) => onChange(next)}
      aria-label={ariaLabel}
      variant="scrollable"
      scrollButtons="auto"
      sx={{
        mb: 2,
        minHeight: 40,
        borderBottom: '1px solid',
        borderColor: 'divider',
        '& .MuiTab-root': { minHeight: 40, py: 0.75, px: 1.5, fontSize: 13.5 },
        '& .MuiTabs-indicator': { height: 2 },
      }}
    >
      {tabs.map((t) => (
        <Tab key={t.id} value={t.id} label={t.label} />
      ))}
    </Tabs>
  )
}
