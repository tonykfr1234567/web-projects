/**
 * AABB 牆體碰撞與貼牆滑動解算系統
 * 採用圓形人物投影對齊 2D AABB 最近點推離演算法，防止穿牆、卡牆角與掉出建築邊界。
 */
export class CollisionSystem {
  constructor(manifest, playerRadius = 0.24) {
    this.radius = playerRadius;
    this.colliders = [];
    this.bounds = { minX: -52, maxX: 52, minZ: -20.72, maxZ: 20.72 };
    this.atriumPolygon = null;
    this.railingSegments = [];
    this.floorElevationY = 19.2;
    this.eyeHeight = 1.48;
    if (manifest) {
      this.updateFromManifest(manifest);
    }
  }

  updateFromManifest(manifest) {
    this.floorElevationY = manifest.meta.floorElevationY;
    this.eyeHeight = manifest.meta.eyeHeight;
    this.bounds = manifest.bounds;
    const footY = this.floorElevationY + 0.25;
    const headY = this.floorElevationY + this.eyeHeight + 0.15;

    // 過濾掉與人身高不重疊的高空樑或懸吊件
    this.colliders = (manifest.colliders || []).filter((box) => {
      if (box.minY === undefined || box.maxY === undefined || box.maxY <= box.minY) return true;
      return box.maxY > footY && box.minY < headY;
    });

    this.atriumPolygon =
      Array.isArray(manifest.atriumPolygon) && manifest.atriumPolygon.length >= 3
        ? manifest.atriumPolygon
        : null;
    this.railingSegments = Array.isArray(manifest.railingSegments) ? manifest.railingSegments : [];

    // 僅在無精準挑空多邊形時才退回舊版矩形禁入區；有 atriumPolygon 時完全開放北側弧形觀景陽台直抵欄杆！
    if (!this.atriumPolygon && manifest.atriumBounds) {
      const ab = manifest.atriumBounds;
      this.colliders.push({
        type: 'atrium',
        minX: ab.minX,
        maxX: ab.maxX,
        minZ: ab.minZ,
        maxZ: ab.maxZ,
      });
    }
  }

  _closestPointOnSegment(px, pz, x1, z1, x2, z2) {
    const vx = x2 - x1;
    const vz = z2 - z1;
    const lenSq = vx * vx + vz * vz;
    let t = 0;
    if (lenSq > 1e-8) {
      t = Math.max(0, Math.min(1, ((px - x1) * vx + (pz - z1) * vz) / lenSq));
    }
    const qx = x1 + vx * t;
    const qz = z1 + vz * t;
    const dx = px - qx;
    const dz = pz - qz;
    return { x: qx, z: qz, dx, dz, distSq: dx * dx + dz * dz };
  }

