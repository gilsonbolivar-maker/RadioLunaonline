import { LocalTrack, MusicStyleId } from '../types/player';

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatLcdClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00:00';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function inferStyleFromText(text: string): Exclude<MusicStyleId, 'todos'> {
  const normalized = text.toLowerCase();
  if (/rock|metal|punk|indie|grunge|alternativ/.test(normalized)) return 'rock';
  if (/mpb|samba|bossa|pagode|brasil|choro|forró|sertanej/.test(normalized)) return 'mpb';
  if (/electro|house|techno|trance|edm|synth|dubstep|club/.test(normalized)) return 'eletronica';
  if (/jazz|blues|soul|swing|sax/.test(normalized)) return 'jazz';
  if (/lo-fi|lofi|chill|ambient|study|relax/.test(normalized)) return 'lofi';
  if (/hip.?hop|rap|trap|r&b|rnb|urban|boom/.test(normalized)) return 'hiphop';
  if (/folk|country|acoustic|violão|acústic/.test(normalized)) return 'folk';
  if (/classic|clássic|piano|orchestra|symphon|baroque|mozart|bach/.test(normalized)) return 'classica';
  return 'pop';
}

export function parseFilenameMetadata(
  fileName: string,
  folderName: string
): { artist: string; title: string } {
  const withoutExt = fileName.replace(/\.[^/.]+$/, '').trim();
  // Remove leading track numbers like "01 - ", "01. ", "1) "
  const cleaned = withoutExt.replace(/^\d{1,3}[\s._)-]+/, '').trim();

  if (cleaned.includes(' - ')) {
    const parts = cleaned.split(' - ');
    const artist = parts[0].trim();
    const title = parts.slice(1).join(' - ').trim();
    if (artist && title) {
      return { artist, title };
    }
  }

  return {
    artist: folderName && folderName !== 'Raiz' ? folderName : 'Artista Local',
    title: cleaned || withoutExt,
  };
}

function decodeTextFrame(bytes: Uint8Array): string {
  if (bytes.length === 0) return '';
  const encoding = bytes[0];
  const payload = bytes.slice(1);
  try {
    if (encoding === 1 || encoding === 2) {
      const decoder = new TextDecoder(encoding === 1 ? 'utf-16' : 'utf-16be');
      return decoder.decode(payload).replace(/\0/g, '').trim();
    }
    if (encoding === 3) {
      return new TextDecoder('utf-8').decode(payload).replace(/\0/g, '').trim();
    }
    return new TextDecoder('iso-8859-1').decode(payload).replace(/\0/g, '').trim();
  } catch {
    return '';
  }
}

