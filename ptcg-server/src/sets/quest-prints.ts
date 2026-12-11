import { Card } from '../game/store/card/card';
import { Munkidori } from './10-scarlet-and-violet/set-twilight-masquerade/munkidori';

/**
 * Quest reward printings.
 *
 * A quest print is a normal card printing that is locked until its quest is
 * complete: it is hidden in the deck editor and rejected by deck save and by
 * the game start path until the account owns it.
 *
 * To add one:
 *   1. Extend the base card and override `set` / `setNumber` / `fullName` /
 *      `questId`.
 *   2. Keep the real `set` code (format legality resolves release dates from
 *      it) and pick a `setNumber` that cannot collide with a real printing.
 *   3. `fullName` is the permanent database key and must be unique.
 *   4. Add the matching definition to `game/quests/quest-registry.ts`, whose
 *      `rewardCardFullName` must equal this `fullName`.
 *   5. Register the instance in the `setQuestPrints` array below.
 *
 * Mechanically these inherit everything from the base class, so they play
 * identically. Override `reduceEffect` (calling `super`) only if a reward print
 * is meant to differ.
 */
export class MunkidoriQuest extends Munkidori {
  public set = 'TWM';
  public setNumber = '95q';
  public fullName = 'Munkidori QST';
  public cardImage = 'https://b.imgur.gg/JF9GYR9-twmq.png';
  public questId = 'munkidori-adrena-brain-ko';
}

export const setQuestPrints: Card[] = [
  new MunkidoriQuest(),
];
