import { BaseEntity, Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, Unique, UpdateDateColumn } from 'typeorm';

export type AddonType =
  | 'card_images'
  | 'nightly_images'
  | 'holo_textures'
  | 'sleeves'
  | 'deck_boxes'
  | 'coins'
  | 'playmats';

@Entity('addons')
@Unique(['identifier'])
export class Addon extends BaseEntity {

  @PrimaryGeneratedColumn()
  public id!: number;

  @Column()
  public identifier: string = '';

  @Column()
  public name: string = '';

  @Column({ type: 'text', nullable: true })
  public description: string = '';

  @Column({ type: 'varchar', length: 32 })
  public type: AddonType = 'card_images';

  @Column({ name: 'json_url' })
  public jsonUrl: string = '';

  @Column({ name: 'image_path', default: '' })
  public imagePath: string = '';

  @Column({ name: 'is_published', type: 'boolean', default: false })
  public isPublished: boolean = false;

  @Column({ name: 'sort_order', type: 'int', default: 0 })
  public sortOrder: number = 0;

  @CreateDateColumn({ name: 'created_at' })
  public createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  public updatedAt!: Date;
}
