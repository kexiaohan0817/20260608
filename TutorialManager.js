/**
 * 教學管理類別 (TutorialManager)
 * 負責 5 個步驟的互動式教學流程
 */
class TutorialManager {
  constructor() {
    this.currentStep = 0; // 0-4 共 5 步
    this.stepsCompleted = [false, false, false, false, false];
    
    // Step 0 變數
    this.handDetectedCount = 0;
    
    // Step 1 變數
    this.gesturesDetected = { 'fist': false, 'open': false, 'wave': false };
    this.feedbackTimer = 0; // 用於顯示成功綠色背景的計時器
    
    // Step 2 變數
    this.moveCount = 0;
    this.lastZone = 'center';
    
    // Step 3 變數
    this.practiceEnemies = [];
    this.spawnTimer = 0;
    this.dodgesSuccessful = 0;
    this.spawnInterval = 2.0; // 教學時生成較慢
  }

  /**
   * 更新教學進度
   * @param {Array} predictions 手部關鍵點
   * @param {string} currentGesture 當前識別到的手勢
   * @param {Object} player 玩家角色實例
   * @returns {Object} {completed: boolean, nextStep: boolean}
   */
  update(predictions, currentGesture, player) {
    let nextStep = false;
    if (this.feedbackTimer > 0) this.feedbackTimer--;

    switch (this.currentStep) {
      case 0: // 攝影機檢查
        if (predictions && predictions.length > 0) {
          this.handDetectedCount++;
          if (this.handDetectedCount >= 5) {
            this.finishStep();
            nextStep = true;
          }
        } else {
          this.handDetectedCount = 0;
        }
        break;

      case 1: // 手勢識別檢查
        if (currentGesture !== 'unknown' && !this.gesturesDetected[currentGesture]) {
          this.gesturesDetected[currentGesture] = true;
          this.feedbackTimer = 30; // 顯示半秒綠色回饋
        }
        if (this.gesturesDetected.fist && this.gesturesDetected.open && this.gesturesDetected.wave) {
          this.finishStep();
          nextStep = true;
        }
        break;

      case 2: // 區域認識
        player.updatePosition(currentGesture);
        if (player.zone !== this.lastZone) {
          this.moveCount++;
          this.lastZone = player.zone;
          this.feedbackTimer = 20;
        }
        if (this.moveCount >= 3) {
          this.finishStep();
          nextStep = true;
        }
        break;

      case 3: // 躲避練習
        player.updatePosition(currentGesture);
        this.spawnTimer += 1 / (frameRate() || 60);
        
        // 生成練習敵人
        if (this.spawnTimer >= this.spawnInterval && this.practiceEnemies.length < 3) {
          let zones = [width / 6, width / 2, 5 * width / 6];
          this.practiceEnemies.push(new Enemy(random(zones), -30, 1.5, 20));
          this.spawnTimer = 0;
        }

        // 更新敵人與檢查碰撞
        for (let i = this.practiceEnemies.length - 1; i >= 0; i--) {
          let e = this.practiceEnemies[i];
          e.update();
          
          // 簡單碰撞偵測
          let d = dist(player.position.x, player.position.y, e.position.x, e.position.y);
          if (d < (player.radius + e.radius)) {
            e.position.y = -50; // 撞到就重來
          }

          if (e.isDead) {
            this.dodgesSuccessful++;
            this.practiceEnemies.splice(i, 1);
            this.feedbackTimer = 30;
          }
        }

        if (this.dodgesSuccessful >= 3) {
          this.finishStep();
          nextStep = true;
        }
        break;
    }
    return { completed: this.stepsCompleted[4], nextStep: nextStep };
  }

  finishStep() {
    this.stepsCompleted[this.currentStep] = true;
    if (this.currentStep < 4) this.currentStep++;
  }

  /**
   * 繪製教學介面
   */
  display() {
    // 1. 全局視覺回饋 (成功時背景閃綠光)
    if (this.feedbackTimer > 0) {
      push();
      fill(0, 255, 0, 50);
      rect(0, 0, width, height);
      pop();
    }

    // 2. 繪製頂部進度條
    this.drawProgressBar();

    // 3. 根據步驟顯示提示
    push();
    textAlign(CENTER, CENTER);
    fill(255);
    
    let instruction = "";
    switch (this.currentStep) {
      case 0:
        instruction = "Step 1: 請對著攝影機舉起你的手\n確保攝影機能看到你";
        break;
      case 1:
        instruction = "Step 2: 測試手勢識別";
        this.drawGestureChecklist();
        break;
      case 2:
        instruction = "Step 3: 認識移動區域\n嘗試改變手勢來移動角色 (3次)";
        this.drawZoneInfo();
        break;
      case 3:
        instruction = "Step 4: 躲避練習\n移動位置避開掉下來的敵人 (3/3)";
        this.practiceEnemies.forEach(e => e.display());
        break;
      case 4:
        instruction = "最後一步：選擇遊戲難度開始挑戰！";
        break;
    }

    textSize(28);
    // 加上黑色描邊確保清晰
    stroke(0);
    strokeWeight(4);
    text(instruction, width / 2, 120);
    pop();
  }

  drawProgressBar() {
    let barW = 400, barH = 20, x = (width - barW) / 2, y = 50;
    noStroke();
    fill(50);
    rect(x, y, barW, barH, 10);
    
    let progress = (this.currentStep / 5) * barW;
    fill(0, 255, 100);
    rect(x, y, progress, barH, 10);
    
    fill(255);
    textSize(16);
    textAlign(LEFT, CENTER);
    text(`進度: ${this.currentStep + 1} / 5`, x + barW + 15, y + 10);
  }

  drawGestureChecklist() {
    let gs = this.gesturesDetected;
    this.drawCheckItem("✊ 握拳 (FIST)", width/2 - 150, 220, gs.fist);
    this.drawCheckItem("✋ 張開 (OPEN)", width/2, 220, gs.open);
    this.drawCheckItem("👋 揮手 (WAVE)", width/2 + 150, 220, gs.wave);
  }

  drawCheckItem(label, x, y, isDone) {
    push();
    textAlign(CENTER);
    fill(isDone ? [0, 255, 100] : 200);
    textSize(18);
    text(label, x, y);
    if (isDone) {
      textSize(24);
      text("✅", x, y + 30);
    }
    pop();
  }

  drawZoneInfo() {
    push();
    rectMode(CENTER);
    textSize(14);
    // 左
    fill(0, 0, 255, 80);
    rect(width/6, height/2, 120, 100, 10);
    fill(255); text("握拳 = 左邊", width/6, height/2);
    // 中
    fill(0, 255, 0, 80);
    rect(width/2, height/2, 120, 100, 10);
    fill(255); text("揮手 = 中間", width/2, height/2);
    // 右
    fill(255, 0, 0, 80);
    rect(5*width/6, height/2, 120, 100, 10);
    fill(255); text("張開 = 右邊", 5*width/6, height/2);
    
    textSize(24);
    text(`移動次數: ${this.moveCount} / 3`, width/2, height/2 + 100);
    pop();
  }

  /**
   * 取得難度按鈕的位置資訊 (用於滑鼠點擊偵測)
   */
  getDifficultyButtons() {
    return [
      { label: "簡單", x: 200, y: 500, level: 'easy' },
      { label: "普通", x: 400, y: 500, level: 'normal' },
      { label: "困難", x: 600, y: 500, level: 'hard' }
    ];
  }
}