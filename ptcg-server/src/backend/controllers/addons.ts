import { Request, Response } from 'express';
import { AuthToken } from '../services';
import { Controller, Get, Post } from './controller';
import { Addon, AddonType, User, UserAddonInstall } from '../../storage';
import { ApiErrorEnum } from '../common/errors';
import { config } from '../../config';

function normalizeAddonImagePath(imagePath: string): string {
  const path = (imagePath || '').trim();
  if (!path) {
    return '';
  }
  const embedded = path.match(/https?:\/\/\S+/i);
  if (embedded) {
    return embedded[0];
  }
  if (path.startsWith('//')) {
    return `https:${path}`;
  }
  return path;
}

function resolveAddonImageUrl(imagePath: string): string {
  const path = normalizeAddonImagePath(imagePath);
  if (!path) {
    return '';
  }
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  return config.backend.addonsUrl.replace('{path}', path.replace(/^\/+/, ''));
}

function serializePublishedAddon(row: Addon, installed: boolean) {
  return {
    id: row.id,
    identifier: row.identifier,
    name: row.name,
    description: row.description,
    type: row.type,
    jsonUrl: row.jsonUrl,
    imagePath: row.imagePath,
    sortOrder: row.sortOrder,
    installed,
    imageUrl: resolveAddonImageUrl(row.imagePath),
  };
}

async function removeInstallsOfType(userId: number, type: AddonType): Promise<void> {
  const installs = await UserAddonInstall.find({ where: { userId } });
  if (installs.length === 0) {
    return;
  }
  const addonIds = [...new Set(installs.map(i => i.addonId))];
  const addons = await Addon.findByIds(addonIds);
  const matchingIds = new Set(addons.filter(a => a.type === type).map(a => a.id));
  for (const install of installs) {
    if (matchingIds.has(install.addonId)) {
      await install.remove();
    }
  }
}

function applyUrlForType(user: User, type: AddonType, jsonUrl: string): void {
  switch (type) {
    case 'card_images':
      user.cardImagesJsonUrl = jsonUrl;
      break;
    case 'nightly_images':
      user.nightlyImagesJsonUrl = jsonUrl;
      break;
    case 'holo_textures':
      user.holoTexturesJsonUrl = jsonUrl;
      break;
    case 'sleeves':
      user.sleevesJsonUrl = jsonUrl;
      break;
    case 'deck_boxes':
      user.deckBoxesJsonUrl = jsonUrl;
      break;
    case 'coins':
      user.coinsJsonUrl = jsonUrl;
      break;
    case 'playmats':
      user.playmatsJsonUrl = jsonUrl;
      break;
  }
}

export class Addons extends Controller {

  @Get('/list')
  @AuthToken()
  public async onList(req: Request, res: Response) {
    const userId: number = req.body.userId;
    try {
      const addons = await Addon.find({
        where: { isPublished: true },
        order: { sortOrder: 'ASC', name: 'ASC' },
      });
      const installs = await UserAddonInstall.find({ where: { userId } });
      const installedIds = new Set(installs.map(i => i.addonId));
      res.send({
        ok: true,
        addons: addons.map(a => serializePublishedAddon(a, installedIds.has(a.id))),
      });
    } catch (error) {
      console.error('List addons error:', error);
      res.status(500).send({ error: ApiErrorEnum.SERVER_ERROR });
    }
  }

  @Post('/:id/install')
  @AuthToken()
  public async onInstall(req: Request, res: Response) {
    const userId: number = req.body.userId;
    const addonId = parseInt(req.params.id, 10);
    try {
      const addon = await Addon.findOne(addonId);
      if (!addon || !addon.isPublished) {
        res.status(404).send({ error: 'Add-on not found' });
        return;
      }
      const user = await User.findOne(userId);
      if (!user) {
        res.status(400).send({ error: ApiErrorEnum.PROFILE_INVALID });
        return;
      }

      await removeInstallsOfType(userId, addon.type);

      const install = new UserAddonInstall();
      install.userId = userId;
      install.addonId = addon.id;
      await install.save();

      applyUrlForType(user, addon.type, addon.jsonUrl || '');
      await user.save();

      res.send({ ok: true, type: addon.type, jsonUrl: addon.jsonUrl || '' });
    } catch (error) {
      console.error('Install addon error:', error);
      res.status(500).send({ error: ApiErrorEnum.SERVER_ERROR });
    }
  }

  @Post('/:id/uninstall')
  @AuthToken()
  public async onUninstall(req: Request, res: Response) {
    const userId: number = req.body.userId;
    const addonId = parseInt(req.params.id, 10);
    try {
      const addon = await Addon.findOne(addonId);
      if (!addon) {
        res.status(404).send({ error: 'Add-on not found' });
        return;
      }
      const user = await User.findOne(userId);
      if (!user) {
        res.status(400).send({ error: ApiErrorEnum.PROFILE_INVALID });
        return;
      }

      await UserAddonInstall.delete({ userId, addonId: addon.id });
      applyUrlForType(user, addon.type, '');
      await user.save();

      res.send({ ok: true, type: addon.type, jsonUrl: '' });
    } catch (error) {
      console.error('Uninstall addon error:', error);
      res.status(500).send({ error: ApiErrorEnum.SERVER_ERROR });
    }
  }
}
