import * as fs from 'fs';
import * as pathModule from 'path';
import * as multer from 'multer';
import { Request, Response } from 'express';
import { Application } from 'express';
import { AuthToken, Validate, check, requireAdmin, validateToken } from '../services';
import { Controller, Delete, Get, Post, Put } from './controller';
import { Addon, AddonType, Storage, User, UserAddonInstall } from '../../storage';
import { ApiErrorEnum } from '../common/errors';
import { Core } from '../../game/core/core';
import { config } from '../../config';

const ALLOWED_TYPES: AddonType[] = [
  'card_images',
  'nightly_images',
  'holo_textures',
  'sleeves',
  'deck_boxes',
  'coins',
  'playmats',
];

function clearUserUrlForAddonType(user: User, type: AddonType): void {
  switch (type) {
    case 'card_images':
      user.cardImagesJsonUrl = '';
      break;
    case 'nightly_images':
      user.nightlyImagesJsonUrl = '';
      break;
    case 'holo_textures':
      user.holoTexturesJsonUrl = '';
      break;
    case 'sleeves':
      user.sleevesJsonUrl = '';
      break;
    case 'deck_boxes':
      user.deckBoxesJsonUrl = '';
      break;
    case 'coins':
      user.coinsJsonUrl = '';
      break;
    case 'playmats':
      user.playmatsJsonUrl = '';
      break;
  }
}

function sanitizeUploadName(original: string): string {
  const base = pathModule.basename(original).replace(/[^a-zA-Z0-9._-]/g, '_');
  const ext = pathModule.extname(base).toLowerCase();
  const allowed = ['.png', '.jpg', '.jpeg', '.webp', '.gif'];
  const safeExt = allowed.includes(ext) ? ext : '.png';
  const stem = pathModule.basename(base, ext).slice(0, 64) || 'upload';
  return `${stem}-${Date.now()}${safeExt}`;
}

function parseAuthUserId(req: Request): number {
  return validateToken(req.header('Auth-Token') || '');
}

function createImageUpload(destinationDir: string, maxBytes: number) {
  return multer({
    storage: multer.diskStorage({
      destination: (_req, _file, cb) => {
        fs.mkdirSync(destinationDir, { recursive: true });
        cb(null, destinationDir);
      },
      filename: (_req, file, cb) => {
        cb(null, sanitizeUploadName(file.originalname));
      },
    }),
    limits: { fileSize: maxBytes },
  });
}

