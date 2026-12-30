export type RadioStationId = 'aramar-fm' | 'custom';

export interface RadioTrackInfo {
  id: string;
  title: string;
  artist: string;
  genre: string;
}

export type GeneratedTrackInfo = RadioTrackInfo;

export interface CustomTrackInfo {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  addedAt: number;
}

export interface RadioState {
  station: RadioStationId;
  isPlaying: boolean;
  volume: number;
  globalMuted: boolean;
  currentTrackId: string | null;
  currentTitle: string;
  currentSubtitle: string;
  generatedTracks: RadioTrackInfo[];
  customTracks: CustomTrackInfo[];
  customError: string | null;
}

interface BuiltInTrack extends RadioTrackInfo {
  src: string;
}

const BUILT_IN_TRACKS: BuiltInTrack[] = [
  {
    id: 'midnight-pocket',
    title: 'Midnight Pocket',
    artist: 'Aramar FM',
    genre: 'Jazz-Funk · Groove Noturno',
    src: '/assets/aistudio/Midnight_Pocket_Audio_b14149c2.mp3',
  },
  {
    id: 'midnight-velvet',
    title: 'Midnight Velvet',
    artist: 'Aramar FM',
    genre: 'Smooth Jazz · Orla Costeira',
    src: '/assets/aistudio/Midnight_Velvet_Audio_a16f9843.mp3',
  },
  {
    id: 'wipeout-pulse',
    title: 'Wipeout Pulse',
    artist: 'Aramar FM',
    genre: 'Breakbeat · Alta Velocidade',
    src: '/assets/aistudio/Wipeout_Pulse_Audio_8615f9bd.mp3',
  },
  {
    id: 'wipeout-pulse-variation',
    title: 'Wipeout Pulse (Variation)',
    artist: 'Aramar FM',
    genre: 'Drum & Bass · Circuito',
    src: '/assets/aistudio/Wipeout_Pulse__Variation__Audio_a97cdf6b.mp3',
  },
  {
    id: 'cyber-velocity',
    title: 'Cyber Velocity',
    artist: 'Aramar FM',
    genre: 'Electro House · SE-100',
    src: '/assets/aistudio/Cyber_Velocity_Audio_5f677462.mp3',
  },
  {
    id: 'tribal-roll',
    title: 'Tribal Roll',
    artist: 'Aramar FM',
    genre: 'Percussão · Drift Urbano',
    src: '/assets/aistudio/Tribal_Roll_Audio_1c5e8152.mp3',
  },
  {
    id: 'midnight-velocity',
    title: 'Midnight Velocity',
    artist: 'Aramar FM',
    genre: 'Drum & Bass · Corrida Noturna',
    src: '/assets/aistudio/Midnight_Velocity_Audio_6fa9e411.mp3',
  },
  {
    id: 'asphalt-menace',
    title: 'Asphalt Menace',
    artist: 'Aramar FM',
    genre: 'Electro · Racha de Rua',
    src: '/assets/aistudio/Asphalt_Menace_Audio_200a30dd.mp3',
  },
  {
    id: 'nitro-velocity',
    title: 'Nitro Velocity',
    artist: 'Aramar FM',
    genre: 'Synth DnB · Alta Velocidade',
    src: '/assets/aistudio/Nitro_Velocity_Audio_2c9e49c4.mp3',
  },
];

const JAZZ_TRACK_IDS = new Set(['midnight-pocket', 'midnight-velvet']);
const CUTSCENE_TRACK_IDX = Math.max(0, BUILT_IN_TRACKS.findIndex((t) => t.id === 'wipeout-pulse'));
const JAZZ_TRACK_INDICES = BUILT_IN_TRACKS.map((t, i) => (JAZZ_TRACK_IDS.has(t.id) ? i : -1)).filter((i) => i >= 0);
const RACING_TRACK_INDICES = BUILT_IN_TRACKS.map((t, i) => (!JAZZ_TRACK_IDS.has(t.id) ? i : -1)).filter((i) => i >= 0);

