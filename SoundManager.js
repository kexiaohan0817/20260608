/**
 * 音效管理類別 (SoundManager)
 * 使用 Tone.js 合成器產生遊戲音效與背景節奏
 */
class SoundManager {
  constructor() {
    // 1. 初始化各種音效合成器 (Synth)
    
    // 成功躲避音效：高頻三角波，清脆的正向反饋
    this.dodgeSynth = new Tone.Synth({
      oscillator: { type: "triangle" },
      envelope: { attack: 0.005, decay: 0.1, sustain: 0, release: 0.1 }
    }).toDestination();
    this.dodgeSynth.volume.value = -10; // 降低音量避免刺耳

    // 被擊中音效：低頻方波，具有打擊感
    this.hitSynth = new Tone.Synth({
      oscillator: { type: "square" },
      envelope: { attack: 0.01, decay: 0.2, sustain: 0, release: 0.2 }
    }).toDestination();
    this.hitSynth.volume.value = -8;

    // 遊戲開始音效：正弦波，溫和的提示
    this.startSynth = new Tone.Synth({
      oscillator: { type: "sine" },
      envelope: { attack: 0.05, decay: 0.3, sustain: 0, release: 0.1 }
    }).toDestination();

    // 遊戲結束音效：鋸齒波，低沈的告警
    this.endSynth = new Tone.Synth({
      oscillator: { type: "sawtooth" },
      envelope: { attack: 0.1, decay: 0.4, sustain: 0, release: 0.4 }
    }).toDestination();
    this.endSynth.volume.value = -5;

    // 2. 背景音樂配置 (BGM)
    // 使用 MembraneSynth 製作低音節拍脈衝
    this.bgmSynth = new Tone.MembraneSynth({
      volume: -25 // 設為極低音量，作為背景底噪
    }).toDestination();

    // 建立 100 BPM 的四分音符循環
    this.bgmLoop = new Tone.Loop((time) => {
      this.bgmSynth.triggerAttackRelease("C1", "8n", time);
    }, "4n");

    Tone.Transport.bpm.value = 100;
  }

  /**
   * 確保 Audio Context 已啟動 (符合瀏覽器安全政策)
   */
  async resumeContext() {
    if (Tone.context.state !== 'running') {
      await Tone.start();
      console.log("Tone.js Context Resumed");
    }
  }

  /**
   * 播放成功躲避音效 (G4, 0.1秒)
   */
  playDodgeSound() {
    this.resumeContext();
    this.dodgeSynth.triggerAttackRelease("G4", "0.1");
  }

  /**
   * 播放被擊中音效 (C2, 0.2秒)
   */
  playHitSound() {
    this.resumeContext();
    this.hitSynth.triggerAttackRelease("C2", "0.2");
  }

  /**
   * 播放遊戲開始音效 (E4, 0.3秒)
   */
  playStartSound() {
    this.resumeContext();
    this.startSynth.triggerAttackRelease("E4", "0.3");
  }

  /**
   * 播放遊戲結束音效 (A2, 0.4秒)
   */
  playEndSound() {
    this.resumeContext();
    this.endSynth.triggerAttackRelease("A2", "0.4");
  }

  /**
   * 啟動背景音樂節拍
   */
  startBackgroundMusic() {
    this.resumeContext();
    if (Tone.Transport.state !== 'started') {
      Tone.Transport.start();
      this.bgmLoop.start(0);
      console.log("BGM Started");
    }
  }

  /**
   * 停止背景音樂節拍
   */
  stopBackgroundMusic() {
    if (Tone.Transport.state === 'started') {
      this.bgmLoop.stop();
      Tone.Transport.stop();
      console.log("BGM Stopped");
    }
  }
}