import { JournalService } from '../domain/services/JournalService'
import { ChatService } from '../domain/services/ChatService'
import { SummaryService } from '../domain/services/SummaryService'
import { LocalStorageJournalRepository } from '../infrastructure/adapters/LocalStorageJournalRepository'
import { LocalStorageChatRepository } from '../infrastructure/adapters/LocalStorageChatRepository'
import { LocalStorageSummaryDraftRepository } from '../infrastructure/adapters/LocalStorageSummaryDraftRepository'
import { LocalStorageSummaryRecordingRepository } from '../infrastructure/adapters/LocalStorageSummaryRecordingRepository'
import { LocalStorageSummarySettings } from '../infrastructure/adapters/LocalStorageSummarySettings'
import { LocalStorageTabRail } from '../infrastructure/adapters/LocalStorageTabRail'
import { NanoAdapter } from '../infrastructure/adapters/NanoAdapter'
import { LocalStorageChatPrefs } from '../infrastructure/adapters/LocalStorageChatPrefs'
import { LocalStorageTheme } from '../infrastructure/adapters/LocalStorageTheme'
import { LocalStorageNav } from '../infrastructure/adapters/LocalStorageNav'
import { LocalStorageUiState } from '../infrastructure/adapters/LocalStorageUiState'
import { LocalStorageModelPrefs } from '../infrastructure/adapters/LocalStorageModelPrefs'
import { ModelService } from '../domain/services/ModelService'
import { BrowserClipboard } from '../infrastructure/adapters/BrowserClipboard'
import { BrowserSpeech } from '../infrastructure/adapters/BrowserSpeech'
import { BrowserChatShare } from '../infrastructure/adapters/BrowserChatShare'
import { LinkHealthAdapter } from '../infrastructure/adapters/LinkHealthAdapter'
import { SpeechRecognizer } from '../infrastructure/adapters/SpeechRecognizer'
import { LocalStorageChatQueue } from '../infrastructure/adapters/LocalStorageChatQueue'
import type { IJournalRepository } from '../domain/ports/IJournalRepository'
import type { IChatRepository } from '../domain/ports/IChatRepository'
import type { INanoService } from '../domain/ports/INanoService'
import type { ISummaryDraftRepository } from '../domain/ports/ISummaryDraftRepository'
import type { ISummaryRecordingRepository } from '../domain/ports/ISummaryRecordingRepository'
import type { ISummarySettingsRepository } from '../domain/ports/ISummarySettingsRepository'
import type { ITabRailPreferences } from '../domain/ports/ITabRailPreferences'
import type { ISpeechRecognizer } from '../domain/ports/ISpeechRecognizer'
import type { IChatPrefs } from '../domain/ports/IChatPrefs'
import type { IChatQueue } from '../domain/ports/IChatQueue'
import type { IClipboard } from '../domain/ports/IClipboard'
import type { ISpeechInput } from '../domain/ports/ISpeechInput'
import type { IChatShare } from '../domain/ports/IChatShare'
import type { ILinkHealth } from '../domain/ports/ILinkHealth'
import type { IThemePreferences } from '../domain/ports/IThemePreferences'
import type { IUiStatePreferences } from '../domain/ports/IUiStatePreferences'
import type { INavPreferences } from '../domain/ports/INavPreferences'
import type { IModelPreferences } from '../domain/ports/IModelPreferences'

export interface AppContainer {
  journalRepo: IJournalRepository
  chatRepo: IChatRepository
  nanoService: INanoService
  journalService: JournalService
  chatService: ChatService
  summaryService: SummaryService
  summaryDraftRepo: ISummaryDraftRepository
  summaryRecordingRepo: ISummaryRecordingRepository
  summarySettingsRepo: ISummarySettingsRepository
  tabRailPrefs: ITabRailPreferences
  speechRecognizer: ISpeechRecognizer
  chatQueue: IChatQueue
  // ENG-029 — chat browser services behind ports.
  chatPrefs: IChatPrefs
  clipboard: IClipboard
  speechInput: ISpeechInput
  chatShare: IChatShare
  // FEAT-031 — notebook link health behind a port.
  linkHealth: ILinkHealth
  themePrefs: IThemePreferences
  navPrefs: INavPreferences
  uiStatePrefs: IUiStatePreferences
  modelPrefs: IModelPreferences
  modelService: ModelService
}

let _container: AppContainer | null = null

export function getContainer(): AppContainer {
  if (_container) return _container
  const journalRepo = new LocalStorageJournalRepository()
  const chatRepo = new LocalStorageChatRepository()
  const modelPrefs = new LocalStorageModelPrefs()
  const nanoService = new NanoAdapter(modelPrefs)
  const journalService = new JournalService(journalRepo, nanoService)
  const chatService = new ChatService(chatRepo, nanoService)
  const summaryDraftRepo = new LocalStorageSummaryDraftRepository()
  const summaryRecordingRepo = new LocalStorageSummaryRecordingRepository()
  const summaryService = new SummaryService(nanoService, summaryRecordingRepo)
  const summarySettingsRepo = new LocalStorageSummarySettings()
  const tabRailPrefs = new LocalStorageTabRail()
  const speechRecognizer = new SpeechRecognizer()
  const chatQueue = new LocalStorageChatQueue()
  const chatPrefs = new LocalStorageChatPrefs()
  const clipboard = new BrowserClipboard()
  const speechInput = new BrowserSpeech()
  const chatShare = new BrowserChatShare()
  const linkHealth = new LinkHealthAdapter()
  const themePrefs = new LocalStorageTheme()
  const navPrefs = new LocalStorageNav()
  const uiStatePrefs = new LocalStorageUiState()
  const modelService = new ModelService(nanoService, modelPrefs)
  _container = { journalRepo, chatRepo, nanoService, journalService, chatService, summaryService, summaryDraftRepo, summaryRecordingRepo, summarySettingsRepo, tabRailPrefs, speechRecognizer, chatQueue, chatPrefs, clipboard, speechInput, chatShare, linkHealth, themePrefs, navPrefs, uiStatePrefs, modelPrefs, modelService }
  return _container
}

export function setContainer(c: AppContainer): void {
  _container = c
}
