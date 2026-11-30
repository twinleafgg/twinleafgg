import {
  BaseEntity,
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { User } from './user';
import { Addon } from './addon';

@Entity('user_addon_installs')
@Unique(['userId', 'addonId'])
export class UserAddonInstall extends BaseEntity {

  @PrimaryGeneratedColumn()
  public id!: number;

  @Column()
  public userId!: number;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'userId' })
  public user!: User;

  @Column()
  public addonId!: number;

  @ManyToOne(() => Addon)
  @JoinColumn({ name: 'addonId' })
  public addon!: Addon;

  @CreateDateColumn({ name: 'created_at' })
  public createdAt!: Date;
}
