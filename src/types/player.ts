export type PlayerTab = 'radio' | 'folders';

export type ChassisSkin = 'gold' | 'charcoal' | 'silver';

export type MusicStyleId =
  | 'todos'
  | 'rock'
  | 'mpb'
  | 'eletronica'
  | 'jazz'
  | 'lofi'
  | 'pop'
  | 'hiphop'
  | 'folk'
  | 'classica';

export interface MusicStyleOption {
  id: MusicStyleId;
  label: string;
  shortLabel: string;
  eqPresetId: string;
  description: string;
}

export interface RadioStation {
  id: string;
  name: string;
  frequency: string;
  country: string;
  style: Exclude<MusicStyleId, 'todos'>;
  bitrate: string;
  codec: string;
  sampleRate: string;
  streamUrl: string;
  description: string;
  isCustom?: boolean;
}

export interface LocalTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  folderPath: string;
  folderName: string;
  style: Exclude<MusicStyleId, 'todos'>;
  duration: number;
  fileUrl: string;
  fileName: string;
  fileSize: number;
  sampleRate: string;
  bitrate: string;
  codec: string;
  isDemo?: boolean;
}

export interface EqPreset {
  id: string;
  name: string;
  bands: [number, number, number, number, number];
}

export type RepeatMode = 'off' | 'all' | 'one';
