// A real .pptx writer in pure TS: a stored (uncompressed) zip of the
// OOXML parts PowerPoint / Keynote / LibreOffice expect, built from the
// export script's slides. No library, no network — the same scenes that
// play as a video become presentable slides, with optional speaker
// notes carried from each scene's source note. Deterministic bytes
// (fixed zip timestamps) so the same script builds the same file.

import type { VideoScene, VideoStyle } from './VideoProject'

export const PPTX_MIME =
  'application/vnd.openxmlformats-officedocument.presentationml.presentation'

export interface PptxSlide {
  title: string
  body: string
  bullets: string[]
  sourceTitle?: string
}

interface PptTheme {
  bg: string
  ink: string
  accent: string
}

const THEMES: Record<VideoStyle, PptTheme> = {
  calm: { bg: 'F7F3EC', ink: '1C1B17', accent: 'E4572E' },
  bold: { bg: '1C1B17', ink: 'F0EEE6', accent: 'FF6B3D' },
  clean: { bg: 'FFFFFF', ink: '1C1B17', accent: '1C1B17' },
}

function esc(text: string): string {
  return text
    // XML 1.0 forbids most C0 control characters outright; emitting one
    // raw makes the whole deck unreadable ("repair" prompt), so strip
    // them (tab/LF/CR stay — they are legal XML whitespace).
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c >>> 0
  }
  return table
})()

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff
  for (let i = 0; i < data.length; i++) {
    crc = CRC_TABLE[(crc ^ data[i]!) & 0xff]! ^ (crc >>> 8)
  }
  return (crc ^ 0xffffffff) >>> 0
}

// Fixed DOS date-time (2026-01-01 00:00:00) — deterministic archives.
const DOS_TIME = 0
const DOS_DATE = ((2026 - 1980) << 9) | (1 << 5) | 1

interface ZipEntry {
  name: string
  data: Uint8Array
}

/** Stored-method zip: local headers + central directory + EOCD. */
function zipStore(entries: ZipEntry[]): Uint8Array {
  const encoder = new TextEncoder()
  const chunks: Uint8Array[] = []
  const central: Uint8Array[] = []
  let offset = 0
  const push = (bytes: Uint8Array) => {
    chunks.push(bytes)
    offset += bytes.length
  }
  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name)
    const crc = crc32(entry.data)
    const localOffset = offset
    const local = new DataView(new ArrayBuffer(30))
    local.setUint32(0, 0x04034b50, true)
    local.setUint16(4, 20, true)
    local.setUint16(6, 0x0800, true) // UTF-8 filename flag
    local.setUint16(8, 0, true) // stored
    local.setUint16(10, DOS_TIME, true)
    local.setUint16(12, DOS_DATE, true)
    local.setUint32(14, crc, true)
    local.setUint32(18, entry.data.length, true)
    local.setUint32(22, entry.data.length, true)
    local.setUint16(26, nameBytes.length, true)
    local.setUint16(28, 0, true)
    push(new Uint8Array(local.buffer))
    push(nameBytes)
    push(entry.data)
    const cd = new DataView(new ArrayBuffer(46))
    cd.setUint32(0, 0x02014b50, true)
    cd.setUint16(4, 20, true)
    cd.setUint16(6, 20, true)
    cd.setUint16(8, 0x0800, true)
    cd.setUint16(10, 0, true)
    cd.setUint16(12, DOS_TIME, true)
    cd.setUint16(14, DOS_DATE, true)
    cd.setUint32(16, crc, true)
    cd.setUint32(20, entry.data.length, true)
    cd.setUint32(24, entry.data.length, true)
    cd.setUint16(28, nameBytes.length, true)
    cd.setUint32(42, localOffset, true)
    central.push(new Uint8Array(cd.buffer), nameBytes)
  }
  const centralStart = offset
  let centralSize = 0
  for (const part of central) {
    chunks.push(part)
    centralSize += part.length
  }
  const eocd = new DataView(new ArrayBuffer(22))
  eocd.setUint32(0, 0x06054b50, true)
  eocd.setUint16(8, entries.length, true)
  eocd.setUint16(10, entries.length, true)
  eocd.setUint32(12, centralSize, true)
  eocd.setUint32(16, centralStart, true)
  chunks.push(new Uint8Array(eocd.buffer))
  const total = chunks.reduce((sum, c) => sum + c.length, 0)
  const out = new Uint8Array(total)
  let at = 0
  for (const chunk of chunks) {
    out.set(chunk, at)
    at += chunk.length
  }
  return out
}

const XML_HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n'
const NS_A = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"'
const NS_R = 'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"'
const NS_P = 'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"'
const REL_NS = 'xmlns="http://schemas.openxmlformats.org/package/2006/relationships"'
const CT_NS = 'xmlns="http://schemas.openxmlformats.org/package/2006/content-types"'
const OFFICE_REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'