export async function extractAudioTags(
  file: File,
  folderName: string
): Promise<{
  artist: string;
  title: string;
  album: string;
  genre: string;
}> {
  const fallback = parseFilenameMetadata(file.name, folderName);
  let artist = fallback.artist;
  let title = fallback.title;
  let album = folderName || 'Pasta Local';
  let genre = '';

  try {
    // Read first 64KB for ID3v2
    const headSlice = await file.slice(0, Math.min(file.size, 65536)).arrayBuffer();
    const bytes = new Uint8Array(headSlice);

    if (bytes.length >= 10 && bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) {
      const majorVersion = bytes[3];
      const tagSize =
        ((bytes[6] & 0x7f) << 21) |
        ((bytes[7] & 0x7f) << 14) |
        ((bytes[8] & 0x7f) << 7) |
        (bytes[9] & 0x7f);

      let offset = 10;
      const limit = Math.min(bytes.length, tagSize + 10);

      while (offset + 10 <= limit && majorVersion >= 3) {
        const frameId = String.fromCharCode(
          bytes[offset],
          bytes[offset + 1],
          bytes[offset + 2],
          bytes[offset + 3]
        );
        if (!/^[A-Z0-9]{4}$/.test(frameId)) break;

        let frameSize = 0;
        if (majorVersion === 4) {
          frameSize =
            ((bytes[offset + 4] & 0x7f) << 21) |
            ((bytes[offset + 5] & 0x7f) << 14) |
            ((bytes[offset + 6] & 0x7f) << 7) |
            (bytes[offset + 7] & 0x7f);
        } else {
          frameSize =
            (bytes[offset + 4] << 24) |
            (bytes[offset + 5] << 16) |
            (bytes[offset + 6] << 8) |
            bytes[offset + 7];
        }

        if (frameSize <= 0 || offset + 10 + frameSize > limit) break;
        const frameBytes = bytes.slice(offset + 10, offset + 10 + frameSize);

        if (frameId === 'TPE1') {
          const val = decodeTextFrame(frameBytes);
          if (val) artist = val;
        } else if (frameId === 'TIT2') {
          const val = decodeTextFrame(frameBytes);
          if (val) title = val;
        } else if (frameId === 'TALB') {
          const val = decodeTextFrame(frameBytes);
          if (val) album = val;
        } else if (frameId === 'TCON') {
          const val = decodeTextFrame(frameBytes);
          if (val) genre = val;
        }

        offset += 10 + frameSize;
      }
    } else if (file.size >= 128) {
      // Check ID3v1 at end of file
      const tailSlice = await file.slice(file.size - 128, file.size).arrayBuffer();
      const tail = new Uint8Array(tailSlice);
      if (tail[0] === 0x54 && tail[1] === 0x41 && tail[2] === 0x47) {
        const dec = new TextDecoder('iso-8859-1');
        const t = dec.decode(tail.slice(3, 33)).replace(/\0/g, '').trim();
        const a = dec.decode(tail.slice(33, 63)).replace(/\0/g, '').trim();
        const al = dec.decode(tail.slice(63, 93)).replace(/\0/g, '').trim();
        if (t) title = t;
        if (a) artist = a;
        if (al) album = al;
      }
    }
  } catch {
    // Keep filename metadata fallback
  }

  return { artist, title, album, genre };
}

export function getCodecFromFilename(fileName: string): string {
  const ext = fileName.split('.').pop()?.toUpperCase() || 'AUDIO';
  return ext;
}

// Generate real playable stereo WAV demo tracks so the Cassette Deck plays real sound immediately
function encodeWavBlobUrl(
  durationSeconds: number,
  renderSample: (t: number, ch: number) => number
): string {
  const sampleRate = 22050;
  const numChannels = 2;
  const numSamples = Math.floor(durationSeconds * sampleRate);
  const byteRate = sampleRate * numChannels * 2;
  const blockAlign = numChannels * 2;
  const dataSize = numSamples * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    // Fade in/out envelope
    const fadeIn = Math.min(1, t / 0.15);
    const fadeOut = Math.min(1, (durationSeconds - t) / 0.35);
    const env = fadeIn * fadeOut;

    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, renderSample(t, ch) * env));
      view.setInt16(offset, Math.round(sample * 32767), true);
      offset += 2;
    }
  }

  const blob = new Blob([buffer], { type: 'audio/wav' });
  return URL.createObjectURL(blob);
}

