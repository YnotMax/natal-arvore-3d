export type ThemeMode = 'classic';

export type MotifMode =
  | 'none'
  | 'fairy'
  | 'reindeer'
  | 'snowflake'
  | 'bell'
  | 'santa'
  | 'sleigh';

export interface SceneControlState {
  isScattered: boolean;
  theme: ThemeMode;
  motif: MotifMode;
  showSnow: boolean;
  showMeteors: boolean;
}
