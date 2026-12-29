#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/42542c5e5c6c6438a1f8871fc2476db9969569c746e709607a8a719112c959d4/contract';
import endContract from '../../snapshots/42542c5e5c6c6438a1f8871fc2476db9969569c746e709607a8a719112c959d4/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/ed169b868f7d251835e90314f617ae976bf96391b46fd1a4271c1050ea0a499d/contract';
import startContract from '../../snapshots/ed169b868f7d251835e90314f617ae976bf96391b46fd1a4271c1050ea0a499d/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'AccessStatus',
        members: ['pending', 'approved', 'blocked'],
      }),
      this.addColumn({
        schema: 'public',
        table: 'Device',
        column: col('keyHash', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Device',
        column: col('lastSeenAt', 'timestamp(3)', {
          codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Device',
        column: col('model', 'text', {
          notNull: true,
          default: lit(''),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Device',
        column: col('requestedAt', 'timestamp(3)', {
          codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Device',
        column: col('status', '"AccessStatus"', {
          notNull: true,
          default: lit('pending'),
          codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'AccessStatus' } },
        }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
