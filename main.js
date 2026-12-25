// main.js — Muse 拼装层（场景/灯光/主循环/HUD/调试接口），核心玩法代码见 world/player/interact.js（gpt-6.2-sol 生成）。
(function () {
  'use strict';
  var canvas = document.getElementById('game');
  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputEncoding = THREE.sRGBEncoding; // 与 world.js 图集 sRGBEncoding 对齐，避免画面发暗（Muse 修）

  var scene = new THREE.Scene();
  scene.background = new THREE.Color(0x87ceeb);
  scene.fog = new THREE.Fog(0x87ceeb, 40, 90);
  BW.scene = scene;

  var camera = new THREE.PerspectiveCamera(75, 1, 0.1, 200);

  var sun = new THREE.DirectionalLight(0xffffff, 0.95);
  sun.position.set(30, 50, 20);
  scene.add(sun);
  scene.add(new THREE.AmbientLight(0xffffff, 0.45));

  BW.generateWorld();
  BW.rebuildMesh(scene);
  BW.initPlayer(camera, canvas);
  BW.spawn();
  BW.initInteract(scene, canvas);

  function resize() {
    var w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  var tip = document.getElementById('tip');
  document.addEventListener('pointerlockchange', function () {
    tip.style.display = document.pointerLockElement ? 'none' : 'block';
  });

  var frames = 0, fpsTime = 0, fps = 0;
  var last = performance.now();
  function animate(now) {
    requestAnimationFrame(animate);
    var dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    BW.updatePlayer(dt);
    BW.updateHighlight();
    renderer.render(scene, camera);
    frames++; fpsTime += dt;
    if (fpsTime >= 0.5) { fps = Math.round(frames / fpsTime); frames = 0; fpsTime = 0; }
  }
  requestAnimationFrame(animate);

  // 自动化验收调试接口
  window.__game = {
    get playerPos() {
      var p = BW.player.pos;
      return { x: p.x, y: p.y, z: p.z };
    },
    getPlayerPos: function () { return window.__game.playerPos; },
    getBlock: function (x, y, z) { return BW.getBlock(x, y, z); },
    digCenter: function () { return BW.digCenter(); },
    placeCenter: function () { return BW.placeCenter(); },
    blockCount: function () { return BW.blockCount(); },
    heightAt: function (x, z) { return BW.heightAt(x, z); },
    setLook: function (yaw, pitch) { BW.player.yaw = yaw; BW.player.pitch = pitch; },
    teleport: function (x, y, z) {
      BW.player.pos.set(x, y, z);
      BW.player.vel.set(0, 0, 0);
    },
    get fps() { return fps; },
    BW: BW
  };
})();
