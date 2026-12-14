import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FolderOpen,
  Heart,
  Music,
  Palette,
  Pause,
  Play,
  Plus,
  Radio,
  Repeat,
  Repeat1,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
  Sliders,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import { AmberLcdDisplay } from './components/AmberLcdDisplay';
import { CassetteDeck } from './components/CassetteDeck';
import { EqualizerPanel } from './components/EqualizerPanel';
import { HorizontalVolumeSlider } from './components/HorizontalVolumeSlider';
import { SpeakerUnit } from './components/SpeakerUnit';
import { StylesMenu } from './components/StylesMenu';
import { EQ_PRESETS, MUSIC_STYLES, RADIO_STATIONS } from './data/radioStations';
import {
  ChassisSkin,
  EqPreset,
  LocalTrack,
  MusicStyleId,
  PlayerTab,
  RadioStation,
  RepeatMode,
} from './types/player';
import {
  createDemoTapeTracks,
  extractAudioTags,
  formatTime,
  getCodecFromFilename,
  inferStyleFromText,
} from './utils/audioUtils';

const STORAGE_CUSTOM_RADIOS = 'k7_radio_custom_stations_v1';
const STORAGE_FAVORITE_RADIOS = 'k7_radio_favorites_v1';
const STORAGE_SKIN = 'k7_radio_skin_v1';

const EQ_FREQUENCIES = [60, 230, 910, 3600, 14000];
const SPEED_OPTIONS = [1, 1.1, 1.25] as const;