function normalizeAddonImagePath(imagePath: string): string {
  const path = (imagePath || '').trim();
  if (!path) {
    return '';
  }
  // Unwrap accidental /addons/https://… values from older clients/servers.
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

function serializeAddon(row: Addon) {
  return {
    id: row.id,
    identifier: row.identifier,
    name: row.name,
    description: row.description,
    type: row.type,
    jsonUrl: row.jsonUrl,
    imagePath: row.imagePath,
    isPublished: row.isPublished,
    sortOrder: row.sortOrder,
    imageUrl: resolveAddonImageUrl(row.imagePath),
  };
}

function parseAddonType(raw: unknown): AddonType | null {
  const value = String(raw || '').trim() as AddonType;
  return ALLOWED_TYPES.includes(value) ? value : null;
}

export class AdminAddons extends Controller {

  private upload = createImageUpload(
    config.backend.addonsDir || pathModule.join(process.cwd(), 'addons'),
    config.backend.avatarFileSize * 4
  );

  constructor(path: string, app: Application, db: Storage, core: Core) {
    super(path, app, db, core);
  }

  public init(): void {
    super.init();
    this.app.post(
      `${this.path}/upload`,
      this.upload.single('image'),
      async (req: Request, res: Response) => {
        const tokenUserId = parseAuthUserId(req);
        if (!tokenUserId) {
          res.status(403).send({ error: ApiErrorEnum.AUTH_TOKEN_INVALID });
          return;
        }
        req.body = req.body || {};
        req.body.userId = tokenUserId;
        if (!(await requireAdmin(req, res))) {
          return;
        }
        if (!req.file) {
          res.status(400).send({ error: 'No image uploaded' });
          return;
        }
        res.send({ ok: true, imagePath: req.file.filename });
      }
    );
  }

  @Get('/list')
  @AuthToken()
  public async onList(req: Request, res: Response) {
    if (!(await requireAdmin(req, res))) {
      return;
    }
    try {
      const addons = await Addon.find({ order: { sortOrder: 'ASC', name: 'ASC' } });
      res.send({
        ok: true,
        addons: addons.map(serializeAddon),
      });
    } catch (error) {
      console.error('Admin list addons error:', error);
      res.status(500).send({ error: ApiErrorEnum.SERVER_ERROR });
    }
  }

  @Post('/create')
  @AuthToken()
  @Validate({
    identifier: check().isString().minLength(1).maxLength(64),
    name: check().isString().minLength(1).maxLength(128),
    type: check().isString().minLength(1).maxLength(32),
    jsonUrl: check().isString().minLength(1).maxLength(2048),
    description: check().optional(),
    imagePath: check().optional(),
    isPublished: check().optional(),
    sortOrder: check().optional().isNumber(),
  })
  public async onCreate(req: Request, res: Response) {
    if (!(await requireAdmin(req, res))) {
      return;
    }
    try {
      const type = parseAddonType(req.body.type);
      if (!type) {
        res.status(400).send({ error: 'Invalid add-on type' });
        return;
      }
      const existing = await Addon.findOne({ where: { identifier: req.body.identifier } });
      if (existing) {
        res.status(400).send({ error: 'Identifier already exists' });
        return;
      }
      const row = new Addon();
      row.identifier = String(req.body.identifier).trim();
      row.name = String(req.body.name).trim();
      row.description = req.body.description != null ? String(req.body.description) : '';
      row.type = type;
      row.jsonUrl = String(req.body.jsonUrl).trim();
      row.imagePath = req.body.imagePath != null
        ? normalizeAddonImagePath(String(req.body.imagePath))
        : '';
      row.isPublished = !!req.body.isPublished;
      row.sortOrder = req.body.sortOrder != null ? Number(req.body.sortOrder) : 0;
      await row.save();
      res.send({ ok: true, addon: serializeAddon(row) });
    } catch (error) {
      console.error('Admin create addon error:', error);
      res.status(500).send({ error: ApiErrorEnum.SERVER_ERROR });
    }
  }

  @Put('/:id')
  @AuthToken()
  public async onUpdate(req: Request, res: Response) {
    if (!(await requireAdmin(req, res))) {
      return;
    }
    try {
      const row = await Addon.findOne(parseInt(req.params.id, 10));
      if (!row) {
        res.status(404).send({ error: 'Add-on not found' });
        return;
      }
      if (req.body.name != null) {
        row.name = String(req.body.name).trim();
      }
      if (req.body.description != null) {
        row.description = String(req.body.description);
      }
      if (req.body.jsonUrl != null) {
        row.jsonUrl = String(req.body.jsonUrl).trim();
      }
      if (req.body.imagePath != null) {
        row.imagePath = normalizeAddonImagePath(String(req.body.imagePath));
      }
      if (req.body.isPublished != null) {
        row.isPublished = !!req.body.isPublished;
      }
      if (req.body.sortOrder != null) {
        row.sortOrder = Number(req.body.sortOrder);
      }
      if (req.body.type != null) {
        const type = parseAddonType(req.body.type);
        if (!type) {
          res.status(400).send({ error: 'Invalid add-on type' });
          return;
        }
        row.type = type;
      }
      if (req.body.identifier != null && req.body.identifier !== row.identifier) {
        const clash = await Addon.findOne({ where: { identifier: req.body.identifier } });
        if (clash) {
          res.status(400).send({ error: 'Identifier already exists' });
          return;
        }
        row.identifier = String(req.body.identifier).trim();
      }
      await row.save();
      res.send({ ok: true, addon: serializeAddon(row) });
    } catch (error) {
      console.error('Admin update addon error:', error);
      res.status(500).send({ error: ApiErrorEnum.SERVER_ERROR });
    }
  }

  @Delete('/:id')
  @AuthToken()
  public async onDelete(req: Request, res: Response) {
    if (!(await requireAdmin(req, res))) {
      return;
    }
    try {
      const row = await Addon.findOne(parseInt(req.params.id, 10));
      if (!row) {
        res.status(404).send({ error: 'Add-on not found' });
        return;
      }
      const installs = await UserAddonInstall.find({ where: { addonId: row.id } });
      for (const install of installs) {
        const user = await User.findOne(install.userId);
        if (user) {
          clearUserUrlForAddonType(user, row.type);
          await user.save();
        }
        await install.remove();
      }
      await row.remove();
      res.send({ ok: true });
    } catch (error) {
      console.error('Admin delete addon error:', error);
      res.status(500).send({ error: ApiErrorEnum.SERVER_ERROR });
    }
  }
}
