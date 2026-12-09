import { JournalService } from '../domain/services/JournalService'
import { ChatService } from '../domain/services/ChatService'
import { PlannerService } from '../domain/services/PlannerService'
import { AgentService } from '../domain/services/AgentService'
import { LocalStorageJournalRepository } from '../infrastructure/adapters/LocalStorageJournalRepository'
import { LocalStorageChatRepository } from '../infrastructure/adapters/LocalStorageChatRepository'
import { LocalStorageTaskRepository } from '../infrastructure/adapters/LocalStorageTaskRepository'
import { LocalStorageAgentRepository } from '../infrastructure/adapters/LocalStorageAgentRepository'
import { NanoAdapter } from '../infrastructure/adapters/NanoAdapter'
import type { IJournalRepository } from '../domain/ports/IJournalRepository'
import type { IChatRepository } from '../domain/ports/IChatRepository'
import type { ITaskRepository } from '../domain/ports/ITaskRepository'
import type { IAgentRepository } from '../domain/ports/IAgentRepository'
import type { INanoService } from '../domain/ports/INanoService'
import type { IGamificationRepository } from '../domain/ports/IGamificationRepository'
import { LocalStorageGamificationRepository } from '../infrastructure/adapters/LocalStorageGamificationRepository'

export interface AppContainer {
  journalRepo: IJournalRepository
  chatRepo: IChatRepository
  taskRepo: ITaskRepository
  agentRepo: IAgentRepository
  gamificationRepo: IGamificationRepository
  nanoService: INanoService
  journalService: JournalService
  chatService: ChatService
  plannerService: PlannerService
  agentService: AgentService
}

let _container: AppContainer | null = null

export function getContainer(): AppContainer {
  if (_container) return _container
  const journalRepo = new LocalStorageJournalRepository()
  const chatRepo = new LocalStorageChatRepository()
  const taskRepo = new LocalStorageTaskRepository()
  const agentRepo = new LocalStorageAgentRepository()
  const gamificationRepo = new LocalStorageGamificationRepository()
  const nanoService = new NanoAdapter()
  const journalService = new JournalService(journalRepo, nanoService)
  const chatService = new ChatService(chatRepo, nanoService)
  const plannerService = new PlannerService(taskRepo, nanoService)
  const agentService = new AgentService(agentRepo, nanoService)
  _container = { journalRepo, chatRepo, taskRepo, agentRepo, gamificationRepo, nanoService, journalService, chatService, plannerService, agentService }
  return _container
}

export function setContainer(c: AppContainer): void {
  _container = c
}
