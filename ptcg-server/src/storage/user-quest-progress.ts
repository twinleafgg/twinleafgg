import { Entity, PrimaryGeneratedColumn, Column, BaseEntity, CreateDateColumn, UpdateDateColumn, ManyToOne, JoinColumn, Index, Unique } from 'typeorm';
import { User } from './model/user';
import { bigint } from './transformers/bigint';

/**
 * Per-account progress toward each quest (see `game/quests/quest-registry.ts`).
 *
 * Rows are created lazily the first time a match contributes progress. The
 * quest *definition* lives in code; this table only stores the moving parts.
 */
@Entity('user_quest_progress')
@Unique(['userId', 'questId'])
export class UserQuestProgress extends BaseEntity {

  @PrimaryGeneratedColumn()
    id!: number;

  @Column()
  @Index()
    userId!: number;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'userId' })
    user!: User;

  /** Quest id from the registry. Never renamed once shipped. */
  @Column()
    questId!: string;

  /** Matching events accumulated so far, clamped to the quest target. */
  @Column({ default: 0 })
    progress!: number;

  @Column({ type: 'bigint', transformer: [bigint], nullable: true })
    completedAt!: number | null;

  /** Idempotency guard so one match can never advance a quest twice. */
  @Column({ type: 'int', nullable: true })
    lastAwardedMatchId!: number | null;

  @CreateDateColumn()
    created!: Date;

  @UpdateDateColumn()
    updated!: Date;
}
