// --- 全局變數 ---
let video; // 儲存攝影機影像
let handpose; // ml5 handPose 模型
let predictions = []; // 手部關鍵點陣列
let gameState = 'loading'; // 遊戲狀態: 'loading', 'tutorial', 'playing', 'gameOver'
let loadingMessage = ""; // 儲存目前的載入進度文字
let gestureDetector; // 手勢偵測器實例
let gameManager; // 遊戲管理員實例
let soundManager; // 音效管理員實例
let tutorialManager; // 教學管理員實例
let explosionParticles = []; // 爆炸粒子陣列
let isPaused = false; // 是否處於暫停狀態

async function preload() {
  try {
    // 1. 使用 async/await 加載 ml5.handPose 模型並標註進度
    loadingMessage = "正在加載 handPose 模型...";
    
    // 注意：名稱必須為 ml5.handPose (P 大寫，且有 n)
    const options = { flipHorizontal: true };
    handpose = await ml5.handPose(options);
    
    loadingMessage = "handPose 準備就緒！";
    // 模型載入完畢後直接進入教學狀態
    gameState = 'tutorial';
    console.log(loadingMessage);
  } catch (error) {
    loadingMessage = "模型載入失敗，請檢查網路或大小寫拼法";
    console.error(error);
  }
}

function setup() {
  // 建立 800x600 的畫布
  createCanvas(800, 600);

  // 初始化攝影機
  video = createCapture(VIDEO);
  video.size(800, 600);
  video.hide(); // 使用 hide() 取代 position，效能與相容性更好

  // 初始化音效管理員
  soundManager = new SoundManager();

  // 初始化手勢偵測器
  gestureDetector = new GestureDetector();

  // 初始化教學管理員
  tutorialManager = new TutorialManager();

  // 初始化遊戲管理員並設置初始難度
  gameManager = new GameManager(soundManager);
  gameManager.setDifficulty('normal');

  // 啟動手勢偵測
  if (handpose) {
    handpose.detectStart(video, gotHands);
  }
}

function draw() {
  // 更新手勢識別器
  if (predictions.length > 0) {
    gestureDetector.update(predictions[0].keypoints);
  }

  // 預設清空背景
  background(0);

  // 設定全局文字樣式
  fill(255);
  textFont('Poppins', 'sans-serif');

  // 處理暫停邏輯
  if (isPaused) {
    drawPauseMenu();
    return;
  }

  // 根據目前的遊戲狀態執行繪圖邏輯
  switch (gameState) {
    case 'loading':
      text(loadingMessage, width / 2, height / 2);
      break;
    case 'tutorial':
      drawTutorial();
      break;
    case 'playing':
      drawPlaying();
      break;
    case 'gameOver':
      drawGameOver();
      break;
  }

}

// --- 回調函數 (Callback) ---

function gotHands(results) {
  // 接收並更新手部預測資料
  predictions = results;
}

// --- 狀態繪製函數 ---

function drawTutorial() {
  // 背景顯示鏡像攝影機與追蹤點
  drawMirroredVideo(0, 0, width, height);
  drawHandPoints();

  // 更新教學邏輯 (傳入 predictions, 當前手勢, 以及玩家物件)
  tutorialManager.update(predictions, gestureDetector.currentGesture, gameManager.player);
  
  // 顯示教學 UI
  tutorialManager.display();

  // 如果教學到達最後一步（難度選擇）
  if (tutorialManager.currentStep === 4) {
    drawDifficultyButton("簡單", 200, 500, 'easy');
    drawDifficultyButton("普通", 400, 500, 'normal');
    drawDifficultyButton("困難", 600, 500, 'hard');
  }
}

