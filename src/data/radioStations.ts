import { EqPreset, MusicStyleOption, RadioStation } from '../types/player';

export const MUSIC_STYLES: MusicStyleOption[] = [
  {
    id: 'todos',
    label: 'Todos os Estilos',
    shortLabel: 'Todos',
    eqPresetId: 'flat',
    description: 'Todas as estações e pastas carregadas',
  },
  {
    id: 'rock',
    label: 'Rock & Indie',
    shortLabel: 'Rock',
    eqPresetId: 'rock',
    description: 'Guitarras clássicas, alternativo e indie rock',
  },
  {
    id: 'eletronica',
    label: 'Eletrônica & Synth',
    shortLabel: 'Eletrônica',
    eqPresetId: 'electronic',
    description: 'House, ambient, synthwave e batidas digitais',
  },
  {
    id: 'lofi',
    label: 'Lo-Fi & Chill',
    shortLabel: 'Lo-Fi',
    eqPresetId: 'warm',
    description: 'Batidas relaxantes, downtempo e grooves suaves',
  },
  {
    id: 'jazz',
    label: 'Jazz & Blues',
    shortLabel: 'Jazz',
    eqPresetId: 'jazz',
    description: 'Jazz acústico, nu-jazz, soul e improvisos',
  },
  {
    id: 'mpb',
    label: 'MPB & Brasileira',
    shortLabel: 'MPB',
    eqPresetId: 'vocal',
    description: 'Bossa nova, samba, MPB e ritmos brasileiros',
  },
  {
    id: 'pop',
    label: 'Pop & Hits',
    shortLabel: 'Pop',
    eqPresetId: 'pop',
    description: 'Pop contemporâneo, clássicos e sucessos',
  },
  {
    id: 'hiphop',
    label: 'Hip-Hop & R&B',
    shortLabel: 'Hip-Hop',
    eqPresetId: 'bass',
    description: 'Beats urbanos, boom bap, R&B e soul moderno',
  },
  {
    id: 'folk',
    label: 'Folk & Country',
    shortLabel: 'Folk',
    eqPresetId: 'vocal',
    description: 'Violão acústico, folk americano e raízes',
  },
  {
    id: 'classica',
    label: 'Clássica & Instrumental',
    shortLabel: 'Clássica',
    eqPresetId: 'classic',
    description: 'Orquestra, piano solo e trilhas sonoras',
  },
];

export const EQ_PRESETS: EqPreset[] = [
  { id: 'flat', name: 'Flat (Padrão)', bands: [0, 0, 0, 0, 0] },
  { id: 'rock', name: 'Rock', bands: [4, 2, -1, 3, 4] },
  { id: 'electronic', name: 'Eletrônica', bands: [5, 3, 0, 2, 4] },
  { id: 'jazz', name: 'Jazz', bands: [2, 1, 2, 3, 2] },
  { id: 'vocal', name: 'Vocal / MPB', bands: [-2, 1, 4, 3, 1] },
  { id: 'bass', name: 'Graves Reforçados', bands: [6, 4, 0, -1, 1] },
  { id: 'warm', name: 'Fita Cassete Quente', bands: [3, 2, 1, -2, -3] },
  { id: 'pop', name: 'Pop Brilhante', bands: [2, 1, 2, 3, 3] },
  { id: 'classic', name: 'Acústica Clássica', bands: [1, 0, 1, 2, 3] },
];

export const RADIO_STATIONS: RadioStation[] = [
  {
    id: 'radio-luna-principal',
    name: 'Rádio LUNA',
    frequency: 'Ao vivo',
    country: 'Brasil',
    style: 'lofi',
    bitrate: '128Kbit',
    codec: 'MP3',
    sampleRate: '44100Hz',
    streamUrl: '/listen/luna/radio.mp3',
    description: 'Transmissão oficial Rádio LUNA · músicas diversas, 24 horas por dia',
  },
];