function themeXml(theme: PptTheme): string {
  const scheme = (tag: string, val: string) => `<a:${tag}><a:srgbClr val="${val}"/></a:${tag}>`
  return (
    XML_HEAD +
    `<a:theme ${NS_A} name="Nano Export"><a:themeElements>` +
    `<a:clrScheme name="Nano">` +
    scheme('dk1', theme.ink) + scheme('lt1', 'FFFFFF') + scheme('dk2', '444444') + scheme('lt2', 'EEEEEE') +
    scheme('accent1', theme.accent) + scheme('accent2', theme.ink) + scheme('accent3', '808080') +
    scheme('accent4', 'BFBFBF') + scheme('accent5', '333333') + scheme('accent6', '999999') +
    scheme('hlink', theme.accent) + scheme('folHlink', '808080') +
    `</a:clrScheme>` +
    `<a:fontScheme name="Calico"><a:majorFont><a:latin typeface="Calibri"/></a:majorFont><a:minorFont><a:latin typeface="Calibri"/></a:minorFont></a:fontScheme>` +
    `<a:fmtScheme name="Nano">` +
    `<a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst>` +
    `<a:lnStyleLst><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst>` +
    `<a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst>` +
    `<a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst>` +
    `</a:fmtScheme></a:themeElements>` +
    `<a:objectDefaults><a:spDef><a:xfrm><a:off x="0" y="0"/><a:ext cx="914400" cy="914400"/></a:xfrm></a:spDef></a:objectDefaults>` +
    `<a:extraClrSchemeLst/></a:theme>`
  )
}

function slideMasterXml(theme: PptTheme): string {
  return (
    XML_HEAD +
    `<p:sldMaster ${NS_A} ${NS_R} ${NS_P}><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="${theme.bg}"/></a:solidFill></p:bgPr></p:bg><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr></p:spTree></p:cSld>` +
    `<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>` +
    `<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>` +
    `<p:txStyles><p:titleStyle><a:lvl1pPr algn="l"><a:defRPr sz="4400" b="1"><a:solidFill><a:srgbClr val="${theme.ink}"/></a:solidFill><a:latin typeface="Calibri"/></a:defRPr></a:lvl1pPr></p:titleStyle>` +
    `<p:bodyStyle><a:lvl1pPr algn="l"><a:defRPr sz="2400"><a:solidFill><a:srgbClr val="${theme.ink}"/></a:solidFill><a:latin typeface="Calibri"/></a:defRPr></a:lvl1pPr></p:bodyStyle>` +
    `<p:otherStyle><a:lvl1pPr algn="l"><a:defRPr sz="1800"><a:latin typeface="Calibri"/></a:defRPr></a:lvl1pPr></p:otherStyle></p:txStyles></p:sldMaster>`
  )
}

function notesMasterXml(theme: PptTheme): string {
  return (
    XML_HEAD +
    `<p:notesMaster ${NS_A} ${NS_R} ${NS_P}><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="${theme.bg}"/></a:solidFill></p:bgPr></p:bg><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr></p:spTree></p:cSld>` +
    `<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>` +
    `<p:hf sldNum="1" hdr="0" ftr="0" dt="0"/>` +
    `<p:txStyles><p:bodyStyle><a:lvl1pPr algn="l"><a:defRPr sz="1400"><a:solidFill><a:srgbClr val="${theme.ink}"/></a:solidFill><a:latin typeface="Calibri"/></a:defRPr></a:lvl1pPr></p:bodyStyle></p:txStyles></p:notesMaster>`
  )
}

function slideLayoutXml(): string {
  const placeholder = (id: number, name: string, phType: string, idx: number, x: number, y: number, cx: number, cy: number) =>
    `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${name}"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="${phType}"${idx > 0 ? ` idx="${idx}"` : ''}/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:endParaRPr lang="en-US"/></a:p></p:txBody></p:sp>`
  return (
    XML_HEAD +
    `<p:sldLayout ${NS_A} ${NS_R} ${NS_P} type="obj" preserve="1"><p:cSld name="Title and Content"><p:spTree>` +
    `<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>` +
    `<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>` +
    placeholder(2, 'Title 1', 'title', 0, 457200, 274638, 11277600, 1515871) +
    placeholder(3, 'Content Placeholder 2', 'body', 1, 457200, 2011680, 11277600, 4525962) +
    `</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`
  )
}

function run(text: string, sz: number, bold: boolean, color: string): string {
  return `<a:r><a:rPr lang="en-US" sz="${sz}"${bold ? ' b="1"' : ''}><a:solidFill><a:srgbClr val="${color}"/></a:solidFill><a:latin typeface="Calibri"/></a:rPr><a:t>${esc(text)}</a:t></a:r>`
}

