import { Request, Response } from 'express';
import { AuthToken } from '../services';
import { Controller, Get } from './controller';
import { ApiErrorEnum } from '../common/errors';
import { getQuestState } from '../services/quest-service';

export class Quests extends Controller {

  @Get('/progress')
  @AuthToken()
  public async onProgress(req: Request, res: Response) {
    try {
      const userId: number = req.body.userId;
      const quests = await getQuestState(userId);
      res.send({ ok: true, quests });
    } catch (error) {
      console.error('Error fetching quest progress:', error);
      res.status(500).send({ error: ApiErrorEnum.SERVER_ERROR });
    }
  }
}
