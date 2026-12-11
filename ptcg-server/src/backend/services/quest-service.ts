import { EntityManager } from 'typeorm';
import { CardManager } from '../../game/cards/card-manager';
import { QuestEvent } from '../../game/quests/quest-events';
import { QUESTS, countQuestMatches } from '../../game/quests/quest-registry';
import { UserQuestProgress, UserUnlockedItem } from '../../storage';

/** `UserUnlockedItem.itemType` used for quest card rewards. */
export const QUEST_CARD_ITEM_TYPE = 'card';

export interface QuestProgressView {
  id: string;
  title: string;
  description: string;
  target: number;
  progress: number;
  completed: boolean;
  rewardCardFullName: string;
}

export interface QuestAward {
  questId: string;
  progress: number;
  target: number;
  completed: boolean;
}

/** Every quest reward card the account owns. */
export async function getUnlockedQuestCards(userId: number): Promise<Set<string>> {
  const rows = await UserUnlockedItem.find({
    where: { userId, itemType: QUEST_CARD_ITEM_TYPE },
  });
  return new Set(rows.map(row => row.itemId));
}

/** True when this printing exists and is a quest reward (locked until earned). */
export function isQuestLockedPrinting(cardFullName: string): boolean {
  const card = CardManager.getInstance().getCardByName(cardFullName);
  return !!card && !!card.questId;
}

/** Names from `cardNames` that are quest printings the account has not unlocked. */
export async function findLockedQuestCards(userId: number, cardNames: string[]): Promise<string[]> {
  const lockedPrintings = cardNames.filter(isQuestLockedPrinting);
  if (lockedPrintings.length === 0) {
    return [];
  }
  const unlocked = await getUnlockedQuestCards(userId);
  return lockedPrintings.filter(name => !unlocked.has(name));
}

/** Quest definitions joined with this account's progress, for the client. */
export async function getQuestState(userId: number): Promise<QuestProgressView[]> {
  const [rows, unlocked] = await Promise.all([
    UserQuestProgress.find({ where: { userId } }),
    getUnlockedQuestCards(userId),
  ]);
  const rowByQuestId = new Map(rows.map(row => [row.questId, row]));

  return QUESTS.map((definition) => {
    const row = rowByQuestId.get(definition.id);
    const progress = row?.progress ?? 0;
    return {
      id: definition.id,
      title: definition.title,
      description: definition.description,
      target: definition.target,
      progress,
      // Owned rewards count as complete even if the progress row was granted
      // out-of-band (admin grant, support).
      completed: row?.completedAt != null || unlocked.has(definition.rewardCardFullName),
      rewardCardFullName: definition.rewardCardFullName,
    };
  });
}

/**
 * Apply one match's quest events for one account.
 * Must run inside the match transaction so progress and rewards land together.
 */
export async function applyMatchQuestEvents(
  manager: EntityManager,
  matchId: number,
  userId: number,
  events: QuestEvent[],
): Promise<QuestAward[]> {
  // Only count events this account caused; the event log holds both players.
  const ownEvents = events.filter(event => event.attackerPlayerId === userId);
  if (ownEvents.length === 0) {
    return [];
  }

  const awards: QuestAward[] = [];

  for (const definition of QUESTS) {
    const hits = countQuestMatches(definition, ownEvents);
    if (hits === 0) {
      continue;
    }

    const existing = await manager.findOne(UserQuestProgress, {
      where: { userId, questId: definition.id },
    });
    const row: UserQuestProgress = existing ?? manager.create(UserQuestProgress, {
      userId,
      questId: definition.id,
      progress: 0,
      completedAt: null,
      lastAwardedMatchId: null,
    });

    if (row.completedAt !== null && row.completedAt !== undefined) {
      continue;
    }
    if (row.lastAwardedMatchId === matchId) {
      continue;
    }

    row.progress = Math.min(definition.target, row.progress + hits);
    row.lastAwardedMatchId = matchId;

    if (row.progress >= definition.target) {
      row.completedAt = Date.now();
      await manager.save(row);
      await grantQuestReward(manager, userId, definition.rewardCardFullName);
    } else {
      await manager.save(row);
    }

    awards.push({
      questId: definition.id,
      progress: row.progress,
      target: definition.target,
      completed: row.completedAt != null,
    });
  }

  return awards;
}

async function grantQuestReward(
  manager: EntityManager,
  userId: number,
  cardFullName: string,
): Promise<void> {
  const existing = await manager.findOne(UserUnlockedItem, {
    where: { userId, itemType: QUEST_CARD_ITEM_TYPE, itemId: cardFullName },
  });
  if (existing) {
    return;
  }
  const item = manager.create(UserUnlockedItem, {
    userId,
    itemType: QUEST_CARD_ITEM_TYPE,
    itemId: cardFullName,
  });
  await manager.save(item);
}
