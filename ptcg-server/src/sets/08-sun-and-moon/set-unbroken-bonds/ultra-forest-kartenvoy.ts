import { TrainerCard } from '../../../game/store/card/trainer-card';
import { CardTag, TrainerType } from '../../../game/store/card/card-types';
import { StoreLike, State, StateUtils, Player, GameError, GameMessage } from '../../../game';
import { Effect } from '../../../game/store/effects/effect';
import { ApplyWeaknessEffect, AfterDamageEffect } from '../../../game/store/effects/attack-effects';
import { EndTurnEffect } from '../../../game/store/effects/game-phase-effects';
import { AttackEffect } from '../../../game/store/effects/game-effects';
import { WAS_TRAINER_USED } from '../../../game/store/prefabs/trainer-prefabs';
import { ADD_MARKER, HAS_MARKER, REMOVE_MARKER } from '../../../game/store/prefabs/prefabs';

export class UltraForestKartenvoy extends TrainerCard {
  protected _trainerType: TrainerType = TrainerType.SUPPORTER;
  public set: string = 'UNB';
  public cardImage: string = 'assets/cardback.png';
  public setNumber: string = '188';
  public name: string = 'Ultra Forest Kartenvoy';
  public fullName: string = 'Ultra Forest Kartenvoy UNB';
  public text: string =
    "During this turn, damage from your Ultra Beasts' attacks isn't affected by any effects on your opponent's Active Pokémon.";
  public readonly KARTENVOY_MARKER = 'ULTRA_FOREST_KARTENVOY_MARKER';

  public canPlay(store: StoreLike, state: State, player: Player): boolean {
    if (player.supporterTurn > 0) {
      return false;
    }
    return true;
  }

  public reduceEffect(store: StoreLike, state: State, effect: Effect): State {
    if (WAS_TRAINER_USED(effect, this)) {
      const player = effect.player;

      if (player.supporterTurn > 0) {
        throw new GameError(GameMessage.SUPPORTER_ALREADY_PLAYED);
      }

      ADD_MARKER(this.KARTENVOY_MARKER, player, this);
    }

    // When an Ultra Beast attacks, make damage bypass effects on opponent's Active
    if (effect instanceof AttackEffect && HAS_MARKER(this.KARTENVOY_MARKER, effect.player, this)) {
      const sourceCard = effect.player.active.getPokemonCard();
      if (sourceCard && sourceCard.hasTag(CardTag.ULTRA_BEAST)) {
        // Apply damage bypassing effects on opponent's Active Pokemon
        const opponent = StateUtils.getOpponent(state, effect.player);

        const applyWeakness = new ApplyWeaknessEffect(effect, effect.damage);
        store.reduceEffect(state, applyWeakness);
        const damage = applyWeakness.damage;

        effect.damage = 0;

        if (damage > 0) {
          opponent.active.damage += damage;
          const afterDamage = new AfterDamageEffect(effect, damage);
          state = store.reduceEffect(state, afterDamage);
        }
      }
    }

    // Cleanup at end of turn
    if (effect instanceof EndTurnEffect && HAS_MARKER(this.KARTENVOY_MARKER, effect.player, this)) {
      REMOVE_MARKER(this.KARTENVOY_MARKER, effect.player, this);
    }

    return state;
  }
}
