#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/848475792abfa497d83ed6f2347751dbb63a5a642fbb39ada7e0c189120136cd/contract';
import endContract from '../../snapshots/848475792abfa497d83ed6f2347751dbb63a5a642fbb39ada7e0c189120136cd/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  col,
  fn,
  lit,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<never, End> {
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createSchema({ schema: 'public' }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'EventKind',
        members: ['play', 'download'],
      }),
      this.createTable({
        schema: 'public',
        table: 'Device',
        columns: [
          col('createdAt', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('name', 'text', {
            notNull: true,
            default: lit('My phone'),
            codecRef: { codecId: 'pg/text@1' },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Favorite',
        columns: [
          col('createdAt', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('deviceId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('videoId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['deviceId', 'videoId'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'ListenEvent',
        columns: [
          col('createdAt', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('deviceId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('kind', '"EventKind"', {
            notNull: true,
            default: lit('play'),
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'EventKind' } },
          }),
          col('listened', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('videoId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Playlist',
        columns: [
          col('createdAt', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('deviceId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'PlaylistSong',
        columns: [
          col('playlistId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('position', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('videoId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['playlistId', 'videoId'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Song',
        columns: [
          col('duration', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('title', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('videoId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['videoId'])],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ListenEvent',
        index: 'ListenEvent_deviceId_createdAt_idx',
        columns: ['deviceId', { name: 'createdAt', direction: 'desc' }],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Playlist',
        index: 'Playlist_deviceId_idx',
        columns: ['deviceId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Favorite',
        foreignKey: {
          name: 'Favorite_deviceId_fkey',
          columns: ['deviceId'],
          references: { schema: 'public', table: 'Device', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Favorite',
        foreignKey: {
          name: 'Favorite_videoId_fkey',
          columns: ['videoId'],
          references: { schema: 'public', table: 'Song', columns: ['videoId'] },
          onDelete: 'restrict',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ListenEvent',
        foreignKey: {
          name: 'ListenEvent_deviceId_fkey',
          columns: ['deviceId'],
          references: { schema: 'public', table: 'Device', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ListenEvent',
        foreignKey: {
          name: 'ListenEvent_videoId_fkey',
          columns: ['videoId'],
          references: { schema: 'public', table: 'Song', columns: ['videoId'] },
          onDelete: 'restrict',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Playlist',
        foreignKey: {
          name: 'Playlist_deviceId_fkey',
          columns: ['deviceId'],
          references: { schema: 'public', table: 'Device', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'PlaylistSong',
        foreignKey: {
          name: 'PlaylistSong_playlistId_fkey',
          columns: ['playlistId'],
          references: { schema: 'public', table: 'Playlist', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'PlaylistSong',
        foreignKey: {
          name: 'PlaylistSong_videoId_fkey',
          columns: ['videoId'],
          references: { schema: 'public', table: 'Song', columns: ['videoId'] },
          onDelete: 'restrict',
          onUpdate: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
