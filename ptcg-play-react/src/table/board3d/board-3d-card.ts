import {
  MeshStandardMaterial,
  MeshBasicMaterial,
  Mesh,
  PlaneGeometry,
  Texture,
  Group,
  DoubleSide,
  Vector3,
  type ShaderMaterial,
} from 'three';
import type { SpecialCondition } from 'ptcg-server';
import { getSpecialConditionRotationZ } from './board-3d-marker';
import { createBoard3dHoloMaterial, releaseBoard3dHoloMaterial } from './board-3d-holo-material';
import {
  BOARD3D_CARD_HEIGHT,
  BOARD3D_CARD_WIDTH,
  board3dCardMaterialKey,
  board3dCardFaceMaterialCache,
  board3dCardOutlineMaterialCache,
  getBoard3dCardGeometry,
  getBoard3dCardOutlineGeometry,
  getBoard3dCardEdgeMaterialForTexture,
  disposeBoard3dCardSharedResources,
} from './board3dCardShared';

/** Material group indices on the rounded card ExtrudeGeometry (edge / front / back). */
const MAT_EDGE = 0;
const MAT_FRONT = 1;
const MAT_BACK = 2;

export class Board3dCard {
  private group: Group;
  private cardMesh: Mesh;
  /** Face-attached overlays (markers, energy, damage) — rotates with the card, not inside the card mesh. */
  private overlayAnchor: Group;
  private outlineMesh: Mesh | null = null;
  private maskTexture?: Texture;
  private frontMaterialKey?: string;
  private backMaterialKey?: string;
  private holoMesh: Mesh | null = null;
  private holoMaterial: ShaderMaterial | null = null;

  constructor(
    frontTexture: Texture,
    backTexture: Texture,
    position: Vector3,
    rotation: number = 0,
    scale: number = 1,
    maskTexture?: Texture
  ) {
    this.group = new Group();
    this.group.userData.isCard = true;
    this.group.userData.board3dCard = this;

    const frontKey = board3dCardMaterialKey(frontTexture, maskTexture);
    const backKey = board3dCardMaterialKey(backTexture, maskTexture);
    this.frontMaterialKey = frontKey;
    this.backMaterialKey = backKey;

    // Get or create materials from cache
    let frontMaterial = board3dCardFaceMaterialCache.get(frontKey);
    if (!frontMaterial) {
      frontMaterial = new MeshStandardMaterial({
        map: frontTexture,
        ...(maskTexture && { alphaMap: maskTexture }),
        roughness: 0.4,
        metalness: 0.1,
        side: DoubleSide, // Keep DoubleSide for front face (cards can be viewed from above/below)
        alphaTest: 0.1,  // Use alphaTest instead of transparent for better performance
        depthWrite: true
      });
      board3dCardFaceMaterialCache.set(frontKey, frontMaterial);
    }

    let backMaterial = board3dCardFaceMaterialCache.get(backKey);
    if (!backMaterial) {
      backMaterial = new MeshStandardMaterial({
        map: backTexture,
        ...(maskTexture && { alphaMap: maskTexture }),
        roughness: 0.4,
        metalness: 0.1,
        side: DoubleSide, // Keep DoubleSide for back face
        alphaTest: 0.1,
        depthWrite: true
      });
      board3dCardFaceMaterialCache.set(backKey, backMaterial);
    }

    // Rounded extrude: edge / front / back material groups.
    // Edge colour is sampled from the sleeve / cardback border so deck stacks match the rim.
    const edgeMaterial = getBoard3dCardEdgeMaterialForTexture(backTexture);
    const materials = [
      edgeMaterial, // 0 — perimeter edge
      frontMaterial, // 1 — front face (card image)
      backMaterial, // 2 — back face (card back)
    ];

    this.cardMesh = new Mesh(getBoard3dCardGeometry(), materials);
    this.cardMesh.castShadow = true;
    this.cardMesh.receiveShadow = false;

    // Rotate card to face upward (fix orientation)
    this.cardMesh.rotation.x = -Math.PI / 2;

    this.overlayAnchor = new Group();
    this.overlayAnchor.rotation.x = -Math.PI / 2;

    this.group.add(this.cardMesh);
    this.group.add(this.overlayAnchor);

    // Set position, rotation, and scale
    this.group.position.copy(position);
    this.group.rotation.y = (rotation * Math.PI) / 180;
    this.group.scale.setScalar(scale);

    // Store mask texture for use in outline
    this.maskTexture = maskTexture;
  }

