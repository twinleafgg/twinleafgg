import { Sleeve } from './model/sleeve';

const DEFAULT_SLEEVES: Array<{
  identifier: string;
  name: string;
  imagePath: string;
  isDefault: boolean;
  requiresUnlock: boolean;
  sortOrder: number;
}> = [
  {
    identifier: 'yoshi-sleeves',
    name: 'Yoshi',
    imagePath: 'yoshi-sleeves.png',
    isDefault: false,
    requiresUnlock: false,
    sortOrder: 20,
  },
];

/** Insert missing sleeve catalog rows (idempotent). */
export async function seedDefaultSleeves(): Promise<void> {
  for (const entry of DEFAULT_SLEEVES) {
    const existing = await Sleeve.findOne({ where: { identifier: entry.identifier } });
    if (existing) {
      continue;
    }
    const row = new Sleeve();
    row.identifier = entry.identifier;
    row.name = entry.name;
    row.imagePath = entry.imagePath;
    row.isDefault = entry.isDefault;
    row.requiresUnlock = entry.requiresUnlock;
    row.sortOrder = entry.sortOrder;
    await row.save();
  }
}
