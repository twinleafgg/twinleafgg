import { BaseEntity, Column, Entity, PrimaryColumn } from 'typeorm';

/** Global cover art for a theme deck (negative id); applies to all players. */
@Entity('theme_deck_cover')
export class ThemeDeckCover extends BaseEntity {

  @PrimaryColumn({ type: 'int' })
  public themeDeckId!: number;

  @Column({ type: 'varchar', length: 255 })
  public coverCard: string = '';

  @Column({ type: 'text', nullable: true })
  public coverCrop?: string;

}
