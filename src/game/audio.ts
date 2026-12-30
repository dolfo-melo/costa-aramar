import type { SoundProfile } from './vehiclesData';

export type DrivingSurface = 'asphalt' | 'highway' | 'cobble' | 'runway' | 'racetrack' | 'dirt' | 'grass' | 'sand';

export interface AmbientContext {
  coastalWeight: number;
  urbanWeight: number;
  industrialWeight: number;
  natureWeight: number;
  trafficDensity: number; // 0..1
  nearestTrafficDist: number; // meters
  nearestTrafficPan: number; // -1 left .. +1 right
  isHighwayOrCity: boolean;
  isNight: boolean;
}

export class RacingAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private pinkNoiseBuffer: AudioBuffer | null = null;

  // Continuous engine
  private osc1: OscillatorNode | null = null;
  private osc2: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;

  // Continuous tire screech
  private screechGain: GainNode | null = null;
  private screechFilter: BiquadFilterNode | null = null;

  // Continuous aerodynamic wind rush
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;

  // Continuous nitro jet roar
  private nitroGain: GainNode | null = null;
  private nitroFilter: BiquadFilterNode | null = null;

  // Continuous road surface rumble (cobble / grass / sand / dirt)
  private rumbleGain: GainNode | null = null;
  private rumbleFilter: BiquadFilterNode | null = null;

  // Continuous ambient layers (ocean surf, urban hum, traffic wash, nearby traffic hum, rural breeze, industrial machinery)
  private waveGain: GainNode | null = null;
  private waveFilter: BiquadFilterNode | null = null;
  private cityGain: GainNode | null = null;
  private cityFilter: BiquadFilterNode | null = null;
  private trafficBedGain: GainNode | null = null;
  private trafficBedFilter: BiquadFilterNode | null = null;
  private nearTrafficGain: GainNode | null = null;
  private nearTrafficFilter: BiquadFilterNode | null = null;
  private nearTrafficPanner: StereoPannerNode | null = null;
  private natureGain: GainNode | null = null;
  private natureFilter: BiquadFilterNode | null = null;
  private indOsc: OscillatorNode | null = null;
  private indGain: GainNode | null = null;

  // Continuous police siren
  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;

  private enabled = true;
  private initialized = false;
  private sirenPhase = 0;
  private wavePhase = 0;
  private trafficFlowPhase = 0;
  private ambientEventTimer = 2.4;
  private trafficHornTimer = 2.2;
  private streetNoiseTimer = 3.0;
  private lastWhooshTime = 0;
  private lastTrafficReactiveHornTime = 0;
  private currentProfile: SoundProfile = 'inline4';
  private lastFlutterTime = 0;

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(on: boolean): void {
    this.enabled = on;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(on ? 0.34 : 0, this.ctx.currentTime, 0.05);
    }
  }

  private createPanner(pan: number): AudioNode | null {
    if (!this.ctx || !this.masterGain) return null;
    if (typeof this.ctx.createStereoPanner === 'function') {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-0.95, Math.min(0.95, pan));
      p.connect(this.masterGain);
      return p;
    }
    return this.masterGain;
  }

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? 0.34 : 0;
      this.masterGain.connect(this.ctx.destination);

      // Engine dual oscillator through lowpass filter
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 320;
      this.engineFilter.Q.value = 2.4;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0.0;

      this.osc1 = this.ctx.createOscillator();
      this.osc2 = this.ctx.createOscillator();
      this.osc1.type = 'sawtooth';
      this.osc2.type = 'triangle';
      this.osc1.frequency.value = 55;
      this.osc2.frequency.value = 110;
      this.osc1.connect(this.engineFilter);
      this.osc2.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);
      this.osc1.start();
      this.osc2.start();

      // Shared white-noise buffer
      const bufSize = this.ctx.sampleRate * 2;
      const noiseBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = noiseBuf;

      // Warm pink-noise buffer (3 seconds, seamless fade) for natural traffic, highway & wind beds
      const pinkSize = this.ctx.sampleRate * 3;
      const pinkBuf = this.ctx.createBuffer(1, pinkSize, this.ctx.sampleRate);
      const pData = pinkBuf.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      let b3 = 0;
      let b4 = 0;
      let b5 = 0;
      let b6 = 0;
      for (let i = 0; i < pinkSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        pData[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11));
        b6 = white * 0.115926;
      }
      // Crossfade loop seam (first/last 512 samples) for zero click
      const seam = 512;
      for (let i = 0; i < seam; i++) {
        const t = i / seam;
        const a = pData[pinkSize - seam + i];
        const b = pData[i];
        pData[i] = a * (1 - t) + b * t;
      }
      this.pinkNoiseBuffer = pinkBuf;

      // 1. Tire Screech
      const screechSrc = this.ctx.createBufferSource();
      screechSrc.buffer = noiseBuf;
      screechSrc.loop = true;
      this.screechFilter = this.ctx.createBiquadFilter();
      this.screechFilter.type = 'bandpass';
      this.screechFilter.frequency.value = 1850;
      this.screechFilter.Q.value = 6;
      this.screechGain = this.ctx.createGain();
      this.screechGain.gain.value = 0;
      screechSrc.connect(this.screechFilter);
      this.screechFilter.connect(this.screechGain);
      this.screechGain.connect(this.masterGain);
      screechSrc.start();

      // 2. Aerodynamic Wind Rush
      const windSrc = this.ctx.createBufferSource();
      windSrc.buffer = pinkBuf;
      windSrc.loop = true;
      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 380;
      this.windFilter.Q.value = 1.05;
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0;
      windSrc.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.masterGain);
      windSrc.start();

      // 3. Nitro Jet Roar
      const nitroSrc = this.ctx.createBufferSource();
      nitroSrc.buffer = noiseBuf;
      nitroSrc.loop = true;
      this.nitroFilter = this.ctx.createBiquadFilter();
      this.nitroFilter.type = 'bandpass';
      this.nitroFilter.frequency.value = 920;
      this.nitroFilter.Q.value = 1.8;
      this.nitroGain = this.ctx.createGain();
      this.nitroGain.gain.value = 0;
      nitroSrc.connect(this.nitroFilter);
      this.nitroFilter.connect(this.nitroGain);
      this.nitroGain.connect(this.masterGain);
      nitroSrc.start();

      // 4. Surface Rumble (Paralelepípedo / Off-road / Areia)
      const rumbleSrc = this.ctx.createBufferSource();
      rumbleSrc.buffer = pinkBuf;
      rumbleSrc.loop = true;
      this.rumbleFilter = this.ctx.createBiquadFilter();
      this.rumbleFilter.type = 'lowpass';
      this.rumbleFilter.frequency.value = 130;
      this.rumbleFilter.Q.value = 1.4;
      this.rumbleGain = this.ctx.createGain();
      this.rumbleGain.gain.value = 0;
      rumbleSrc.connect(this.rumbleFilter);
      this.rumbleFilter.connect(this.rumbleGain);
      this.rumbleGain.connect(this.masterGain);
      rumbleSrc.start();

      // 5. Ambient Coastal Ocean Surf
      const waveSrc = this.ctx.createBufferSource();
      waveSrc.buffer = pinkBuf;
      waveSrc.loop = true;
      this.waveFilter = this.ctx.createBiquadFilter();
      this.waveFilter.type = 'lowpass';
      this.waveFilter.frequency.value = 360;
      this.waveFilter.Q.value = 0.75;
      this.waveGain = this.ctx.createGain();
      this.waveGain.gain.value = 0;
      waveSrc.connect(this.waveFilter);
      this.waveFilter.connect(this.waveGain);
      this.waveGain.connect(this.masterGain);
      waveSrc.start();

      // 6. Ambient City Street Wash
      const citySrc = this.ctx.createBufferSource();
      citySrc.buffer = pinkBuf;
      citySrc.loop = true;
      this.cityFilter = this.ctx.createBiquadFilter();
      this.cityFilter.type = 'bandpass';
      this.cityFilter.frequency.value = 260;
      this.cityFilter.Q.value = 0.7;
      this.cityGain = this.ctx.createGain();
      this.cityGain.gain.value = 0;
      citySrc.connect(this.cityFilter);
      this.cityFilter.connect(this.cityGain);
      this.cityGain.connect(this.masterGain);
      citySrc.start();

      // 7. Distant Highway / Multi-Lane Traffic Tire Roar Bed
      const trafficSrc = this.ctx.createBufferSource();
      trafficSrc.buffer = pinkBuf;
      trafficSrc.loop = true;
      this.trafficBedFilter = this.ctx.createBiquadFilter();
      this.trafficBedFilter.type = 'bandpass';
      this.trafficBedFilter.frequency.value = 185;
      this.trafficBedFilter.Q.value = 0.65;
      this.trafficBedGain = this.ctx.createGain();
      this.trafficBedGain.gain.value = 0;
      trafficSrc.connect(this.trafficBedFilter);
      this.trafficBedFilter.connect(this.trafficBedGain);
      this.trafficBedGain.connect(this.masterGain);
      trafficSrc.start();

      // 8. Close Civilian Traffic Engine & Tire Presence (Stereo Panned)
      const nearSrc = this.ctx.createBufferSource();
      nearSrc.buffer = pinkBuf;
      nearSrc.loop = true;
      this.nearTrafficFilter = this.ctx.createBiquadFilter();
      this.nearTrafficFilter.type = 'bandpass';
      this.nearTrafficFilter.frequency.value = 340;
      this.nearTrafficFilter.Q.value = 1.0;
      this.nearTrafficGain = this.ctx.createGain();
      this.nearTrafficGain.gain.value = 0;
      nearSrc.connect(this.nearTrafficFilter);
      this.nearTrafficFilter.connect(this.nearTrafficGain);
      if (typeof this.ctx.createStereoPanner === 'function') {
        this.nearTrafficPanner = this.ctx.createStereoPanner();
        this.nearTrafficGain.connect(this.nearTrafficPanner);
        this.nearTrafficPanner.connect(this.masterGain);
      } else {
        this.nearTrafficGain.connect(this.masterGain);
      }
      nearSrc.start();

      // 9. Rural Hill & Open Country Breeze
      const natureSrc = this.ctx.createBufferSource();
      natureSrc.buffer = pinkBuf;
      natureSrc.loop = true;
      this.natureFilter = this.ctx.createBiquadFilter();
      this.natureFilter.type = 'bandpass';
      this.natureFilter.frequency.value = 620;
      this.natureFilter.Q.value = 0.9;
      this.natureGain = this.ctx.createGain();
      this.natureGain.gain.value = 0;
      natureSrc.connect(this.natureFilter);
      this.natureFilter.connect(this.natureGain);
      this.natureGain.connect(this.masterGain);
      natureSrc.start();

      // 10. Ambient Industrial Machinery / Port Hum
      this.indOsc = this.ctx.createOscillator();
      this.indOsc.type = 'triangle';
      this.indOsc.frequency.value = 64;
      this.indGain = this.ctx.createGain();
      this.indGain.gain.value = 0;
      this.indOsc.connect(this.indGain);
      this.indGain.connect(this.masterGain);
      this.indOsc.start();

      // 11. Police Siren
      this.sirenOsc = this.ctx.createOscillator();
      this.sirenOsc.type = 'triangle';
      this.sirenOsc.frequency.value = 680;
      this.sirenGain = this.ctx.createGain();
      this.sirenGain.gain.value = 0;
      this.sirenOsc.connect(this.sirenGain);
      this.sirenGain.connect(this.masterGain);
      this.sirenOsc.start();

      this.initialized = true;
    } catch {
      // AudioContext unavailable in restricted environments
    }
  }

  public setProfile(profile: SoundProfile): void {
    this.currentProfile = profile;
  }

  public update(
    dt: number,
    rpmNorm: number,
    throttle: number,
    driftAmount: number,
    speedKmh: number,
    isBoosting: boolean,
    surface: DrivingSurface,
    policeActive: boolean,
    policeDist: number,
    muted: boolean,
    ambient?: AmbientContext,
    ambientOnly = false
  ): void {
    if (!this.initialized || !this.ctx || !this.osc1 || !this.osc2 || !this.engineGain || !this.engineFilter) return;
    const now = this.ctx.currentTime;

    if (muted || !this.enabled) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.screechGain?.gain.setTargetAtTime(0, now, 0.05);
      this.windGain?.gain.setTargetAtTime(0, now, 0.08);
      this.nitroGain?.gain.setTargetAtTime(0, now, 0.06);
      this.rumbleGain?.gain.setTargetAtTime(0, now, 0.06);
      this.waveGain?.gain.setTargetAtTime(0, now, 0.14);
      this.cityGain?.gain.setTargetAtTime(0, now, 0.14);
      this.trafficBedGain?.gain.setTargetAtTime(0, now, 0.14);
      this.nearTrafficGain?.gain.setTargetAtTime(0, now, 0.12);
      this.natureGain?.gain.setTargetAtTime(0, now, 0.14);
      this.indGain?.gain.setTargetAtTime(0, now, 0.14);
      this.sirenGain?.gain.setTargetAtTime(0, now, 0.1);
      return;
    }

    if (ambientOnly) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.screechGain?.gain.setTargetAtTime(0, now, 0.05);
      this.windGain?.gain.setTargetAtTime(0, now, 0.08);
      this.nitroGain?.gain.setTargetAtTime(0, now, 0.06);
      this.rumbleGain?.gain.setTargetAtTime(0, now, 0.06);
      this.sirenGain?.gain.setTargetAtTime(0, now, 0.1);
    } else {
      let baseHz = 52;
      let mult2 = 2.0;
      if (this.currentProfile === 'v8') {
        baseHz = 40;
        mult2 = 1.5;
      } else if (this.currentProfile === 'v6') {
        baseHz = 48;
        mult2 = 1.5;
      } else if (this.currentProfile === 'boxer') {
        baseHz = 46;
        mult2 = 1.25;
      } else if (this.currentProfile === 'turbo4') {
        baseHz = 58;
        mult2 = 2.02;
      } else if (this.currentProfile === 'van') {
        baseHz = 38;
        mult2 = 1.33;
      }

      const boostPitch = isBoosting ? 18 : 0;
      const freq = baseHz + rpmNorm * 145 + boostPitch;
      this.osc1.frequency.setTargetAtTime(freq, now, 0.04);
      this.osc2.frequency.setTargetAtTime(freq * mult2, now, 0.04);
      this.engineFilter.frequency.setTargetAtTime(
        220 + rpmNorm * 950 + throttle * 350 + (isBoosting ? 280 : 0),
        now,
        0.05
      );
      this.engineGain.gain.setTargetAtTime(0.08 + throttle * 0.1 + rpmNorm * 0.07, now, 0.05);

      // Tire screech
      if (this.screechGain && this.screechFilter) {
        const sVol = Math.min(0.13, Math.max(0, (driftAmount - 0.18) * 0.16));
        this.screechGain.gain.setTargetAtTime(sVol, now, 0.04);
        this.screechFilter.frequency.setTargetAtTime(1650 + driftAmount * 480, now, 0.05);
      }

      // Wind rush at speed
      if (this.windGain && this.windFilter) {
        const windNorm = Math.max(0, (speedKmh - 55) / 200);
        const wVol = Math.min(0.15, windNorm * windNorm * 0.15 + (isBoosting ? 0.04 : 0));
        this.windGain.gain.setTargetAtTime(wVol, now, 0.08);
        this.windFilter.frequency.setTargetAtTime(320 + windNorm * 620, now, 0.08);
      }

      // Nitro jet roar
      if (this.nitroGain && this.nitroFilter) {
        this.nitroGain.gain.setTargetAtTime(isBoosting ? 0.22 : 0, now, 0.05);
        this.nitroFilter.frequency.setTargetAtTime(isBoosting ? 1150 + rpmNorm * 350 : 750, now, 0.06);
      }

      // Surface rumble (cobble, dirt, grass, sand)
      if (this.rumbleGain && this.rumbleFilter) {
        let surfGain = 0;
        let surfHz = 120;
        const spdNorm = Math.min(1, speedKmh / 120);
        if (speedKmh > 6) {
          if (surface === 'cobble') {
            surfGain = 0.095 * spdNorm;
            surfHz = 155 + spdNorm * 75;
          } else if (surface === 'dirt') {
            surfGain = 0.13 * spdNorm;
            surfHz = 210 + spdNorm * 95;
          } else if (surface === 'grass') {
            surfGain = 0.145 * spdNorm;
            surfHz = 195 + spdNorm * 90;
          } else if (surface === 'sand') {
            surfGain = 0.12 * spdNorm;
            surfHz = 230 + spdNorm * 80;
          }
        }
        this.rumbleGain.gain.setTargetAtTime(surfGain, now, 0.06);
        this.rumbleFilter.frequency.setTargetAtTime(surfHz, now, 0.06);
      }

      // Police proximity siren
      if (this.sirenOsc && this.sirenGain) {
        if (policeActive && policeDist < 190) {
          this.sirenPhase += dt * 4.9;
          const sirenFreq = 690 + Math.sin(this.sirenPhase) * 210;
          const proximity = Math.max(0, 1 - policeDist / 190);
          this.sirenOsc.frequency.setTargetAtTime(sirenFreq, now, 0.03);
          this.sirenGain.gain.setTargetAtTime(proximity * 0.09, now, 0.08);
        } else {
          this.sirenGain.gain.setTargetAtTime(0, now, 0.12);
        }
      }
    }

    // ==================== AMBIENT ENVIRONMENT & TRAFFIC SOUNDSCAPE ====================
    if (ambient) {
      // Gentle speed ducking so cruising/idling reveals street & traffic noise clearly,
      // while high-speed driving still retains distant traffic rumble and close car horns
      const speedAtten = Math.max(0.42, 1 - speedKmh / 260);
      const timeFactor = ambient.isNight ? 0.72 : 1.0;

      // 1. Slow Atlantic Ocean surf swell
      this.wavePhase += dt * 1.0;
      const swell = Math.sin(this.wavePhase) * 0.5 + 0.5;
      if (this.waveGain && this.waveFilter) {
        const wGain = ambient.coastalWeight * (0.045 + swell * 0.085) * speedAtten;
        this.waveGain.gain.setTargetAtTime(wGain, now, 0.15);
        this.waveFilter.frequency.setTargetAtTime(240 + swell * 440, now, 0.15);
      }

      // 2. Urban street wash (broad city air & avenue reflection)
      if (this.cityGain && this.cityFilter) {
        const cGain = ambient.urbanWeight * 0.085 * timeFactor * speedAtten;
        this.cityGain.gain.setTargetAtTime(cGain, now, 0.2);
        this.cityFilter.frequency.setTargetAtTime(ambient.isNight ? 210 : 285, now, 0.25);
      }

      // 3. Distant Highway & City Traffic Tire/Engine Flow Bed
      this.trafficFlowPhase += dt * 0.42;
      const trafficPulse = Math.sin(this.trafficFlowPhase) * 0.5 + 0.5;
      const trafficActivity = Math.min(
        1,
        Math.max(
          ambient.trafficDensity,
          ambient.urbanWeight * 0.58 + (ambient.isHighwayOrCity ? 0.35 : 0.06)
        )
      );
      if (this.trafficBedGain && this.trafficBedFilter) {
        const tBed = trafficActivity * (0.095 + trafficPulse * 0.055) * timeFactor * speedAtten;
        this.trafficBedGain.gain.setTargetAtTime(tBed, now, 0.18);
        this.trafficBedFilter.frequency.setTargetAtTime(160 + trafficActivity * 150 + trafficPulse * 55, now, 0.2);
      }

      // 4. Close Civilian Vehicle Proximity Rumble (stereo-panned toward nearest traffic car)
      if (this.nearTrafficGain && this.nearTrafficFilter) {
        const prox = Math.max(0, 1 - ambient.nearestTrafficDist / 72);
        const nGain = prox * prox * 0.145 * Math.max(0.55, speedAtten);
        this.nearTrafficGain.gain.setTargetAtTime(nGain, now, 0.08);
        this.nearTrafficFilter.frequency.setTargetAtTime(240 + prox * 360, now, 0.1);
        if (this.nearTrafficPanner) {
          this.nearTrafficPanner.pan.setTargetAtTime(ambient.nearestTrafficPan, now, 0.08);
        }
      }

      // 5. Rural Hill & Open Country Breeze
      if (this.natureGain && this.natureFilter) {
        const breeze = Math.sin(this.trafficFlowPhase * 0.7 + 1.3) * 0.5 + 0.5;
        const rGain = ambient.natureWeight * (0.032 + breeze * 0.038) * speedAtten;
        this.natureGain.gain.setTargetAtTime(rGain, now, 0.22);
        this.natureFilter.frequency.setTargetAtTime(480 + breeze * 340, now, 0.25);
      }

      // 6. Industrial zone heavy plant/port transformer hum
      if (this.indGain && this.indOsc) {
        const iGain = ambient.industrialWeight * 0.048 * speedAtten;
        this.indGain.gain.setTargetAtTime(iGain, now, 0.2);
        this.indOsc.frequency.setTargetAtTime(62 + Math.sin(this.wavePhase * 0.5) * 2.5, now, 0.25);
      }

      // 7. Scheduled Ambient Traffic Horns (urban & highway activity)
      this.trafficHornTimer -= dt;
      if (this.trafficHornTimer <= 0) {
        const busy = Math.max(ambient.trafficDensity, ambient.urbanWeight * 0.6);
        const baseInterval = ambient.isNight ? 7.5 : 4.2;
        this.trafficHornTimer = Math.max(2.6, baseInterval + Math.random() * 5.8 - busy * 2.2);

        if (busy > 0.15) {
          const nearBoost = ambient.nearestTrafficDist < 75 ? (1 - ambient.nearestTrafficDist / 75) * 0.45 : 0;
          const hornStrength = Math.min(0.95, (0.28 + busy * 0.45 + nearBoost) * speedAtten);
          const pan =
            ambient.nearestTrafficDist < 85
              ? ambient.nearestTrafficPan
              : (Math.random() * 2 - 1) * 0.85;
          const styleRoll = Math.random();
          const style: 0 | 1 | 2 | 3 =
            ambient.industrialWeight > 0.4 && styleRoll < 0.35
              ? 3
              : styleRoll < 0.34
                ? 0
                : styleRoll < 0.68
                  ? 1
                  : styleRoll < 0.88
                    ? 2
                    : 3;
          this.playAmbientCarHorn(hornStrength, pan, style);
        }
      }

      // 8. Scheduled Passing Highway Surges, Truck Air-Brakes & Distant Night Sirens
      this.streetNoiseTimer -= dt;
      if (this.streetNoiseTimer <= 0) {
        this.streetNoiseTimer = 3.6 + Math.random() * 5.2;
        if (trafficActivity > 0.2) {
          const roll = Math.random();
          if (ambient.isNight && !policeActive && ambient.urbanWeight > 0.35 && roll < 0.22) {
            this.playDistantCitySiren(ambient.urbanWeight * speedAtten, (Math.random() * 2 - 1) * 0.8);
          } else if (ambient.industrialWeight > 0.3 && roll < 0.48) {
            this.playTruckAirBrake((0.45 + ambient.industrialWeight * 0.4) * speedAtten, (Math.random() * 2 - 1) * 0.75);
          } else {
            this.playDistantTrafficSurge(
              Math.min(0.95, (0.35 + trafficActivity * 0.55) * speedAtten),
              Math.random() < 0.5 ? -1 : 1
            );
          }
        }
      }

      // 9. Occasional wildlife / coastal calls (seagulls, forest birds, night crickets)
      this.ambientEventTimer -= dt;
      if (this.ambientEventTimer <= 0) {
        this.ambientEventTimer = 3.4 + Math.random() * 4.4;
        if (speedKmh < 145) {
          if (ambient.isNight && (ambient.natureWeight > 0.2 || ambient.coastalWeight > 0.2)) {
            this.playNightCrickets(Math.max(ambient.natureWeight, ambient.coastalWeight * 0.75) * speedAtten);
          } else if (!ambient.isNight && ambient.coastalWeight > 0.4) {
            this.playSeagullCall(ambient.coastalWeight * speedAtten);
          } else if (!ambient.isNight && ambient.natureWeight > 0.3) {
            this.playForestBird(ambient.natureWeight * speedAtten);
          }
        }
      }
    }
  }

  public playReactiveTrafficHorn(strength = 0.85, pan = 0): void {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.enabled) return;
    const now = this.ctx.currentTime;
    if (now - this.lastTrafficReactiveHornTime < 3.2) return;
    this.lastTrafficReactiveHornTime = now;
    const style = (Math.random() < 0.55 ? 0 : 1) as 0 | 1;
    this.playAmbientCarHorn(Math.min(1, Math.max(0.4, strength)), pan, style);
  }

  private playAmbientCarHorn(strength: number, pan: number, style: 0 | 1 | 2 | 3): void {
    if (!this.ctx || !this.masterGain || !this.enabled || strength <= 0.04) return;
    const now = this.ctx.currentTime;
    const dest = this.createPanner(pan);
    if (!dest) return;

    const triggerBlast = (offset: number, duration: number, freqs: [number, number], wave: OscillatorType, cutoff: number, level: number) => {
      if (!this.ctx) return;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(cutoff, now + offset);

      const g = this.ctx.createGain();
      const peak = Math.min(0.18, level * strength);
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(peak, now + offset + 0.015);
      g.gain.setValueAtTime(peak * 0.9, now + offset + Math.max(0.02, duration - 0.04));
      g.gain.exponentialRampToValueAtTime(0.0008, now + offset + duration);

      flt.connect(g);
      g.connect(dest);

      freqs.forEach((f) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        osc.type = wave;
        osc.frequency.setValueAtTime(f, now + offset);
        osc.connect(flt);
        osc.start(now + offset);
        osc.stop(now + offset + duration + 0.02);
      });
    };

    const cutoff = 680 + strength * 980;
    if (style === 0) {
      // Double "bi-bi" commuter car horn
      const pitchShift = 0.95 + Math.random() * 0.1;
      const d1 = 0.09 + Math.random() * 0.03;
      const d2 = 0.1 + Math.random() * 0.04;
      triggerBlast(0, d1, [370 * pitchShift, 466 * pitchShift], 'sawtooth', cutoff, 0.11);
      triggerBlast(d1 + 0.075, d2, [370 * pitchShift, 466 * pitchShift], 'sawtooth', cutoff, 0.115);
    } else if (style === 1) {
      // Classic single sedan horn
      const pitchShift = 0.94 + Math.random() * 0.12;
      const dur = 0.22 + Math.random() * 0.13;
      triggerBlast(0, dur, [392 * pitchShift, 494 * pitchShift], 'sawtooth', cutoff, 0.115);
    } else if (style === 2) {
      // Higher compact horn
      const pitchShift = 0.96 + Math.random() * 0.08;
      const dur = 0.16 + Math.random() * 0.07;
      triggerBlast(0, dur, [440 * pitchShift, 554 * pitchShift], 'sawtooth', cutoff, 0.1);
    } else {
      // Deep truck / bus air-horn
      const pitchShift = 0.93 + Math.random() * 0.1;
      const dur = 0.34 + Math.random() * 0.16;
      triggerBlast(0, dur, [175 * pitchShift, 220 * pitchShift], 'sawtooth', Math.min(900, cutoff * 0.72), 0.13);
    }
  }

  private playDistantTrafficSurge(strength: number, direction: -1 | 1): void {
    const buf = this.pinkNoiseBuffer ?? this.noiseBuffer;
    if (!this.ctx || !this.masterGain || !this.enabled || !buf || strength <= 0.05) return;
    const now = this.ctx.currentTime;
    const dur = 1.4 + Math.random() * 0.9;

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.Q.setValueAtTime(1.1, now);
    flt.frequency.setValueAtTime(220, now);
    flt.frequency.exponentialRampToValueAtTime(520, now + dur * 0.45);
    flt.frequency.exponentialRampToValueAtTime(175, now + dur);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.095 * strength, now + dur * 0.45);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(flt);
    flt.connect(g);
    if (typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.setValueAtTime(-0.75 * direction, now);
      panner.pan.linearRampToValueAtTime(0.75 * direction, now + dur);
      g.connect(panner);
      panner.connect(this.masterGain);
    } else {
      g.connect(this.masterGain);
    }
    src.start(now);
    src.stop(now + dur + 0.05);
  }

  private playTruckAirBrake(strength: number, pan: number): void {
    const buf = this.noiseBuffer;
    if (!this.ctx || !this.masterGain || !this.enabled || !buf || strength <= 0.05) return;
    const now = this.ctx.currentTime;
    const dest = this.createPanner(pan);
    if (!dest) return;

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(2100, now);
    flt.Q.setValueAtTime(1.6, now);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.055 * strength, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.34);

    src.connect(flt);
    flt.connect(g);
    g.connect(dest);
    src.start(now);
    src.stop(now + 0.36);
  }

  private playDistantCitySiren(strength: number, pan: number): void {
    if (!this.ctx || !this.masterGain || !this.enabled || strength <= 0.05) return;
    const now = this.ctx.currentTime;
    const dest = this.createPanner(pan);
    if (!dest) return;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.linearRampToValueAtTime(840, now + 0.65);
    osc.frequency.linearRampToValueAtTime(590, now + 1.45);

    const flt = this.ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(680, now);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.024 * strength, now + 0.3);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 1.5);

    osc.connect(flt);
    flt.connect(g);
    g.connect(dest);
    osc.start(now);
    osc.stop(now + 1.55);
  }

  private playSeagullCall(strength: number): void {
    if (!this.ctx || !this.masterGain || !this.enabled || strength <= 0.05) return;
    const now = this.ctx.currentTime;
    [0, 0.22].forEach((offset, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const startF = 1480 - i * 140 + Math.random() * 120;
      osc.frequency.setValueAtTime(startF, now + offset);
      osc.frequency.exponentialRampToValueAtTime(startF * 0.68, now + offset + 0.16);
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(0.026 * strength, now + offset + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0008, now + offset + 0.18);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.19);
    });
  }

  private playForestBird(strength: number): void {
    if (!this.ctx || !this.masterGain || !this.enabled || strength <= 0.05) return;
    const now = this.ctx.currentTime;
    const base = 1950 + Math.random() * 450;
    [0, 0.09, 0.2].forEach((offset, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base + i * 180, now + offset);
      osc.frequency.exponentialRampToValueAtTime(base + i * 260 + 380, now + offset + 0.065);
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(0.022 * strength, now + offset + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0008, now + offset + 0.075);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.085);
    });
  }

  private playNightCrickets(strength: number): void {
    if (!this.ctx || !this.masterGain || !this.enabled || strength <= 0.05) return;
    const now = this.ctx.currentTime;
    [0, 0.06, 0.12, 0.28, 0.34, 0.4].forEach((offset) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(4250 + Math.random() * 140, now + offset);
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(0.018 * strength, now + offset + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0008, now + offset + 0.042);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.05);
    });
  }

  public playTrafficWhoosh(intensity = 0.7, pan = 0): void {
    const buf = this.pinkNoiseBuffer ?? this.noiseBuffer;
    if (!this.initialized || !this.ctx || !this.masterGain || !this.enabled || !buf) return;
    const now = this.ctx.currentTime;
    if (now - this.lastWhooshTime < 0.34) return;
    this.lastWhooshTime = now;

    const dest = this.createPanner(pan);
    if (!dest) return;

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.Q.setValueAtTime(1.4, now);
    flt.frequency.setValueAtTime(920, now);
    flt.frequency.exponentialRampToValueAtTime(180, now + 0.3);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(Math.min(0.24, intensity * 0.21), now + 0.07);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

    src.connect(flt);
    flt.connect(g);
    g.connect(dest);
    src.start(now);
    src.stop(now + 0.34);
  }

  public playImpact(strength: number): void {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(115 + Math.random() * 40, now);
    osc.frequency.exponentialRampToValueAtTime(30, now + 0.17);
    g.gain.setValueAtTime(Math.min(0.55, strength * 0.36), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.21);

    // Metallic crunch noise burst
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(520, now);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(Math.min(0.28, strength * 0.18), now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      src.connect(flt);
      flt.connect(ng);
      ng.connect(this.masterGain);
      src.start(now);
      src.stop(now + 0.14);
    }
  }

  public playExplosion(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.enabled) return;
    const now = this.ctx.currentTime;

    // Deep cinematic sub-bass shockwave boom
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(92, now);
    sub.frequency.exponentialRampToValueAtTime(22, now + 0.9);
    subGain.gain.setValueAtTime(0.68, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 1.05);
    sub.connect(subGain);
    subGain.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 1.1);

    // Secondary punch tone
    const punch = this.ctx.createOscillator();
    const punchGain = this.ctx.createGain();
    punch.type = 'sawtooth';
    punch.frequency.setValueAtTime(140, now);
    punch.frequency.exponentialRampToValueAtTime(34, now + 0.35);
    const punchFlt = this.ctx.createBiquadFilter();
    punchFlt.type = 'lowpass';
    punchFlt.frequency.setValueAtTime(420, now);
    punchGain.gain.setValueAtTime(0.28, now);
    punchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    punch.connect(punchFlt);
    punchFlt.connect(punchGain);
    punchGain.connect(this.masterGain);
    punch.start(now);
    punch.stop(now + 0.45);

    // Low billowing blast roar noise
    if (this.noiseBuffer) {
      const roar = this.ctx.createBufferSource();
      roar.buffer = this.noiseBuffer;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(1200, now);
      flt.frequency.exponentialRampToValueAtTime(140, now + 1.25);
      const rg = this.ctx.createGain();
      rg.gain.setValueAtTime(0.58, now);
      rg.gain.exponentialRampToValueAtTime(0.001, now + 1.35);
      roar.connect(flt);
      flt.connect(rg);
      rg.connect(this.masterGain);
      roar.start(now);
      roar.stop(now + 1.4);

      // High metallic debris crackle burst
      const debris = this.ctx.createBufferSource();
      debris.buffer = this.noiseBuffer;
      const dFlt = this.ctx.createBiquadFilter();
      dFlt.type = 'bandpass';
      dFlt.frequency.setValueAtTime(2100, now + 0.04);
      dFlt.Q.setValueAtTime(1.4, now + 0.04);
      const dg = this.ctx.createGain();
      dg.gain.setValueAtTime(0.22, now + 0.04);
      dg.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
      debris.connect(dFlt);
      dFlt.connect(dg);
      dg.connect(this.masterGain);
      debris.start(now + 0.04);
      debris.stop(now + 0.68);
    }
  }

  public playGearShift(up: boolean): void {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(up ? 145 : 195, now);
    osc.frequency.exponentialRampToValueAtTime(up ? 65 : 105, now + 0.08);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);

    if (up && this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(420, now);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.12, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      src.connect(flt);
      flt.connect(ng);
      ng.connect(this.masterGain);
      src.start(now);
      src.stop(now + 0.08);
    }
  }

  public playNitroIgnite(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.enabled) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.22);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.26);

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(700, now);
      flt.frequency.exponentialRampToValueAtTime(1900, now + 0.24);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.24, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      src.connect(flt);
      flt.connect(ng);
      ng.connect(this.masterGain);
      src.start(now);
      src.stop(now + 0.28);
    }
  }

  public playTurboFlutter(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.enabled) return;
    const now = this.ctx.currentTime;
    if (now - this.lastFlutterTime < 0.75) return;
    this.lastFlutterTime = now;

    [0, 0.065, 0.13].forEach((offset, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const base = 1550 - i * 190;
      osc.frequency.setValueAtTime(base, now + offset);
      osc.frequency.exponentialRampToValueAtTime(base * 0.65, now + offset + 0.055);
      g.gain.setValueAtTime(0.08 - i * 0.018, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.06);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.07);
    });
  }

  public playBeep(high = false): void {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(high ? 880 : 440, now);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (high ? 0.28 : 0.14));
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + (high ? 0.3 : 0.16));
  }

  public playCheckpoint(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.enabled) return;
    const now = this.ctx.currentTime;
    [660, 990].forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.055);
      g.gain.setValueAtTime(0.16, now + idx * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.16);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.18);
    });
  }

  public playLapComplete(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.enabled) return;
    const now = this.ctx.currentTime;
    [587.33, 739.99, 880].forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.075);
      g.gain.setValueAtTime(0.2, now + idx * 0.075);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.075 + 0.24);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + idx * 0.075);
      osc.stop(now + idx * 0.075 + 0.26);
    });
  }

  public playRaceVictory(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.enabled) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.09);
      g.gain.setValueAtTime(0.22, now + idx * 0.09);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.36);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.38);
    });
  }

  public playPoliceDispatch(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.enabled) return;
    const now = this.ctx.currentTime;

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(2200, now);
      flt.Q.setValueAtTime(3.2, now);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.14, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      src.connect(flt);
      flt.connect(ng);
      ng.connect(this.masterGain);
      src.start(now);
      src.stop(now + 0.15);
    }

    [1180, 920].forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(f, now + 0.05 + idx * 0.09);
      g.gain.setValueAtTime(0.07, now + 0.05 + idx * 0.09);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.05 + idx * 0.09 + 0.075);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + 0.05 + idx * 0.09);
      osc.stop(now + 0.05 + idx * 0.09 + 0.085);
    });
  }

  public playHorn(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.enabled) return;
    const now = this.ctx.currentTime;
    [415.3, 523.25].forEach((f) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const flt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(1450, now);
      g.gain.setValueAtTime(0.11, now);
      g.gain.setValueAtTime(0.11, now + 0.16);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(flt);
      flt.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.26);
    });
  }

  public playGarageWrench(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.enabled) return;
    const now = this.ctx.currentTime;
    if (this.noiseBuffer) {
      [0, 0.085].forEach((offset) => {
        if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const flt = this.ctx.createBiquadFilter();
        flt.type = 'bandpass';
        flt.frequency.setValueAtTime(1350, now + offset);
        flt.Q.setValueAtTime(2.5, now + offset);
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.16, now + offset);
        ng.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.06);
        src.connect(flt);
        flt.connect(ng);
        ng.connect(this.masterGain);
        src.start(now + offset);
        src.stop(now + offset + 0.07);
      });
    }
  }

  public playUiClick(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(720, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.04);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  public playCash(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.enabled) return;
    const now = this.ctx.currentTime;
    [523, 659, 784].forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.06);
      g.gain.setValueAtTime(0.18, now + idx * 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.22);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.24);
    });
  }

  public dispose(): void {
    try {
      this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
    this.initialized = false;
  }
}
