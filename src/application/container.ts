import { JournalService } from '../domain/services/JournalService'
import { ChatService } from '../domain/services/ChatService'
import { PlannerService } from '../domain/services/PlannerService'
import { LocalStorageJournalRepository } from '../infrastructure/adapters/LocalStorageJournalRepository'
import { LocalStorageChatRepository } from '../infrastructure/adapters/LocalStorageChatRepository'
import { LocalStorageTaskRepository } from '../infrastructure/adapters/LocalStorageTaskRepository'
import { NanoAdapter } from '../infrastructure/adapters/NanoAdapter'
import type { IJournalRepository } from '../domain/ports/IJournalRepository'
import type { IChatRepository } from '../domain/ports/IChatRepository'
import type { ITaskRepository } from '../domain/ports/ITaskRepository'
import type { INanoService } from '../domain/ports/INanoService'

export interface AppContainer {
  journalRepo: IJournalRepository
  chatRepo: IChatRepository
  taskRepo: ITaskRepository
  nanoService: INanoService
  journalService: JournalService
  chatService: ChatService
  plannerService: PlannerService
}

let _container: AppContainer | null = null

export function getContainer(): AppContainer {
  if (_container) return _container
  const journalRepo = new LocalStorageJournalRepository()
  const chatRepo = new LocalStorageChatRepository()
  const taskRepo = new LocalStorageTaskRepository()
  const nanoService = new NanoAdapter()
  const journalService = new JournalService(journalRepo, nanoService)
  const chatService = new ChatService(chatRepo, nanoService)
  const plannerService = new PlannerService(taskRepo, nanoService)
  _container = { journalRepo, chatRepo, taskRepo, nanoService, journalService, chatService, plannerService }
  return _container
}

export function setContainer(c: AppContainer): void {
  _container = c
}