function drawPlaying() {
  // 更新遊戲邏輯
  gameManager.update(gestureDetector.currentGesture);
  
  // 顯示遊戲畫面
  gameManager.display();
  
  // 調試資訊
  drawDebugInfo();

  // 檢查遊戲結束
  if (gameManager.isGameOver()) {
    // 遊戲結束時停止音樂並播放結束音
    soundManager.stopBackgroundMusic();
    soundManager.playEndSound();
    // 觸發爆炸效果
    createExplosion(gameManager.player.position.x, gameManager.player.position.y);
    gameState = 'gameOver';
  }
}

function drawGameOver() {
  // 先畫出遊戲最後一幀
  gameManager.display();
  
  // 半透明黑色蓋住畫面
  fill(0, 200);
  rect(0, 0, width, height);
  
  textAlign(CENTER, CENTER);
  fill(255);
  textSize(64);
  text("遊戲結束", width / 2, height / 2 - 100);
  
  // 顯示爆炸粒子
  updateAndDisplayParticles();
  
  textSize(32);
  fill(255, 200, 0);
  text(`最終得分: ${gameManager.score}`, width / 2, height / 2 - 20);
  
  fill(255);
  textSize(20);
  text(`躲避敵人: ${gameManager.enemiesDefeated} | 存活時間: ${floor(gameManager.gameTime)}秒`, width / 2, height / 2 + 30);
  
  // 重新開始按鈕
  drawRestartButton(width / 2, height / 2 + 120);
}

function drawPauseMenu() {
  // 顯示原本的畫面（背景）但加上半透明模糊感
  fill(0, 150);
  rect(0, 0, width, height);
  
  textAlign(CENTER, CENTER);
  fill(255);
  textSize(64);
  text("已暫停", width / 2, height / 2 - 80);
  
  // 暫停菜單按鈕
  drawMenuButton("繼續 (P)", width / 2, height / 2 + 20, [0, 150, 0]);
  drawMenuButton("重新開始", width / 2, height / 2 + 100, [150, 0, 0]);
}

// --- 視覺輔助與 UI 函數 ---

function drawDifficultyButton(txt, x, y, level) {
  let w = 150, h = 50;
  let isHover = mouseX > x - w/2 && mouseX < x + w/2 && mouseY > y - h/2 && mouseY < y + h/2;
  
  push();
  rectMode(CENTER);
  fill(isHover ? 100 : 50);
  stroke(255);
  rect(x, y, w, h, 10);
  fill(255);
  textSize(20);
  text(txt, x, y);
  pop();
}

function drawMenuButton(txt, x, y, baseColor) {
  let w = 200, h = 60;
  let isHover = mouseX > x - w/2 && mouseX < x + w/2 && mouseY > y - h/2 && mouseY < y + h/2;
  
  push();
  rectMode(CENTER);
  fill(isHover ? baseColor.map(c => c + 50) : baseColor);
  stroke(255);
  rect(x, y, w, h, 10);
  fill(255);
  textSize(24);
  text(txt, x, y);
  pop();
}

function drawRestartButton(x, y) {
  let w = 200, h = 60;
  let isHover = mouseX > x - w/2 && mouseX < x + w/2 && mouseY > y - h/2 && mouseY < y + h/2;
  
  push();
  rectMode(CENTER);
  fill(isHover ? [0, 100, 255] : [0, 50, 150]);
  stroke(255);
  rect(x, y, w, h, 30);
  fill(255);
  textSize(24);
  text("按 R 或點擊重玩", x, y);
  pop();
}

function drawDebugInfo() {
  textAlign(LEFT, TOP);
  textSize(16);
  fill(255);
  text(`Gesture: ${gestureDetector.currentGesture} (${floor(gestureDetector.confidence * 100)}%)`, 20, height - 40);
  text(`屈伸: ${nf(gestureDetector.fingerClosure, 1, 2)} 速度: ${floor(gestureDetector.handVelocity)}`, 20, height - 20);
}

// --- 輔助函數 ---

/**
 * 繪製鏡像的攝影機畫面
 * @param {number} x 座標
 * @param {number} y 座標
 * @param {number} w 寬度
 * @param {number} h 高度
 */
