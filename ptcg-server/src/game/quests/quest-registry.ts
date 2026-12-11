import { QuestDamageVia, QuestEvent } from './quest-events';

/**
 * Declarative "what counts" for a quest.
 *
 * A quest is one {@link QuestDefinition}. Adding a quest means adding one entry
 * to {@link QUESTS} — no engine changes, no new table. Every populated field
 * narrows the match; `Name` fields compare against `Card.name`, so all
 * printings of a card count (the reward print is normally locked, so progress
 * must be earnable with a legal printing).
 */
export type QuestTrigger = {
  kind: 'knockout';
  /** `attack` = damage from an attack, `ability` = damage from an Ability. */
  via?: QuestDamageVia;
  /** Name of the card that must have dealt the damage. */
  attackerName?: string;
  /** Ability name, for ability-driven quests. */
  abilityName?: string;
  /** Name of the card that must have been Knocked Out. */
  victimName?: string;
};

export interface QuestDefinition {
  /** Stable id. Stored in the database, so never rename a shipped quest id. */
  id: string;
  title: string;
  description: string;
  /** How many matching events complete the quest. */
  target: number;
  /** `Card.fullName` unlocked on completion. */
  rewardCardFullName: string;
  trigger: QuestTrigger;
}

export const QUESTS: QuestDefinition[] = [
  {
    id: 'munkidori-adrena-brain-ko',
    title: 'Adrena-Brain',
    description: 'Knock out a Pokémon using Munkidori\'s Adrena-Brain Ability.',
    target: 1,
    rewardCardFullName: 'Munkidori QST',
    trigger: {
      kind: 'knockout',
      via: 'ability',
      attackerName: 'Munkidori',
      abilityName: 'Adrena-Brain',
    },
  },
];

export function matchesQuestTrigger(trigger: QuestTrigger, event: QuestEvent): boolean {
  if (trigger.kind !== event.kind) {
    return false;
  }
  if (trigger.via !== undefined && trigger.via !== event.via) {
    return false;
  }
  if (trigger.attackerName !== undefined && trigger.attackerName !== event.attackerCardName) {
    return false;
  }
  if (trigger.abilityName !== undefined && trigger.abilityName !== event.abilityName) {
    return false;
  }
  if (trigger.victimName !== undefined && trigger.victimName !== event.victimCardName) {
    return false;
  }
  return true;
}

/** How many events in this list satisfy the quest in this match. */
export function countQuestMatches(definition: QuestDefinition, events: QuestEvent[]): number {
  let count = 0;
  for (const event of events) {
    if (matchesQuestTrigger(definition.trigger, event)) {
      count++;
    }
  }
  return count;
}

export function getQuestDefinition(questId: string): QuestDefinition | undefined {
  return QUESTS.find(quest => quest.id === questId);
}

/** `fullName -> questId` for every quest reward, used to gate locked printings. */
export function buildQuestRewardIndex(): Map<string, string> {
  const index = new Map<string, string>();
  for (const quest of QUESTS) {
    index.set(quest.rewardCardFullName, quest.id);
  }
  return index;
}
