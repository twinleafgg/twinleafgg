import { TrainerType } from '../../../game/store/card/card-types';
import { Effect } from '../../../game/store/effects/effect';
import {
  State,
  StoreLike,
  TrainerCard,
  GameMessage,
  Player,
  Card,
  ChooseCardsPrompt,
  StateUtils,
} from '../../../game';
import { DRAW_CARDS, MOVE_CARDS, SHOW_CARDS_TO_PLAYER } from '../../../game/store/prefabs/prefabs';
import { WAS_TRAINER_USED } from '../../../game/store/prefabs/trainer-prefabs';

export class PsychicsThirdEye extends TrainerCard {
  protected _trainerType: TrainerType = TrainerType.SUPPORTER;
  public set: string = 'BKP';
  public cardImage: string = 'assets/cardback.png';
  public setNumber: string = '108';
  public name: string = "Psychic's Third Eye";
  public fullName: string = "Psychic's Third Eye BKP";
  public text: string =
    'Your opponent reveals his or her hand. Discard as many cards as you like from your hand. Then, draw that many cards.';

  public canPlay(store: StoreLike, state: State, player: Player): boolean {
    return player.supporterTurn === 0;
  }

  public reduceEffect(store: StoreLike, state: State, effect: Effect): State {
    if (WAS_TRAINER_USED(effect, this)) {
      const player = effect.player;
      const opponent = StateUtils.getOpponent(state, player);

      // Reveal opponent's hand
      SHOW_CARDS_TO_PLAYER(store, state, player, opponent.hand.cards);

      // Discard as many cards as you like from your hand, then draw that many
      if (player.hand.cards.length > 0) {
        return store.prompt(
          state,
          new ChooseCardsPrompt(
            player,
            GameMessage.CHOOSE_CARD_TO_DISCARD,
            player.hand,
            {},
            { allowCancel: true, min: 0, max: player.hand.cards.length },
          ),
          (selected: Card[]) => {
            const cards = selected || [];
            if (cards.length === 0) {
              return;
            }
            MOVE_CARDS(store, state, player.hand, player.discard, {
              cards: cards,
              sourceCard: this,
            });
            DRAW_CARDS(store, state, player, cards.length);
          },
        );
      }
    }

    return state;
  }
}
