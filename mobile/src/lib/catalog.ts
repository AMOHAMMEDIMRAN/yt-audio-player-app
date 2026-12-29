import { authHeaders, fullUrl } from './access';
import { api, type Track } from './api';

export const getLanguages = () => api<string[]>('/yt/languages');
export const getTrending = (language: string) =>
  api<Track[]>(`/yt/trending?language=${encodeURIComponent(language)}`);
export const getArtists = (languages: string[]) =>
  api<string[]>(`/yt/artists?languages=${encodeURIComponent(languages.join(','))}`);
export const getArtistSongs = (name: string) =>
  api<Track[]>(`/yt/artists/songs?name=${encodeURIComponent(name)}`);
export const artistImage = (name: string) =>
  ({
    uri: fullUrl(`/api/v1/yt/artists/image?name=${encodeURIComponent(name)}`),
    headers: authHeaders(),
  });
