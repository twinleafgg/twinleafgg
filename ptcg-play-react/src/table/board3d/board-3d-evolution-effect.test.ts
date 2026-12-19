import { describe, expect, it, vi } from 'vitest';
import gsap from 'gsap';
import {
  BoxGeometry,
  DataTexture,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  RGBAFormat,
  ShaderMaterial,
  Vector3,
  type Material,
} from 'three';
import { Board3dCard } from './board-3d-card';
import {
  captureEvolutionFaceHold,
  createBoard3dEvolutionEffect,
} from './board-3d-evolution-effect';
import { Board3dAnimationService } from './services/board-3d-animation.service';

function makeTexture(): DataTexture {
  return new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, RGBAFormat);
}

function latestGsapTimeline(): gsap.core.Timeline {
  const roots = gsap.globalTimeline.getChildren(false, false, true) as gsap.core.Timeline[];
  return roots[roots.length - 1]!;
}

function makeCardGroup(position = new Vector3(0.65, 0.1, 31.79), scale = 1) {
  const mask = makeTexture();
  const front = new MeshStandardMaterial({ map: makeTexture(), alphaMap: mask });
  const cardMesh = new Mesh(new BoxGeometry(1, 1, 0.02), [
    new MeshBasicMaterial(),
    front,
    new MeshBasicMaterial(),
  ]);
  const group = new Group();
  group.position.copy(position);
  group.scale.setScalar(scale);
  group.add(cardMesh);
  group.userData.board3dCard = { getMesh: () => cardMesh };
  return { group, cardMesh, mask, front };
}

