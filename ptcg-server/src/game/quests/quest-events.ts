/**
 * Quest tracking data.
 *
 * The engine records *what happened* (facts), and `quest-registry.ts` decides
 * which quests care (policy). Adding a new quest never touches the engine;
 * adding a new kind of trackable event means adding a variant to
 * {@link QuestEvent} and emitting it where the engine resolves that action.
 *
 * These types intentionally contain primitives only so they can be stored on
 * `State` / `PokemonCardList` and survive deep-clone (undo), reconnection,
 * snapshots and replay serialization without a custom serializer.
 */

/** How damage arrived on a Pokémon slot. */
export type QuestDamageVia = 'attack' | 'ability' | 'other';

/**
 * The most recent damage that landed on a Pokémon slot.
 * Used to attribute a knockout to whatever actually caused it.
 */
export interface LastDamageSource {
  via: QuestDamageVia;
  /** `Player.id` of the player who dealt the damage. */
  sourcePlayerId: number;
  /** `Card.name` of the card that dealt it (e.g. `Munkidori`). */
  sourceCardName: string;
  /** `Card.fullName` of that card, when known. */
  sourceCardFullName?: string;
  /** Name of the Ability responsible, for `via: 'ability'`. */
  abilityName?: string;
  /** Name of the Attack responsible, for `via: 'attack'`. */
  attackName?: string;
  turn: number;
}

/** A Pokémon was Knocked Out, with full cause attribution. */
export interface KnockoutQuestEvent {
  kind: 'knockout';
  attackerPlayerId: number;
  attackerCardName: string;
  attackerCardFullName?: string;
  abilityName?: string;
  attackName?: string;
  victimPlayerId: number;
  victimCardName: string;
  victimCardFullName?: string;
  via: QuestDamageVia;
  turn: number;
}

/**
 * Union of everything quests can be built from.
 * Extend this when adding a new trackable action.
 */
export type QuestEvent = KnockoutQuestEvent;
