/**
 * 遊戲管理類別 (GameManager)
 * 負責處理遊戲邏輯、得分、生命值及敵人生成
 */
class GameManager {
  constructor(soundManager) {
    this.gameState = 'tutorial'; // 初始狀態
    this.score = 0;
    this.lives = 5;
    this.enemies = [];
    this.player = new Player();
    this.soundManager = soundManager; // 存儲音效管理員參考
    this.spawnTimer = 0;
    this.spawnInterval = 1.2;    // 每一波生成的間隔（秒）
    this.difficulty = 'normal';
    this.gameTime = 0;           // 累計遊戲時間
    this.enemiesDefeated = 0;    // 成功避開的敵人數
    this.hitFlashTimer = 0;      // 閃白計時器

    this.lastSpawnZone = null;   // 記錄上次生成的區域，用於權重計算
    this.enemySpeed = 3;         // 當前敵人速度
    
    // 初始化設定難度
    this.setDifficulty('normal');
  }

  /**
   * 根據難度級別調整遊戲參數
   * @param {string} level 'easy' / 'normal' / 'hard'
   */
  setDifficulty(level) {
    this.difficulty = level;
    switch (level) {
      case 'easy':
        this.spawnInterval = 1.5;
        this.enemySpeed = 2;
        break;
      case 'normal':
        this.spawnInterval = 1.0;
        this.enemySpeed = 3;
        break;
      case 'hard':
        this.spawnInterval = 0.7;
        this.enemySpeed = 4;
        break;
    }
  }

  /**
   * 生成敵人並考慮區域權重（避免連續在同一區域生成）
   */
  spawnEnemy() {
    const zones = [
      { name: 'left', x: width / 6 },
      { name: 'center', x: width / 2 },
      { name: 'right', x: (5 * width) / 6 }
    ];

    let spawnIndex;
    if (this.lastSpawnZone !== null) {
      // 80% 的機率選擇與上次不同的區域，增加分佈多樣性
      if (random() < 0.8) {
        const otherIndices = [0, 1, 2].filter(i => i !== this.lastSpawnZone);
        spawnIndex = random(otherIndices);
      } else {
        spawnIndex = this.lastSpawnZone;
      }
    } else {
      spawnIndex = floor(random(3));
    }

    this.lastSpawnZone = spawnIndex;
    
    // 建立新敵人，位置在畫布上方 y = -30
    const newEnemy = new Enemy(zones[spawnIndex].x, -30, this.enemySpeed, 20);
    this.enemies.push(newEnemy);
  }

  /**
   * 每影格更新遊戲邏輯
   * @param {string} currentGesture 當前辨識出的手勢
   */
  update(currentGesture) {
    const dt = 1 / (frameRate() || 60);
    this.gameTime += dt;
    this.spawnTimer += dt;
    if (this.hitFlashTimer > 0) this.hitFlashTimer -= dt;

    // 1. 更新玩家位置
    this.player.updatePosition(currentGesture);
    // 更新玩家內部的動畫計時器
    if (this.player.dodgeTimer > 0) this.player.dodgeTimer -= dt;

    // 2. 更新敵人狀態
    for (let enemy of this.enemies) {
      enemy.update();
      // 更新敵人的危險區域警示狀態
      enemy.isWarning = enemy.isInDangerZone(this.player.position);
    }

    // 3. 處理碰撞偵測與得分
    this.checkCollisions(this.soundManager);

    // 4. 定時生成敵人
    if (this.spawnTimer >= this.spawnInterval) {
      this.spawnEnemy();
      this.spawnTimer = 0;
    }

    // 5. 移除已離開螢幕的敵人
    this.enemies = this.enemies.filter(e => !e.isDead);
  }

  /**
   * 碰撞檢查與得分邏輯
   * @param {Object} soundManager 音效管理員參考
   */
  checkCollisions(soundManager) {
    const pBox = this.player.getCollisionBox();
    const currentTime = millis();

    for (let enemy of this.enemies) {
      if (enemy.isDead) continue;

      const eBox = enemy.getCollisionBox();
      const d = dist(pBox.x, pBox.y, eBox.x, eBox.y);

      // 碰撞判定：r1 + r2 減去 10 像素的寬限值（±10 容錯）
      const collisionThreshold = (pBox.radius + eBox.radius) - 10;

      if (d < collisionThreshold) {
        // 如果敵人沒有被撞過，或已經超過 0.5 秒冷卻時間
        if (!enemy.lastHitTime || currentTime - enemy.lastHitTime > 500) {
          this.lives -= 1;
          enemy.lastHitTime = currentTime;
          this.player.glow = 30; // 受傷時玩家產生光暈視覺反饋
          this.hitFlashTimer = 0.1; // 玩家被擊中時短暫閃白
          // 敵人擊中玩家 -> 呼叫 hitSound
          if (soundManager) soundManager.playHitSound();
        }
      }

      // 如果敵人移出螢幕下方且尚未計分
      if (enemy.position.y > height && !enemy.scored) {
        this.score += 10;
        this.enemiesDefeated += 1;
        enemy.scored = true; // 標記為已計分，避免重複計算
        this.player.triggerDodgeVisual(); // 觸發玩家成功躲避視覺
        // 敵人超出屏幕 -> 呼叫 dodgeSound
        if (soundManager) soundManager.playDodgeSound();
      }
    }
  }

  /**
   * 繪製所有遊戲元素與 HUD
   */
  display() {
    // 1. 顯示區域背景（透明度約 20%）
    push();
    noStroke();
    fill(0, 0, 255, 50); // 左藍
    rect(0, 0, width / 3, height);
    fill(0, 255, 0, 50); // 中綠
    rect(width / 3, 0, width / 3, height);
    fill(255, 0, 0, 50); // 右紅
    rect((2 * width) / 3, 0, width / 3, height);
    pop();

    // 2. 顯示敵人
    this.enemies.forEach(enemy => enemy.display());

    // 3. 顯示玩家 (包含無敵透明效果與閃白)
    push();
    // 無敵時間內玩家有透明效果 (根據 lastHitTime 判斷)
    if (millis() - (this.enemies[0]?.lastHitTime || 0) < 500) {
      // 此處僅為示意，更精確做法應在 Player 內處理
    }
    
    if (this.hitFlashTimer > 0) {
      fill(255); // 閃白效果
      circle(this.player.position.x, this.player.position.y, this.player.radius * 2);
    } else {
      this.player.display();
    }
    pop();

    // 4. 顯示 UI (分數與生命值)
    push();
    fill(255);
    textSize(24);
    textAlign(LEFT, TOP);
    text(`SCORE: ${this.score}`, 20, 20);

    textAlign(RIGHT, TOP);
    let hearts = "❤️".repeat(max(0, this.lives));
    text(`LIVES: ${hearts}`, width - 20, 20);
    pop();
  }

  isGameOver() {
    return this.lives <= 0;
  }
}