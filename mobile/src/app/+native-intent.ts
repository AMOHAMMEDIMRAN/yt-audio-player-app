// Sharing into the app opens it with an internal link, which is not a screen.
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  return path.includes('expo-sharing') ? '/' : path;
}
