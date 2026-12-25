(function () {
  "use strict";

  var THREE = window.THREE;
  var BW = window.BW;

  function isInsideXZ(x, z) {
    return x >= 0 && x < BW.SIZE && z >= 0 && z < BW.SIZE;
  }

  function isInsideWorld(x, y, z) {
    return (
      x >= 0 && x < BW.SIZE &&
      y >= 0 && y < BW.HEIGHT &&
      z >= 0 && z < BW.SIZE
    );
  }

  function getStartingNormal(dir) {
    var ax = Math.abs(dir.x);
    var ay = Math.abs(dir.y);
    var az = Math.abs(dir.z);

    if (ax >= ay && ax >= az) {
      return { nx: dir.x > 0 ? -1 : 1, ny: 0, nz: 0 };
    }

    if (ay >= ax && ay >= az) {
      return { nx: 0, ny: dir.y > 0 ? -1 : 1, nz: 0 };
    }

    return { nx: 0, ny: 0, nz: dir.z > 0 ? -1 : 1 };
  }

  BW.raycastVoxel = function (maxDist) {
    if (maxDist === undefined) {
      maxDist = 6;
    }

    var origin = BW.eyePos();
    var direction = BW.lookDir();

    if (!origin || !direction) {
      return null;
    }

    var dx = direction.x;
    var dy = direction.y;
    var dz = direction.z;

    var length = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (!isFinite(length) || length <= 0) {
      return null;
    }

    dx /= length;
    dy /= length;
    dz /= length;

    var x = Math.floor(origin.x);
    var y = Math.floor(origin.y);
    var z = Math.floor(origin.z);

    if (!isInsideXZ(x, z)) {
      return null;
    }

    var startId = BW.getBlock(x, y, z);
    if (startId !== BW.BLOCK.AIR && y >= 0 && y < BW.HEIGHT) {
      var startNormal = getStartingNormal({ x: dx, y: dy, z: dz });
      return {
        x: x,
        y: y,
        z: z,
        nx: startNormal.nx,
        ny: startNormal.ny,
        nz: startNormal.nz,
        id: startId
      };
    }

    var stepX = dx > 0 ? 1 : -1;
    var stepY = dy > 0 ? 1 : -1;
    var stepZ = dz > 0 ? 1 : -1;

    var tDeltaX = dx === 0 ? Infinity : Math.abs(1 / dx);
    var tDeltaY = dy === 0 ? Infinity : Math.abs(1 / dy);
    var tDeltaZ = dz === 0 ? Infinity : Math.abs(1 / dz);

    var tMaxX = dx > 0
      ? (x + 1 - origin.x) / dx
      : dx < 0
        ? (x - origin.x) / dx
        : Infinity;

    var tMaxY = dy > 0
      ? (y + 1 - origin.y) / dy
      : dy < 0
        ? (y - origin.y) / dy
        : Infinity;

    var tMaxZ = dz > 0
      ? (z + 1 - origin.z) / dz
      : dz < 0
        ? (z - origin.z) / dz
        : Infinity;

    var distance = 0;
    var nx = 0;
    var ny = 0;
    var nz = 0;

    while (distance <= maxDist) {
      if (tMaxX <= tMaxY && tMaxX <= tMaxZ) {
        distance = tMaxX;
        tMaxX += tDeltaX;
        x += stepX;
        nx = -stepX;
        ny = 0;
        nz = 0;
      } else if (tMaxY <= tMaxZ) {
        distance = tMaxY;
        tMaxY += tDeltaY;
        y += stepY;
        nx = 0;
        ny = -stepY;
        nz = 0;
      } else {
        distance = tMaxZ;
        tMaxZ += tDeltaZ;
        z += stepZ;
        nx = 0;
        ny = 0;
        nz = -stepZ;
      }

      if (distance > maxDist) {
        break;
      }

      if (!isInsideXZ(x, z)) {
        return null;
      }

      if (y < 0) {
        return null;
      }

      if (y >= BW.HEIGHT) {
        continue;
      }

      var id = BW.getBlock(x, y, z);
      if (id !== BW.BLOCK.AIR) {
        return {
          x: x,
          y: y,
          z: z,
          nx: nx,
          ny: ny,
          nz: nz,
          id: id
        };
      }
    }

    return null;
  };

  BW.digCenter = function () {
    var hit = BW.raycastVoxel(6);

    if (!hit || hit.y === 0) {
      return null;
    }

    if (BW.setBlock(hit.x, hit.y, hit.z, BW.BLOCK.AIR)) {
      BW.rebuildMesh(BW.scene);
      return hit;
    }

    return null;
  };

  BW.placeCenter = function () {
    var hit = BW.raycastVoxel(6);

    if (!hit) {
      return null;
    }

    var x = hit.x + hit.nx;
    var y = hit.y + hit.ny;
    var z = hit.z + hit.nz;

    if (!isInsideWorld(x, y, z) || BW.getBlock(x, y, z) !== BW.BLOCK.AIR) {
      return null;
    }

    var player = BW.player;
    if (!player || !player.pos) {
      return null;
    }

    var playerMinX = player.pos.x - 0.3;
    var playerMaxX = player.pos.x + 0.3;
    var playerMinY = player.pos.y;
    var playerMaxY = player.pos.y + 1.8;
    var playerMinZ = player.pos.z - 0.3;
    var playerMaxZ = player.pos.z + 0.3;

    var blockMinX = x;
    var blockMaxX = x + 1;
    var blockMinY = y;
    var blockMaxY = y + 1;
    var blockMinZ = z;
    var blockMaxZ = z + 1;

    var overlaps =
      playerMinX < blockMaxX &&
      playerMaxX > blockMinX &&
      playerMinY < blockMaxY &&
      playerMaxY > blockMinY &&
      playerMinZ < blockMaxZ &&
      playerMaxZ > blockMinZ;

    if (overlaps) {
      return null;
    }

    if (BW.setBlock(x, y, z, BW.BLOCK.DIRT)) {
      BW.rebuildMesh(BW.scene);
      return { x: x, y: y, z: z };
    }

    return null;
  };

  BW.initInteract = function (scene, domElement) {
    BW.scene = scene;

    var geometry = new THREE.BoxGeometry(1.002, 1.002, 1.002);
    var edges = new THREE.EdgesGeometry(geometry);
    var material = new THREE.LineBasicMaterial({ color: 0x111111 });
    var highlight = new THREE.LineSegments(edges, material);

    highlight.visible = false;
    scene.add(highlight);
    BW.highlight = highlight;

    domElement.addEventListener("mousedown", function (event) {
      if (!BW.pointerLocked) {
        return;
      }

      if (event.button === 0) {
        BW.digCenter();
      } else if (event.button === 2) {
        BW.placeCenter();
      }
    });

    domElement.addEventListener("contextmenu", function (event) {
      event.preventDefault();
    });
  };

  BW.updateHighlight = function () {
    if (!BW.highlight) {
      return;
    }

    var hit = BW.raycastVoxel(6);

    if (hit) {
      BW.highlight.visible = true;
      BW.highlight.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
    } else {
      BW.highlight.visible = false;
    }
  };
})();
