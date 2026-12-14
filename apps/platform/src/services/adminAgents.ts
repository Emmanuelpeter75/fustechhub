// apps/platform/src/services/adminAgents.ts (NEW)
import { db } from '@fustechhub/shared';

export interface AdminAgent {
  id: string;
  name: string;
  agency_name: string | null;
  email: string | null;
  phone: string | null;
  status: 'active' | 'suspended';
  listing_count: number;
  published_count: number;
  created_at: string;
  suspended_at: string | null;
}

export async function fetchAgents(search: string): Promise<AdminAgent[]> {
  const { data, error } = await db.rpc('admin_list_agents', { p_search: search || null, p_limit: 100, p_offset: 0 });
  if (error) throw new Error('We could not load agents. Please try again.');
  return (data ?? []) as AdminAgent[];
}

export async function setAgentStatus(agentId: string, status: 'active' | 'suspended'): Promise<void> {
  const { error } = await db.rpc('admin_set_agent_status', { p_agent_id: agentId, p_status: status });
  if (error) throw new Error('The agent could not be updated. Please try again.');
}
