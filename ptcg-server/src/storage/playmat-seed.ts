import { Playmat } from './model/playmat';

const DEFAULT_PLAYMATS: Array<{
  identifier: string;
  name: string;
  imagePath: string;
  isDefault: boolean;
  requiresUnlock: boolean;
  sortOrder: number;
}> = [
    {
      identifier: 'twinleaf',
      name: 'Twinleaf',
      imagePath: 'twinleaf-playmat.png',
      isDefault: true,
      requiresUnlock: false,
      sortOrder: 0,
    },
    {
      identifier: 'japan-championship-2025',
      name: 'Japan Championship 2025',
      imagePath: 'jpn-chmp-playmat.png',
      isDefault: false,
      requiresUnlock: false,
      sortOrder: 1,
    },
  ];

/** Insert missing default playmat catalog rows (idempotent). */
export async function seedDefaultPlaymats(): Promise<void> {
  for (const entry of DEFAULT_PLAYMATS) {
    const existing = await Playmat.findOne({ where: { identifier: entry.identifier } });
    if (existing) {
      continue;
    }
    const row = new Playmat();
    row.identifier = entry.identifier;
    row.name = entry.name;
    row.imagePath = entry.imagePath;
    row.isDefault = entry.isDefault;
    row.requiresUnlock = entry.requiresUnlock;
    row.sortOrder = entry.sortOrder;
    await row.save();
  }
}
