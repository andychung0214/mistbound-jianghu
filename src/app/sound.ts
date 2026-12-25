type Track = 'theme' | 'battle' | 'story';
type Effect = 'ui' | 'sword' | 'fist' | 'loot' | 'win';
type Clip = Track | Effect;

interface PlayingTrack {
  name: Track;
  source: AudioBufferSourceNode;
  level: GainNode;
  started: number;
}

/** 所有聲音共用一個輸出，等玩家操作後才開啟，避免瀏覽器封鎖自動播放。 */
export class GameSound {
  private context?: AudioContext;
  private master?: GainNode;
  private volume = 0.55;
  private desired?: Track;
  private current?: PlayingTrack;
  private readonly offsets: Record<Track, number> = { theme: 0, battle: 0, story: 0 };
  private readonly buffers = new Map<Clip, Promise<AudioBuffer | undefined>>();
  private readonly events = new AbortController();
  private lastClick = -Infinity;

  constructor() {
    if (typeof document === 'undefined' || typeof AudioContext === 'undefined') return;
    const options = { capture: true, passive: true, signal: this.events.signal };
    for (const event of ['pointerdown', 'keydown', 'touchend', 'click']) {
      document.addEventListener(event, this.unlock, options);
    }
    document.addEventListener('visibilitychange', this.onVisibility, options);
  }

  play(track: Track): void {
    this.desired = track;
    if (this.context && this.volume > 0) void this.changeMusic(track);
  }

  setVolume(volume: number): void {
    if (!Number.isFinite(volume)) return;
    this.volume = Math.min(1, Math.max(0, volume));
    if (this.context && this.master) {
      this.master.gain.setTargetAtTime(this.volume, this.context.currentTime, 0.016);
      if (this.desired && this.volume > 0) void this.changeMusic(this.desired);
    } else if (typeof navigator !== 'undefined' && navigator.userActivation?.isActive) {
      this.unlock();
    }
  }

  effect(id: Effect): void {
    const ctx = this.context;
    const master = this.master;
    if (!ctx || !master || !this.volume || document.hidden) return;
    const now = ctx.currentTime;
    if (id === 'ui') {
      if (now - this.lastClick < 0.055) return;
      this.lastClick = now;
    }
    void this.load(id).then(buffer => {
      if (!buffer || this.context !== ctx || !this.volume || document.hidden) return;
      // 慢速連線上略過已錯過動作的音效。
      if (ctx.currentTime - now > (id === 'ui' ? 0.18 : 0.5)) return;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(master);
      source.start();
    });
  }

  dispose(): void {
    this.events.abort();
    this.buffers.clear();
    void this.context?.close().catch(() => {});
    this.current = undefined;
    this.context = undefined;
    this.master = undefined;
  }

  private readonly unlock = (): void => {
    if (!this.volume || this.events.signal.aborted || typeof AudioContext === 'undefined' || document.hidden) return;
    if (!this.context) {
      try {
        const ctx = new AudioContext();
        this.master = ctx.createGain();
        this.master.gain.value = this.volume;
        this.master.connect(ctx.destination);
        this.context = ctx;
      } catch {
        return;
      }
      for (const id of ['ui', 'sword', 'fist', 'loot', 'win'] as const) void this.load(id);
      if (this.desired) void this.changeMusic(this.desired);
    }
    if (this.context.state !== 'running') void this.context.resume().catch(() => {});
  };

  private readonly onVisibility = (): void => {
    const ctx = this.context;
    if (!ctx) return;
    if (document.hidden) void ctx.suspend().catch(() => {});
    else void ctx.resume().catch(() => {});
  };

  private load(id: Clip): Promise<AudioBuffer | undefined> {
    const cached = this.buffers.get(id);
    if (cached) return cached;
    const ctx = this.context;
    if (!ctx) return Promise.resolve(undefined);
    const result = fetch(`audio/${id}.mp3`, { signal: this.events.signal })
      .then(response => {
        if (!response.ok) throw new Error(String(response.status));
        return response.arrayBuffer();
      })
      .then(data => ctx.decodeAudioData(data))
      .catch(() => {
        this.buffers.delete(id);
        return undefined;
      });
    this.buffers.set(id, result);
    return result;
  }

  private async changeMusic(name: Track): Promise<void> {
    if (this.current?.name === name) return;
    const buffer = await this.load(name);
    const ctx = this.context;
    const master = this.master;
    if (!ctx || !master || !buffer || name !== this.desired || !this.volume) return;
    const previous = this.current;
    if (previous?.name === name) return;
    const now = ctx.currentTime;
    const transition = name === 'battle' ? 0.45 : 0.85;
    if (previous) {
      this.offsets[previous.name] = now - previous.started;
      const gain = previous.level.gain;
      const currentGain = gain.value;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(currentGain, now);
      gain.linearRampToValueAtTime(0, now + transition);
      previous.source.stop(now + transition);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const level = ctx.createGain();
    source.connect(level).connect(master);
    level.gain.setValueAtTime(0, now);
    level.gain.linearRampToValueAtTime(0.86, now + (previous ? transition : 0.18));
    const offset = this.offsets[name] % buffer.duration;
    source.start(now, offset);
    this.current = { name, source, level, started: now - offset };
  }
}
