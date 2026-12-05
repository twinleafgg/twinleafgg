export type AddonType =
  | 'card_images'
  | 'nightly_images'
  | 'holo_textures'
  | 'sleeves'
  | 'deck_boxes'
  | 'coins'
  | 'playmats';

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
