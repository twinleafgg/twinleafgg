import { CardType, EnergyType } from '../../../game/store/card/card-types';
import { EnergyCard } from '../../../game/store/card/energy-card';
import {
  AbstractAttackEffect,
  ApplyWeaknessEffect,
  DealDamageEffect,
  PutDamageEffect,
} from '../../../game/store/effects/attack-effects';
import {
  CheckPokemonTypeEffect,
  CheckProvidedEnergyEffect,
} from '../../../game/store/effects/check-effects';
import { Effect } from '../../../game/store/effects/effect';
import {
  IS_ATTACK_EFFECT_FROM_OPPONENTS_POKEMON,
  IS_SPECIAL_ENERGY_BLOCKED,
} from '../../../game/store/prefabs/prefabs';
import { StateUtils } from '../../../game/store/state-utils';
import { State } from '../../../game/store/state/state';
import { StoreLike } from '../../../game/store/store-like';

export class WashWaterEnergy extends EnergyCard {
  public provides: CardType[] = [CardType.COLORLESS];
  public energyType = EnergyType.SPECIAL;
  public set: string = 'VIV';
  public regulationMark = 'D';
  public cardImage: string = 'assets/cardback.png';
  public setNumber: string = '165';
  public name = 'Wash Water Energy';
  public fullName = 'Wash Water Energy VIV';

  public text =
    'As long as this card is attached to a Pokémon, it provides [W] Energy.\n\n' +
    "Prevent all effects of attacks from your opponent's Pokémon done to the [W] Pokémon this card is attached to. (Existing effects are not removed. Damage is not an effect.)";

  public reduceEffect(store: StoreLike, state: State, effect: Effect): State {
    if (effect instanceof CheckProvidedEnergyEffect && effect.source.cards.includes(this)) {
      effect.energyMap.push({ card: this, provides: [CardType.WATER] });
      return state;
    }

    // Prevent effects of attacks
    if (effect instanceof AbstractAttackEffect && effect.target?.cards?.includes(this)) {
      const targetOwner = StateUtils.findOwner(state, effect.target);
      const opponent = StateUtils.getOpponent(state, targetOwner);
      if (IS_SPECIAL_ENERGY_BLOCKED(store, state, opponent, this, effect.target)) {
        return state;
      }

      if (!IS_ATTACK_EFFECT_FROM_OPPONENTS_POKEMON(state, effect)) {
        return state;
      }

      const checkPokemonType = new CheckPokemonTypeEffect(effect.target);
      store.reduceEffect(state, checkPokemonType);

      if (checkPokemonType.cardTypes.includes(CardType.WATER)) {
        // Allow Weakness & Resistance
        if (effect instanceof ApplyWeaknessEffect) {
          return state;
        }
        // Allow damage
        if (effect instanceof PutDamageEffect) {
          return state;
        }
        if (effect instanceof DealDamageEffect) {
          return state;
        }

        effect.preventDefault = true;
      }
    }

    return state;
  }
}