function slideXml(slide: PptxSlide, theme: PptTheme): string {
  const lines = [
    slide.body ? { text: slide.body, bullet: false } : null,
    ...slide.bullets.map((b) => ({ text: b, bullet: true })),
  ].filter((l): l is { text: string; bullet: boolean } => Boolean(l?.text.trim()))
  const paras = lines
    .map((line) =>
      line.bullet
        ? `<a:p><a:pPr lvl="0" marL="285750" indent="-285750"><a:buChar char="•"/></a:pPr>${run(line.text, 2000, false, theme.ink)}</a:p>`
        : `<a:p><a:pPr lvl="0"/>${run(line.text, 2000, false, theme.ink)}</a:p>`,
    )
    .join('')
  return (
    XML_HEAD +
    `<p:sld ${NS_A} ${NS_R} ${NS_P}><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="${theme.bg}"/></a:solidFill></p:bgPr></p:bg><p:spTree>` +
    `<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>` +
    `<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>` +
    `<p:sp><p:nvSpPr><p:cNvPr id="4" name="Accent bar"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="12192000" cy="68580"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="${theme.accent}"/></a:solidFill><a:ln><a:noFill/></a:ln></p:spPr></p:sp>` +
    `<p:sp><p:nvSpPr><p:cNvPr id="2" name="Title 1"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="457200" y="274638"/><a:ext cx="11277600" cy="1515871"/></a:xfrm></p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:pPr algn="l"/>${run(slide.title, 3200, true, theme.ink)}</a:p></p:txBody></p:sp>` +
    `<p:sp><p:nvSpPr><p:cNvPr id="3" name="Content Placeholder 2"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="457200" y="2011680"/><a:ext cx="11277600" cy="4525962"/></a:xfrm></p:spPr><p:txBody><a:bodyPr wrap="square"/><a:lstStyle/>${paras || '<a:p><a:endParaRPr lang="en-US"/></a:p>'}</p:txBody></p:sp>` +
    `</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`
  )
}

function notesSlideXml(text: string, theme: PptTheme): string {
  return (
    XML_HEAD +
    `<p:notes ${NS_A} ${NS_R} ${NS_P}><p:cSld><p:spTree>` +
    `<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>` +
    `<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>` +
    `<p:sp><p:nvSpPr><p:cNvPr id="2" name="Slide Image Placeholder 1"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="sldImg"/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="685800" y="685800"/><a:ext cx="8229600" cy="6858000"/></a:xfrm></p:spPr></p:sp>` +
    `<p:sp><p:nvSpPr><p:cNvPr id="3" name="Notes Placeholder 2"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="685800" y="8229600"/><a:ext cx="8229600" cy="3657600"/></a:xfrm></p:spPr><p:txBody><a:bodyPr wrap="square"/><a:lstStyle/><a:p><a:pPr algn="l"/>${run(text, 1400, false, theme.ink)}</a:p></p:txBody></p:sp>` +
    `</p:spTree></p:cSld></p:notes>`
  )
}

function relsXml(rels: Array<{ id: string; type: string; target: string }>): string {
  return (
    XML_HEAD +
    `<Relationships ${REL_NS}>` +
    rels.map((r) => `<Relationship Id="${r.id}" Type="${OFFICE_REL}/${r.type}" Target="${r.target}"/>`).join('') +
    `</Relationships>`
  )
}

/** Slides from the approved script scenes (one slide per scene). */
export function pptxSlidesFromScenes(
  scenes: Array<Pick<VideoScene, 'title' | 'body' | 'bullets' | 'sourceTitle'>>,
): PptxSlide[] {
  return scenes.map((s) => ({
    title: s.title || 'Untitled slide',
    body: s.body ?? '',
    bullets: [...s.bullets],
    sourceTitle: s.sourceTitle,
  }))
}

/**
 * Build a complete .pptx (16:9) from slides. Speaker notes are carried
 * when asked: each slide gets a notes page quoting its source note.
 */
