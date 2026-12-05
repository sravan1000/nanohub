import { JournalService } from '../domain/services/JournalService'
import { LocalStorageJournalRepository } from '../infrastructure/adapters/LocalStorageJournalRepository'
import { NanoAdapter } from '../infrastructure/adapters/NanoAdapter'
import type { IJournalRepository } from '../domain/ports/IJournalRepository'
import type { INanoService } from '../domain/ports/INanoService'

export interface AppContainer {
  journalRepo: IJournalRepository
  nanoService: INanoService
  journalService: JournalService
}

let _container: AppContainer | null = null

export function getContainer(): AppContainer {
  if (_container) return _container
  const journalRepo = new LocalStorageJournalRepository()
  const nanoService = new NanoAdapter()
  const journalService = new JournalService(journalRepo, nanoService)
  _container = { journalRepo, nanoService, journalService }
  return _container
}

// For tests / HMR
export function setContainer(c: AppContainer): void {
  _container = c
}
