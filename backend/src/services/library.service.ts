import { db, orm } from "../database/db";
import { AppError } from "../utils/appError";
import { toTrack, type SongInput } from "../utils/track";
import { decay, playScore, WEIGHT } from "../utils/taste";
import { YoutubeService } from "./youtube.service";

const HISTORY_SIZE = 50;

const saveSongs = async (songs: SongInput[]) => {
  if (songs.length) await orm.Song.createAndCount(songs, { onConflict: "skip" });
};

async function ownPlaylist(deviceId: string, id: string) {
  const playlist = await orm.Playlist.where({ id, deviceId }).first();
  if (!playlist) throw new AppError("Playlist not found", 404);
  return playlist;
}

const playlistsOf = (deviceId: string) =>
  orm.Playlist.where({ deviceId })
    .include("songs", (songs) => songs.include("song").orderBy((s) => s.position.asc()))
    .orderBy((p) => p.createdAt.desc())
    .all();

export class LibraryService {
  static async updateProfile(
    deviceId: string,
    { name, languages }: { name?: string; languages?: string[] },
  ) {
    const changes = { ...(name && { name }), ...(languages && { languages }) };
    await orm.Device.where({ id: deviceId }).updateFirst(changes);
  }

  static async getLibrary(deviceId: string) {
    const [device, favorites, plays, playlists] = await Promise.all([
      orm.Device.where({ id: deviceId }).first(),
      orm.Favorite.where({ deviceId })
        .include("song")
        .orderBy((f) => f.createdAt.desc())
        .all(),
      orm.ListenEvent.where({ deviceId, kind: "play" })
        .include("song")
        .orderBy((e) => e.createdAt.desc())
        .limit(300)
        .all(),
      playlistsOf(deviceId),
    ]);

    const recent = new Map(plays.map((p) => [p.videoId, p.song]));

    return {
      name: device!.name,
      languages: device!.languages,
      favorites: favorites.map((f) => toTrack(f.song)),
      history: [...recent.values()].slice(0, HISTORY_SIZE).map(toTrack),
      playlists: playlists.map((p) => ({
        id: p.id,
        name: p.name,
        tracks: p.songs.map((s) => toTrack(s.song)),
      })),
    };
  }

  static async addFavorite(deviceId: string, song: SongInput) {
    await saveSongs([song]);
    await orm.Favorite.createAndCount([{ deviceId, videoId: song.videoId }], {
      onConflict: "skip",
    });
  }

  static async removeFavorite(deviceId: string, videoId: string) {
    await orm.Favorite.where({ deviceId, videoId }).deleteAndCount();
  }

  static async addEvent(
    deviceId: string,
    song: SongInput,
    kind: "play" | "download",
    listened: number,
  ) {
    await saveSongs([song]);
    await orm.ListenEvent.create({ deviceId, videoId: song.videoId, kind, listened });
  }

  static async clearEvents(deviceId: string) {
    await orm.ListenEvent.where({ deviceId }).deleteAndCount();
  }

  static async createPlaylist(deviceId: string, name: string, songs: SongInput[]) {
    const unique = [...new Map(songs.map((s) => [s.videoId, s])).values()];
    await saveSongs(unique);

    // A playlist and its songs are saved together or not at all.
    return db.transaction(async (tx) => {
      const { id } = await tx.orm.public.Playlist.create({ deviceId, name });
      if (unique.length) {
        await tx.orm.public.PlaylistSong.createAndCount(
          unique.map((s, position) => ({ playlistId: id, videoId: s.videoId, position })),
        );
      }
      return { id };
    });
  }

  static async renamePlaylist(deviceId: string, id: string, name: string) {
    await ownPlaylist(deviceId, id);
    await orm.Playlist.where({ id }).updateFirst({ name });
  }

  static async deletePlaylist(deviceId: string, id: string) {
    await ownPlaylist(deviceId, id);
    await orm.Playlist.where({ id }).deleteAndCount();
  }

  static async addSong(deviceId: string, playlistId: string, song: SongInput) {
    await ownPlaylist(deviceId, playlistId);
    await saveSongs([song]);
    const { last } = await orm.PlaylistSong.where({ playlistId }).aggregate((agg) => ({
      last: agg.max("position"),
    }));
    await orm.PlaylistSong.createAndCount(
      [{ playlistId, videoId: song.videoId, position: (last ?? -1) + 1 }],
      { onConflict: "skip" },
    );
  }

  static async removeSong(deviceId: string, playlistId: string, videoId: string) {
    await ownPlaylist(deviceId, playlistId);
    await orm.PlaylistSong.where({ playlistId, videoId }).deleteAndCount();
  }

  /** Positive means liked, negative means usually skipped. */
  static async scores(deviceId: string) {
    const [events, favorites, playlists] = await Promise.all([
      orm.ListenEvent.where({ deviceId })
        .include("song")
        .orderBy((e) => e.createdAt.desc())
        .limit(2000)
        .all(),
      orm.Favorite.where({ deviceId }).all(),
      playlistsOf(deviceId),
    ]);

    const scores = new Map<string, number>();
    const add = (videoId: string, value: number) =>
      scores.set(videoId, (scores.get(videoId) ?? 0) + value);

    for (const e of events) {
      const value =
        e.kind === "download" ? WEIGHT.download : playScore(e.listened, e.song.duration);
      add(e.videoId, value * decay(e.createdAt));
    }
    for (const f of favorites) add(f.videoId, WEIGHT.favorite);
    for (const p of playlists) {
      for (const s of p.songs) add(s.videoId, WEIGHT.playlist);
    }

    return { scores, recent: new Set(events.slice(0, 50).map((e) => e.videoId)) };
  }

  /** YouTube's mix for a song, without songs this person skips and liked ones first. */
  static async autoplay(deviceId: string, videoId: string) {
    const [mix, { scores }] = await Promise.all([
      YoutubeService.getMix(videoId),
      this.scores(deviceId),
    ]);
    const score = (id: string) => scores.get(id) ?? 0;

    return mix
      .map((song, place) => ({ song, rank: place - Math.min(score(song.videoId), 5) * 3 }))
      .filter(({ song }) => score(song.videoId) >= 0)
      .sort((a, b) => a.rank - b.rank)
      .map(({ song }) => toTrack(song));
  }

  /** "Made for you": songs that show up in the mixes of the favourite songs. */
  static async recommendations(deviceId: string) {
    const { scores, recent } = await this.scores(deviceId);
    const seeds = [...scores]
      .filter(([, value]) => value > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([id]) => id);

    const mixes = await Promise.allSettled(seeds.map((id) => YoutubeService.getMix(id)));
    const found = new Map<string, { song: SongInput; hits: number; place: number }>();

    for (const mix of mixes) {
      if (mix.status !== "fulfilled") continue;
      mix.value.forEach((song, place) => {
        const id = song.videoId;
        if (recent.has(id) || seeds.includes(id) || (scores.get(id) ?? 0) < 0) return;
        const entry = found.get(id);
        if (entry) entry.hits += 1;
        else found.set(id, { song, hits: 1, place });
      });
    }

    return [...found.values()]
      .sort((a, b) => b.hits - a.hits || a.place - b.place)
      .slice(0, 30)
      .map(({ song }) => toTrack(song));
  }
}