export function createDemoTapeTracks(): LocalTrack[] {
  // 1. Lo-Fi Electric Rhodes Groove
  const lofiUrl = encodeWavBlobUrl(18, (t, ch) => {
    const chordIdx = Math.floor(t / 2.25) % 4;
    const chords = [
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
      [220.0, 261.63, 329.63, 392.0], // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 349.23], // G7
    ];
    const chord = chords[chordIdx];
    const beatPos = (t % 2.25) / 2.25;
    const keyEnv = Math.exp(-beatPos * 2.6);
    const panShift = ch === 0 ? 1.0 : 1.003;
    let sum = 0;
    for (let i = 0; i < chord.length; i++) {
      sum += Math.sin(2 * Math.PI * chord[i] * panShift * t) * 0.14;
      sum += Math.sin(2 * Math.PI * chord[i] * 2 * t) * 0.03 * keyEnv;
    }
    // Soft kick pulse every 0.5625s
    const kickT = t % 0.5625;
    const kick = kickT < 0.14 ? Math.sin(2 * Math.PI * (110 - kickT * 450) * kickT) * Math.exp(-kickT * 24) * 0.28 : 0;
    return (sum * (0.45 + 0.55 * keyEnv) + kick) * 0.72;
  });

  // 2. Synthwave Neon Arpeggio
  const synthUrl = encodeWavBlobUrl(16, (t, ch) => {
    const arpNotes = [110, 164.81, 220, 261.63, 220, 164.81, 130.81, 196];
    const step = Math.floor(t * 6) % arpNotes.length;
    const stepT = (t * 6) % 1;
    const freq = arpNotes[step];
    const bassFreq = Math.floor(t / 4) % 2 === 0 ? 55 : 65.41;
    const detune = ch === 0 ? 0.996 : 1.004;
    const arp =
      (Math.sin(2 * Math.PI * freq * detune * t) * 0.6 +
        Math.sin(4 * Math.PI * freq * t) * 0.25) *
      Math.exp(-stepT * 3.5) *
      0.32;
    const bass = Math.sin(2 * Math.PI * bassFreq * t) * 0.24;
    return (arp + bass) * 0.78;
  });

  // 3. Bossa / MPB Acoustic Chime
  const mpbUrl = encodeWavBlobUrl(16, (t, ch) => {
    const notes = [293.66, 349.23, 440.0, 523.25, 440.0, 392.0, 329.63, 261.63];
    const idx = Math.floor(t * 2.5) % notes.length;
    const localT = (t * 2.5) % 1;
    const f = notes[idx];
    const stereo = ch === 0 ? 1 : 1.002;
    const pluck =
      (Math.sin(2 * Math.PI * f * stereo * t) * 0.55 +
        Math.sin(2 * Math.PI * f * 2 * t) * 0.2 +
        Math.sin(2 * Math.PI * (f * 0.5) * t) * 0.25) *
      Math.exp(-localT * 4.2);
    return pluck * 0.58;
  });

  return [
    {
      id: 'demo-lofi-1',
      title: 'Tarde Analógica C60',
      artist: 'Lucas & Os Sintetizadores',
      album: 'Fita Demo · Lado A',
      folderPath: 'Fita Demo (Amostra)',
      folderName: 'Fita Demo (Amostra)',
      style: 'lofi',
      duration: 18,
      fileUrl: lofiUrl,
      fileName: 'Lucas & Os Sintetizadores - Tarde Analógica C60.wav',
      fileSize: 1587644,
      sampleRate: '44100Hz',
      bitrate: '192Kbit',
      codec: 'WAV',
      isDemo: true,
    },
    {
      id: 'demo-synth-2',
      title: 'Rodovia Noturna 1984',
      artist: 'Estação Retrô FM',
      album: 'Fita Demo · Lado A',
      folderPath: 'Fita Demo (Amostra)',
      folderName: 'Fita Demo (Amostra)',
      style: 'eletronica',
      duration: 16,
      fileUrl: synthUrl,
      fileName: 'Estação Retrô FM - Rodovia Noturna 1984.wav',
      fileSize: 1411244,
      sampleRate: '44100Hz',
      bitrate: '192Kbit',
      codec: 'WAV',
      isDemo: true,
    },
    {
      id: 'demo-mpb-3',
      title: 'Brisa de Ipanema',
      artist: 'Trio Acústico do Sul',
      album: 'Fita Demo · Lado A',
      folderPath: 'Fita Demo (Amostra)',
      folderName: 'Fita Demo (Amostra)',
      style: 'mpb',
      duration: 16,
      fileUrl: mpbUrl,
      fileName: 'Trio Acústico do Sul - Brisa de Ipanema.wav',
      fileSize: 1411244,
      sampleRate: '44100Hz',
      bitrate: '192Kbit',
      codec: 'WAV',
      isDemo: true,
    },
  ];
}