export type AudioContextMode = 'menu' | 'cutscene' | 'gameplay';

function buildShuffledCycle(count: number, avoidFirstIdx?: number): number[] {
  const arr: number[] = [];
  for (let i = 0; i < count; i++) arr.push(i);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  if (count > 1 && avoidFirstIdx !== undefined && arr[0] === avoidFirstIdx) {
    const swapIdx = 1 + Math.floor(Math.random() * (count - 1));
    const tmp = arr[0];
    arr[0] = arr[swapIdx];
    arr[swapIdx] = tmp;
  }
  return arr;
}

function buildCycleStartingWith(count: number, startIdx: number): number[] {
  const others: number[] = [];
  for (let i = 0; i < count; i++) {
    if (i !== startIdx) others.push(i);
  }
  for (let i = others.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = others[i];
    others[i] = others[j];
    others[j] = tmp;
  }
  return [startIdx, ...others];
}

// ==================== INDEXEDDB CUSTOM PLAYLIST PERSISTENCE ====================
const DB_NAME = 'mancos-custom-radio-v1';
const STORE_NAME = 'tracks';
const PREFS_KEY = 'mancos-radio-prefs-v1';

interface StoredCustomTrack extends CustomTrackInfo {
  blob: Blob;
}

function openRadioDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGetAllTracks(): Promise<StoredCustomTrack[]> {
  try {
    const db = await openRadioDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = (req.result as StoredCustomTrack[]).slice().sort((a, b) => a.addedAt - b.addedAt);
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

async function idbPutTrack(track: StoredCustomTrack): Promise<void> {
  const db = await openRadioDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(track);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbDeleteTrack(id: string): Promise<void> {
  const db = await openRadioDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export class GameRadio {
  private station: RadioStationId = 'aramar-fm';

  // Non-repeating shuffled cycle for Aramar FM (6 official MP3 tracks)
  private aramarQueue: number[] = [];
  private aramarQueuePos = 0;
  private aramarIdx = 0;
  private aramarHistory: number[] = [];

  // Non-repeating shuffled cycle for Custom playlist
  private customQueue: number[] = [];
  private customQueuePos = 0;
  private customIdx = 0;
  private customHistory: number[] = [];

  private isPlaying = true;
  private volume = 0.55;
  private globalMuted = false;
  private audioContextMode: AudioContextMode = 'menu';
  private menuJazzIdx = JAZZ_TRACK_INDICES[0] ?? 0;

  private customTracks: StoredCustomTrack[] = [];
  private customError: string | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private activeObjectUrl: string | null = null;
  private loadedSourceKey: string | null = null;

  private listeners = new Set<(state: RadioState) => void>();

  constructor() {
    this.loadPrefs();
    this.aramarQueue = buildShuffledCycle(RACING_TRACK_INDICES.length);
    this.aramarQueuePos = 0;
    const firstPoolIdx = this.aramarQueue[0] ?? 0;
    this.aramarIdx = RACING_TRACK_INDICES[firstPoolIdx] ?? 0;
    void this.loadCustomTracks();
  }

  private loadPrefs(): void {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (!raw) return;
      const p = JSON.parse(raw) as Partial<{
        station: RadioStationId;
        volume: number;
        isPlaying: boolean;
      }>;
      if (p.station === 'aramar-fm' || p.station === 'custom') this.station = p.station;
      if (typeof p.volume === 'number') this.volume = Math.max(0, Math.min(1, p.volume));
      if (typeof p.isPlaying === 'boolean') this.isPlaying = p.isPlaying;
    } catch {
      // ignore
    }
  }

  private savePrefs(): void {
    try {
      localStorage.setItem(
        PREFS_KEY,
        JSON.stringify({
          station: this.station,
          volume: this.volume,
          isPlaying: this.isPlaying,
        })
      );
    } catch {
      // ignore
    }
  }

  private async loadCustomTracks(): Promise<void> {
    this.customTracks = await idbGetAllTracks();
    this.rebuildCustomQueue();
    if (this.station === 'custom' && this.customTracks.length === 0) {
      // Fall back to Aramar FM if user has no saved custom tracks
      this.station = 'aramar-fm';
    }
    this.emit();
  }

  private rebuildCustomQueue(startIdx?: number): void {
    const n = this.customTracks.length;
    if (n === 0) {
      this.customQueue = [];
      this.customQueuePos = 0;
      this.customIdx = 0;
      this.customHistory = [];
      return;
    }
    if (startIdx !== undefined && startIdx >= 0 && startIdx < n) {
      this.customQueue = buildCycleStartingWith(n, startIdx);
      this.customQueuePos = 0;
      this.customIdx = startIdx;
    } else {
      this.customQueue = buildShuffledCycle(n);
      this.customQueuePos = 0;
      this.customIdx = this.customQueue[0];
    }
  }

  private ensureAudioElement(): HTMLAudioElement {
    if (!this.audioEl) {
      const el = new Audio();
      el.preload = 'auto';
      el.loop = false;
      el.onended = () => {
        if (!this.isPlaying || this.globalMuted) return;
        if (this.audioContextMode === 'cutscene') {
          this.loadedSourceKey = null;
          this.playCurrentTrack();
          this.emit();
          return;
        }
        if (this.audioContextMode === 'menu' && JAZZ_TRACK_INDICES.length > 0) {
          const curPos = JAZZ_TRACK_INDICES.indexOf(this.menuJazzIdx);
          this.menuJazzIdx = JAZZ_TRACK_INDICES[(curPos + 1) % JAZZ_TRACK_INDICES.length];
          this.loadedSourceKey = null;
          this.playCurrentTrack();
          this.emit();
          return;
        }
        if (this.station === 'aramar-fm' || this.customTracks.length > 0) {
          this.nextTrack();
        }
      };
      el.onerror = () => {
        if (!this.audioEl || !el.getAttribute('src')) return;
        this.customError =
          this.station === 'custom'
            ? 'Não foi possível reproduzir esta faixa de áudio.'
            : 'Falha ao carregar faixa da Aramar FM.';
        this.emit();
      };
      this.audioEl = el;
    }
    return this.audioEl;
  }

  private syncVolume(): void {
    if (this.audioEl) {
      this.audioEl.volume = this.globalMuted || !this.isPlaying ? 0 : this.volume;
    }
  }

  public setMenuMode(inMenu: boolean): void {
    this.setAudioContextMode(inMenu ? 'menu' : 'gameplay');
  }

  public setAudioContextMode(mode: AudioContextMode): void {
    if (this.audioContextMode === mode) return;
    const prevMode = this.audioContextMode;
    this.audioContextMode = mode;

    if (mode === 'cutscene') {
      this.loadedSourceKey = null;
      if (this.isPlaying && !this.globalMuted) {
        this.playCurrentTrack();
      }
      this.emit();
      return;
    }

    if (mode === 'menu') {
      if (prevMode !== 'menu' && JAZZ_TRACK_INDICES.length > 0) {
        this.menuJazzIdx = JAZZ_TRACK_INDICES[Math.floor(Math.random() * JAZZ_TRACK_INDICES.length)];
      }
      this.loadedSourceKey = null;
      if (this.isPlaying && !this.globalMuted) {
        this.playCurrentTrack();
      }
      this.emit();
      return;
    }

    // Entering active gameplay (freeroam / race): switch cleanly to racing tracks or user custom playlist
    if (this.station === 'aramar-fm' && RACING_TRACK_INDICES.length > 0) {
      const pick = RACING_TRACK_INDICES[Math.floor(Math.random() * RACING_TRACK_INDICES.length)];
      this.aramarIdx = pick;
      this.aramarQueue = buildCycleStartingWith(RACING_TRACK_INDICES.length, RACING_TRACK_INDICES.indexOf(pick));
      this.aramarQueuePos = 0;
    }
    this.loadedSourceKey = null;
    if (this.isPlaying && !this.globalMuted) {
      this.playCurrentTrack();
    }
    this.emit();
  }

  public unlockAndStartIfActive(): void {
    if (!this.isPlaying || this.globalMuted) return;
    if (this.audioEl && !this.audioEl.paused && this.loadedSourceKey) return;
    if (this.audioContextMode !== 'gameplay' || this.station === 'aramar-fm') {
      this.playCurrentTrack();
    } else if (this.station === 'custom' && this.customTracks.length > 0) {
      this.playCurrentTrack();
    }
  }

  public setGlobalMuted(muted: boolean): void {
    this.globalMuted = muted;
    this.syncVolume();
    if (muted) {
      this.audioEl?.pause();
    } else if (this.isPlaying) {
      this.unlockAndStartIfActive();
    }
    this.emit();
  }

  public setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    this.syncVolume();
    this.savePrefs();
    this.emit();
  }

  public togglePlay(): void {
    this.isPlaying = !this.isPlaying;
    if (this.isPlaying) {
      this.playCurrentTrack();
    } else {
      this.audioEl?.pause();
    }
    this.syncVolume();
    this.savePrefs();
    this.emit();
  }

  public setStation(station: RadioStationId): void {
    this.audioContextMode = 'gameplay';
    if (this.station === station) return;
    this.station = station;
    this.customError = null;
    this.loadedSourceKey = null;
    this.audioEl?.pause();
    if (this.isPlaying && !this.globalMuted) {
      if (station === 'aramar-fm' || this.customTracks.length > 0) {
        this.playCurrentTrack();
      }
    }
    this.savePrefs();
    this.emit();
  }

  public selectGeneratedTrack(idx: number): void {
    this.audioContextMode = 'gameplay';
    const pool = RACING_TRACK_INDICES;
    const n = pool.length;
    const targetIdx = pool.includes(idx) ? idx : pool[0] ?? 0;
    if (targetIdx !== this.aramarIdx) {
      this.aramarHistory.push(this.aramarIdx);
      if (this.aramarHistory.length > 30) this.aramarHistory.shift();
    }
    this.station = 'aramar-fm';
    this.aramarIdx = targetIdx;
    const poolPos = pool.indexOf(targetIdx);
    this.aramarQueue = buildCycleStartingWith(n, poolPos >= 0 ? poolPos : 0);
    this.aramarQueuePos = 0;
    this.isPlaying = true;
    this.customError = null;
    this.loadedSourceKey = null;
    this.playCurrentTrack();
    this.savePrefs();
    this.emit();
  }

  public selectCustomTrack(idx: number): void {
    this.audioContextMode = 'gameplay';
    const n = this.customTracks.length;
    if (n === 0) return;
    const norm = ((idx % n) + n) % n;
    if (norm !== this.customIdx) {
      this.customHistory.push(this.customIdx);
      if (this.customHistory.length > 30) this.customHistory.shift();
    }
    this.station = 'custom';
    this.customIdx = norm;
    this.customQueue = buildCycleStartingWith(n, norm);
    this.customQueuePos = 0;
    this.isPlaying = true;
    this.customError = null;
    this.loadedSourceKey = null;
    this.playCurrentTrack();
    this.savePrefs();
    this.emit();
  }

  public nextTrack(): void {
    if (this.audioContextMode === 'cutscene') return;
    if (this.audioContextMode === 'menu' && JAZZ_TRACK_INDICES.length > 0) {
      const curPos = JAZZ_TRACK_INDICES.indexOf(this.menuJazzIdx);
      this.menuJazzIdx = JAZZ_TRACK_INDICES[(curPos + 1) % JAZZ_TRACK_INDICES.length];
      this.loadedSourceKey = null;
      if (this.isPlaying && !this.globalMuted) this.playCurrentTrack();
      this.emit();
      return;
    }
    if (this.station === 'aramar-fm') {
      const pool = RACING_TRACK_INDICES;
      const n = pool.length;
      if (n === 0) return;
      this.aramarHistory.push(this.aramarIdx);
      if (this.aramarHistory.length > 30) this.aramarHistory.shift();

      this.aramarQueuePos++;
      if (this.aramarQueuePos >= this.aramarQueue.length) {
        this.aramarQueue = buildShuffledCycle(n);
        this.aramarQueuePos = 0;
      }
      const poolIdx = this.aramarQueue[this.aramarQueuePos] ?? 0;
      this.aramarIdx = pool[poolIdx] ?? pool[0] ?? 0;
      this.loadedSourceKey = null;
      if (this.isPlaying && !this.globalMuted) {
        this.playCurrentTrack();
      }
      this.savePrefs();
      this.emit();
    } else if (this.customTracks.length > 0) {
      const n = this.customTracks.length;
      this.customHistory.push(this.customIdx);
      if (this.customHistory.length > 30) this.customHistory.shift();

      this.customQueuePos++;
      if (this.customQueuePos >= this.customQueue.length) {
        this.customQueue = buildShuffledCycle(n, this.customIdx);
        this.customQueuePos = 0;
      }
      if (n > 1 && this.customQueue[this.customQueuePos] === this.customIdx) {
        this.customQueuePos++;
        if (this.customQueuePos >= this.customQueue.length) {
          this.customQueue = buildShuffledCycle(n, this.customIdx);
          this.customQueuePos = 0;
        }
      }
      this.customIdx = this.customQueue[this.customQueuePos];
      this.loadedSourceKey = null;
      if (this.isPlaying && !this.globalMuted) {
        this.playCurrentTrack();
      }
      this.savePrefs();
      this.emit();
    }
  }

  public prevTrack(): void {
    if (this.audioContextMode === 'cutscene') return;
    if (this.audioContextMode === 'menu' && JAZZ_TRACK_INDICES.length > 0) {
      const curPos = JAZZ_TRACK_INDICES.indexOf(this.menuJazzIdx);
      this.menuJazzIdx = JAZZ_TRACK_INDICES[(curPos - 1 + JAZZ_TRACK_INDICES.length) % JAZZ_TRACK_INDICES.length];
      this.loadedSourceKey = null;
      if (this.isPlaying && !this.globalMuted) this.playCurrentTrack();
      this.emit();
      return;
    }
    if (this.station === 'aramar-fm') {
      const pool = RACING_TRACK_INDICES;
      const n = pool.length;
      if (n === 0) return;
      if (this.aramarHistory.length > 0) {
        this.aramarIdx = this.aramarHistory.pop()!;
      } else if (n > 1) {
        const poolPos = pool.indexOf(this.aramarIdx);
        let nextPoolPos = (poolPos + 1) % n;
        this.aramarIdx = pool[nextPoolPos] ?? pool[0] ?? 0;
      }
      this.loadedSourceKey = null;
      if (this.isPlaying && !this.globalMuted) {
        this.playCurrentTrack();
      }
      this.savePrefs();
      this.emit();
    } else if (this.customTracks.length > 0) {
      const n = this.customTracks.length;
      if (this.customHistory.length > 0) {
        this.customIdx = this.customHistory.pop()!;
      } else if (n > 1) {
        let pick = Math.floor(Math.random() * n);
        if (pick === this.customIdx) pick = (pick + 1) % n;
        this.customIdx = pick;
      }
      this.loadedSourceKey = null;
      if (this.isPlaying && !this.globalMuted) {
        this.playCurrentTrack();
      }
      this.savePrefs();
      this.emit();
    }
  }

  public async addCustomFiles(fileList: FileList | File[]): Promise<number> {
    const files = Array.from(fileList).filter(
      (f) => f.type.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|flac|aac|webm)$/i.test(f.name)
    );
    if (files.length === 0) {
      this.customError = 'Selecione arquivos de áudio válidos (MP3, WAV, OGG, M4A).';
      this.emit();
      return 0;
    }

    this.customError = null;
    const baseTime = Date.now();
    const added: StoredCustomTrack[] = [];
    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const cleanName = file.name.replace(/\.[^/.]+$/, '');
        const item: StoredCustomTrack = {
          id: `custom-${baseTime}-${i}-${Math.random().toString(36).slice(2, 7)}`,
          name: cleanName,
          size: file.size,
          mimeType: file.type || 'audio/mpeg',
          addedAt: baseTime + i,
          blob: file,
        };
        await idbPutTrack(item);
        added.push(item);
      }
    } catch {
      this.customError = 'Não foi possível salvar as músicas no navegador.';
      this.emit();
    }

    if (added.length === 0) return 0;

    const firstNewIdx = this.customTracks.length;
    this.customTracks = [...this.customTracks, ...added];
    this.selectCustomTrack(firstNewIdx);
    return added.length;
  }

  public async removeCustomTrack(id: string): Promise<void> {
    const idx = this.customTracks.findIndex((t) => t.id === id);
    if (idx === -1) return;
    const wasPlayingRemoved = this.station === 'custom' && idx === this.customIdx;
    await idbDeleteTrack(id);
    this.customTracks = this.customTracks.filter((t) => t.id !== id);
    if (this.customTracks.length === 0) {
      this.rebuildCustomQueue();
      if (this.station === 'custom') {
        this.loadedSourceKey = null;
        this.audioEl?.pause();
      }
    } else {
      this.rebuildCustomQueue(Math.min(this.customIdx, this.customTracks.length - 1));
      if (wasPlayingRemoved && this.isPlaying) {
        this.loadedSourceKey = null;
        this.playCurrentTrack();
      }
    }
    this.emit();
  }

  private playCurrentTrack(): void {
    const el = this.ensureAudioElement();
    if (this.audioContextMode === 'cutscene') {
      const cutsceneTrack = BUILT_IN_TRACKS[CUTSCENE_TRACK_IDX] ?? BUILT_IN_TRACKS[0];
      if (!cutsceneTrack) return;
      const key = `cutscene:${cutsceneTrack.id}`;
      if (this.loadedSourceKey !== key) {
        if (this.activeObjectUrl) {
          URL.revokeObjectURL(this.activeObjectUrl);
          this.activeObjectUrl = null;
        }
        el.src = cutsceneTrack.src;
        el.currentTime = 0;
        this.loadedSourceKey = key;
      }
      el.volume = this.globalMuted || !this.isPlaying ? 0 : this.volume;
      if (this.isPlaying && !this.globalMuted) {
        el.play().catch(() => {
          // Browser autoplay guard until next user interaction
        });
      }
      return;
    }

    if (this.audioContextMode === 'menu') {
      const jazzTrack = BUILT_IN_TRACKS[this.menuJazzIdx] ?? BUILT_IN_TRACKS[0];
      if (!jazzTrack) return;
      const key = `menu-jazz:${jazzTrack.id}`;
      if (this.loadedSourceKey !== key) {
        if (this.activeObjectUrl) {
          URL.revokeObjectURL(this.activeObjectUrl);
          this.activeObjectUrl = null;
        }
        el.src = jazzTrack.src;
        el.currentTime = 0;
        this.loadedSourceKey = key;
      }
      el.volume = this.globalMuted || !this.isPlaying ? 0 : this.volume;
      if (this.isPlaying && !this.globalMuted) {
        el.play().catch(() => {
          // Browser autoplay guard until next user interaction
        });
      }
      return;
    }

    if (this.station === 'aramar-fm') {
      const track = BUILT_IN_TRACKS[this.aramarIdx];
      if (!track) return;
      const key = `aramar:${track.id}`;
      if (this.loadedSourceKey !== key) {
        if (this.activeObjectUrl) {
          URL.revokeObjectURL(this.activeObjectUrl);
          this.activeObjectUrl = null;
        }
        el.src = track.src;
        el.currentTime = 0;
        this.loadedSourceKey = key;
      }
      el.volume = this.globalMuted || !this.isPlaying ? 0 : this.volume;
      if (this.isPlaying && !this.globalMuted) {
        el.play().catch(() => {
          // Browser autoplay guard until next user interaction
        });
      }
      return;
    }

    const custom = this.customTracks[this.customIdx];
    if (!custom) return;
    const key = `custom:${custom.id}`;
    if (this.loadedSourceKey !== key) {
      if (this.activeObjectUrl) {
        URL.revokeObjectURL(this.activeObjectUrl);
        this.activeObjectUrl = null;
      }
      this.activeObjectUrl = URL.createObjectURL(custom.blob);
      el.src = this.activeObjectUrl;
      el.currentTime = 0;
      this.loadedSourceKey = key;
    }
    el.volume = this.globalMuted || !this.isPlaying ? 0 : this.volume;
    if (this.isPlaying && !this.globalMuted) {
      el.play().catch(() => {
        // Browser autoplay guard until next user interaction
      });
    }
  }

  public getState(): RadioState {
    const cutsceneTrack = BUILT_IN_TRACKS[CUTSCENE_TRACK_IDX] ?? BUILT_IN_TRACKS[0];
    const jazzTrack = BUILT_IN_TRACKS[this.menuJazzIdx] ?? BUILT_IN_TRACKS[0];
    const builtIn =
      this.audioContextMode === 'cutscene'
        ? cutsceneTrack
        : this.audioContextMode === 'menu'
        ? jazzTrack
        : BUILT_IN_TRACKS[this.aramarIdx];
    const custom = this.customTracks[this.customIdx];
    const isCustom = this.audioContextMode === 'gameplay' && this.station === 'custom';

    return {
      station: this.audioContextMode !== 'gameplay' ? 'aramar-fm' : this.station,
      isPlaying: this.isPlaying,
      volume: this.volume,
      globalMuted: this.globalMuted,
      currentTrackId: isCustom ? custom?.id ?? null : builtIn.id,
      currentTitle: isCustom ? (custom ? custom.name : 'Sem músicas adicionadas') : builtIn.title,
      currentSubtitle: isCustom
        ? custom
          ? `Minha Rádio · Aleatório (${this.customTracks.length} faixas)`
          : 'Adicione MP3, WAV ou OGG'
        : this.audioContextMode === 'cutscene'
        ? `${builtIn.genre} · Abertura`
        : this.audioContextMode === 'menu'
        ? `${builtIn.genre} · Menu Principal`
        : `${builtIn.genre} · Aleatório`,
      generatedTracks: BUILT_IN_TRACKS.map(({ id, title, artist, genre }) => ({
        id,
        title,
        artist,
        genre,
      })),
      customTracks: this.customTracks.map(({ id, name, size, mimeType, addedAt }) => ({
        id,
        name,
        size,
        mimeType,
        addedAt,
      })),
      customError: this.customError,
    };
  }

  public subscribe(listener: (state: RadioState) => void): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const snap = this.getState();
    this.listeners.forEach((fn) => fn(snap));
  }

  public dispose(): void {
    if (this.audioEl) {
      const el = this.audioEl;
      this.audioEl = null;
      el.onended = null;
      el.onerror = null;
      el.pause();
      el.removeAttribute('src');
      el.load();
    }
    if (this.activeObjectUrl) {
      URL.revokeObjectURL(this.activeObjectUrl);
      this.activeObjectUrl = null;
    }
    this.loadedSourceKey = null;
    this.listeners.clear();
  }
}