export function buildPptxBytes(
  slides: PptxSlide[],
  opts: { title?: string; style?: VideoStyle; speakerNotes?: boolean } = {},
): Uint8Array {
  const theme = THEMES[opts.style ?? 'calm']
  const list = slides.length > 0 ? slides : [{ title: opts.title || 'Nano Export', body: '', bullets: [] }]
  const title = opts.title || list[0]!.title
  const withNotes = Boolean(opts.speakerNotes)
  const encoder = new TextEncoder()
  const part = (name: string, xml: string): ZipEntry => ({ name, data: encoder.encode(xml) })

  const slideOverrides = list
    .map((_, i) => `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`)
    .join('')
  const notesOverrides = withNotes
    ? list
        .map((_, i) => `<Override PartName="/ppt/notesSlides/notesSlide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.notesSlide+xml"/>`)
        .join('')
    : ''
  const contentTypes =
    XML_HEAD +
    `<Types ${CT_NS}><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>` +
    `<Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>` +
    `<Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>` +
    `<Override PartName="/ppt/notesMasters/notesMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.notesMaster+xml"/>` +
    `<Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>` +
    `<Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>` +
    `<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>` +
    `<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>` +
    slideOverrides + notesOverrides +
    `</Types>`

  const rootRels = relsXml([
    { id: 'rId1', type: 'officeDocument', target: 'ppt/presentation.xml' },
    { id: 'rId2', type: 'metadata/core-properties', target: 'docProps/core.xml' },
    { id: 'rId3', type: 'extended-properties', target: 'docProps/app.xml' },
  ])

  const core =
    XML_HEAD +
    `<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">` +
    `<dc:title>${esc(title)}</dc:title><dc:creator>Nano Export</dc:creator>` +
    `<dcterms:created xsi:type="dcterms:W3CDTF">2026-01-01T00:00:00Z</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">2026-01-01T00:00:00Z</dcterms:modified></cp:coreProperties>`

  const app =
    XML_HEAD +
    `<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Nano Export</Application><Slides>${list.length}</Slides><AppVersion>16.0000</AppVersion></Properties>`

  const presentation =
    XML_HEAD +
    `<p:presentation ${NS_A} ${NS_R} ${NS_P}>` +
    `<p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId${list.length + 1}"/></p:sldMasterIdLst>` +
    `<p:notesMasterIdLst><p:notesMasterId r:id="rId${list.length + 2}"/></p:notesMasterIdLst>` +
    `<p:sldIdLst>${list.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 1}"/>`).join('')}</p:sldIdLst>` +
    `<p:sldSz cx="12192000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`

  const presentationRels = relsXml([
    ...list.map((_, i) => ({ id: `rId${i + 1}`, type: 'slide', target: `slides/slide${i + 1}.xml` })),
    { id: `rId${list.length + 1}`, type: 'slideMaster', target: 'slideMasters/slideMaster1.xml' },
    { id: `rId${list.length + 2}`, type: 'notesMaster', target: 'notesMasters/notesMaster1.xml' },
  ])

  const entries: ZipEntry[] = [
    part('[Content_Types].xml', contentTypes),
    part('_rels/.rels', rootRels),
    part('docProps/core.xml', core),
    part('docProps/app.xml', app),
    part('ppt/presentation.xml', presentation),
    part('ppt/_rels/presentation.xml.rels', presentationRels),
    part('ppt/theme/theme1.xml', themeXml(theme)),
    part('ppt/slideMasters/slideMaster1.xml', slideMasterXml(theme)),
    part('ppt/slideMasters/_rels/slideMaster1.xml.rels', relsXml([
      { id: 'rId1', type: 'slideLayout', target: '../slideLayouts/slideLayout1.xml' },
      { id: 'rId2', type: 'theme', target: '../theme/theme1.xml' },
    ])),
    part('ppt/notesMasters/notesMaster1.xml', notesMasterXml(theme)),
    part('ppt/notesMasters/_rels/notesMaster1.xml.rels', relsXml([
      { id: 'rId1', type: 'theme', target: '../theme/theme1.xml' },
    ])),
    part('ppt/slideLayouts/slideLayout1.xml', slideLayoutXml()),
    part('ppt/slideLayouts/_rels/slideLayout1.xml.rels', relsXml([
      { id: 'rId1', type: 'slideMaster', target: '../slideMasters/slideMaster1.xml' },
    ])),
  ]
  list.forEach((slide, i) => {
    entries.push(part(`ppt/slides/slide${i + 1}.xml`, slideXml(slide, theme)))
    entries.push(part(`ppt/slides/_rels/slide${i + 1}.xml.rels`, relsXml([
      { id: 'rId1', type: 'slideLayout', target: '../slideLayouts/slideLayout1.xml' },
    ])))
    if (withNotes) {
      const noteText = slide.sourceTitle ? `From your note “${slide.sourceTitle}”.` : 'From your notebook.'
      entries.push(part(`ppt/notesSlides/notesSlide${i + 1}.xml`, notesSlideXml(noteText, theme)))
      entries.push(part(`ppt/notesSlides/_rels/notesSlide${i + 1}.xml.rels`, relsXml([
        { id: 'rId1', type: 'slide', target: `../slides/slide${i + 1}.xml` },
        { id: 'rId2', type: 'notesMaster', target: '../notesMasters/notesMaster1.xml' },
      ])))
    }
  })
  return zipStore(entries)
}

