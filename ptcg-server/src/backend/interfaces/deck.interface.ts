export interface DeckSaveRequest {
  id: number;
  name: string;
  cards: string[];
  manualArchetype1?: string;
  manualArchetype2?: string;
  sleeveIdentifier?: string;
  sleeveImagePath?: string;
  deckBoxIdentifier?: string;
  deckBoxImagePath?: string;
  coinIdentifier?: string;
  coinImagePath?: string;
  playmatIdentifier?: string;
  playmatImagePath?: string;
  coverCard?: string;
  coverCrop?: { scale: number; x: number; y: number } | string;
}

export interface Deck {
  id: number;
  name: string;
  isValid: boolean;
  cards: string;
  cardTypes: string;
  manualArchetype1: string | null;
  manualArchetype2: string | null;
  sleeveIdentifier?: string;
  sleeveImagePath?: string;
  deckBoxIdentifier?: string;
  deckBoxImagePath?: string;
  coinIdentifier?: string;
  coinImagePath?: string;
  playmatIdentifier?: string;
  playmatImagePath?: string;
  coverCard?: string;
  coverCrop?: { scale: number; x: number; y: number };
}
