import { TrainerCard } from '../../../game/store/card/trainer-card';
import { TrainerType, EnergyType } from '../../../game/store/card/card-types';
import { EnergyCard } from '../../../game/store/card/energy-card';
import {
  StoreLike,
  State,
  StateUtils,
  ChooseCardsPrompt,
  GameMessage,
  Player,
} from '../../../game';
import { Effect } from '../../../game/store/effects/effect';
import { MOVE_CARDS } from '../../../game/store/prefabs/prefabs';
import { WAS_TRAINER_USED } from '../../../game/store/prefabs/trainer-prefabs';

export class Sidney extends TrainerCard {
  protected _trainerType: TrainerType = TrainerType.SUPPORTER;
  public regulationMark: string = 'E';
  public set: string = 'FST';
  public cardImage: string = 'assets/cardback.png';
  public setNumber: string = '241';
  public name: string = 'Sidney';
  public fullName: string = 'Sidney FST 241';
  public text: string =
    'Your opponent reveals their hand. Discard up to 2 in any combination of Pokémon Tool cards, Special Energy cards, and Stadium cards from it.';

  public canPlay(store: StoreLike, state: State, player: Player): boolean {
    if (player.supporterTurn > 0) {
      return false;
    }
    return true;
  }

  public reduceEffect(store: StoreLike, state: State, effect: Effect): State {
    if (WAS_TRAINER_USED(effect, this)) {
      const player = effect.player;
      const opponent = StateUtils.getOpponent(state, player);

      if (opponent.hand.cards.length === 0) {
        return state;
      }

      // Filter: only Tool cards, Special Energy cards, and Stadium cards are eligible
      let eligibleCount = 0;
      const blocked: number[] = [];
      opponent.hand.cards.forEach((card, index) => {
        const isTool = card instanceof TrainerCard && card.trainerType === TrainerType.TOOL;
        const isSpecialEnergy =
          card instanceof EnergyCard && card.energyType === EnergyType.SPECIAL;
        const isStadium = card instanceof TrainerCard && card.trainerType === TrainerType.STADIUM;
        if (isTool || isSpecialEnergy || isStadium) {
          eligibleCount++;
        } else {
          blocked.push(index);
        }
      });

      const max = Math.min(2, eligibleCount);

      store.prompt(
        state,
        new ChooseCardsPrompt(
          player,
          GameMessage.CHOOSE_CARD_TO_DISCARD,
          opponent.hand,
          {},
          { min: 0, max, allowCancel: false, blocked },
        ),
        (selected) => {
          const cards = selected || [];
          MOVE_CARDS(store, state, opponent.hand, opponent.discard, {
            cards: cards,
            sourceCard: this,
          });
        },
      );
    }

    return state;
  }
}
