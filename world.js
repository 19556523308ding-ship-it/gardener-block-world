(function (global) {
  "use strict";

  var BW = global.BW || {};
  global.BW = BW;

  BW.SIZE = 32;
  BW.HEIGHT = 24;
  BW.SEED = 20261225;

  BW.BLOCK = {
    AIR: 0,
    GRASS: 1,
    DIRT: 2,
    STONE: 3
  };

  BW.data = new Uint8Array(BW.SIZE * BW.HEIGHT * BW.SIZE);
  BW.mesh = null;
  BW._atlasTexture = null;

  function indexOf(x, y, z) {
    return x + BW.SIZE * (z + BW.SIZE * y);
  }

  function hash2(x, z, seed) {
    var h = Math.imul(x | 0, 374761393);
    h = (h + Math.imul(z | 0, 668265263)) | 0;
    h = (h + Math.imul(seed | 0, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }

  function smoothstep(t) {
    return t * t * (3 - 2 * t);
  }

  function valueNoise2D(x, z, seed) {
    var x0 = Math.floor(x);
    var z0 = Math.floor(z);
    var x1 = x0 + 1;
    var z1 = z0 + 1;
    var tx = smoothstep(x - x0);
    var tz = smoothstep(z - z0);

    var a = hash2(x0, z0, seed);
    var b = hash2(x1, z0, seed);
    var c = hash2(x0, z1, seed);
    var d = hash2(x1, z1, seed);

    var ab = a + (b - a) * tx;
    var cd = c + (d - c) * tx;

    return ab + (cd - ab) * tz;
  }

  function terrainNoise(x, z) {
    var broad = valueNoise2D(x * 0.115, z * 0.115, BW.SEED);
    var medium = valueNoise2D(x * 0.23, z * 0.23, BW.SEED + 9176);
    var fine = valueNoise2D(x * 0.46, z * 0.46, BW.SEED + 18352);
    return broad * 0.62 + medium * 0.28 + fine * 0.10;
  }

  BW.inBounds = function (x, y, z) {
    return (
      x >= 0 && x < BW.SIZE &&
      y >= 0 && y < BW.HEIGHT &&
      z >= 0 && z < BW.SIZE
    );
  };

  BW.getBlock = function (x, y, z) {
    if (y < 0) {
      return BW.BLOCK.STONE;
    }

    if (!BW.inBounds(x, y, z)) {
      return BW.BLOCK.AIR;
    }

    return BW.data[indexOf(x, y, z)];
  };

  BW.setBlock = function (x, y, z, id) {
    if (!BW.inBounds(x, y, z)) {
      return false;
    }

    BW.data[indexOf(x, y, z)] = id;
    return true;
  };

  BW.heightAt = function (x, z) {
    if (x < 0 || x >= BW.SIZE || z < 0 || z >= BW.SIZE) {
      return -1;
    }

    for (var y = BW.HEIGHT - 1; y >= 0; y--) {
      if (BW.data[indexOf(x, y, z)] !== BW.BLOCK.AIR) {
        return y;
      }
    }

    return -1;
  };

  BW.generateWorld = function () {
    BW.data.fill(BW.BLOCK.AIR);

    var heights = new Int16Array(BW.SIZE * BW.SIZE);

    for (var z = 0; z < BW.SIZE; z++) {
      for (var x = 0; x < BW.SIZE; x++) {
        var n = terrainNoise(x, z);
        var edgeDistance = Math.min(x, z, BW.SIZE - 1 - x, BW.SIZE - 1 - z);
        var edgeBlend = Math.min(1, edgeDistance / 4);
        var h = Math.round(6.5 + (n - 0.5) * 9.0); // Muse调参:加大起伏(原5.8太平)
        h = Math.round(6 + (h - 6) * edgeBlend);
        h = Math.max(4, Math.min(10, h));
        heights[x + BW.SIZE * z] = h;
      }
    }

    for (var pass = 0; pass < 1; pass++) { // Muse调参:平滑2遍->1遍
      var smoothed = new Int16Array(heights.length);

      for (var sz = 0; sz < BW.SIZE; sz++) {
        for (var sx = 0; sx < BW.SIZE; sx++) {
          var total = 0;
          var count = 0;

          for (var oz = -1; oz <= 1; oz++) {
            for (var ox = -1; ox <= 1; ox++) {
              var nx = sx + ox;
              var nz = sz + oz;

              if (nx >= 0 && nx < BW.SIZE && nz >= 0 && nz < BW.SIZE) {
                total += heights[nx + BW.SIZE * nz];
                count++;
              }
            }
          }

          smoothed[sx + BW.SIZE * sz] = Math.max(
            4,
            Math.min(10, Math.round(total / count))
          );
        }
      }

      heights = smoothed;
    }

    for (var zz = 0; zz < BW.SIZE; zz++) {
      for (var xx = 0; xx < BW.SIZE; xx++) {
        var height = heights[xx + BW.SIZE * zz];

        for (var yy = 0; yy <= height; yy++) {
          var block;

          if (yy === 0) {
            block = BW.BLOCK.STONE;
          } else if (yy === height) {
            block = BW.BLOCK.GRASS;
          } else if (yy >= height - 2) {
            block = BW.BLOCK.DIRT;
          } else {
            block = BW.BLOCK.STONE;
          }

          BW.data[indexOf(xx, yy, zz)] = block;
        }
      }
    }

    return BW.data;
  };

  BW.makeAtlasTexture = function () {
    if (BW._atlasTexture) {
      return BW._atlasTexture;
    }

    var canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 16;

    var context = canvas.getContext("2d");
    var image = context.createImageData(64, 16);
    var pixels = image.data;

    function pixelColor(tile, px, py) {
      var noise = hash2(tile * 19 + px, py * 23 + tile * 7, BW.SEED + 4411);
      var variation = Math.floor((noise - 0.5) * 22);
      var r;
      var g;
      var b;

      if (tile === 0) {
        r = 71 + variation;
        g = 151 + variation;
        b = 57 + variation;
      } else if (tile === 1) {
        if (py < 6) {
          r = 70 + variation;
          g = 148 + variation;
          b = 55 + variation;
        } else {
          r = 125 + variation;
          g = 78 + variation;
          b = 42 + variation;
        }
      } else if (tile === 2) {
        r = 126 + variation;
        g = 79 + variation;
        b = 43 + variation;
      } else {
        r = 119 + variation;
        g = 122 + variation;
        b = 120 + variation;
      }

      return [
        Math.max(0, Math.min(255, r)),
        Math.max(0, Math.min(255, g)),
        Math.max(0, Math.min(255, b))
      ];
    }

    for (var tile = 0; tile < 4; tile++) {
      for (var py = 0; py < 16; py++) {
        for (var px = 0; px < 16; px++) {
          var color = pixelColor(tile, px, py);
          var pixelIndex = ((py * 64) + tile * 16 + px) * 4;

          pixels[pixelIndex] = color[0];
          pixels[pixelIndex + 1] = color[1];
          pixels[pixelIndex + 2] = color[2];
          pixels[pixelIndex + 3] = 255;
        }
      }
    }

    context.putImageData(image, 0, 0);

    var texture = new THREE.CanvasTexture(canvas);
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;
    texture.needsUpdate = true;

    if ("encoding" in texture) {
      texture.encoding = THREE.sRGBEncoding;
    }

    BW._atlasTexture = texture;
    return texture;
  };

  BW.buildMesh = function () {
    var positions = [];
    var normals = [];
    var uvs = [];
    var colors = [];
    var indices = [];
    var vertexOffset = 0;
    var atlas = BW.makeAtlasTexture();

    var faces = [
      {
        dx: 0, dy: 1, dz: 0,
        shade: 1.0,
        vertices: [
          [0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]
        ],
        normal: [0, 1, 0],
        faceUV: [[0, 0], [1, 0], [1, 1], [0, 1]]
      },
      {
        dx: 0, dy: -1, dz: 0,
        shade: 0.55,
        vertices: [
          [0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]
        ],
        normal: [0, -1, 0],
        faceUV: [[0, 0], [1, 0], [1, 1], [0, 1]]
      },
      {
        dx: 0, dy: 0, dz: -1,
        shade: 0.8,
        vertices: [
          [0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]
        ],
        normal: [0, 0, -1],
        faceUV: [[0, 0], [0, 1], [1, 1], [1, 0]]
      },
      {
        dx: 0, dy: 0, dz: 1,
        shade: 0.8,
        vertices: [
          [1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]
        ],
        normal: [0, 0, 1],
        faceUV: [[0, 0], [0, 1], [1, 1], [1, 0]]
      },
      {
        dx: -1, dy: 0, dz: 0,
        shade: 0.65,
        vertices: [
          [0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]
        ],
        normal: [-1, 0, 0],
        faceUV: [[0, 0], [0, 1], [1, 1], [1, 0]]
      },
      {
        dx: 1, dy: 0, dz: 0,
        shade: 0.65,
        vertices: [
          [1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]
        ],
        normal: [1, 0, 0],
        faceUV: [[0, 0], [0, 1], [1, 1], [1, 0]]
      }
    ];

    function tileFor(block, faceIndex) {
      if (block === BW.BLOCK.GRASS) {
        if (faceIndex === 0) {
          return 0;
        }
        if (faceIndex === 1) {
          return 2;
        }
        return 1;
      }

      if (block === BW.BLOCK.DIRT) {
        return 2;
      }

      return 3;
    }

    for (var y = 0; y < BW.HEIGHT; y++) {
      for (var z = 0; z < BW.SIZE; z++) {
        for (var x = 0; x < BW.SIZE; x++) {
          var block = BW.getBlock(x, y, z);

          if (block === BW.BLOCK.AIR) {
            continue;
          }

          for (var faceIndex = 0; faceIndex < faces.length; faceIndex++) {
            var face = faces[faceIndex];
            var neighbor = BW.getBlock(
              x + face.dx,
              y + face.dy,
              z + face.dz
            );

            if (neighbor !== BW.BLOCK.AIR) {
              continue;
            }

            var tile = tileFor(block, faceIndex);
            var u0 = tile / 4;
            var u1 = (tile + 1) / 4;

            for (var v = 0; v < 4; v++) {
              var vertex = face.vertices[v];
              var uv = face.faceUV[v];

              positions.push(
                x + vertex[0],
                y + vertex[1],
                z + vertex[2]
              );

              normals.push(
                face.normal[0],
                face.normal[1],
                face.normal[2]
              );

              uvs.push(
                u0 + (u1 - u0) * uv[0],
                uv[1]
              );

              colors.push(
                face.shade,
                face.shade,
                face.shade
              );
            }

            indices.push(
              vertexOffset,
              vertexOffset + 1,
              vertexOffset + 2,
              vertexOffset,
              vertexOffset + 2,
              vertexOffset + 3
            );

            vertexOffset += 4;
          }
        }
      }
    }

    var geometry = new THREE.BufferGeometry();

    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(positions, 3)
    );
    geometry.setAttribute(
      "normal",
      new THREE.Float32BufferAttribute(normals, 3)
    );
    geometry.setAttribute(
      "uv",
      new THREE.Float32BufferAttribute(uvs, 2)
    );
    geometry.setAttribute(
      "color",
      new THREE.Float32BufferAttribute(colors, 3)
    );
    geometry.setIndex(indices);
    geometry.computeBoundingSphere();

    var material = new THREE.MeshLambertMaterial({
      map: atlas,
      vertexColors: true
    });

    return new THREE.Mesh(geometry, material);
  };

  BW.rebuildMesh = function (scene) {
    if (BW.mesh) {
      scene.remove(BW.mesh);

      if (BW.mesh.geometry) {
        BW.mesh.geometry.dispose();
      }
    }

    BW.mesh = BW.buildMesh();
    scene.add(BW.mesh);
    return BW.mesh;
  };

  BW.blockCount = function () {
    var count = 0;

    for (var i = 0; i < BW.data.length; i++) {
      if (BW.data[i] !== BW.BLOCK.AIR) {
        count++;
      }
    }

    return count;
  };
})(window);