  public getGroup(): Group {
    return this.group;
  }

  public getMesh(): Mesh {
    return this.cardMesh;
  }

  /** Anchor for face overlays that must tilt with special conditions without clipping the card box. */
  public getOverlayAnchor(): Group {
    return this.overlayAnchor;
  }

  /**
   * Iridescent holo layer (2D art mask + animated shader), aligned with 2D CardFace.
   * Pass `null` to remove.
   */
  public setHolo(
    mask2d: Texture | null,
    options?: { luminanceMask?: boolean; etch?: Texture | null },
  ): void {
    if (this.holoMaterial) {
      releaseBoard3dHoloMaterial(this.holoMaterial);
      this.holoMaterial = null;
    }
    if (this.holoMesh) {
      this.cardMesh.remove(this.holoMesh);
      this.holoMesh.geometry.dispose();
      this.holoMesh = null;
    }
    if (!mask2d) {
      return;
    }
    const mat = createBoard3dHoloMaterial(mask2d, {
      luminanceMask: options?.luminanceMask === true,
      etch: options?.etch ?? null,
    });
    this.holoMaterial = mat;
    const geom = new PlaneGeometry(BOARD3D_CARD_WIDTH, BOARD3D_CARD_HEIGHT);
    this.holoMesh = new Mesh(geom, mat);
    this.holoMesh.renderOrder = 8;
    this.holoMesh.position.set(0, 0, 0.02);
    this.cardMesh.add(this.holoMesh);
    // The board renders with sortObjects = false, so transparent children draw in
    // scene-graph order. Keep the holo layer ahead of evolution overlays that can
    // be added while its async mask is still loading.
    const children = this.cardMesh.children;
    const holoIndex = children.indexOf(this.holoMesh);
    const overlayIndex = children.findIndex(
      (child) =>
        child !== this.holoMesh &&
        (child.userData?.isEvolutionFaceHold === true ||
          child.userData?.isEvolutionGlow === true),
    );
    if (overlayIndex >= 0 && overlayIndex < holoIndex) {
      children.splice(holoIndex, 1);
      children.splice(overlayIndex, 0, this.holoMesh);
    }
  }

  public setPosition(position: Vector3): void {
    this.group.position.copy(position);
  }

  public setRotation(rotation: number): void {
    this.group.rotation.y = (rotation * Math.PI) / 180;
  }

  /** Asleep / confused / paralyzed in-plane tilt (matches Angular board-card). */
  public setSpecialConditionRotation(conditions: SpecialCondition[]): void {
    const rotationZ = getSpecialConditionRotationZ(conditions);
    this.cardMesh.rotation.z = rotationZ;
    this.overlayAnchor.rotation.z = rotationZ;
  }

  public setScale(scale: number): void {
    this.group.scale.setScalar(scale);
  }

  public updateTexture(frontTexture: Texture, backTexture?: Texture, maskTexture?: Texture): void {
    const materials = this.cardMesh.material as MeshStandardMaterial[];
    
    // Check if we need to get new materials from cache
    const newFrontKey = board3dCardMaterialKey(frontTexture, maskTexture);
    const newBackKey = backTexture ? board3dCardMaterialKey(backTexture, maskTexture) : undefined;

    // If keys changed, get new materials from cache
    if (newFrontKey !== this.frontMaterialKey) {
      let frontMaterial = board3dCardFaceMaterialCache.get(newFrontKey);
      if (!frontMaterial) {
        frontMaterial = new MeshStandardMaterial({
          map: frontTexture,
          ...(maskTexture && { alphaMap: maskTexture }),
          roughness: 0.4,
          metalness: 0.1,
          side: DoubleSide,
          alphaTest: 0.1,
          depthWrite: true
        });
        board3dCardFaceMaterialCache.set(newFrontKey, frontMaterial);
      }
      materials[MAT_FRONT] = frontMaterial;
      this.frontMaterialKey = newFrontKey;
    }

    if (backTexture && newBackKey !== this.backMaterialKey) {
      let backMaterial = board3dCardFaceMaterialCache.get(newBackKey!);
      if (!backMaterial) {
        backMaterial = new MeshStandardMaterial({
          map: backTexture,
          ...(maskTexture && { alphaMap: maskTexture }),
          roughness: 0.4,
          metalness: 0.1,
          side: DoubleSide,
          alphaTest: 0.1,
          depthWrite: true
        });
        board3dCardFaceMaterialCache.set(newBackKey!, backMaterial);
      }
      materials[MAT_BACK] = backMaterial;
      materials[MAT_EDGE] = getBoard3dCardEdgeMaterialForTexture(backTexture);
      this.backMaterialKey = newBackKey;
    }

    // Update stored mask texture for outline
    if (maskTexture !== undefined) {
      this.maskTexture = maskTexture;
      // Update outline material if it exists
      if (this.outlineMesh) {
        const outlineMaterial = this.outlineMesh.material as MeshBasicMaterial;
        outlineMaterial.alphaMap = maskTexture;
        outlineMaterial.transparent = false; // Use alphaTest for outline too
        outlineMaterial.alphaTest = 0.1;
        outlineMaterial.needsUpdate = true;
      }
    }
  }

