import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { AlertTriangle, Check, Pause, Play, RotateCcw } from 'lucide-react';
import { STUDIO_CONFIG, type FilamentColor } from '../../shared/studioConfig';
import type { ParsedStlMetrics } from '../utils/stlParser';

interface StlViewportProps {
  metrics: ParsedStlMetrics;
  color: FilamentColor;
  secondaryColor?: FilamentColor;
  swapHeightMm?: number;
  scaleFactor?: number;
  fileName: string;
}

export function StlViewport({
  metrics,
  color,
  secondaryColor,
  swapHeightMm,
  scaleFactor = 1,
  fileName,
}: StlViewportProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const baseMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const topMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const scrubPlaneRef = useRef<THREE.Plane>(new THREE.Plane(new THREE.Vector3(0, -1, 0), 999));
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const defaultCameraPosRef = useRef<THREE.Vector3>(new THREE.Vector3(180, 145, 190));

  const [layerPct, setLayerPct] = useState(100);
  const [playingBuild, setPlayingBuild] = useState(false);

  const scaledDims = {
    x: Number((metrics.dimensionsMm.x * scaleFactor).toFixed(1)),
    y: Number((metrics.dimensionsMm.y * scaleFactor).toFixed(1)),
    z: Number((metrics.dimensionsMm.z * scaleFactor).toFixed(1)),
  };
  const { x: bedX, y: bedY, z: bedZ } = STUDIO_CONFIG.printer.buildVolumeMm;
  const fits = scaledDims.x <= bedX && scaledDims.y <= bedY && scaledDims.z <= bedZ;
  const totalHeightMm = Math.max(1, scaledDims.z);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const width = el.clientWidth || 560;
    const height = el.clientHeight || 380;

    // Bright, clean photography studio backdrop
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#f4f4f5');

    const camera = new THREE.PerspectiveCamera(40, width / height, 1, 2400);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.localClippingEnabled = true;
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    // Soft studio lighting
    scene.add(new THREE.AmbientLight(0xffffff, 1.15));

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.25);
    keyLight.position.set(160, 260, 180);
    keyLight.castShadow = true;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xeef2ff, 0.55);
    fillLight.position.set(-180, 120, -140);
    scene.add(fillLight);

    // Clean minimal build surface & subtle grid
    const plateGeo = new THREE.BoxGeometry(bedX, 2, bedY);
    const plateMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.9,
      metalness: 0.02,
    });
    const plateMesh = new THREE.Mesh(plateGeo, plateMat);
    plateMesh.position.set(0, -1.1, 0);
    plateMesh.receiveShadow = true;
    scene.add(plateMesh);

    const grid = new THREE.GridHelper(bedX, 12, 0xd4d4d8, 0xe4e4e7);
    grid.position.y = 0.05;
    scene.add(grid);

    // Geometry
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(metrics.positions.slice(), 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(metrics.normals.slice(), 3));
    geometry.rotateX(-Math.PI / 2);
    geometry.computeBoundingBox();

    const bbox = geometry.boundingBox;
    if (bbox) {
      const center = new THREE.Vector3();
      bbox.getCenter(center);
      geometry.translate(-center.x, -bbox.min.y, -center.z);
    }
    geometry.computeVertexNormals();

    const scrubPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 999);
    scrubPlaneRef.current = scrubPlane;

    const group = new THREE.Group();
    group.scale.setScalar(scaleFactor);

    const effectiveSwapY =
      secondaryColor && (swapHeightMm ?? metrics.dimensionsMm.z * 0.72) * scaleFactor;

    const basePlanes = effectiveSwapY
      ? [scrubPlane, new THREE.Plane(new THREE.Vector3(0, -1, 0), effectiveSwapY - 0.03)]
      : [scrubPlane];

    const baseMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(color.hex),
      roughness: color.finish === 'Matte' || color.finish === 'CF-Weave' ? 0.65 : 0.35,
      metalness: color.finish === 'CF-Weave' ? 0.18 : 0.04,
      clippingPlanes: basePlanes,
      side: THREE.DoubleSide,
    });
    baseMatRef.current = baseMat;

    const baseMesh = new THREE.Mesh(geometry, baseMat);
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    group.add(baseMesh);

    let topMat: THREE.MeshStandardMaterial | null = null;
    if (secondaryColor && effectiveSwapY) {
      topMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(secondaryColor.hex),
        roughness: 0.45,
        metalness: 0.04,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
        clippingPlanes: [
          scrubPlane,
          new THREE.Plane(new THREE.Vector3(0, 1, 0), -(effectiveSwapY + 0.02)),
        ],
        side: THREE.DoubleSide,
      });
      topMatRef.current = topMat;
      const topMesh = new THREE.Mesh(geometry, topMat);
      topMesh.castShadow = true;
      group.add(topMesh);
    } else {
      topMatRef.current = null;
    }

    scene.add(group);

    const maxDim = Math.max(scaledDims.x, scaledDims.y, scaledDims.z, 70);
    const dist = Math.min(440, Math.max(140, maxDim * 2.1));
    const camPos = new THREE.Vector3(dist * 0.8, dist * 0.65, dist * 0.9);
    defaultCameraPosRef.current = camPos.clone();
    camera.position.copy(camPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.target.set(0, Math.min(scaledDims.z * 0.45, 70), 0);
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.9;
    controls.minDistance = 40;
    controls.maxDistance = 800;
    controls.update();
    controlsRef.current = controls;

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      if (!el) return;
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w <= 0 || h <= 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      controls.dispose();
      geometry.dispose();
      baseMat.dispose();
      topMat?.dispose();
      plateGeo.dispose();
      plateMat.dispose();
      renderer.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [metrics, secondaryColor?.id, swapHeightMm, scaleFactor]);

  useEffect(() => {
    if (baseMatRef.current) {
      baseMatRef.current.color.set(color.hex);
      baseMatRef.current.needsUpdate = true;
    }
    if (topMatRef.current && secondaryColor) {
      topMatRef.current.color.set(secondaryColor.hex);
      topMatRef.current.needsUpdate = true;
    }
  }, [color, secondaryColor]);

  useEffect(() => {
    const clipY = layerPct >= 100 ? 999 : Math.max(0.2, (totalHeightMm * layerPct) / 100);
    scrubPlaneRef.current.constant = clipY;
  }, [layerPct, totalHeightMm]);

  useEffect(() => {
    if (!playingBuild) return;
    const timer = window.setInterval(() => {
      setLayerPct((prev) => (prev >= 100 ? 5 : Math.min(100, prev + 2)));
    }, 65);
    return () => window.clearInterval(timer);
  }, [playingBuild]);

  const resetCamera = () => {
    if (!cameraRef.current || !controlsRef.current) return;
    cameraRef.current.position.copy(defaultCameraPosRef.current);
    controlsRef.current.target.set(0, Math.min(scaledDims.z * 0.45, 70), 0);
    controlsRef.current.update();
  };

  return (
    <div className="overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-sm">
      {/* Subtle Top Info Strip */}
      <div className="flex items-center justify-between gap-3 border-b border-neutral-100 px-5 py-3 text-xs">
        <span className="truncate font-medium text-neutral-700">{fileName}</span>
        {fits ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700">
            <Check className="h-3.5 w-3.5" />
            Ready to print
          </span>
        ) : (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 font-medium text-amber-700">
            <AlertTriangle className="h-3.5 w-3.5" />
            Oversized — we can split or scale
          </span>
        )}
      </div>

      {/* Clean Bright 3D Stage */}
      <div
        ref={containerRef}
        className="h-[340px] w-full cursor-grab active:cursor-grabbing sm:h-[420px]"
      />

      {/* Minimal Bottom Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-100 bg-white px-5 py-3 text-xs text-neutral-500">
        <div className="flex items-center gap-3">
          <span>
            Size:{' '}
            <strong className="font-medium text-neutral-900">
              {scaledDims.x} × {scaledDims.y} × {scaledDims.z} mm
            </strong>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (!playingBuild && layerPct >= 100) setLayerPct(5);
              setPlayingBuild((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 px-3 py-1 font-medium text-neutral-700 transition hover:bg-neutral-50"
          >
            {playingBuild ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            {playingBuild ? 'Pause' : 'Preview Layers'}
          </button>

          {layerPct < 100 && (
            <input
              type="range"
              min={5}
              max={100}
              value={layerPct}
              onChange={(e) => {
                setPlayingBuild(false);
                setLayerPct(Number(e.target.value));
              }}
              className="w-24 accent-neutral-900"
            />
          )}

          <button
            type="button"
            onClick={resetCamera}
            title="Reset view"
            className="rounded-full border border-neutral-200 p-1.5 text-neutral-600 transition hover:bg-neutral-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