  _isInsideAtriumPolygon(x, z) {
    const poly = this.atriumPolygon;
    if (!poly || poly.length < 3) return false;
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0];
      const zi = poly[i][1];
      const xj = poly[j][0];
      const zj = poly[j][1];
      const intersect = zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-12) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }

  _pushOutOfAtriumPolygon(x, z, margin = 0.19) {
    const poly = this.atriumPolygon;
    if (!poly || poly.length < 3) return { x, z };
    let bestDistSq = Infinity;
    let bestQx = x;
    let bestQz = z;
    let bestEx = 1;
    let bestEz = 0;
    for (let i = 0; i < poly.length; i += 1) {
      const p1 = poly[i];
      const p2 = poly[(i + 1) % poly.length];
      const cp = this._closestPointOnSegment(x, z, p1[0], p1[1], p2[0], p2[1]);
      if (cp.distSq < bestDistSq) {
        bestDistSq = cp.distSq;
        bestQx = cp.x;
        bestQz = cp.z;
        bestEx = p2[0] - p1[0];
        bestEz = p2[1] - p1[1];
      }
    }
    const elen = Math.hypot(bestEx, bestEz) || 1;
    let nx = -bestEz / elen;
    let nz = bestEx / elen;
    if (this._isInsideAtriumPolygon(bestQx + nx * (margin + 0.06), bestQz + nz * (margin + 0.06))) {
      nx = -nx;
      nz = -nz;
    }
    return { x: bestQx + nx * margin, z: bestQz + nz * margin };
  }

  crossesRailingOrVoid(x1, z1, x2, z2, pad = 0.025) {
    const dist = Math.hypot(x2 - x1, z2 - z1);
    if (dist < 0.02) return false;
    const halfBand = Math.max(0.025, pad);
    const bandSq = halfBand * halfBand;
    const steps = Math.max(2, Math.ceil(dist / 0.05));
    for (let s = 1; s <= steps; s += 1) {
      const t = s / steps;
      const px = x1 + (x2 - x1) * t;
      const pz = z1 + (z2 - z1) * t;
      if (this._isInsideAtriumPolygon(px, pz)) return true;
      for (let i = 0; i < this.railingSegments.length; i += 1) {
        const seg = this.railingSegments[i];
        const cp = this._closestPointOnSegment(px, pz, seg.x1, seg.z1, seg.x2, seg.z2);
        if (cp.distSq <= bandSq) return true;
      }
    }
    return false;
  }

  /**
   * 檢查 2D 座標點是否與任何實牆、玻璃牆、結構柱或中庭禁區碰撞（供街景射線步進防穿牆使用）。
   */
  hitsCollider(x, z, radius = this.radius * 0.85) {
    const pad = radius + 0.05;
    if (
      x < this.bounds.minX + pad ||
      x > this.bounds.maxX - pad ||
      z < this.bounds.minZ + pad ||
      z > this.bounds.maxZ - pad
    ) {
      return true;
    }
    if (this._isInsideAtriumPolygon(x, z)) {
      return true;
    }
    for (let i = 0; i < this.railingSegments.length; i += 1) {
      const seg = this.railingSegments[i];
      const leanR = Math.min(radius, seg.leanDist || 0.18);
      const cp = this._closestPointOnSegment(x, z, seg.x1, seg.z1, seg.x2, seg.z2);
      if (cp.distSq < leanR * leanR) return true;
    }
    const rSq = radius * radius;
    for (let i = 0; i < this.colliders.length; i += 1) {
      const box = this.colliders[i];
      const closestX = Math.max(box.minX, Math.min(x, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(z, box.maxZ));
      const dx = x - closestX;
      const dz = z - closestZ;
      if (dx * dx + dz * dz < rSq) return true;
    }
    return false;
  }

  /**
   * 給定目前位置與預期位移，回傳解算貼牆滑動後的安全座標 { x, z }。
   */
  resolveMovement(currentX, currentZ, deltaX, deltaZ) {
    const distance = Math.hypot(deltaX, deltaZ);
    const steps = Math.max(1, Math.ceil(distance / (this.radius * 0.45)));
    const stepX = deltaX / steps;
    const stepZ = deltaZ / steps;

    let x = currentX;
    let z = currentZ;

    for (let s = 0; s < steps; s += 1) {
      x += stepX;
      z += stepZ;
      const resolved = this.resolvePosition(x, z);
      x = resolved.x;
      z = resolved.z;
    }

    return { x, z };
  }

  /**
   * 單點圓形 vs 多重 AABB 迭代推離，同時鎖在建築可行走範圍內。
   */
  resolvePosition(x, z, customRadius = this.radius) {
    const r = customRadius;
    const rSq = r * r;
    let rx = x;
    let rz = z;

    for (let iter = 0; iter < 4; iter += 1) {
      let pushed = false;

      if (this._isInsideAtriumPolygon(rx, rz)) {
        const out = this._pushOutOfAtriumPolygon(rx, rz, Math.min(r, 0.19));
        rx = out.x;
        rz = out.z;
        pushed = true;
      }

      for (let i = 0; i < this.railingSegments.length; i += 1) {
        const seg = this.railingSegments[i];
        const leanR = Math.min(r, seg.leanDist || 0.18);
        const cp = this._closestPointOnSegment(rx, rz, seg.x1, seg.z1, seg.x2, seg.z2);
        if (cp.distSq < leanR * leanR) {
          pushed = true;
          if (cp.distSq > 1e-8) {
            const dist = Math.sqrt(cp.distSq);
            const overlap = leanR - dist;
            rx += (cp.dx / dist) * overlap;
            rz += (cp.dz / dist) * overlap;
          } else {
            const ex = seg.x2 - seg.x1;
            const ez = seg.z2 - seg.z1;
            const elen = Math.hypot(ex, ez) || 1;
            let nx = -ez / elen;
            let nz = ex / elen;
            if (this._isInsideAtriumPolygon(cp.x + nx * 0.25, cp.z + nz * 0.25)) {
              nx = -nx;
              nz = -nz;
            }
            rx = cp.x + nx * leanR;
            rz = cp.z + nz * leanR;
          }
        }
      }

      for (let i = 0; i < this.colliders.length; i += 1) {
        const box = this.colliders[i];
        const closestX = Math.max(box.minX, Math.min(rx, box.maxX));
        const closestZ = Math.max(box.minZ, Math.min(rz, box.maxZ));

        const dx = rx - closestX;
        const dz = rz - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < rSq) {
          pushed = true;
          if (distSq > 1e-8) {
            const dist = Math.sqrt(distSq);
            const overlap = r - dist;
            rx += (dx / dist) * overlap;
            rz += (dz / dist) * overlap;
          } else {
            const penLeft = Math.abs(rx - box.minX);
            const penRight = Math.abs(box.maxX - rx);
            const penTop = Math.abs(rz - box.minZ);
            const penBottom = Math.abs(box.maxZ - rz);
            const minPen = Math.min(penLeft, penRight, penTop, penBottom);

            if (minPen === penLeft) rx = box.minX - r;
            else if (minPen === penRight) rx = box.maxX + r;
            else if (minPen === penTop) rz = box.minZ - r;
            else rz = box.maxZ + r;
          }
        }
      }

      const pad = r + 0.05;
      const clampedX = Math.max(this.bounds.minX + pad, Math.min(this.bounds.maxX - pad, rx));
      const clampedZ = Math.max(this.bounds.minZ + pad, Math.min(this.bounds.maxZ - pad, rz));
      if (clampedX !== rx || clampedZ !== rz) {
        rx = clampedX;
        rz = clampedZ;
        pushed = true;
      }

      if (!pushed) break;
    }

    return { x: rx, z: rz };
  }

  /**
   * 給定小地圖或房間傳送目標點，若剛好落於牆體內則自動推至最近可站立點。
   */
  sanitizeTeleportTarget(x, z) {
    return this.resolvePosition(x, z);
  }
}