export default function App() {
  // Primary mode & skin
  const [activeTab, setActiveTab] = useState<PlayerTab>('folders');
  const [skin, setSkin] = useState<ChassisSkin>(() => {
    const saved = localStorage.getItem(STORAGE_SKIN);
    return saved === 'gold' || saved === 'charcoal' || saved === 'silver' ? saved : 'charcoal';
  });

  // Musical style filter
  const [selectedStyle, setSelectedStyle] = useState<MusicStyleId>('todos');
  const [autoSyncEq, setAutoSyncEq] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Radio state
  const [customStations, setCustomStations] = useState<RadioStation[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_CUSTOM_RADIOS);
      return raw ? (JSON.parse(raw) as RadioStation[]) : [];
    } catch {
      return [];
    }
  });
  const [favoriteStationIds, setFavoriteStationIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_FAVORITE_RADIOS);
      return raw ? (JSON.parse(raw) as string[]) : ['radio-luna-principal', 'radioparadise-main'];
    } catch {
      return [];
    }
  });
  const [onlyFavoriteRadios, setOnlyFavoriteRadios] = useState<boolean>(false);
  const [currentStationId, setCurrentStationId] = useState<string>(RADIO_STATIONS[0].id);
  const [radioStreamError, setRadioStreamError] = useState<string | null>(null);
  const [showAddRadioForm, setShowAddRadioForm] = useState<boolean>(false);
  const [newRadioName, setNewRadioName] = useState('');
  const [newRadioUrl, setNewRadioUrl] = useState('');
  const [newRadioStyle, setNewRadioStyle] = useState<Exclude<MusicStyleId, 'todos'>>('rock');

  // Local folders & tracks state
  const [localTracks, setLocalTracks] = useState<LocalTrack[]>(() => createDemoTapeTracks());
  const [selectedFolder, setSelectedFolder] = useState<string>('ALL');
  const [currentTrackId, setCurrentTrackId] = useState<string>('demo-lofi-1');
  const [favoriteTrackIds, setFavoriteTrackIds] = useState<string[]>([]);
  const [isScanningFolder, setIsScanningFolder] = useState<boolean>(false);
  const [isDraggingFiles, setIsDraggingFiles] = useState<boolean>(false);

  // Playback & hardware state
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isBuffering, setIsBuffering] = useState<boolean>(false);
  const [volume, setVolume] = useState<number>(78);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [durationSeconds, setDurationSeconds] = useState<number>(18);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('all');
  const [shuffleEnabled, setShuffleEnabled] = useState<boolean>(false);
  const [speedIndex, setSpeedIndex] = useState<number>(0);

  // Equalizer state
  const [showEqPanel, setShowEqPanel] = useState<boolean>(false);
  const [eqEnabled, setEqEnabled] = useState<boolean>(true);
  const [bassBoost, setBassBoost] = useState<boolean>(false);
  const [virtualizer, setVirtualizer] = useState<boolean>(false);
  const [activeEqPresetId, setActiveEqPresetId] = useState<string>('flat');
  const [eqBands, setEqBands] = useState<[number, number, number, number, number]>([0, 0, 0, 0, 0]);

  // Audio refs & Web Audio graph
  const localAudioRef = useRef<HTMLAudioElement | null>(null);
  const radioAudioRef = useRef<HTMLAudioElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const filesInputRef = useRef<HTMLInputElement | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const eqFiltersRef = useRef<BiquadFilterNode[]>([]);
  const bassFilterRef = useRef<BiquadFilterNode | null>(null);
  const virtFilterRef = useRef<BiquadFilterNode | null>(null);
  const mediaSourceConnectedRef = useRef<boolean>(false);
  const radioSourceConnectedRef = useRef<boolean>(false);
  const radioTimerRef = useRef<number | null>(null);

  // Combined stations & tracks
  const allStations = useMemo(
    () => [...customStations, ...RADIO_STATIONS],
    [customStations]
  );

  const currentStation = useMemo(
    () => allStations.find((s) => s.id === currentStationId) || allStations[0] || null,
    [allStations, currentStationId]
  );

  const currentTrack = useMemo(
    () => localTracks.find((t) => t.id === currentTrackId) || localTracks[0] || null,
    [localTracks, currentTrackId]
  );

  const folderNames = useMemo(() => {
    const names = Array.from(new Set(localTracks.map((t) => t.folderName)));
    return names;
  }, [localTracks]);

  const filteredStations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allStations.filter((station) => {
      if (selectedStyle !== 'todos' && station.style !== selectedStyle) return false;
      if (onlyFavoriteRadios && !favoriteStationIds.includes(station.id)) return false;
      if (q) {
        return (
          station.name.toLowerCase().includes(q) ||
          station.description.toLowerCase().includes(q) ||
          station.frequency.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [allStations, selectedStyle, onlyFavoriteRadios, favoriteStationIds, searchQuery]);

  const filteredTracks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return localTracks.filter((track) => {
      if (selectedFolder !== 'ALL' && track.folderName !== selectedFolder) return false;
      if (selectedStyle !== 'todos' && track.style !== selectedStyle) return false;
      if (q) {
        return (
          track.title.toLowerCase().includes(q) ||
          track.artist.toLowerCase().includes(q) ||
          track.folderName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [localTracks, selectedFolder, selectedStyle, searchQuery]);

  const countsByStyle = useMemo(() => {
    const counts = {} as Record<MusicStyleId, number>;
    for (const style of MUSIC_STYLES) {
      if (style.id === 'todos') {
        counts[style.id] = activeTab === 'radio' ? allStations.length : localTracks.length;
      } else {
        counts[style.id] =
          activeTab === 'radio'
            ? allStations.filter((s) => s.style === style.id).length
            : localTracks.filter((t) => t.style === style.id).length;
      }
    }
    return counts;
  }, [activeTab, allStations, localTracks]);

  // Persist user preferences
  useEffect(() => {
    localStorage.setItem(STORAGE_SKIN, skin);
  }, [skin]);

  useEffect(() => {
    localStorage.setItem(STORAGE_CUSTOM_RADIOS, JSON.stringify(customStations));
  }, [customStations]);

  useEffect(() => {
    localStorage.setItem(STORAGE_FAVORITE_RADIOS, JSON.stringify(favoriteStationIds));
  }, [favoriteStationIds]);

  // Initialize shared Web Audio Graph (5-band EQ + Bass + Virtualizer + Analyser) for both local & radio audio
  const ensureAudioGraph = useCallback((target: 'local' | 'radio' = 'local') => {
    if (!audioCtxRef.current) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      audioCtxRef.current = new Ctx();
    }

    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    if (eqFiltersRef.current.length === 0) {
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.78;

      const filters = EQ_FREQUENCIES.map((freq, index) => {
        const filter = ctx.createBiquadFilter();
        filter.type =
          index === 0 ? 'lowshelf' : index === EQ_FREQUENCIES.length - 1 ? 'highshelf' : 'peaking';
        filter.frequency.value = freq;
        filter.Q.value = 1.1;
        filter.gain.value = 0;
        return filter;
      });

      const bassNode = ctx.createBiquadFilter();
      bassNode.type = 'lowshelf';
      bassNode.frequency.value = 95;
      bassNode.gain.value = 0;

      const virtNode = ctx.createBiquadFilter();
      virtNode.type = 'highshelf';
      virtNode.frequency.value = 5500;
      virtNode.gain.value = 0;

      for (let i = 0; i < filters.length - 1; i++) {
        filters[i].connect(filters[i + 1]);
      }
      filters[filters.length - 1].connect(bassNode);
      bassNode.connect(virtNode);
      virtNode.connect(analyser);
      analyser.connect(ctx.destination);

      eqFiltersRef.current = filters;
      bassFilterRef.current = bassNode;
      virtFilterRef.current = virtNode;
      analyserRef.current = analyser;
    }

    const entryNode = eqFiltersRef.current[0];
    if (!entryNode) return;

    if (target === 'local' && localAudioRef.current && !mediaSourceConnectedRef.current) {
      try {
        const source = ctx.createMediaElementSource(localAudioRef.current);
        source.connect(entryNode);
        mediaSourceConnectedRef.current = true;
      } catch {
        // Fallback: native HTML5 audio plays directly
      }
    }

    if (target === 'radio' && radioAudioRef.current && !radioSourceConnectedRef.current) {
      try {
        const source = ctx.createMediaElementSource(radioAudioRef.current);
        source.connect(entryNode);
        radioSourceConnectedRef.current = true;
      } catch {
        // Fallback: native HTML5 audio plays directly
      }
    }
  }, []);

  // Sync EQ gains to Web Audio filters
  useEffect(() => {
    eqFiltersRef.current.forEach((filter, idx) => {
      filter.gain.value = eqEnabled ? eqBands[idx] : 0;
    });
    if (bassFilterRef.current) {
      bassFilterRef.current.gain.value = bassBoost ? 6 : 0;
    }
    if (virtFilterRef.current) {
      virtFilterRef.current.gain.value = virtualizer ? 4.5 : 0;
    }
  }, [eqBands, eqEnabled, bassBoost, virtualizer]);

  // Sync volume & playback speed
  useEffect(() => {
    const vol = Math.max(0, Math.min(1, volume / 100));
    if (localAudioRef.current) {
      localAudioRef.current.volume = vol;
      localAudioRef.current.playbackRate = SPEED_OPTIONS[speedIndex];
    }
    if (radioAudioRef.current) {
      radioAudioRef.current.volume = vol;
    }
  }, [volume, speedIndex]);

  // Radio live timer counter
  useEffect(() => {
    if (activeTab === 'radio' && isPlaying && !isBuffering) {
      radioTimerRef.current = window.setInterval(() => {
        setElapsedSeconds((prev) => prev + 1);
      }, 1000);
    }
    return () => {
      if (radioTimerRef.current) {
        clearInterval(radioTimerRef.current);
        radioTimerRef.current = null;
      }
    };
  }, [activeTab, isPlaying, isBuffering]);

  // Play / Pause core handlers
  const stopAllAudio = useCallback(() => {
    if (localAudioRef.current) {
      localAudioRef.current.pause();
    }
    if (radioAudioRef.current) {
      radioAudioRef.current.pause();
      radioAudioRef.current.removeAttribute('src');
      radioAudioRef.current.load();
    }
    setIsPlaying(false);
    setIsBuffering(false);
  }, []);

  const playRadioStation = useCallback(
    async (station: RadioStation) => {
      const radioEl = radioAudioRef.current;
      if (!radioEl) return;

      if (localAudioRef.current) {
        localAudioRef.current.pause();
      }

      ensureAudioGraph('radio');
      setActiveTab('radio');
      setCurrentStationId(station.id);
      setRadioStreamError(null);
      setIsBuffering(true);
      setElapsedSeconds(0);
      setIsPlaying(true);

      // Estações com URL relativa (própria origem, ex.: nosso stream da Rádio LUNA
      // repassado pelo servidor local) tocam direto, sem passar pelo proxy genérico
      // de streams externos (que bloqueia endereços internos por segurança).
      const proxiedUrl = station.streamUrl.startsWith('/')
        ? station.streamUrl
        : `/api/radio-stream?url=${encodeURIComponent(station.streamUrl)}`;

      try {
        radioEl.src = proxiedUrl;
        radioEl.volume = volume / 100;
        await radioEl.play();
        setIsBuffering(false);
      } catch {
        setIsBuffering(false);
        setIsPlaying(false);
        setRadioStreamError(
          `Não foi possível reproduzir "${station.name}". Tente outra estação ou verifique sua conexão.`
        );
      }
    },
    [ensureAudioGraph, volume]
  );

  const playLocalTrack = useCallback(
    async (track: LocalTrack) => {
      const localEl = localAudioRef.current;
      if (!localEl) return;

      if (radioAudioRef.current) {
        radioAudioRef.current.pause();
        radioAudioRef.current.removeAttribute('src');
      }

      ensureAudioGraph('local');
      setActiveTab('folders');
      setCurrentTrackId(track.id);
      setRadioStreamError(null);
      setIsBuffering(false);

      if (localEl.src !== track.fileUrl) {
        localEl.src = track.fileUrl;
        setElapsedSeconds(0);
      }
      localEl.volume = volume / 100;
      localEl.playbackRate = SPEED_OPTIONS[speedIndex];

      try {
        await localEl.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      }
    },
    [ensureAudioGraph, speedIndex, volume]
  );

  const handleTogglePlayPause = useCallback(async () => {
    if (activeTab === 'radio') {
      const radioEl = radioAudioRef.current;
      if (!radioEl || !currentStation) return;

      if (isPlaying) {
        radioEl.pause();
        setIsPlaying(false);
        setIsBuffering(false);
      } else {
        await playRadioStation(currentStation);
      }
    } else {
      const localEl = localAudioRef.current;
      if (!localEl || !currentTrack) return;

      ensureAudioGraph('local');

      if (isPlaying) {
        localEl.pause();
        setIsPlaying(false);
      } else {
        if (!localEl.src || localEl.src !== currentTrack.fileUrl) {
          localEl.src = currentTrack.fileUrl;
        }
        localEl.playbackRate = SPEED_OPTIONS[speedIndex];
        try {
          await localEl.play();
          setIsPlaying(true);
        } catch {
          setIsPlaying(false);
        }
      }
    }
  }, [
    activeTab,
    currentStation,
    currentTrack,
    ensureAudioGraph,
    isPlaying,
    playRadioStation,
    speedIndex,
  ]);

  const handleStop = useCallback(() => {
    stopAllAudio();
    if (localAudioRef.current) {
      localAudioRef.current.currentTime = 0;
    }
    setElapsedSeconds(0);
  }, [stopAllAudio]);

  const handleNext = useCallback(() => {
    if (activeTab === 'radio') {
      const list = filteredStations.length > 0 ? filteredStations : allStations;
      if (list.length === 0) return;
      const idx = list.findIndex((s) => s.id === currentStationId);
      const nextIdx = shuffleEnabled
        ? Math.floor(Math.random() * list.length)
        : (idx + 1) % list.length;
      void playRadioStation(list[nextIdx]);
    } else {
      const list = filteredTracks.length > 0 ? filteredTracks : localTracks;
      if (list.length === 0) return;
      const idx = list.findIndex((t) => t.id === currentTrackId);
      const nextIdx = shuffleEnabled
        ? Math.floor(Math.random() * list.length)
        : (idx + 1) % list.length;
      void playLocalTrack(list[nextIdx]);
    }
  }, [
    activeTab,
    allStations,
    currentStationId,
    currentTrackId,
    filteredStations,
    filteredTracks,
    localTracks,
    playLocalTrack,
    playRadioStation,
    shuffleEnabled,
  ]);

  const handlePrevious = useCallback(() => {
    if (activeTab === 'radio') {
      const list = filteredStations.length > 0 ? filteredStations : allStations;
      if (list.length === 0) return;
      const idx = list.findIndex((s) => s.id === currentStationId);
      const prevIdx = (idx - 1 + list.length) % list.length;
      void playRadioStation(list[prevIdx]);
    } else {
      const localEl = localAudioRef.current;
      if (localEl && localEl.currentTime > 3) {
        localEl.currentTime = 0;
        setElapsedSeconds(0);
        return;
      }
      const list = filteredTracks.length > 0 ? filteredTracks : localTracks;
      if (list.length === 0) return;
      const idx = list.findIndex((t) => t.id === currentTrackId);
      const prevIdx = (idx - 1 + list.length) % list.length;
      void playLocalTrack(list[prevIdx]);
    }
  }, [
    activeTab,
    allStations,
    currentStationId,
    currentTrackId,
    filteredStations,
    filteredTracks,
    localTracks,
    playLocalTrack,
    playRadioStation,
  ]);

  // Handle track ended
  const handleTrackEnded = useCallback(() => {
    const list = filteredTracks.length > 0 ? filteredTracks : localTracks;
    if (repeatMode === 'one' && localAudioRef.current) {
      localAudioRef.current.currentTime = 0;
      void localAudioRef.current.play();
      return;
    }

    const idx = list.findIndex((t) => t.id === currentTrackId);
    if (idx === -1 || list.length === 0) {
      setIsPlaying(false);
      return;
    }

    if (!shuffleEnabled && repeatMode === 'off' && idx === list.length - 1) {
      setIsPlaying(false);
      return;
    }

    const nextIdx = shuffleEnabled
      ? Math.floor(Math.random() * list.length)
      : (idx + 1) % list.length;
    void playLocalTrack(list[nextIdx]);
  }, [currentTrackId, filteredTracks, localTracks, playLocalTrack, repeatMode, shuffleEnabled]);

  // Switching tabs pauses the inactive mode cleanly
  const handleSwitchTab = (nextTab: PlayerTab) => {
    if (nextTab === activeTab) return;
    stopAllAudio();
    setElapsedSeconds(0);
    setRadioStreamError(null);
    setActiveTab(nextTab);
  };

  // Musical Style Selection + Optional Auto-EQ
  const handleSelectStyle = (style: MusicStyleId) => {
    setSelectedStyle(style);
    if (autoSyncEq) {
      const styleMeta = MUSIC_STYLES.find((s) => s.id === style);
      const preset = EQ_PRESETS.find((p) => p.id === styleMeta?.eqPresetId);
      if (preset) {
        setEqBands([...preset.bands]);
        setActiveEqPresetId(preset.id);
      }
    }
  };

  // Load files from folder input / file input / drag & drop
  const processIncomingFiles = async (fileList: FileList | File[]) => {
    const audioFiles = Array.from(fileList).filter((file) => {
      if (file.type.startsWith('audio/')) return true;
      return /\.(mp3|wav|ogg|flac|m4a|aac|opus|wma)$/i.test(file.name);
    });

    if (audioFiles.length === 0) return;

    setIsScanningFolder(true);
    const parsedTracks: LocalTrack[] = [];

    for (let i = 0; i < audioFiles.length; i++) {
      const file = audioFiles[i];
      const relPath = (file as File & { webkitRelativePath?: string }).webkitRelativePath || '';
      const segments = relPath.split('/').filter(Boolean);
      const folderName = segments.length >= 2 ? segments[segments.length - 2] : 'Músicas Selecionadas';
      const folderPath = segments.length >= 2 ? segments.slice(0, -1).join('/') : folderName;

      const tags = await extractAudioTags(file, folderName);
      const fileUrl = URL.createObjectURL(file);
      const inferredStyle = inferStyleFromText(`${folderPath} ${tags.genre} ${tags.artist} ${tags.title}`);

      parsedTracks.push({
        id: `local-${Date.now()}-${i}-${file.name}`,
        title: tags.title,
        artist: tags.artist,
        album: tags.album,
        folderPath,
        folderName,
        style: inferredStyle,
        duration: 0,
        fileUrl,
        fileName: file.name,
        fileSize: file.size,
        sampleRate: '44100Hz',
        bitrate: 'MP3/HQ',
        codec: getCodecFromFilename(file.name),
        isDemo: false,
      });
    }

    setLocalTracks((prev) => {
      const withoutDemo = prev.filter((t) => !t.isDemo);
      return [...withoutDemo, ...parsedTracks];
    });
    setSelectedFolder('ALL');
    setSelectedStyle('todos');
    setIsScanningFolder(false);

    if (parsedTracks[0]) {
      void playLocalTrack(parsedTracks[0]);
    }
  };

  const handleOpenFolderPicker = async () => {
    // Prefer modern File System Access API when supported & allowed, fallback to webkitdirectory
    const win = window as unknown as {
      showDirectoryPicker?: () => Promise<FileSystemDirectoryHandle>;
    };

    if (typeof win.showDirectoryPicker === 'function') {
      try {
        const dirHandle = await win.showDirectoryPicker();
        setIsScanningFolder(true);
        const collected: File[] = [];

        const walk = async (handle: FileSystemDirectoryHandle, pathPrefix: string) => {
          for await (const entry of (
            handle as unknown as { values: () => AsyncIterable<FileSystemHandle> }
          ).values()) {
            if (entry.kind === 'file') {
              const fileHandle = entry as FileSystemFileHandle;
              const file = await fileHandle.getFile();
              Object.defineProperty(file, 'webkitRelativePath', {
                value: `${pathPrefix}/${file.name}`,
                configurable: true,
              });
              collected.push(file);
            } else if (entry.kind === 'directory') {
              await walk(entry as FileSystemDirectoryHandle, `${pathPrefix}/${entry.name}`);
            }
          }
        };

        await walk(dirHandle, dirHandle.name);
        if (collected.length > 0) {
          await processIncomingFiles(collected);
          return;
        }
        setIsScanningFolder(false);
      } catch {
        setIsScanningFolder(false);
        // Fallback to standard folder input if user dismissed or iframe blocked File System Access API
      }
    }

    folderInputRef.current?.click();
  };

  const handleAddCustomRadio = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedUrl = newRadioUrl.trim();
    const trimmedName = newRadioName.trim();
    if (!trimmedUrl || !trimmedName) return;

    const newStation: RadioStation = {
      id: `custom-${Date.now()}`,
      name: trimmedName,
      frequency: 'WEB FM',
      country: 'Personalizada',
      style: newRadioStyle,
      bitrate: 'LIVE',
      codec: 'STREAM',
      sampleRate: '44100Hz',
      streamUrl: trimmedUrl,
      description: 'Estação online adicionada pelo usuário',
      isCustom: true,
    };

    setCustomStations((prev) => [newStation, ...prev]);
    setNewRadioName('');
    setNewRadioUrl('');
    setShowAddRadioForm(false);
    void playRadioStation(newStation);
  };

  const handleRemoveCustomRadio = (id: string) => {
    setCustomStations((prev) => prev.filter((s) => s.id !== id));
    if (currentStationId === id && RADIO_STATIONS[0]) {
      setCurrentStationId(RADIO_STATIONS[0].id);
    }
  };

  const toggleFavoriteStation = (id: string) => {
    setFavoriteStationIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleFavoriteTrack = (id: string) => {
    setFavoriteTrackIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const cycleSkin = () => {
    setSkin((prev) => (prev === 'gold' ? 'charcoal' : prev === 'charcoal' ? 'silver' : 'gold'));
  };

  const cycleRepeat = () => {
    setRepeatMode((prev) => (prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'));
  };

  const cycleSpeed = () => {
    setSpeedIndex((prev) => (prev + 1) % SPEED_OPTIONS.length);
  };

  // Visual theme styles for the hardware deck faceplate
  const deckClass =
    skin === 'gold'
      ? 'deck-brushed-gold text-[#2a1a04]'
      : skin === 'silver'
        ? 'deck-brushed-silver text-stone-900'
        : 'deck-gunmetal text-stone-100';

  const hardwareBtnClass =
    skin === 'gold'
      ? 'btn-hardware-gold text-[#140724]'
      : skin === 'silver'
        ? 'btn-hardware-silver text-[#140724]'
        : 'btn-hardware-dark text-[#facc15]';

  const activeStyleLabel =
    MUSIC_STYLES.find((s) => s.id === selectedStyle)?.shortLabel || 'Todos';

  const progressRatio =
    activeTab === 'folders' && durationSeconds > 0
      ? Math.min(1, elapsedSeconds / durationSeconds)
      : 0;

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#0b0614] via-[#1b0830] to-[#2e0846] text-white flex flex-col">
      {/* Hidden Audio Elements */}
      <audio
        ref={localAudioRef}
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          setElapsedSeconds(el.currentTime || 0);
          if (Number.isFinite(el.duration) && el.duration > 0) {
            setDurationSeconds(el.duration);
          }
        }}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) {
            setDurationSeconds(d);
            setLocalTracks((prev) =>
              prev.map((t) => (t.id === currentTrackId ? { ...t, duration: d } : t))
            );
          }
        }}
        onEnded={handleTrackEnded}
        preload="metadata"
      />

      <audio
        ref={radioAudioRef}
        crossOrigin="anonymous"
        playsInline
        onPlaying={() => {
          setIsBuffering(false);
          setIsPlaying(true);
          setRadioStreamError(null);
        }}
        onWaiting={() => setIsBuffering(true)}
        onError={() => {
          setIsBuffering(false);
          setIsPlaying(false);
          setRadioStreamError(
            'Stream indisponível ou bloqueado pelo servidor da emissora. Tente outra rádio.'
          );
        }}
        preload="none"
      />

      {/* Hidden File & Folder Inputs */}
      <input
        ref={folderInputRef}
        type="file"
        webkitdirectory=""
        multiple
        accept="audio/*"
        className="hidden"
        onChange={(e) => {
          if (e.target.files) {
            void processIncomingFiles(e.target.files);
          }
          e.target.value = '';
        }}
      />
      <input
        ref={filesInputRef}
        type="file"
        multiple
        accept="audio/*"
        className="hidden"
        onChange={(e) => {
          if (e.target.files) {
            void processIncomingFiles(e.target.files);
          }
          e.target.value = '';
        }}
      />

      {/* 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 border-b border-purple-400/20 bg-[#0d0618]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 sm:gap-6 px-3 py-2.5 sm:px-6 sm:py-3">
          <span className="font-display text-lg sm:text-2xl font-bold tracking-wider text-[#f5b800] whitespace-nowrap shrink-0">
            Rádio LUNA
          </span>

          {/* Mode Tabs (Rádio Online | Pastas & Cassete) */}
          <nav
            aria-label="Modos do player"
            className="flex min-w-0 items-center gap-1 rounded-xl bg-[#07030e] p-1 border border-purple-400/20"
          >
            <button
              type="button"
              onClick={() => handleSwitchTab('radio')}
              className={`inline-flex min-h-[38px] sm:min-h-[40px] items-center gap-1.5 rounded-lg px-2.5 sm:px-4 py-1.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'radio'
                  ? 'bg-[#f5b800] text-[#140724] shadow-sm'
                  : 'text-purple-100/80 hover:text-white'
              }`}
            >
              <Radio className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span className="sm:hidden">Rádio</span>
              <span className="hidden sm:inline">Rádio Online</span>
            </button>
            <button
              type="button"
              onClick={() => handleSwitchTab('folders')}
              className={`inline-flex min-h-[38px] sm:min-h-[40px] items-center gap-1.5 rounded-lg px-2.5 sm:px-4 py-1.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'folders'
                  ? 'bg-[#f5b800] text-[#140724] shadow-sm'
                  : 'text-purple-100/80 hover:text-white'
              }`}
            >
              <Music className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span className="sm:hidden">Pastas</span>
              <span className="hidden sm:inline">Pastas &amp; Cassete</span>
            </button>
          </nav>

          {/* Skin Finish Switcher */}
          <button
            type="button"
            onClick={cycleSkin}
            title="Alternar acabamento do aparelho (Roxo, Ouro, Prata)"
            className="inline-flex min-h-[38px] sm:min-h-[40px] items-center gap-1.5 rounded-lg border border-purple-400/25 bg-[#1a0b2e] px-2.5 sm:px-3 py-1.5 text-xs font-medium text-purple-100 transition-colors hover:bg-[#2a114a] cursor-pointer whitespace-nowrap shrink-0"
          >
            <Palette className="h-4 w-4 text-[#f5b800]" />
            <span className="hidden sm:inline">
              {skin === 'gold' ? 'Ouro' : skin === 'charcoal' ? 'Roxo' : 'Prata'}
            </span>
          </button>
        </div>
      </header>

      {/* Main Responsive Hardware Console */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-3 py-4 sm:px-6 sm:py-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[460px_1fr] xl:grid-cols-[490px_1fr] lg:items-start">
          {/* LEFT COLUMN: Physical Hardware Player Unit */}
          <section
            aria-label="Console principal do player"
            className="chassis-matte overflow-hidden rounded-3xl border border-purple-400/25 shadow-[0_24px_50px_rgba(0,0,0,0.82)]"
          >
            {/* Upper Screen & Mechanical Bay */}
            <div className="space-y-4 p-4 sm:p-5">
              {/* Amber Backlit LCD Display (i-Sound Reference) */}
              <AmberLcdDisplay
                isPlaying={isPlaying}
                isBuffering={isBuffering}
                mode={activeTab}
                sampleRate={
                  activeTab === 'radio'
                    ? currentStation?.sampleRate || '44100Hz'
                    : currentTrack?.sampleRate || '44100Hz'
                }
                bitrate={
                  activeTab === 'radio'
                    ? currentStation?.bitrate || '128Kbit'
                    : currentTrack?.bitrate || '192Kbit'
                }
                codec={
                  activeTab === 'radio'
                    ? currentStation?.codec || 'MP3'
                    : currentTrack?.codec || 'WAV'
                }
                elapsedSeconds={elapsedSeconds}
                title={
                  activeTab === 'radio'
                    ? currentStation?.name || 'Rádio LUNA'
                    : currentTrack?.artist || 'Artista Local'
                }
                subtitle={
                  activeTab === 'radio'
                    ? `${currentStation?.frequency || ''} · ${currentStation?.country || ''}`
                    : currentTrack?.title || 'Selecione uma música'
                }
                styleLabel={activeStyleLabel}
                sizeLabel={
                  activeTab === 'folders' && currentTrack
                    ? `${(currentTrack.fileSize / (1024 * 1024)).toFixed(2)} MB`
                    : currentStation?.frequency
                }
                analyserNode={analyserRef.current}
                hasLiveSignal={
                  activeTab === 'folders'
                    ? mediaSourceConnectedRef.current
                    : radioSourceConnectedRef.current
                }
              />

              {/* Active Bay: Speaker Unit (Radio) OR Cassette Deck (Folders) */}
              {activeTab === 'radio' ? (
                <SpeakerUnit
                  station={currentStation}
                  isPlaying={isPlaying}
                  isBuffering={isBuffering}
                  analyserNode={analyserRef.current}
                  hasLiveSignal={radioSourceConnectedRef.current}
                  styleLabel={
                    MUSIC_STYLES.find((s) => s.id === currentStation?.style)?.label || 'Rádio Web'
                  }
                />
              ) : (
                <CassetteDeck
                  artistName={currentTrack?.artist || 'Artista Local'}
                  trackTitle={currentTrack?.title || 'Nenhuma faixa selecionada'}
                  folderName={currentTrack?.folderName || 'Fita Demo'}
                  codec={currentTrack?.codec || 'WAV'}
                  isPlaying={isPlaying}
                  progressRatio={progressRatio}
                  onSelectFolderClick={() => void handleOpenFolderPicker()}
                />
              )}

              {/* Seek Bar & Status Toggles */}
              <div className="rounded-xl bg-[#0e061b] px-3.5 py-2.5 border border-purple-400/20">
                <div className="mb-2 flex items-center justify-between gap-2 text-[11px]">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowEqPanel((v) => !v)}
                      className={`px-2 py-0.5 rounded-xs font-mono-lcd font-bold cursor-pointer ${
                        showEqPanel || eqEnabled
                          ? 'bg-[#f5b800] text-[#140724]'
                          : 'bg-[#26113f] text-purple-200/70'
                      }`}
                    >
                      EQ
                    </button>
                    <button
                      type="button"
                      onClick={() => setBassBoost((v) => !v)}
                      className={`px-2 py-0.5 rounded-xs font-mono-lcd font-bold cursor-pointer ${
                        bassBoost ? 'bg-[#facc15] text-[#140724]' : 'bg-[#26113f] text-purple-200/80'
                      }`}
                    >
                      BASS
                    </button>
                    <button
                      type="button"
                      onClick={() => setVirtualizer((v) => !v)}
                      className={`px-2 py-0.5 rounded-xs font-mono-lcd font-bold cursor-pointer ${
                        virtualizer ? 'bg-[#fde047] text-[#140724]' : 'bg-[#26113f] text-purple-200/80'
                      }`}
                    >
                      VIRT
                    </button>
                  </div>

                  {activeTab === 'folders' ? (
                    <button
                      type="button"
                      onClick={cycleSpeed}
                      title="Velocidade de reprodução"
                      className="rounded-full border border-[#f5b800]/35 bg-[#f5b800]/10 px-2.5 py-0.5 font-mono-lcd text-[11px] font-semibold text-[#facc15] hover:bg-[#f5b800]/20 cursor-pointer"
                    >
                      {SPEED_OPTIONS[speedIndex].toFixed(1)}X
                    </button>
                  ) : (
                    <span className="font-mono-lcd text-[11px] font-semibold text-[#f5b800]">
                      {isPlaying ? 'AO VIVO' : 'STANDBY'}
                    </span>
                  )}
                </div>

                {/* Progress Scrubber */}
                {activeTab === 'folders' ? (
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono-lcd text-xs text-purple-100 w-10">
                      {formatTime(elapsedSeconds)}
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={durationSeconds || 100}
                      step={0.1}
                      value={Math.min(elapsedSeconds, durationSeconds || 100)}
                      aria-label="Posição da música"
                      onChange={(e) => {
                        const nextTime = Number(e.target.value);
                        setElapsedSeconds(nextTime);
                        if (localAudioRef.current) {
                          localAudioRef.current.currentTime = nextTime;
                        }
                      }}
                      className="h-2 flex-1 cursor-pointer appearance-none rounded-full bg-[#2e0c4a] accent-[#f5b800]"
                    />
                    <span className="font-mono-lcd text-xs text-purple-200/70 w-10 text-right">
                      {formatTime(durationSeconds)}
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center justify-between text-xs text-purple-200/75">
                    <span>Transmissão contínua via Internet</span>
                    <span className="font-mono-lcd text-[#facc15]">{formatTime(elapsedSeconds)}</span>
                  </div>
                )}

                {radioStreamError && activeTab === 'radio' && (
                  <p className="mt-2 rounded-lg bg-red-950/70 border border-red-500/40 px-2.5 py-1.5 text-xs text-red-200">
                    {radioStreamError}
                  </p>
                )}
              </div>
            </div>

            {/* Lower Brushed Metallic Control Deck (Horizontal Volume + Tactile Transport) */}
            <div className={`${deckClass} border-t border-black/40 px-4 py-4 sm:px-6 sm:py-5`}>
              {/* Horizontal Volume Selector */}
              <HorizontalVolumeSlider volume={volume} onChange={setVolume} skin={skin} />

              {/* Secondary Utility Row (Shuffle, Repeat, EQ, Favorite) */}
              <div className="mt-4 grid grid-cols-4 gap-2.5">
                <button
                  type="button"
                  onClick={() => setShuffleEnabled((v) => !v)}
                  aria-label="Modo aleatório"
                  title="Reprodução aleatória"
                  className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-transform cursor-pointer ${hardwareBtnClass} ${
                    shuffleEnabled ? 'ring-2 ring-amber-300' : 'opacity-90'
                  }`}
                >
                  <Shuffle className="h-4 w-4" />
                  <span className="hidden sm:inline">Aleat.</span>
                </button>

                <button
                  type="button"
                  onClick={cycleRepeat}
                  aria-label="Modo repetir"
                  title={`Repetir: ${repeatMode === 'off' ? 'Desligado' : repeatMode === 'all' ? 'Tudo' : 'Uma faixa'}`}
                  className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-transform cursor-pointer ${hardwareBtnClass} ${
                    repeatMode !== 'off' ? 'ring-2 ring-amber-300' : 'opacity-90'
                  }`}
                >
                  {repeatMode === 'one' ? (
                    <Repeat1 className="h-4 w-4" />
                  ) : (
                    <Repeat className="h-4 w-4" />
                  )}
                  <span className="hidden sm:inline">Repetir</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowEqPanel((v) => !v)}
                  aria-label="Abrir Equalizador"
                  title="Equalizador de 5 bandas"
                  className={`flex min-h-[44px] items-center justify-center rounded-xl font-display text-sm font-bold tracking-wider transition-transform cursor-pointer ${hardwareBtnClass} ${
                    showEqPanel ? 'ring-2 ring-amber-300' : ''
                  }`}
                >
                  EQ
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (activeTab === 'radio' && currentStation) {
                      toggleFavoriteStation(currentStation.id);
                    } else if (activeTab === 'folders' && currentTrack) {
                      toggleFavoriteTrack(currentTrack.id);
                    }
                  }}
                  aria-label="Favoritar"
                  title="Marcar como favorito"
                  className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-transform cursor-pointer ${hardwareBtnClass}`}
                >
                  <Heart
                    className={`h-4 w-4 ${
                      (activeTab === 'radio' &&
                        currentStation &&
                        favoriteStationIds.includes(currentStation.id)) ||
                      (activeTab === 'folders' &&
                        currentTrack &&
                        favoriteTrackIds.includes(currentTrack.id))
                        ? 'fill-red-500 text-red-500'
                        : ''
                    }`}
                  />
                  <span className="hidden sm:inline">Fav.</span>
                </button>
              </div>

              {/* Tactile Circular Transport Row (Prev | Play/Pause | Stop | Next) */}
              <div className="mt-5 flex items-center justify-center gap-3 sm:gap-4">
                <button
                  type="button"
                  onClick={handlePrevious}
                  aria-label="Anterior"
                  className={`flex h-12 w-12 items-center justify-center rounded-full cursor-pointer ${hardwareBtnClass}`}
                >
                  <SkipBack className="h-5 w-5" />
                </button>

                <button
                  type="button"
                  onClick={() => void handleTogglePlayPause()}
                  aria-label={isPlaying ? 'Pausar' : 'Tocar'}
                  className={`flex h-16 w-16 items-center justify-center rounded-full cursor-pointer ring-2 ring-black/20 ${hardwareBtnClass}`}
                >
                  {isPlaying ? (
                    <Pause className="h-7 w-7 fill-current" />
                  ) : (
                    <Play className="h-7 w-7 translate-x-0.5 fill-current" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleStop}
                  aria-label="Parar"
                  className={`flex h-12 w-12 items-center justify-center rounded-full cursor-pointer ${hardwareBtnClass}`}
                >
                  <Square className="h-4 w-4 fill-current" />
                </button>

                <button
                  type="button"
                  onClick={handleNext}
                  aria-label="Próxima"
                  className={`flex h-12 w-12 items-center justify-center rounded-full cursor-pointer ${hardwareBtnClass}`}
                >
                  <SkipForward className="h-5 w-5" />
                </button>
              </div>
            </div>
          </section>

          {/* RIGHT COLUMN: Musical Styles Menu + Equalizer + Radio Directory / Folders Playlist */}
          <section className="flex flex-col gap-4 min-w-0">
            {/* Musical Styles Menu */}
            <StylesMenu
              selectedStyle={selectedStyle}
              onSelectStyle={handleSelectStyle}
              autoSyncEq={autoSyncEq}
              onToggleAutoSyncEq={() => setAutoSyncEq((v) => !v)}
              countsByStyle={countsByStyle}
            />

            {/* Collapsible 5-Band Equalizer */}
            {showEqPanel && (
              <EqualizerPanel
                bands={eqBands}
                activePresetId={activeEqPresetId}
                eqEnabled={eqEnabled}
                bassBoost={bassBoost}
                virtualizer={virtualizer}
                onBandChange={(idx, val) => {
                  const next: [number, number, number, number, number] = [...eqBands];
                  next[idx] = val;
                  setEqBands(next);
                  setActiveEqPresetId('custom');
                }}
                onSelectPreset={(preset: EqPreset) => {
                  setEqBands([...preset.bands]);
                  setActiveEqPresetId(preset.id);
                  setEqEnabled(true);
                }}
                onToggleEq={() => setEqEnabled((v) => !v)}
                onToggleBass={() => setBassBoost((v) => !v)}
                onToggleVirt={() => setVirtualizer((v) => !v)}
              />
            )}

            {/* Tab Content: Radio Stations OR Local Folders Library */}
            {activeTab === 'radio' ? (
              <div className="rounded-2xl border border-purple-400/20 bg-[#170b29]/95 p-4 sm:p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl font-bold tracking-wide text-white">
                      Rádio LUNA · Estações Online
                    </h2>
                    <p className="text-xs text-purple-200/70">
                      {filteredStations.length} emissoras disponíveis · Clique para sintonizar
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setOnlyFavoriteRadios((v) => !v)}
                      className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        onlyFavoriteRadios
                          ? 'bg-red-500/20 text-red-300 ring-1 ring-red-400/40'
                          : 'bg-white/5 text-purple-100/80 hover:bg-white/10'
                      }`}
                    >
                      <Heart className={`h-3.5 w-3.5 ${onlyFavoriteRadios ? 'fill-red-400' : ''}`} />
                      <span>Favoritas</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowAddRadioForm((v) => !v)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#f5b800] px-3 py-1.5 text-xs font-bold text-[#140724] transition-colors hover:bg-[#ffd000] cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Adicionar Rádio</span>
                    </button>
                  </div>
                </div>

                {/* Add Custom Radio URL Form */}
                {showAddRadioForm && (
                  <form
                    onSubmit={handleAddCustomRadio}
                    className="mb-4 grid grid-cols-1 gap-2.5 rounded-xl border border-[#f5b800]/30 bg-[#0f071c] p-3.5 sm:grid-cols-3"
                  >
                    <input
                      type="text"
                      required
                      placeholder="Nome da rádio (ex: Rádio LUNA Rock)"
                      value={newRadioName}
                      onChange={(e) => setNewRadioName(e.target.value)}
                      className="min-h-[42px] rounded-lg border border-purple-400/20 bg-[#190b2e] px-3 text-sm text-white placeholder:text-purple-300/45 focus:border-[#f5b800] focus:outline-none"
                    />
                    <input
                      type="url"
                      required
                      placeholder="URL do stream (https://.../stream)"
                      value={newRadioUrl}
                      onChange={(e) => setNewRadioUrl(e.target.value)}
                      className="min-h-[42px] rounded-lg border border-purple-400/20 bg-[#190b2e] px-3 text-sm text-white placeholder:text-purple-300/45 focus:border-[#f5b800] focus:outline-none"
                    />
                    <div className="flex gap-2">
                      <select
                        value={newRadioStyle}
                        onChange={(e) =>
                          setNewRadioStyle(e.target.value as Exclude<MusicStyleId, 'todos'>)
                        }
                        aria-label="Estilo musical da rádio"
                        className="min-h-[42px] flex-1 rounded-lg border border-purple-400/20 bg-[#190b2e] px-2.5 text-sm text-white focus:border-[#f5b800] focus:outline-none"
                      >
                        {MUSIC_STYLES.filter((s) => s.id !== 'todos').map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.shortLabel}
                          </option>
                        ))}
                      </select>
                      <button
                        type="submit"
                        className="min-h-[42px] rounded-lg bg-[#f5b800] px-4 text-xs font-bold text-[#140724] hover:bg-[#ffd000] cursor-pointer shrink-0"
                      >
                        Salvar
                      </button>
                    </div>
                  </form>
                )}

                {/* Search Box */}
                <div className="relative mb-3">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-purple-300/50" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar estação por nome, frequência ou descrição..."
                    className="min-h-[42px] w-full rounded-xl border border-purple-400/20 bg-[#0f071c] pl-9 pr-3 text-sm text-white placeholder:text-purple-300/45 focus:border-[#f5b800] focus:outline-none"
                  />
                </div>

                {/* Stations List */}
                <div className="hardware-scroll max-h-[430px] space-y-2 overflow-y-auto pr-1">
                  {filteredStations.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-purple-400/20 py-10 text-center text-sm text-purple-200/70">
                      Nenhuma estação encontrada para este estilo ou filtro.
                    </div>
                  ) : (
                    filteredStations.map((station) => {
                      const active = station.id === currentStationId;
                      const isFav = favoriteStationIds.includes(station.id);
                      const styleName =
                        MUSIC_STYLES.find((s) => s.id === station.style)?.shortLabel || station.style;

                      return (
                        <div
                          key={station.id}
                          className={`flex items-center justify-between gap-3 rounded-xl border p-3 transition-colors ${
                            active
                              ? 'border-[#f5b800]/65 bg-[#3b0b5e]/55'
                              : 'border-purple-400/10 bg-[#0f071c] hover:border-purple-400/30 hover:bg-[#1e0b36]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => void playRadioStation(station)}
                            className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                          >
                            <div
                              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl font-mono-lcd text-xs font-bold ${
                                active
                                  ? 'bg-[#f5b800] text-[#140724]'
                                  : 'bg-[#220b3a] text-[#f5b800]'
                              }`}
                            >
                              {station.frequency.replace(' FM', '')}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <p className="truncate text-sm font-semibold text-white">
                                  {station.name}
                                </p>
                              </div>
                              <p className="truncate text-xs text-purple-200/70">
                                {styleName} · {station.country} · {station.description}
                              </p>
                            </div>
                          </button>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => toggleFavoriteStation(station.id)}
                              aria-label={`Favoritar ${station.name}`}
                              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-purple-200/60 hover:bg-white/5 hover:text-red-400 cursor-pointer"
                            >
                              <Heart
                                className={`h-4 w-4 ${isFav ? 'fill-red-500 text-red-500' : ''}`}
                              />
                            </button>
                            {station.isCustom && (
                              <button
                                type="button"
                                onClick={() => handleRemoveCustomRadio(station.id)}
                                aria-label={`Remover ${station.name}`}
                                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-purple-200/60 hover:bg-white/5 hover:text-red-400 cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            ) : (
              /* TAB 2: LOCAL FOLDERS & CASSETTE PLAYLIST */
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingFiles(true);
                }}
                onDragLeave={() => setIsDraggingFiles(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingFiles(false);
                  if (e.dataTransfer.files?.length) {
                    void processIncomingFiles(e.dataTransfer.files);
                  }
                }}
                className={`rounded-2xl border p-4 sm:p-5 transition-colors ${
                  isDraggingFiles
                    ? 'border-[#f5b800] bg-[#f5b800]/10'
                    : 'border-purple-400/20 bg-[#170b29]/95'
                }`}
              >
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl font-bold tracking-wide text-white">
                      Músicas nas Pastas
                    </h2>
                    <p className="text-xs text-purple-200/70">
                      {filteredTracks.length} faixas · Selecione uma pasta do dispositivo ou arraste músicas aqui
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleOpenFolderPicker()}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-[#f5b800] px-3.5 py-2 text-xs font-bold text-[#140724] transition-colors hover:bg-[#ffd000] cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <FolderOpen className="h-4 w-4" />
                      <span>{isScanningFolder ? 'Lendo pasta...' : 'Selecionar Pasta'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => filesInputRef.current?.click()}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-purple-400/25 bg-white/5 px-3 py-2 text-xs font-medium text-purple-100 transition-colors hover:bg-white/10 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Upload className="h-4 w-4" />
                      <span>Arquivos</span>
                    </button>
                  </div>
                </div>

                {/* Folder Filter Selector */}
                <div className="mb-3 flex items-center gap-1.5 overflow-x-auto pb-1">
                  <button
                    type="button"
                    onClick={() => setSelectedFolder('ALL')}
                    className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      selectedFolder === 'ALL'
                        ? 'bg-[#f5b800] text-[#140724] font-bold'
                        : 'bg-[#0f071c] text-purple-100/85 hover:bg-[#2a0c46] border border-purple-400/15'
                    }`}
                  >
                    Todas as Pastas ({localTracks.length})
                  </button>
                  {folderNames.map((folder) => {
                    const count = localTracks.filter((t) => t.folderName === folder).length;
                    const active = selectedFolder === folder;
                    return (
                      <button
                        key={folder}
                        type="button"
                        onClick={() => setSelectedFolder(folder)}
                        className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-[#f5b800] text-[#140724] font-bold'
                            : 'bg-[#0f071c] text-purple-100/85 hover:bg-[#2a0c46] border border-purple-400/15'
                        }`}
                      >
                        <FolderOpen className="h-3.5 w-3.5" />
                        <span>
                          {folder} ({count})
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Search Tracks */}
                <div className="relative mb-3">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-purple-300/50" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar música, artista ou pasta..."
                    className="min-h-[42px] w-full rounded-xl border border-purple-400/20 bg-[#0f071c] pl-9 pr-3 text-sm text-white placeholder:text-purple-300/45 focus:border-[#f5b800] focus:outline-none"
                  />
                </div>

                {/* Track List */}
                <div className="hardware-scroll max-h-[390px] space-y-2 overflow-y-auto pr-1">
                  {filteredTracks.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-purple-400/20 py-10 text-center">
                      <p className="text-sm text-purple-200/75">
                        Nenhuma música encontrada neste filtro.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedStyle('todos');
                          setSelectedFolder('ALL');
                          setSearchQuery('');
                        }}
                        className="mt-3 min-h-[40px] rounded-lg bg-[#f5b800]/15 px-4 py-1.5 text-xs font-medium text-[#facc15] hover:bg-[#f5b800]/25 cursor-pointer"
                      >
                        Mostrar todas as faixas
                      </button>
                    </div>
                  ) : (
                    filteredTracks.map((track, idx) => {
                      const active = track.id === currentTrackId;
                      const isFav = favoriteTrackIds.includes(track.id);
                      const styleName =
                        MUSIC_STYLES.find((s) => s.id === track.style)?.shortLabel || track.style;

                      return (
                        <div
                          key={track.id}
                          className={`flex items-center justify-between gap-3 rounded-xl border p-3 transition-colors ${
                            active
                              ? 'border-[#f5b800]/65 bg-[#3b0b5e]/55'
                              : 'border-purple-400/10 bg-[#0f071c] hover:border-purple-400/30 hover:bg-[#1e0b36]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => void playLocalTrack(track)}
                            className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                          >
                            <div
                              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg font-mono-lcd text-xs font-bold ${
                                active
                                  ? 'bg-[#f5b800] text-[#140724]'
                                  : 'bg-[#220b3a] text-purple-200/70'
                              }`}
                            >
                              {active && isPlaying ? (
                                <Sliders className="h-4 w-4" />
                              ) : (
                                String(idx + 1).padStart(2, '0')
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-semibold text-white">
                                {track.title}
                              </p>
                              <p className="truncate text-xs text-purple-200/70">
                                {track.artist} · {track.folderName} · {styleName}
                              </p>
                            </div>
                          </button>

                          <div className="flex items-center gap-2 shrink-0">
                            {track.duration > 0 && (
                              <span className="font-mono-lcd text-xs text-purple-200/70">
                                {formatTime(track.duration)}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => toggleFavoriteTrack(track.id)}
                              aria-label={`Favoritar ${track.title}`}
                              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-purple-200/60 hover:bg-white/5 hover:text-red-400 cursor-pointer"
                            >
                              <Heart
                                className={`h-4 w-4 ${isFav ? 'fill-red-500 text-red-500' : ''}`}
                              />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
