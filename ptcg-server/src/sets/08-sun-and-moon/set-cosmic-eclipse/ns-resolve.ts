import { TrainerCard } from '../../../game/store/card/trainer-card';
import { TrainerType, CardType, EnergyType } from '../../../game/store/card/card-types';
import {
  CardList,
  CardTarget,
  GameError,
  GameMessage,
  Player,
  PlayerType,
  SlotType,
  StoreLike,
  State,
} from '../../../game';
import { EnergyCard } from '../../../game/store/card/energy-card';
import { CheckPokemonTypeEffect } from '../../../game/store/effects/check-effects';
import { Effect } from '../../../game/store/effects/effect';
import { AttachEnergyEffect } from '../../../game/store/effects/play-card-effects';
import { ChoosePokemonPrompt } from '../../../game/store/prompts/choose-pokemon-prompt';
import { MOVE_CARDS } from '../../../game/store/prefabs/prefabs';
import { WAS_TRAINER_USED } from '../../../game/store/prefabs/trainer-prefabs';

export class NsResolve extends TrainerCard {
  protected _trainerType: TrainerType = TrainerType.SUPPORTER;
  public set: string = 'CEC';
  public cardImage: string = 'assets/cardback.png';
  public setNumber: string = '200';
  public name: string = "N's Resolve";
  public fullName: string = "N's Resolve CEC";
  public text: string =
    'Discard the top 6 cards of your deck. If any of those cards are basic Energy cards, attach them to 1 of your Benched Dragon Pokémon.';

  public canPlay(store: StoreLike, state: State, player: Player): boolean {
    if (player.supporterTurn > 0) {
      return false;
    }
    if (player.deck.cards.length === 0) {
      return false;
    }
    return true;
  }

  public reduceEffect(store: StoreLike, state: State, effect: Effect): State {
    if (WAS_TRAINER_USED(effect, this)) {
      const player = effect.player;

      // Check if player has a benched Dragon Pokemon
      let hasDragonBench = false;
      const blocked: CardTarget[] = [];
      player.forEachPokemon(PlayerType.BOTTOM_PLAYER, (cardList, card, target) => {
        if (cardList === player.active) {
          blocked.push(target);
          return;
        }
        if (cardList.cards.length === 0) {
          blocked.push(target);
          return;
        }
        const checkType = new CheckPokemonTypeEffect(cardList);
        store.reduceEffect(state, checkType);
        if (checkType.cardTypes.includes(CardType.DRAGON)) {
          hasDragonBench = true;
        } else {
          blocked.push(target);
        }
      });

      if (player.deck.cards.length === 0) {
        throw new GameError(GameMessage.CANNOT_PLAY_THIS_CARD);
      }

      // Discard top 6 cards
      const deckTop = new CardList();
      MOVE_CARDS(store, state, player.deck, deckTop, {
        count: Math.min(6, player.deck.cards.length),
        sourceCard: this,
      });

      // Find basic energy cards in the discarded cards
      const basicEnergies = deckTop.cards.filter(
        (c) => c instanceof EnergyCard && c.energyType === EnergyType.BASIC,
      );

      // Move non-energy cards to discard
      const nonEnergies = deckTop.cards.filter(
        (c) => !(c instanceof EnergyCard && c.energyType === EnergyType.BASIC),
      );
      nonEnergies.forEach((c) =>
        MOVE_CARDS(store, state, deckTop, player.discard, { cards: [c], sourceCard: this }),
      );

      if (basicEnergies.length === 0 || !hasDragonBench) {
        // Move remaining energy cards to discard too
        MOVE_CARDS(store, state, deckTop, player.discard, { sourceCard: this });
        return state;
      }

      // Choose a benched Dragon Pokemon to attach all basic energy to
      return store.prompt(
        state,
        new ChoosePokemonPrompt(
          player.id,
          GameMessage.CHOOSE_POKEMON_TO_ATTACH_CARDS,
          PlayerType.BOTTOM_PLAYER,
          [SlotType.BENCH],
          { min: 1, max: 1, allowCancel: false, blocked },
        ),
        (targets) => {
          if (targets && targets.length > 0) {
            const target = targets[0];
            basicEnergies.forEach((energyCard) => {
              const attachEffect = new AttachEnergyEffect(player, energyCard as EnergyCard, target);
              store.reduceEffect(state, attachEffect);
              MOVE_CARDS(store, state, deckTop, target, { cards: [energyCard], sourceCard: this });
            });
          }
          // Move any remaining cards to discard
          MOVE_CARDS(store, state, deckTop, player.discard, { sourceCard: this });
        },
      );
    }

    return state;
  }
}
