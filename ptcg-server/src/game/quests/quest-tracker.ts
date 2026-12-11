import { Card } from '../store/card/card';
import { Player } from '../store/state/player';
import { PokemonCardList } from '../store/state/pokemon-card-list';
import { State } from '../store/state/state';
import { LastDamageSource, QuestDamageVia } from './quest-events';

/**
 * Hard cap so a pathological game cannot grow the serialized state without
 * bound. A normal game produces a handful of knockouts.
 */
export const MAX_QUEST_EVENTS = 200;

function stamp(
  target: PokemonCardList,
  via: QuestDamageVia,
  sourcePlayerId: number,
  sourceCard?: Card,
  abilityName?: string,
  attackName?: string,
  turn: number = 0,
): void {
  target.lastDamage = {
    via,
    sourcePlayerId,
    sourceCardName: sourceCard?.name ?? '',
    sourceCardFullName: sourceCard?.fullName,
    abilityName,
    attackName,
    turn,
  };
}

/** Damage from an Attack (including attack-placed damage counters). */
export function markDamagedByAttack(
  target: PokemonCardList,
  attacker: Player,
  sourceCard: Card | undefined,
  attackName?: string,
  turn: number = 0,
): void {
  stamp(target, 'attack', attacker.id, sourceCard, undefined, attackName, turn);
}

/** Damage from an Ability (Adrena-Brain and friends). */
export function markDamagedByAbility(
  target: PokemonCardList,
  attacker: Player,
  sourceCard: Card | undefined,
  abilityName?: string,
  turn: number = 0,
): void {
  stamp(target, 'ability', attacker.id, sourceCard, abilityName, undefined, turn);
}

/**
 * Damage the engine cannot attribute to a card (poison, burn, confusion,
 * self-KO, generic counter moves). Deliberately overwrites any earlier
 * attribution so a status-condition knockout is never credited to the last
 * Ability that happened to touch the Pokémon.
 */
export function markDamagedByOther(target: PokemonCardList, turn: number = 0): void {
  target.lastDamage = {
    via: 'other',
    sourcePlayerId: -1,
    sourceCardName: '',
    turn,
  };
}

/**
 * Convert a confirmed knockout into a quest event.
 *
 * Call with the victim's card and damage attribution captured *before* the
 * KnockOutEffect resolves, because resolving it empties the slot.
 */
export function recordKnockoutEvent(
  state: State,
  victimOwner: Player,
  victimCard: Card | undefined,
  damage: LastDamageSource | undefined,
): void {
  if (victimCard === undefined || damage === undefined) {
    return;
  }
  if (damage.via === 'other' || !damage.sourceCardName) {
    return;
  }
  if (damage.sourcePlayerId === victimOwner.id) {
    // Self-inflicted knockout: never counts for the player who caused it.
    return;
  }
  // Snapshots and replays serialized before this field existed may lack it.
  if (!state.questEvents) {
    state.questEvents = [];
  }
  if (state.questEvents.length >= MAX_QUEST_EVENTS) {
    return;
  }

  state.questEvents.push({
    kind: 'knockout',
    attackerPlayerId: damage.sourcePlayerId,
    attackerCardName: damage.sourceCardName,
    attackerCardFullName: damage.sourceCardFullName,
    abilityName: damage.abilityName,
    attackName: damage.attackName,
    victimPlayerId: victimOwner.id,
    victimCardName: victimCard.name,
    victimCardFullName: victimCard.fullName,
    via: damage.via,
    turn: damage.turn,
  });
}
