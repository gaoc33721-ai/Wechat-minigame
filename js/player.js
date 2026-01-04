// 玩家棋子：包含蓄力（压扁）动画与抛物线跳跃逻辑，可选空中旋转
import * as THREE from '../libs/three.min.js';
import { scene } from './scene';

// 基础参数
const BODY_HEIGHT = 2;            // 棋子高度
const BODY_RADIUS = 0.7;          // 棋子半径（用于碰撞近似）
const CHARGE_MAX_SCALE = 0.6;     // Y 轴最小缩放（压扁极限）
const CHARGE_RATE = 0.6;          // 蓄力动画速度（压扁速度）
const POWER_SCALE = 0.002;        // 蓄力时长到水平速度的比例
const VERTICAL_SCALE = 10.5;      // 蓄力时长到垂直速度的比例
const GRAVITY = -28;              // 重力加速度（单位/秒²）
const SPIN_RATE = Math.PI * 2;    // 空中旋转角速度（每秒 360 度）

export default class Player {
  constructor() {
    // 使用圆柱体作为棋子主体
    const geo = new THREE.CylinderGeometry(BODY_RADIUS, BODY_RADIUS, BODY_HEIGHT, 32);
    const mat = new THREE.MeshPhongMaterial({ color: 0x2d4cff, shininess: 30 });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    scene.add(this.mesh);

    // 物理属性
    this.velocity = new THREE.Vector3(0, 0, 0);
    this.height = BODY_HEIGHT;

    // 状态
    this.isCharging = false;
    this.isJumping = false;
    this.chargeStart = 0;

    // 控制参数
    this._dir = new THREE.Vector3(1, 0, 0); // 水平跳跃方向（单位向量）
  }

  // 放置玩家到指定跳板顶面中心
  placeOn(topCenter) {
    this.mesh.position.set(topCenter.x, topCenter.y + this.height / 2, topCenter.z);
    this.velocity.set(0, 0, 0);
    this.mesh.rotation.set(0, 0, 0);
    this.isJumping = false;
    this.isCharging = false;
    this._restoreScale();
  }

  // 蓄力开始：记录时间并启动压扁动画
  startCharge() {
    if (this.isJumping) return;
    this.isCharging = true;
    this.chargeStart = Date.now();
  }

  // 蓄力结束并起跳：根据时长计算初速度
  releaseCharge(dir) {
    if (!this.isCharging || this.isJumping) return;
    const durationMs = Date.now() - this.chargeStart;
    const power = Math.max(0.2, Math.min(2.6, durationMs * POWER_SCALE)); // 限幅避免过大或过小

    this._dir.copy(dir).normalize();
    const vxz = power * 12; // 水平速度标量
    this.velocity.set(this._dir.x * vxz, Math.max(8, power * VERTICAL_SCALE), this._dir.z * vxz);

    this.isCharging = false;
    this.isJumping = true;
    this._restoreScale();
  }

  // 每帧更新物理与动画
  update(dt) {
    // 蓄力压扁动画（按住屏幕时 Y 轴缩放，X/Z 轴轻微膨胀）
    if (this.isCharging) {
      const s = this.mesh.scale;
      const ny = Math.max(CHARGE_MAX_SCALE, s.y - CHARGE_RATE * dt);
      s.y = ny;
      const factor = (1 / Math.sqrt(ny)); // 近似体积守恒的视觉效果
      s.x = Math.min(1.3, factor);
      s.z = Math.min(1.3, factor);
    }

    // 跳跃抛物线更新
    if (this.isJumping) {
      // 位置积分
      this.mesh.position.x += this.velocity.x * dt;
      this.mesh.position.y += this.velocity.y * dt + 0.5 * GRAVITY * dt * dt;
      this.mesh.position.z += this.velocity.z * dt;
      // 速度积分
      this.velocity.y += GRAVITY * dt;
      // 空中旋转
      this.mesh.rotation.y += SPIN_RATE * dt;
    }
  }

  // 结束跳跃并固定到指定顶面高度
  landOn(topY) {
    this.isJumping = false;
    this.velocity.set(0, 0, 0);
    // 将底部对齐到顶面
    this.mesh.position.y = topY + this.height / 2;
    this.mesh.rotation.y = 0;
  }

  // 是否坠落到地面以下
  isFallen() {
    return this.mesh.position.y < 0;
  }

  // 内部：恢复缩放
  _restoreScale() {
    this.mesh.scale.set(1, 1, 1);
  }
}