function drawMirroredVideo(x, y, w, h) {
  push();
  translate(x + w, y);
  scale(-1, 1); // 水平翻轉畫布
  image(video, 0, 0, w, h);
  pop();
}

function drawHandPoints() {
  // 如果 predictions.length > 0，顯示第一隻手的資訊
  if (predictions.length > 0) {
    let hand = predictions[0];
    
    // 遍歷第一隻手的 21 個關鍵點
    for (let j = 0; j < hand.keypoints.length; j++) {
      let keypoint = hand.keypoints[j];
      
      // 1. 繪製白色圓點 (半徑 3px，直徑為 6)
      fill(255);
      noStroke();
      circle(keypoint.x, keypoint.y, 6);
      
      // 2. 在點位上方清楚顯示關鍵點索引號 (Index Number)
      textSize(10);
      textAlign(CENTER, BOTTOM);
      text(j, keypoint.x, keypoint.y - 5);
    }
  }
  
  // 繪製完點位後，重置文字設定以供其他介面使用
  textSize(24);
  textAlign(CENTER, CENTER);
}

// --- 玩家類別 ---

class Player {
  constructor() {
    // 玩家初始位置在下方中央
    this.position = { x: width / 2, y: height - 50 };
    this.radius = 15;
    this.color = [0, 100, 255]; // 藍色
    this.dodgeTimer = 0;        // 成功躲避計時器
    this.zone = 'center';       // 當前所在區域：'left' / 'center' / 'right'
    this.glow = 0;              // 視覺特效強度
  }

  /**
   * 根據手勢更新玩家位置
   * @param {string} gesture 辨識到的手勢名稱
   */
  updatePosition(gesture) {
    let targetX = this.position.x;

    // 根據手勢決定目標區域與 X 座標
    if (gesture === 'fist') {
      this.zone = 'left';
      targetX = width / 6;
    } else if (gesture === 'wave') {
      this.zone = 'center';
      targetX = width / 2;
    } else if (gesture === 'open') {
      this.zone = 'right';
      targetX = (5 * width) / 6;
    }

    // 使用 lerp (線性插值) 實現平滑移動
    // 0.1 代表每幀移動剩餘距離的 10%，數值越大移動越快
    this.position.x = lerp(this.position.x, targetX, 0.1);

    // Y 座標始終保持在底部
    this.position.y = height - 50;
  }

  triggerDodgeVisual() {
    this.dodgeTimer = 0.2; // 持續 0.2 秒
  }

  /**
   * 繪製玩家角色
   */
  display() {
    // 更新 glow 數值，用於製作擴大的光暈效果動畫
    this.glow += 1;
    if (this.glow > 30) this.glow = 0;

    push();
    // 1. 繪製光暈效果
    noFill();
    let alpha = map(this.glow, 0, 30, 200, 0); // 增加光暈明顯度
    
    if (this.dodgeTimer > 0) {
      stroke(0, 255, 100, alpha); // 成功躲避：綠色光暈
    } else {
      stroke(0, 100, 255, alpha); // 平時：藍色光暈
    }
    
    strokeWeight(2);
    circle(this.position.x, this.position.y, (this.radius + this.glow) * 2);

    // 2. 畫一個藍色圓形（半徑 15，直徑 30）
    noStroke();
    fill(this.color);
    circle(this.position.x, this.position.y, this.radius * 2);

    // 3. 圓形中央顯示當前 zone 的文字
    fill(255);
    textSize(8);
    textAlign(CENTER, CENTER);
    text(this.zone.toUpperCase(), this.position.x, this.position.y);
    pop();
  }

  /**
   * 回傳碰撞箱資料，用於與敵人的碰撞偵測
   */
  getCollisionBox() {
    return {
      x: this.position.x,
      y: this.position.y,
      radius: this.radius
    };
  }
}

// --- 手勢偵測類別 ---

