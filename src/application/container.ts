import { JournalService } from '../domain/services/JournalService'
import { ChatService } from '../domain/services/ChatService'
import { LocalStorageJournalRepository } from '../infrastructure/adapters/LocalStorageJournalRepository'
import { LocalStorageChatRepository } from '../infrastructure/adapters/LocalStorageChatRepository'
import { NanoAdapter } from '../infrastructure/adapters/NanoAdapter'
import type { IJournalRepository } from '../domain/ports/IJournalRepository'
import type { IChatRepository } from '../domain/ports/IChatRepository'
import type { INanoService } from '../domain/ports/INanoService'

export interface AppContainer {
  journalRepo: IJournalRepository
  chatRepo: IChatRepository
  nanoService: INanoService
  journalService: JournalService
  chatService: ChatService
}

let _container: AppContainer | null = null

export function getContainer(): AppContainer {
  if (_container) return _container
  const journalRepo = new LocalStorageJournalRepository()
  const chatRepo = new LocalStorageChatRepository()
  const nanoService = new NanoAdapter()
  const journalService = new JournalService(journalRepo, nanoService)
  const chatService = new ChatService(chatRepo, nanoService)
  _container = { journalRepo, chatRepo, nanoService, journalService, chatService }
  return _container
}

export function setContainer(c: AppContainer): void {
  _container = c
}
