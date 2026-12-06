/**
 * AABB 牆體碰撞與貼牆滑動解算系統
 * 採用圓形人物投影對齊 2D AABB 最近點推離演算法，防止穿牆、卡牆角與掉出建築邊界。
 */
export class CollisionSystem {
  constructor(manifest, playerRadius = 0.24) {
    this.radius = playerRadius;
    this.colliders = [];
    this.bounds = { minX: -52, maxX: 52, minZ: -20.72, maxZ: 20.72 };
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

    // 將中央挑空中庭納為安全禁入區，避免小地圖誤點或街景滑入挑空處
    if (manifest.atriumBounds) {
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

    for (let iter = 0; iter < 3; iter += 1) {
      let pushed = false;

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
