import { apiGet } from './client';

/** One quest joined with this account's progress (see server quest registry). */
export interface QuestProgress {
  id: string;
  title: string;
  description: string;
  target: number;
  progress: number;
  completed: boolean;
  rewardCardFullName: string;
}

export function getQuestProgress(): Promise<QuestProgress[]> {
  return apiGet<{ ok: boolean; quests: QuestProgress[] }>('/v1/quests/progress')
    .then((res) => res.quests ?? []);
}
