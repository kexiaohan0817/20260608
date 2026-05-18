/**
 * 敵人角色類別
 */
class Enemy {
  /**
   * @param {number} x 初始 X 座標
   * @param {number} y 初始 Y 座標
   * @param {number} speed 下降速度 (px/frame)
   * @param {number} size 敵人半徑
   */
  constructor(x, y, speed, size) {
    this.position = { x: x, y: y };
    this.speed = speed;
    this.radius = size;
    this.color = [255, 0, 0]; // 預設紅色
    this.age = 0;             // 存在時間（秒）
    this.isDead = false;      // 是否超出螢幕
    this.isWarning = false;   // 是否即將碰撞（用於變色）
  }

  /**
   * 更新敵人狀態
   */
  update() {
    // 1. 敵人向下移動
    this.position.y += this.speed;

    // 2. 增加年齡，使用 frameRate 換算成秒
    let fr = frameRate();
    this.age += 1 / (fr > 0 ? fr : 60);

    // 3. 邊界檢查：延遲死亡判斷，讓綠色淡出動畫有時間播放
    if (this.position.y - this.radius > height + 100) {
      this.isDead = true;
    }
  }

  /**
   * 檢查是否在玩家危險區域內 (距離 < 80px)
   */
  isInDangerZone(playerPos) {
    return dist(this.position.x, this.position.y, playerPos.x, playerPos.y) < 80;
  }

  /**
   * 繪製敵人
   */
  display() {
    push();
    
    let drawColor = [...this.color];
    let alpha = 255;

    // 決定目前的顏色狀態
    if (this.position.y > height) {
      // 被成功躲避（離開屏幕）：變綠色並逐漸淡出
      drawColor = [0, 255, 0];
      alpha = map(this.position.y, height, height + 100, 255, 0);
    } else if (this.isWarning) {
      // 在危險區域（邏輯由 GameManager 控制，傳入 isInDangerZone 結果）
      drawColor = [255, 150, 0];
    }

    // 1. 處理出現時的脈衝動畫 (前 0.3 秒)
    if (this.age < 0.3) {
      noFill();
      let p = this.age / 0.3; // 0 到 1 的進度
      for (let i = 0; i < 3; i++) {
        // 讓 3 個脈衝圓有層次地擴大
        let ringP = (p + i * 0.2) % 1.0;
        let r = this.radius * (1 + ringP * 2);
        let alpha = map(ringP, 0, 1, 200, 0);
        
        stroke(drawColor[0], drawColor[1], drawColor[2], alpha);
        strokeWeight(2);
        circle(this.position.x, this.position.y, r * 2);
      }
    }

    // 2. 繪製敵人本體
    noStroke();
    fill(drawColor);
    circle(this.position.x, this.position.y, this.radius * 2);
    pop();
  }

  isOffScreen() {
    return this.isDead;
  }

  getCollisionBox() {
    return {
      x: this.position.x,
      y: this.position.y,
      radius: this.radius
    };
  }
}