describe('board 3D evolution effect', () => {
  it('builds the slot wash, halo, held old face, and four beam walls', () => {
    const root = new Group();
    const { group, cardMesh, mask, front } = makeCardGroup();
    root.add(group);
    const oldMap = front.map;

    const hold = captureEvolutionFaceHold(group);
    expect(hold).not.toBeNull();
    expect(hold!.material.map).toBe(oldMap);
    expect(hold!.material.alphaMap).toBe(mask);

    // State sync swaps the mesh material underneath while the old face stays on top.
    const newMap = makeTexture();
    const newMask = makeTexture();
    (cardMesh.material as Material[])[1] = new MeshStandardMaterial({
      map: newMap,
      alphaMap: newMask,
    });

    const effect = createBoard3dEvolutionEffect(group, hold);
    expect(effect.faceHold).toBe(hold);
    expect(effect.faceHold!.material.map).toBe(oldMap);
    expect(effect.glowMaterial.alphaMap).toBe(newMask);
    expect(effect.glowMaterial.opacity).toBe(0);
    expect(effect.haloMaterial.uniforms.uOpacity.value).toBe(0);
    expect(hold!.mesh.visible).toBe(true);

    // Halo draws behind the held old face and the white wash.
    const halo = cardMesh.children.find((child) => child.userData.isEvolutionHalo);
    const glow = cardMesh.children.find((child) => child.userData.isEvolutionGlow);
    expect(halo).toBeDefined();
    expect(glow).toBeDefined();
    expect(halo!.position.z).toBeLessThan(0);
    expect(cardMesh.children.indexOf(halo!)).toBeLessThan(
      cardMesh.children.indexOf(hold!.mesh),
    );
    expect(cardMesh.children.indexOf(hold!.mesh)).toBeLessThan(
      cardMesh.children.indexOf(glow!),
    );
    expect(root.children).toEqual([group]);

    // Four beam walls start hidden at the slot and live on the card group.
    expect(effect.beamRoot.parent).toBe(group);
    expect(effect.beamRoot.children).toHaveLength(4);
    expect(effect.beamMaterials).toHaveLength(4);
    expect(effect.beamRoot.scale.y).toBeCloseTo(0.04, 5);
    expect(effect.beamMaterials.every((m) => m.uniforms.uOpacity.value === 0)).toBe(true);

    effect.updateTime(0.42);
    expect(effect.haloMaterial.uniforms.uTime.value).toBe(0.42);
    expect(effect.beamMaterials.every((m) => m.uniforms.uTime.value === 0.42)).toBe(true);

    const glowDispose = vi.spyOn(effect.glowMaterial, 'dispose');
    const haloDispose = vi.spyOn(effect.haloMaterial, 'dispose');
    const faceDispose = vi.spyOn(effect.faceHold!.material, 'dispose');
    const beamDispose = vi.spyOn(effect.beamMaterials[0]!, 'dispose');

    effect.dispose();
    effect.dispose(); // idempotent

    expect(cardMesh.children).toHaveLength(0);
    expect(group.children).toEqual([cardMesh]);
    expect(root.children).toEqual([group]);
    expect(glowDispose).toHaveBeenCalledTimes(1);
    expect(haloDispose).toHaveBeenCalledTimes(1);
    expect(faceDispose).toHaveBeenCalledTimes(1);
    expect(beamDispose).toHaveBeenCalledTimes(1);
  });

  it('still builds the slot glow, halo, and beams when no face snapshot or card mesh is available', () => {
    const group = new Group();
    const effect = createBoard3dEvolutionEffect(group, null);

    expect(effect.faceHold).toBeNull();
    expect(effect.glowMaterial.alphaMap).toBeNull();
    expect(effect.glowMaterial.opacity).toBe(0);
    // Fallback glow wash + slot halo + beam root live directly on the card group.
    expect(group.children).toHaveLength(3);
    const halo = group.children.find((c) => c.userData.isEvolutionHalo);
    expect(halo).toBeDefined();
    expect(halo!.rotation.x).toBeLessThan(0);
    expect(halo!.position.y).toBeGreaterThan(0);
    expect(group.children[0]).toBe(halo);
    expect(effect.beamRoot.parent).toBe(group);
    expect(effect.beamMaterials).toHaveLength(4);

    effect.updateTime(0.4);
    effect.dispose();
    expect(group.children).toHaveLength(0);
    expect(captureEvolutionFaceHold(group)).toBeNull();
  });

  it('keeps holo above the card texture but below overlays, and clears elevated BREAK overlays', () => {
    const root = new Group();
    const mask = makeTexture();
    const card = new Board3dCard(
      makeTexture(),
      makeTexture(),
      new Vector3(0, 0.1, 31.79),
      0,
      1,
      mask,
    );
    const group = card.getGroup();
    root.add(group);
    const cardMesh = card.getMesh();
    const hold = captureEvolutionFaceHold(group);
    expect(hold).not.toBeNull();
    const effect = createBoard3dEvolutionEffect(group, hold);

    // State sync can resolve the new card's holo mask after the effect has started.
    card.setHolo(makeTexture());
    const layerNames = cardMesh.children
      .filter((child) => !child.userData.isEvolutionHalo)
      .map((child) =>
        child.userData.isEvolutionFaceHold
          ? 'hold'
          : child.userData.isEvolutionGlow
            ? 'glow'
            : 'holo',
      );
    expect(layerNames).toEqual(['holo', 'hold', 'glow']);

    const haloIndex = cardMesh.children.findIndex((child) => child.userData.isEvolutionHalo);
    const holdIndex = cardMesh.children.indexOf(hold!.mesh);
    expect(haloIndex).toBeGreaterThanOrEqual(0);
    expect(haloIndex).toBeLessThan(holdIndex);

    // A BREAK evolution puts a full-size card group 0.05 above the host card.
    const breakOverlay = new Group();
    breakOverlay.userData.board3dCard = { getGroup: () => breakOverlay };
    breakOverlay.position.y = 0.05;
    group.add(breakOverlay);
    effect.updateTime(0.5);

    const glow = cardMesh.children.find((child) => child.userData.isEvolutionGlow);
    expect(glow).toBeDefined();
    expect(hold!.mesh.position.z).toBeGreaterThan(0.06);
    expect(glow!.position.z).toBeGreaterThan(hold!.mesh.position.z);

    // Removing the elevated overlay lets the evolution layers drop back to their defaults.
    group.remove(breakOverlay);
    effect.updateTime(0.6);
    expect(hold!.mesh.position.z).toBeLessThan(0.04);
    expect(glow!.position.z).toBeLessThan(0.04);

    effect.dispose();
    expect(cardMesh.children.some((child) => child.userData.isEvolutionFaceHold)).toBe(false);
    expect(cardMesh.children.some((child) => child.userData.isEvolutionGlow)).toBe(false);
    expect(cardMesh.children.some((child) => child.userData.isEvolutionHalo)).toBe(false);
    expect(root.children).toEqual([group]);
    card.dispose();
  });

  it('runs the white glow, beam rise/retract, and old-face fade on the animation timeline', () => {
    const root = new Group();
    const { group, cardMesh, front } = makeCardGroup();
    root.add(group);
    const oldMap = front.map;
    const hold = captureEvolutionFaceHold(group)!;
    (cardMesh.material as Material[])[1] = new MeshStandardMaterial({
      map: makeTexture(),
      alphaMap: makeTexture(),
    });
    const service = new Board3dAnimationService();
    void service.evolutionAnimation(group, { faceHold: hold });
    const timeline = latestGsapTimeline();
    expect(timeline.duration()).toBeCloseTo(2.0, 5);
    timeline.pause();

    try {
      timeline.time(0.05, false);
      // No separate hero overlay: the glow plays directly on the evolving slot card.
      expect(root.children).toEqual([group]);
      const halo = cardMesh.children.find((c) => c.userData.isEvolutionHalo) as Mesh;
      const glow = cardMesh.children.find((c) => c.userData.isEvolutionGlow) as Mesh;
      const beamRoot = group.children.find((c) => c.userData.isEvolutionBeams) as Group;
      const beamMaterial = (beamRoot.children[0] as Mesh).material as ShaderMaterial;
      const glowMat = glow.material as MeshBasicMaterial;
      const haloMat = halo.material as ShaderMaterial;
      expect(hold.material.map).toBe(oldMap);
      expect(hold.mesh.visible).toBe(true);
      expect(hold.material.opacity).toBe(1);
      expect(glowMat.opacity).toBeGreaterThan(0);
      expect(glowMat.opacity).toBeLessThan(1);
      expect(haloMat.uniforms.uOpacity.value).toBeGreaterThan(0);
      expect(beamRoot.scale.y).toBeGreaterThan(0.04);
      expect(beamMaterial.uniforms.uOpacity.value).toBeGreaterThan(0);

      timeline.time(0.6, false);
      expect(glowMat.opacity).toBeCloseTo(1, 2);
      expect(haloMat.uniforms.uOpacity.value).toBeCloseTo(1, 2);
      expect(beamRoot.scale.y).toBeCloseTo(1, 1);
      expect(beamMaterial.uniforms.uOpacity.value).toBeCloseTo(1, 2);
      expect(hold.material.opacity).toBe(1);

      // Beams begin retracting and the wash starts lifting while the old face stays full.
      timeline.time(1.2, false);
      expect(beamMaterial.uniforms.uOpacity.value).toBeLessThan(1);
      expect(beamMaterial.uniforms.uOpacity.value).toBeGreaterThan(0);
      expect(beamRoot.scale.y).toBeLessThan(1);
      expect(beamRoot.scale.y).toBeGreaterThan(0.55);
      expect(glowMat.opacity).toBeGreaterThan(0);
      expect(glowMat.opacity).toBeLessThan(1);
      expect(hold.material.opacity).toBe(1);

      // Beam opacity is gone, the wash is nearly clear, and the old face is dissolving.
      timeline.time(1.5, false);
      expect(beamMaterial.uniforms.uOpacity.value).toBeLessThan(0.02);
      expect(beamRoot.scale.y).toBeCloseTo(0.55, 1);
      expect(glowMat.opacity).toBeLessThan(0.05);
      expect(hold.material.opacity).toBeGreaterThan(0.3);
      expect(hold.material.opacity).toBeLessThan(0.95);
      expect(haloMat.uniforms.uOpacity.value).toBeGreaterThan(0);
      expect(haloMat.uniforms.uOpacity.value).toBeLessThan(1);

      timeline.time(1.8, false);
      expect(hold.material.opacity).toBe(0);
      expect(haloMat.uniforms.uOpacity.value).toBe(0);
      expect(haloMat.uniforms.uTime.value).toBeCloseTo(1.8, 3);

      timeline.progress(1, false);
      expect(root.children).toEqual([group]);
      expect(group.children).toEqual([cardMesh]);
      expect(cardMesh.children).toHaveLength(0);
    } finally {
      service.killAllAnimations();
    }
  });

  it('replaces an unfinished evolution on the same card instead of stacking overlays', () => {
    const root = new Group();
    const { group, cardMesh } = makeCardGroup();
    root.add(group);
    const service = new Board3dAnimationService();

    try {
      const hold1 = captureEvolutionFaceHold(group)!;
      (cardMesh.material as Material[])[1] = new MeshStandardMaterial({
        map: makeTexture(),
        alphaMap: makeTexture(),
      });
      void service.evolutionAnimation(group, { faceHold: hold1 });
      const firstTimeline = latestGsapTimeline();
      firstTimeline.pause();
      firstTimeline.time(1.0, false);
      expect(cardMesh.children.filter((c) => c.userData.isEvolutionGlow)).toHaveLength(1);
      expect(cardMesh.children.filter((c) => c.userData.isEvolutionHalo)).toHaveLength(1);
      expect(group.children.filter((c) => c.userData.isEvolutionBeams)).toHaveLength(1);

      const hold1Dispose = vi.spyOn(hold1.material, 'dispose');
      const hold2 = captureEvolutionFaceHold(group)!;
      (cardMesh.material as Material[])[1] = new MeshStandardMaterial({
        map: makeTexture(),
        alphaMap: makeTexture(),
      });
      void service.evolutionAnimation(group, { faceHold: hold2 });

      expect(hold1Dispose).toHaveBeenCalledTimes(1);
      expect(cardMesh.children.filter((c) => c.userData.isEvolutionFaceHold)).toEqual([
        hold2.mesh,
      ]);
      expect(cardMesh.children.filter((c) => c.userData.isEvolutionGlow)).toHaveLength(1);
      expect(cardMesh.children.filter((c) => c.userData.isEvolutionHalo)).toHaveLength(1);
      expect(group.children.filter((c) => c.userData.isEvolutionBeams)).toHaveLength(1);
    } finally {
      service.killAllAnimations();
    }

    expect(root.children).toEqual([group]);
    expect(group.children).toEqual([cardMesh]);
    expect(cardMesh.children).toHaveLength(0);
  });
});