  public setEmissive(color: number, intensity: number): void {
    const materials = this.cardMesh.material as MeshStandardMaterial[];
    materials[MAT_FRONT].emissive.setHex(color);
    materials[MAT_FRONT].emissiveIntensity = intensity;
  }

  /**
   * Show or hide a colored outline around the card
   * Optimized: Uses shared outline materials and geometry
   */
  public setOutline(visible: boolean, color: number = 0x4ade80): void {
    if (visible) {
      if (!this.outlineMesh) {
        const maskKey = this.maskTexture ?
          ((this.maskTexture as { uuid?: string; image?: { src?: string } }).uuid || this.maskTexture.image?.src || 'unknown') :
          'no-mask';
        const outlineKey = `${color.toString(16)}|${maskKey}`;

        let outlineMaterial = board3dCardOutlineMaterialCache.get(outlineKey);
        if (!outlineMaterial) {
          outlineMaterial = new MeshBasicMaterial({
            color: color,
            side: DoubleSide,
            ...(this.maskTexture && { alphaMap: this.maskTexture }),
            alphaTest: 0.1, // Use alphaTest instead of transparent for better performance
            depthWrite: true
          });
          board3dCardOutlineMaterialCache.set(outlineKey, outlineMaterial);
        }

        this.outlineMesh = new Mesh(getBoard3dCardOutlineGeometry(), outlineMaterial);
        // Position slightly behind the card
        this.outlineMesh.position.z = 0.02;
        this.outlineMesh.rotation.x = -Math.PI / 2;

        this.group.add(this.outlineMesh);
      } else {
        const maskKey = this.maskTexture ?
          ((this.maskTexture as { uuid?: string; image?: { src?: string } }).uuid || this.maskTexture.image?.src || 'unknown') :
          'no-mask';
        const outlineKey = `${color.toString(16)}|${maskKey}`;

        let outlineMaterial = board3dCardOutlineMaterialCache.get(outlineKey);
        if (!outlineMaterial) {
          outlineMaterial = new MeshBasicMaterial({
            color: color,
            side: DoubleSide,
            ...(this.maskTexture && { alphaMap: this.maskTexture }),
            alphaTest: 0.1,
            depthWrite: true
          });
          board3dCardOutlineMaterialCache.set(outlineKey, outlineMaterial);
        }
        
        // Switch to new material if different
        if (this.outlineMesh.material !== outlineMaterial) {
          this.outlineMesh.material = outlineMaterial;
        }
        
        this.outlineMesh.visible = true;
      }
    } else if (this.outlineMesh) {
      this.outlineMesh.visible = false;
    }
  }

  public dispose(): void {
    this.setHolo(null);
    // Don't dispose shared materials or outline materials - they're cached and reused
    // Just remove the outline mesh from the group
    if (this.outlineMesh) {
      this.group.remove(this.outlineMesh);
      this.outlineMesh = null;
    }

    if (this.group.parent) {
      this.group.parent.remove(this.group);
    }
  }

  public static disposeSharedResources(): void {
    disposeBoard3dCardSharedResources();
  }
}