class GestureDetector {
  constructor() {
    this.gestureBuffer = []; 
    this.bufferSize = 8;     // 移動平均緩衝大小
    this.currentGesture = null;
    this.confidence = 0;
    this.fingerClosure = 0;
    this.lastPalmX = null;
    this.handVelocity = 0;
  }

  /**
   * 更新手勢偵測狀態
   * @param {Array} keypoints 手部關鍵點
   * @returns {Object} 包含手勢名稱與信心度的結果
   */
  update(keypoints) {
    const result = this.detectGesture(keypoints);
    // 更新實例屬性
    this.currentGesture = result.gesture;
    this.confidence = result.confidence;
    return result;
  }

  /**
   * 偵測手勢主方法
   * @param {Array} keypoints 手部關鍵點
   * @returns {Object} {gesture: string, confidence: number}
   */
  detectGesture(keypoints) {
    if (!keypoints) return { gesture: 'unknown', confidence: 0 };

    // 1. 計算基礎物理量
    this.fingerClosure = this.calculateFingerClosure(keypoints);
    this.handVelocity = this.calculateHandVelocity(keypoints);

    // 2. 主判定邏輯 (Raw Gesture Determination)
    let raw = 'unknown';
    if (this.fingerClosure > 0.75) {
      raw = 'fist';
    } else if (this.fingerClosure < 0.3) {
      if (this.handVelocity > 40) {
        raw = 'wave';
      } else {
        raw = 'open';
      }
    }

    // 3. 8 幀移動平均濾波
    this.gestureBuffer.push(raw);
    if (this.gestureBuffer.length > this.bufferSize) {
      this.gestureBuffer.shift();
    }

    // 4. 計算緩衝區中出現次數最多的手勢 (多數決)
    const counts = {};
    this.gestureBuffer.forEach(g => counts[g] = (counts[g] || 0) + 1);

    let maxCount = 0;
    let winner = 'unknown';
    Object.keys(counts).forEach(gesture => {
      if (counts[gesture] > maxCount) {
        maxCount = counts[gesture];
        winner = gesture;
      }
    });

    // 5. 更新內部狀態並回傳結果
    this.currentGesture = winner;
    this.confidence = maxCount / this.gestureBuffer.length;

    // 更新上一幀 X 座標供下次速度計算
    this.lastPalmX = keypoints[0].x;

    return { gesture: this.currentGesture, confidence: this.confidence };
  }

  calculateHandVelocity(keypoints) {
    if (!keypoints || keypoints.length === 0) return 0;
    let currentPalmX = keypoints[0].x;
    let velocity = 0;
    if (this.lastPalmX !== null) {
      velocity = abs(currentPalmX - this.lastPalmX);
    }
    return velocity;
  }

  calculateFingerClosure(keypoints) {
    if (!keypoints || keypoints.length < 21) return 0;
    const palmIndices = [0, 5, 9, 13, 17];
    let palmX = 0, palmY = 0;
    palmIndices.forEach(idx => { palmX += keypoints[idx].x; palmY += keypoints[idx].y; });
    const palm = { x: palmX / 5, y: palmY / 5 };
    const handScale = dist(keypoints[0].x, keypoints[0].y, keypoints[9].x, keypoints[9].y);
    const handLength = handScale * 2;
    const tipIndices = [4, 8, 12, 16, 20];
    let totalClosure = 0;
    tipIndices.forEach(idx => {
      const d = dist(keypoints[idx].x, keypoints[idx].y, palm.x, palm.y);
      totalClosure += constrain(1 - (d / handLength), 0, 1);
    });
    return totalClosure / 5;
  }
}

// --- 互動控制 ---

function mousePressed() {
  // 在教學模式點擊滑鼠開始遊戲
  if (gameState === 'tutorial') {
    gameState = 'playing';
  }
}

function keyPressed() {
  if (key === 'r' || key === 'R') {
    // 在結束模式按 R 重玩
    if (gameState === 'gameOver') {
      gameState = 'playing';
    }
  }
}
