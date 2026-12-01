import { BaseEntity, Column, Entity, Unique, PrimaryGeneratedColumn, ManyToOne } from 'typeorm';

import { User } from './user';

@Entity()
@Unique(['user', 'name'])
export class Deck extends BaseEntity {

  @PrimaryGeneratedColumn()
  public id!: number;

  @ManyToOne(type => User, user => user.decks)
    user: User = new User();

  @Column()
  public name: string = '';

  @Column({ type: 'text' })
  public cards: string = '';

  @Column()
  public isValid: boolean = false;

  @Column()
  public cardTypes: string = '[]';

  @Column()
  public manualArchetype1: string = '';

  @Column()
  public manualArchetype2: string = '';

  @Column({ type: 'text', nullable: true })
  public formats?: string;

  @Column({ nullable: true })
  public sleeveIdentifier?: string;

  @Column({ nullable: true })
  public deckBoxIdentifier?: string;

  @Column({ nullable: true })
  public coinIdentifier?: string;

  @Column({ nullable: true })
  public playmatIdentifier?: string;

  /** Card fullName used as the Decks list tile cover art. */
  @Column({ type: 'varchar', length: 255, nullable: true })
  public coverCard?: string;

  /** JSON pan/zoom for cover art: { scale, x, y }. */
  @Column({ type: 'text', nullable: true })
  public coverCrop?: string;

}
