// Three.js 场景管理：负责初始化画布、渲染器、正交相机与光照，并提供相机跟随接口
import * as THREE from '../libs/three.min.js';

// 创建微信小游戏专用 Canvas
const canvas = wx.createCanvas();
const windowInfo = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
const DPR = windowInfo.pixelRatio || 1;
canvas.width = windowInfo.screenWidth;
canvas.height = windowInfo.screenHeight;

// 初始化渲染器
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: true
});
renderer.setPixelRatio(DPR);
renderer.setSize(canvas.width, canvas.height, false);
renderer.setClearColor(0xF0F2F5, 1); // 更清爽的灰白背景
renderer.shadowMap.enabled = true; // 开启阴影
renderer.shadowMap.type = THREE.PCFSoftShadowMap; // 柔和阴影类型

// 初始化场景
const scene = new THREE.Scene();

// 初始化正交相机（俯视 45 度角）
const frustumSize = 40; // 可视空间的世界单位高度
const aspect = canvas.width / canvas.height;
const camera = new THREE.OrthographicCamera(
  (frustumSize * aspect) / -2,
  (frustumSize * aspect) / 2,
  frustumSize / 2,
  frustumSize / -2,
  -50, // 调整近裁剪面，防止物体被裁切
  1000
);
let targetCenter = new THREE.Vector3(0, 0, 0);
const cameraOffset = new THREE.Vector3(24, 24, 24); // 斜上方视角
camera.position.copy(targetCenter.clone().add(cameraOffset));
camera.lookAt(targetCenter);

// 柔和光照：环境光 + 平行光
const ambient = new THREE.AmbientLight(0xffffff, 0.6); // 略微调暗环境光，突出主光
scene.add(ambient);
const dirLight = new THREE.DirectionalLight(0xffffff, 0.7);
dirLight.position.set(10, 30, 20); // 调整光源位置，产生更好的投影角度
dirLight.castShadow = true; // 产生阴影
dirLight.shadow.mapSize.width = 2048; // 提升阴影贴图分辨率
dirLight.shadow.mapSize.height = 2048;
// 扩大阴影相机范围以覆盖游戏区域
dirLight.shadow.camera.left = -50;
dirLight.shadow.camera.right = 50;
dirLight.shadow.camera.top = 50;
dirLight.shadow.camera.bottom = -50;
scene.add(dirLight);

// 坐标辅助（开发调试用，可注释）
// scene.add(new THREE.AxesHelper(10));

// 相机跟随：将中心点平滑移动到目标位置
function setCenter(newCenter) {
  targetCenter.copy(newCenter);
}

// 每帧更新相机位置（线性插值）
function updateCamera(dt) {
  const desiredPos = targetCenter.clone().add(cameraOffset);
  // 0.12 的插值系数实现平滑跟随
  camera.position.lerp(desiredPos, Math.min(1, dt * 6));
  camera.lookAt(targetCenter);
}

// 渲染当前帧
function render() {
  renderer.render(scene, camera);
}

// 对外导出接口
export {
  scene,
  camera,
  renderer,
  setCenter,
  updateCamera,
  render,
  canvas
};
