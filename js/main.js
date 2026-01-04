// 游戏主逻辑：管理循环、输入、判定与相机跟随
import * as THREE from '../libs/three.min.js';
import { scene, render, updateCamera, setCenter } from './scene';
import Player from './player';
import PlatformManager from './platform';

export default class Main {
  constructor() {
    // 核心对象
    this.player = new Player();
    this.platforms = new PlatformManager();

    // 计分与时间
    this.score = 0;
    this.lastTime = Date.now();
    this.aniId = 0;

    // 输入方向指向“下一个跳板”
    this.jumpDir = new THREE.Vector3(1, 0, 0);

    // 游戏状态
    this.isGameOver = false;

    // 初始化场景与状态
    this.resetGame();
    this._initInput();
    this.loop();
  }

  // 重置游戏（失败或首次进入）
  resetGame() {
    this.isGameOver = false;
    // 清空跳板并重建
    this.platforms.reset();
    this.platforms.init(new THREE.Vector3(0, 0, 0));
    this.score = 0;

    // 玩家落在当前跳板顶面中心
    const currentTop = this.platforms.current.position.clone();
    currentTop.y = this.platforms.current.userData.height;
    this.player.placeOn(currentTop);

    // 相机居中到当前跳板
    setCenter(this.platforms.current.position);

    // 下一个跳板方向（用于初始蓄力指向）
    this.jumpDir.subVectors(
      this.platforms.next.position,
      this.platforms.current.position
    ).setY(0).normalize();
  }

  // 输入绑定：触摸开始与结束
  _initInput() {
    wx.onTouchStart(() => {
      if (this.isGameOver) return;
      // 开始蓄力并压扁
      this.player.startCharge();
    });

    wx.onTouchEnd(() => {
      if (this.isGameOver) return;
      // 以当前指向下一个跳板的水平向量起跳
      const dir = new THREE.Vector3().copy(this.jumpDir);
      this.player.releaseCharge(dir);
    });
  }

  // 处理失败逻辑：弹出广告复活询问
  handleFailure() {
    this.isGameOver = true;
    wx.showModal({
      title: '挑战失败',
      content: `得分: ${this.score}\n观看广告复活？`,
      confirmText: '看广告',
      cancelText: '重来',
      success: (res) => {
        if (res.confirm) {
          this.playAdAndRevive();
        } else {
          this.resetGame();
        }
      }
    });
  }

  // 播放模拟广告并复活
  playAdAndRevive() {
    let timeLeft = 10;
    wx.showLoading({ title: `广告还剩 ${timeLeft} 秒`, mask: true });

    const timer = setInterval(() => {
      timeLeft--;
      if (timeLeft > 0) {
        wx.showLoading({ title: `广告还剩 ${timeLeft} 秒`, mask: true });
      } else {
        clearInterval(timer);
        wx.hideLoading();
        this.revive();
      }
    }, 1000);
  }

  // 复活：恢复到当前跳板
  revive() {
    this.isGameOver = false;
    // 玩家落在当前跳板顶面中心
    const currentTop = this.platforms.current.position.clone();
    currentTop.y = this.platforms.current.userData.height;
    this.player.placeOn(currentTop);
    
    // 恢复相机视角
    setCenter(this.platforms.current.position);
    
    // 重置方向
    this.jumpDir.subVectors(
      this.platforms.next.position,
      this.platforms.current.position
    ).setY(0).normalize();
  }

  // 每帧主循环
  loop() {
    const now = Date.now();
    const dt = Math.min(0.05, (now - this.lastTime) / 1000); // 限制最大步长
    this.lastTime = now;

    // 更新玩家物理与动画
    this.player.update(dt);

    // 判定：成功落地
    if (this.platforms.checkLanding(this.player)) {
      const topY = this.platforms.next.userData.height;
      this.player.landOn(topY);
      this.score += 1;
      // 推进跳板并更新方向
      this.platforms.advance();
      setCenter(this.platforms.current.position);
      this.jumpDir.subVectors(
        this.platforms.next.position,
        this.platforms.current.position
      ).setY(0).normalize();
    }

    // 判定：失败坠落
    if (this.player.isJumping && this.player.isFallen()) {
      if (!this.isGameOver) {
        this.handleFailure();
      }
    }

    // 相机平滑跟随当前中心
    updateCamera(dt);
    // 渲染当前帧
    render();

    this.aniId = requestAnimationFrame(this.loop.bind(this));
  }
}
