import { TrainerType } from '../../../game/store/card/card-types';
import { Effect } from '../../../game/store/effects/effect';
import { PlayPokemonEffect } from '../../../game/store/effects/play-card-effects';
import {
  TrainerCard,
  StoreLike,
  State,
  GameError,
  GameMessage,
  Card,
  ChooseCardsPrompt,
  Player,
} from '../../../game';
import { SHUFFLE_DECK, MOVE_CARDS } from '../../../game/store/prefabs/prefabs';
import { WAS_TRAINER_USED } from '../../../game/store/prefabs/trainer-prefabs';

export class CaraLiss extends TrainerCard {
  protected _trainerType: TrainerType = TrainerType.SUPPORTER;
  public regulationMark: string = 'D';
  public set: string = 'VIV';
  public cardImage: string = 'assets/cardback.png';
  public setNumber: string = '149';
  public name: string = 'Cara Liss';
  public fullName: string = 'Cara Liss VIV';
  public text: string =
    'Search your deck for up to 2 Rare Fossil cards and put them onto your Bench. Then, shuffle your deck.';

  public canPlay(store: StoreLike, state: State, player: Player): boolean {
    if (player.supporterTurn > 0) {
      return false;
    }
    return true;
  }

  public reduceEffect(store: StoreLike, state: State, effect: Effect): State {
    if (WAS_TRAINER_USED(effect, this)) {
      const player = effect.player;

      const supporterTurn = player.supporterTurn;
      if (supporterTurn > 0) {
        throw new GameError(GameMessage.SUPPORTER_ALREADY_PLAYED);
      }

      MOVE_CARDS(store, state, player.hand, player.supporter, {
        cards: [effect.trainerCard],
        sourceCard: this,
      });
      effect.preventDefault = true;

      const slots = player.bench.filter((b) => b.cards.length === 0);
      if (slots.length > 0 && player.deck.cards.length > 0) {
        // Block all cards that are not Rare Fossil
        const blocked: number[] = [];
        player.deck.cards.forEach((card, index) => {
          if (card.name !== 'Rare Fossil') {
            blocked.push(index);
          }
        });

        const max = Math.min(2, slots.length);

        store.prompt(
          state,
          new ChooseCardsPrompt(
            player,
            GameMessage.CHOOSE_CARD_TO_PUT_ONTO_BENCH,
            player.deck,
            {},
            { min: 0, max, allowCancel: false, blocked },
          ),
          (selected) => {
            const cards: Card[] = selected || [];
            cards.forEach((card, index) => {
              if (index < slots.length) {
                const playPokemonEffect = new PlayPokemonEffect(player, card as any, slots[index]);
                store.reduceEffect(state, playPokemonEffect);
              }
            });
            SHUFFLE_DECK(store, state, player);
          },
        );
      } else {
        SHUFFLE_DECK(store, state, player);
      }
    }

    return state;
  }
}
