export type AddonType = 'card_images' | 'nightly_images';

export interface AddonCatalogItem {
  id: number;
  identifier: string;
  name: string;
  description: string;
  type: AddonType;
  jsonUrl: string;
  imagePath: string;
  isPublished?: boolean;
  sortOrder: number;
  imageUrl: string;
  installed?: boolean;
}
