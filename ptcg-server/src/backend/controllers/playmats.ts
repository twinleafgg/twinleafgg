import { Request, Response } from 'express';
import { AuthToken } from '../services';
import { Controller, Get } from './controller';
import { Playmat, UserUnlockedItem } from '../../storage';

export class Playmats extends Controller {

  @Get('/list')
  @AuthToken()
  public async onList(req: Request, res: Response) {
    const userId: number = req.body.userId;
    const allPlaymats = await Playmat.find({ order: { sortOrder: 'ASC', name: 'ASC' } });

    const unlocked = await UserUnlockedItem.find({ where: { userId, itemType: 'playmat' } });
    const unlockedIds = new Set(unlocked.map(item => item.itemId));

    const playmats = allPlaymats.filter(playmat =>
      playmat.isDefault || !playmat.requiresUnlock || unlockedIds.has(playmat.identifier)
    );

    res.send({
      ok: true,
      playmats: playmats.map(playmat => ({
        identifier: playmat.identifier,
        name: playmat.name,
        imagePath: playmat.imagePath,
        isDefault: playmat.isDefault,
        sortOrder: playmat.sortOrder
      }))
    });
  }
}
