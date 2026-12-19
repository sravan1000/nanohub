// Pure browser/device detection for honest built-in AI guidance and model recommendations.

export type BrowserFamily =
  | 'edge'
  | 'firefox'
  | 'chrome-mobile'
  | 'chrome-desktop'
  | 'safari-mobile'
  | 'safari-desktop'
  | 'other'

export interface BrowserProfile {
  family: BrowserFamily
  label: string
  isMobile: boolean
  /** Model ids in preferred order for this browser/device. */
  recommendedModelIds: string[]
  /** Short calm explanation shown on the Settings → Model screen. */
  note: string
}

export function detectBrowserProfile(uaInput?: string, hasTouchMac = false): BrowserProfile {
  const ua = uaInput ?? (typeof navigator !== 'undefined' ? navigator.userAgent || '' : '')
  const isAndroid = /Android/i.test(ua)
  const isIos = /iPad|iPhone|iPod/i.test(ua) || hasTouchMac
  const isMobile = isAndroid || isIos || /Mobile/i.test(ua)

  if (/EdgA?\/|EdgiOS\//i.test(ua)) {
    if (isMobile) {
      return {
        family: 'edge',
        label: 'edge mobile',
        isMobile: true,
        recommendedModelIds: ['smollm2-360m', 'qwen2.5-0.5b'],
        note: 'edge mobile does not expose built-in phi-4-mini to web pages yet. pick smollm2 mini or qwen mini to run on-device.',
      }
    }
    return {
      family: 'edge',
      label: 'microsoft edge',
      isMobile: false,
      recommendedModelIds: ['edge-phi', 'smollm2-360m'],
      note: 'microsoft edge supports built-in phi-4-mini via the browser prompt api, or run smollm2 mini / qwen locally.',
    }
  }

  if (/Firefox\/|FxiOS\//i.test(ua)) {
    return {
      family: 'firefox',
      label: isMobile ? 'firefox mobile' : 'mozilla firefox',
      isMobile,
      recommendedModelIds: isMobile ? ['smollm2-360m', 'qwen2.5-0.5b'] : ['smollm2-360m', 'qwen2.5-0.5b', 'qwen2.5-1.5b'],
      note: 'firefox keeps its built-in ml engine private to extensions unless enabled. smollm2 mini and qwen run directly in firefox via webgpu/wasm.',
    }
  }

  if (/Chrome\/|CriOS\//i.test(ua) && !/OPR\/|SamsungBrowser\//i.test(ua)) {
    if (isMobile) {
      return {
        family: 'chrome-mobile',
        label: 'chrome mobile',
        isMobile: true,
        recommendedModelIds: ['smollm2-360m', 'qwen2.5-0.5b'],
        note: 'gemini nano is not available on mobile chrome yet. use smollm2 mini (fastest on phones) or qwen mini — both download once and run right on your phone.',
      }
    }
    return {
      family: 'chrome-desktop',
      label: 'chrome desktop',
      isMobile: false,
      recommendedModelIds: ['gemini-nano', 'qwen2.5-1.5b'],
      note: 'chrome desktop supports built-in gemini nano when enabled, or run smollm2 mini / qwen with zero browser flags.',
    }
  }

  if (/Safari\//i.test(ua) && !/Chrome\/|CriOS\/|Android/i.test(ua)) {
    return {
      family: isMobile ? 'safari-mobile' : 'safari-desktop',
      label: isMobile ? 'safari mobile' : 'safari',
      isMobile,
      recommendedModelIds: isMobile ? ['smollm2-360m', 'offline-basics'] : ['smollm2-360m', 'qwen2.5-0.5b'],
      note: isMobile
        ? 'safari on phone runs best with offline basics or smollm2 mini (keep the tab open during its one-time download).'
        : 'safari can run smollm2 mini or qwen right on this device, or use offline basics with no download.',
    }
  }

  return {
    family: 'other',
    label: isMobile ? 'mobile browser' : 'this browser',
    isMobile,
    recommendedModelIds: isMobile ? ['smollm2-360m', 'qwen2.5-0.5b'] : ['smollm2-360m', 'qwen2.5-1.5b'],
    note: 'pick smollm2 mini for a light on-device download that works across browsers and phones, or offline basics for instant matching.',
  }
}
