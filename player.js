(function () {
  var BW = window.BW;
  var EPS = 0.0001;
  var HALF_WIDTH = 0.3;
  var PLAYER_HEIGHT = 1.8;
  var MOVE_SPEED = 5.5;

  BW.player = {
    pos: new THREE.Vector3(16.5, 14, 16.5),
    vel: new THREE.Vector3(0, 0, 0),
    yaw: 0,
    pitch: 0,
    onGround: false
  };

  BW.pointerLocked = false;
  BW.camera = null;
  BW.__playerHandlers = null;

  BW.spawn = function () {
    var p = BW.player;
    p.pos.set(
      16.5,
      BW.heightAt(16, 16) + 2,
      16.5
    );
    p.vel.set(0, 0, 0);
    p.yaw = 0.6;
    p.pitch = -0.15;
    p.onGround = false;

    if (BW.camera) {
      BW.camera.position.copy(BW.eyePos());
      BW.camera.rotation.order = 'YXZ';
      BW.camera.rotation.y = p.yaw;
      BW.camera.rotation.x = p.pitch;
    }
  };

  BW.eyePos = function () {
    return new THREE.Vector3(
      BW.player.pos.x,
      BW.player.pos.y + 1.62,
      BW.player.pos.z
    );
  };

  BW.lookDir = function () {
    var p = BW.player;
    var cy = Math.cos(p.yaw);
    var sy = Math.sin(p.yaw);
    var cp = Math.cos(p.pitch);
    var sp = Math.sin(p.pitch);

    return new THREE.Vector3(
      -sy * cp,
      sp,
      -cy * cp
    ).normalize();
  };

  BW.initPlayer = function (camera, domElement) {
    BW.camera = camera;

    var previous = BW.__playerHandlers;
    if (previous) {
      domElement = previous.domElement;
      document.removeEventListener('pointerlockchange', previous.pointerlockchange);
      document.removeEventListener('mousemove', previous.mousemove);
      document.removeEventListener('keydown', previous.keydown);
      document.removeEventListener('keyup', previous.keyup);
      window.removeEventListener('blur', previous.blur);
      previous.domElement.removeEventListener('click', previous.click);
    }

    var keys = Object.create(null);

    var handlers = {
      domElement: domElement,

      click: function () {
        if (domElement && domElement.requestPointerLock) {
          domElement.requestPointerLock();
        }
      },

      pointerlockchange: function () {
        BW.pointerLocked = document.pointerLockElement === domElement;
      },

      mousemove: function (e) {
        if (!BW.pointerLocked) {
          return;
        }

        BW.player.yaw -= e.movementX * 0.0025;
        BW.player.pitch -= e.movementY * 0.0025;

        if (BW.player.pitch < -1.45) {
          BW.player.pitch = -1.45;
        } else if (BW.player.pitch > 1.45) {
          BW.player.pitch = 1.45;
        }
      },

      keydown: function (e) {
        if (
          e.code === 'KeyW' ||
          e.code === 'KeyA' ||
          e.code === 'KeyS' ||
          e.code === 'KeyD' ||
          e.code === 'Space'
        ) {
          keys[e.code] = true;

          if (e.code === 'Space') {
            e.preventDefault();
          }
        }
      },

      keyup: function (e) {
        if (
          e.code === 'KeyW' ||
          e.code === 'KeyA' ||
          e.code === 'KeyS' ||
          e.code === 'KeyD' ||
          e.code === 'Space'
        ) {
          keys[e.code] = false;

          if (e.code === 'Space') {
            e.preventDefault();
          }
        }
      },

      blur: function () {
        keys.KeyW = false;
        keys.KeyA = false;
        keys.KeyS = false;
        keys.KeyD = false;
        keys.Space = false;
      }
    };

    handlers.keys = keys;
    BW.__playerHandlers = handlers;

    domElement.addEventListener('click', handlers.click);
    document.addEventListener('pointerlockchange', handlers.pointerlockchange);
    document.addEventListener('mousemove', handlers.mousemove);
    document.addEventListener('keydown', handlers.keydown);
    document.addEventListener('keyup', handlers.keyup);
    window.addEventListener('blur', handlers.blur);

    BW.pointerLocked = document.pointerLockElement === domElement;

    if (BW.camera) {
      BW.camera.position.copy(BW.eyePos());
      BW.camera.rotation.order = 'YXZ';
      BW.camera.rotation.y = BW.player.yaw;
      BW.camera.rotation.x = BW.player.pitch;
    }
  };

  function overlapsBlock(px, py, pz, bx, by, bz) {
    var minX = px - HALF_WIDTH;
    var maxX = px + HALF_WIDTH;
    var minY = py;
    var maxY = py + PLAYER_HEIGHT;
    var minZ = pz - HALF_WIDTH;
    var maxZ = pz + HALF_WIDTH;

    return (
      minX < bx + 1 - EPS &&
      maxX > bx + EPS &&
      minY < by + 1 - EPS &&
      maxY > by + EPS &&
      minZ < bz + 1 - EPS &&
      maxZ > bz + EPS &&
      BW.getBlock(bx, by, bz) !== BW.BLOCK.AIR
    );
  }

  function blockRanges(px, py, pz) {
    return {
      minX: Math.floor(px - HALF_WIDTH) - 1,
      maxX: Math.floor(px + HALF_WIDTH) + 1,
      minY: Math.floor(py) - 1,
      maxY: Math.floor(py + PLAYER_HEIGHT) + 1,
      minZ: Math.floor(pz - HALF_WIDTH) - 1,
      maxZ: Math.floor(pz + HALF_WIDTH) + 1
    };
  }

  function resolveX(direction) {
    var p = BW.player;
    var i;
    var r;
    var target;
    var found;

    for (i = 0; i < 4; i++) {
      r = blockRanges(p.pos.x, p.pos.y, p.pos.z);
      found = false;
      target = direction > 0 ? Infinity : -Infinity;

      for (var x = r.minX; x <= r.maxX; x++) {
        for (var y = r.minY; y <= r.maxY; y++) {
          for (var z = r.minZ; z <= r.maxZ; z++) {
            if (overlapsBlock(p.pos.x, p.pos.y, p.pos.z, x, y, z)) {
              found = true;

              if (direction > 0) {
                target = Math.min(target, x - HALF_WIDTH - EPS);
              } else {
                target = Math.max(target, x + 1 + HALF_WIDTH + EPS);
              }
            }
          }
        }
      }

      if (!found) {
        break;
      }

      p.pos.x = target;
      p.vel.x = 0;
    }
  }

  function resolveZ(direction) {
    var p = BW.player;
    var i;
    var r;
    var target;
    var found;

    for (i = 0; i < 4; i++) {
      r = blockRanges(p.pos.x, p.pos.y, p.pos.z);
      found = false;
      target = direction > 0 ? Infinity : -Infinity;

      for (var x = r.minX; x <= r.maxX; x++) {
        for (var y = r.minY; y <= r.maxY; y++) {
          for (var z = r.minZ; z <= r.maxZ; z++) {
            if (overlapsBlock(p.pos.x, p.pos.y, p.pos.z, x, y, z)) {
              found = true;

              if (direction > 0) {
                target = Math.min(target, z - HALF_WIDTH - EPS);
              } else {
                target = Math.max(target, z + 1 + HALF_WIDTH + EPS);
              }
            }
          }
        }
      }

      if (!found) {
        break;
      }

      p.pos.z = target;
      p.vel.z = 0;
    }
  }

  function resolveY(direction) {
    var p = BW.player;
    var i;
    var r;
    var target;
    var found;

    for (i = 0; i < 4; i++) {
      r = blockRanges(p.pos.x, p.pos.y, p.pos.z);
      found = false;
      target = direction > 0 ? Infinity : -Infinity;

      for (var x = r.minX; x <= r.maxX; x++) {
        for (var y = r.minY; y <= r.maxY; y++) {
          for (var z = r.minZ; z <= r.maxZ; z++) {
            if (overlapsBlock(p.pos.x, p.pos.y, p.pos.z, x, y, z)) {
              found = true;

              if (direction > 0) {
                target = Math.min(target, y - PLAYER_HEIGHT - EPS);
              } else {
                target = Math.max(target, y + 1 + EPS);
              }
            }
          }
        }
      }

      if (!found) {
        break;
      }

      p.pos.y = target;
      p.vel.y = 0;

      if (direction < 0) {
        p.onGround = true;
      }
    }
  }

  BW.updatePlayer = function (dt) {
    var p = BW.player;
    var handlers = BW.__playerHandlers;
    var keys = handlers ? handlers.keys : Object.create(null);

    if (p.pos.y < -10) {
      BW.spawn();
      return;
    }

    var forwardX = -Math.sin(p.yaw);
    var forwardZ = -Math.cos(p.yaw);
    var rightX = Math.cos(p.yaw);
    var rightZ = -Math.sin(p.yaw);

    var moveX = 0;
    var moveZ = 0;

    if (keys.KeyW) {
      moveX += forwardX;
      moveZ += forwardZ;
    }
    if (keys.KeyS) {
      moveX -= forwardX;
      moveZ -= forwardZ;
    }
    if (keys.KeyD) {
      moveX += rightX;
      moveZ += rightZ;
    }
    if (keys.KeyA) {
      moveX -= rightX;
      moveZ -= rightZ;
    }

    var moveLength = Math.sqrt(moveX * moveX + moveZ * moveZ);
    if (moveLength > 0) {
      moveX = moveX / moveLength * MOVE_SPEED;
      moveZ = moveZ / moveLength * MOVE_SPEED;
    } else {
      moveX = 0;
      moveZ = 0;
    }

    p.vel.x = moveX;
    p.vel.z = moveZ;

    if (p.onGround && keys.Space) {
      p.vel.y = 8.5;
      p.onGround = false;
    }

    p.vel.y -= 25 * dt;
    if (p.vel.y < -40) {
      p.vel.y = -40;
    }

    p.pos.x += p.vel.x * dt;
    if (p.vel.x !== 0) {
      resolveX(p.vel.x);
    }

    p.pos.z += p.vel.z * dt;
    if (p.vel.z !== 0) {
      resolveZ(p.vel.z);
    }

    p.onGround = false;
    p.pos.y += p.vel.y * dt;
    if (p.vel.y !== 0) {
      resolveY(p.vel.y);
    }

    if (p.pos.x < 0.4) {
      p.pos.x = 0.4;
      p.vel.x = 0;
    } else if (p.pos.x > BW.SIZE - 0.4) {
      p.pos.x = BW.SIZE - 0.4;
      p.vel.x = 0;
    }

    if (p.pos.z < 0.4) {
      p.pos.z = 0.4;
      p.vel.z = 0;
    } else if (p.pos.z > BW.SIZE - 0.4) {
      p.pos.z = BW.SIZE - 0.4;
      p.vel.z = 0;
    }

    if (p.pos.y < -10) {
      BW.spawn();
      return;
    }

    if (BW.camera) {
      BW.camera.position.copy(BW.eyePos());
      BW.camera.rotation.order = 'YXZ';
      BW.camera.rotation.y = p.yaw;
      BW.camera.rotation.x = p.pitch;
    }
  };
})();
