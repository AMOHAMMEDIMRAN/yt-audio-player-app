#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/848475792abfa497d83ed6f2347751dbb63a5a642fbb39ada7e0c189120136cd/contract';
import startContract from '../../snapshots/848475792abfa497d83ed6f2347751dbb63a5a642fbb39ada7e0c189120136cd/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/ed169b868f7d251835e90314f617ae976bf96391b46fd1a4271c1050ea0a499d/contract';
import endContract from '../../snapshots/ed169b868f7d251835e90314f617ae976bf96391b46fd1a4271c1050ea0a499d/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'Device',
        column: col('languages', 'text[]', {
          default: lit([]),
          codecRef: { codecId: 'pg/text@1', many: true },
        }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
