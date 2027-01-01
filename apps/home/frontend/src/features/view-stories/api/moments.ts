import type { Moment } from '@/entities/moment'
import { loadOwnerIssues } from '@/shared/api'

export async function listMoments(): Promise<Moment[]> {
  return (await loadOwnerIssues()).moments
}
