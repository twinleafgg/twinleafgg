import { CardTag, CardType, EnergyType, Stage } from '../../../game/store/card/card-types';
import { EnergyCard } from '../../../game/store/card/energy-card';
import { StoreLike } from '../../../game/store/store-like';
import { State } from '../../../game/store/state/state';
import { Effect } from '../../../game/store/effects/effect';
import { CheckProvidedEnergyEffect } from '../../../game/store/effects/check-effects';

export class NeoUpperEnergy extends EnergyCard {
  public provides: CardType[] = [CardType.COLORLESS];
  protected _tags = [CardTag.ACE_SPEC];
  public energyType = EnergyType.SPECIAL;
  public regulationMark = 'H';
  public set: string = 'TEF';
  public setNumber: string = '162';
  public cardImage: string = 'assets/cardback.png';
  public name = 'Neo Upper Energy';
  public fullName = 'Neo Upper Energy TEF';

  public text =
    'As long as this card is attached to a Pokémon, it provides [C] Energy.\n\n' +
    'If this card is attached to a Stage 2 Pokémon, this card provides every type of Energy but provides only 2 Energy at a time.';

  public reduceEffect(store: StoreLike, state: State, effect: Effect): State {
    if (effect instanceof CheckProvidedEnergyEffect && effect.source.cards.includes(this)) {
      const pokemon = effect.source.getPokemonCard();

      if (pokemon && pokemon.stage == Stage.STAGE_2) {
        effect.energyMap.push({ card: this, provides: [CardType.ANY, CardType.ANY] });
      } else {
        effect.energyMap.push({ card: this, provides: [CardType.COLORLESS] });
      }
      return state;
    }
    return state;
  }
}
