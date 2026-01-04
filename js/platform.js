// 跳板管理：生成随机跳板（立方体或圆柱），并提供落地判定与相机跟随支持
import * as THREE from '../libs/three.min.js';
import { scene } from './scene';

// 配置参数
const BOX_SIZE_RANGE = [4, 6];       // 立方体宽/深随机范围
const CYL_RADIUS_RANGE = [2.2, 3.0]; // 圆柱半径随机范围
const PLATFORM_HEIGHT = 2;           // 跳板高度（统一）
const DIST_RANGE = [6, 12];          // 距离随机范围（相邻跳板的水平距离）

// 颜色生成：使用现代极简配色盘
const COLORS = [
  0x67C23A, // 绿色
  0xE6A23C, // 橙色
  0xF56C6C, // 红色
  0x409EFF, // 蓝色
  0x909399, // 灰色
  0x8E44AD, // 紫色
  0x16A085, // 青色
  0xF1C40F, // 黄色
];

function randomColor() {
  const idx = Math.floor(Math.random() * COLORS.length);
  return COLORS[idx];
}

// 创建立方体跳板
function createBoxPlatform(sizeX, sizeZ) {
  const geo = new THREE.BoxGeometry(sizeX, PLATFORM_HEIGHT, sizeZ);
  const mat = new THREE.MeshLambertMaterial({ color: randomColor() }); // 改用 Lambert 材质配合阴影
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true; // 投射阴影
  mesh.receiveShadow = true; // 接收阴影
  mesh.userData = { type: 'box', sizeX, sizeZ, height: PLATFORM_HEIGHT };
  return mesh;
}

// 创建圆柱跳板
function createCylinderPlatform(radius) {
  const geo = new THREE.CylinderGeometry(radius, radius, PLATFORM_HEIGHT, 32);
  const mat = new THREE.MeshLambertMaterial({ color: randomColor() });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData = { type: 'cylinder', radius, height: PLATFORM_HEIGHT };
  return mesh;
}

// 随机生成下一个跳板位置与形状（限定在 -X 和 -Z 方向）
function generateNextPlatform(currentPos) {
  // 随机选择一个方向：左上(-X) 或 右上(-Z)
  const isLeft = Math.random() < 0.5; 
  const dist = DIST_RANGE[0] + Math.random() * (DIST_RANGE[1] - DIST_RANGE[0]);
  
  // 仅在负轴方向延伸，确保不走回头路
  const offset = new THREE.Vector3(
    isLeft ? -dist : 0,
    0,
    !isLeft ? -dist : 0
  );
  const nextCenter = currentPos.clone().add(offset);

  // 随机形状
  const isBox = Math.random() < 0.5;
  const mesh = isBox
    ? createBoxPlatform(
        BOX_SIZE_RANGE[0] + Math.random() * (BOX_SIZE_RANGE[1] - BOX_SIZE_RANGE[0]),
        BOX_SIZE_RANGE[0] + Math.random() * (BOX_SIZE_RANGE[1] - BOX_SIZE_RANGE[0])
      )
    : createCylinderPlatform(
        CYL_RADIUS_RANGE[0] + Math.random() * (CYL_RADIUS_RANGE[1] - CYL_RADIUS_RANGE[0])
      );

  // 设置位置：中心 Y = 高度一半
  mesh.position.set(nextCenter.x, PLATFORM_HEIGHT / 2, nextCenter.z);
  scene.add(mesh);
  return mesh;
}

// 判定玩家是否落在目标跳板表面
function isLandedOnPlatform(player, platformMesh) {
  const p = player.mesh.position;
  const c = platformMesh.position;
  const hTop = platformMesh.userData.height; // 跳板顶面的 Y 值（相对地面）
  const topY = hTop; // 跳板顶面世界坐标的 Y

  // 玩家底部接近跳板顶面且正在下落时，判定水平命中
  const playerBottomY = p.y - player.height / 2;
  const downward = player.velocity.y <= 0;
  const nearTop = Math.abs(playerBottomY - topY) <= 0.4; // 接近顶面阈值

  if (!(downward && nearTop)) return false;

  const dx = p.x - c.x;
  const dz = p.z - c.z;

  if (platformMesh.userData.type === 'box') {
    const halfX = platformMesh.userData.sizeX / 2;
    const halfZ = platformMesh.userData.sizeZ / 2;
    // 玩家底面积近似为圆形，给出少量容错
    const pad = Math.min(halfX, halfZ) * 0.15;
    return Math.abs(dx) <= halfX + pad && Math.abs(dz) <= halfZ + pad;
  } else {
    const r = platformMesh.userData.radius;
    const dist = Math.sqrt(dx * dx + dz * dz);
    return dist <= r * 1.05; // 少量容错
  }
}

// 导出管理器：维护当前与下一个跳板
export default class PlatformManager {
  constructor() {
    this.platforms = [];
    this.current = null;
    this.next = null;
  }

  reset() {
    this.platforms.forEach(m => scene.remove(m));
    this.platforms = [];
    this.current = null;
    this.next = null;
  }

  // 创建初始跳板与下一个目标
  init(startCenter = new THREE.Vector3(0, 0, 0)) {
    const start = createBoxPlatform(6, 6);
    start.position.set(startCenter.x, PLATFORM_HEIGHT / 2, startCenter.z);
    scene.add(start);
    this.platforms.push(start);
    this.current = start;

    const next = generateNextPlatform(start.position);
    this.platforms.push(next);
    this.next = next;
  }

  // 成功落地后推进：当前=下一个，并生成新的下一个
  advance() {
    this.current = this.next;
    const next = generateNextPlatform(this.current.position);
    this.platforms.push(next);
    this.next = next;
    // 可选：移除过多历史跳板
    if (this.platforms.length > 12) {
      const old = this.platforms.shift();
      scene.remove(old);
    }
  }

  // 对外暴露落地判定
  checkLanding(player) {
    if (!this.next) return false;
    return isLandedOnPlatform(player, this.next);
  }
}
