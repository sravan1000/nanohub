import { JournalService } from '../domain/services/JournalService'
import { ChatService } from '../domain/services/ChatService'
import { SummaryService } from '../domain/services/SummaryService'
import { LocalStorageJournalRepository } from '../infrastructure/adapters/LocalStorageJournalRepository'
import { LocalStorageChatRepository } from '../infrastructure/adapters/LocalStorageChatRepository'
import { LocalStorageSummaryDraftRepository } from '../infrastructure/adapters/LocalStorageSummaryDraftRepository'
import { NanoAdapter } from '../infrastructure/adapters/NanoAdapter'
import type { IJournalRepository } from '../domain/ports/IJournalRepository'
import type { IChatRepository } from '../domain/ports/IChatRepository'
import type { INanoService } from '../domain/ports/INanoService'
import type { ISummaryDraftRepository } from '../domain/ports/ISummaryDraftRepository'

export interface AppContainer {
  journalRepo: IJournalRepository
  chatRepo: IChatRepository
  nanoService: INanoService
  journalService: JournalService
  chatService: ChatService
  summaryService: SummaryService
  summaryDraftRepo: ISummaryDraftRepository
}

let _container: AppContainer | null = null

export function getContainer(): AppContainer {
  if (_container) return _container
  const journalRepo = new LocalStorageJournalRepository()
  const chatRepo = new LocalStorageChatRepository()
  const nanoService = new NanoAdapter()
  const journalService = new JournalService(journalRepo, nanoService)
  const chatService = new ChatService(chatRepo, nanoService)
  const summaryService = new SummaryService(nanoService)
  const summaryDraftRepo = new LocalStorageSummaryDraftRepository()
  _container = { journalRepo, chatRepo, nanoService, journalService, chatService, summaryService, summaryDraftRepo }
  return _container
}

export function setContainer(c: AppContainer): void {
  _container = c
}
