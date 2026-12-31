import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  AlertTriangle,
  CheckCircle2,
  Grid3X3,
  Layers,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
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
  const modelGroupRef = useRef<THREE.Group | null>(null);
  const scrubPlaneRef = useRef<THREE.Plane>(new THREE.Plane(new THREE.Vector3(0, -1, 0), 999));
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const defaultCameraPosRef = useRef<THREE.Vector3>(new THREE.Vector3(180, 145, 190));

  const [wireframe, setWireframe] = useState(false);
  const [autoRotate, setAutoRotate] = useState(true);
  const [layerPct, setLayerPct] = useState(100);
  const [playingBuild, setPlayingBuild] = useState(false);

  const scaledDims = {
    x: Number((metrics.dimensionsMm.x * scaleFactor).toFixed(1)),
    y: Number((metrics.dimensionsMm.y * scaleFactor).toFixed(1)),
    z: Number((metrics.dimensionsMm.z * scaleFactor).toFixed(1)),
  };
  const { x: bedX, y: bedY, z: bedZ } = STUDIO_CONFIG.printer.buildVolumeMm;
  const fitsP2S = scaledDims.x <= bedX && scaledDims.y <= bedY && scaledDims.z <= bedZ;
  const totalHeightMm = Math.max(1, scaledDims.z);
  const totalLayers = Math.max(1, Math.round(totalHeightMm / 0.2));
  const currentLayer = Math.max(1, Math.round((totalLayers * layerPct) / 100));

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const width = el.clientWidth || 560;
    const height = el.clientHeight || 380;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0c0c0f');

    const camera = new THREE.PerspectiveCamera(42, width / height, 1, 2400);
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

    // Studio Lighting
    scene.add(new THREE.AmbientLight(0xffffff, 0.78));

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
    keyLight.position.set(160, 260, 180);
    keyLight.castShadow = true;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x10b981, 0.55);
    rimLight.position.set(-180, 120, -160);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xf59e0b, 0.35);
    fillLight.position.set(120, 80, -180);
    scene.add(fillLight);

    // Bambu Lab P2S Textured PEI Build Plate (256 × 256 mm)
    const plateGeo = new THREE.BoxGeometry(bedX, 3, bedY);
    const plateMat = new THREE.MeshStandardMaterial({
      color: '#18181b',
      roughness: 0.85,
      metalness: 0.15,
    });
    const plateMesh = new THREE.Mesh(plateGeo, plateMat);
    plateMesh.position.set(0, -1.6, 0);
    plateMesh.receiveShadow = true;
    scene.add(plateMesh);

    const grid = new THREE.GridHelper(bedX, 16, 0x10b981, 0x27272a);
    grid.position.y = 0.05;
    scene.add(grid);

    const envelopeGeo = new THREE.BoxGeometry(bedX, bedZ, bedY);
    const envelopeEdges = new THREE.EdgesGeometry(envelopeGeo);
    const envelopeMat = new THREE.LineBasicMaterial({
      color: fitsP2S ? 0x10b981 : 0xf59e0b,
      transparent: true,
      opacity: 0.22,
    });
    const envelopeBox = new THREE.LineSegments(envelopeEdges, envelopeMat);
    envelopeBox.position.y = bedZ / 2;
    scene.add(envelopeBox);

    // Uploaded/Generated STL Geometry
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
    modelGroupRef.current = group;

    const effectiveSwapY =
      secondaryColor && (swapHeightMm ?? metrics.dimensionsMm.z * 0.72) * scaleFactor;

    const basePlanes = effectiveSwapY
      ? [scrubPlane, new THREE.Plane(new THREE.Vector3(0, -1, 0), effectiveSwapY + 0.05)]
      : [scrubPlane];

    const baseMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(color.hex),
      roughness: color.finish === 'Matte' || color.finish === 'CF-Weave' ? 0.72 : 0.36,
      metalness: color.finish === 'CF-Weave' ? 0.25 : 0.06,
      wireframe,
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
        roughness:
          secondaryColor.finish === 'Matte' || secondaryColor.finish === 'CF-Weave' ? 0.7 : 0.35,
        metalness: secondaryColor.finish === 'CF-Weave' ? 0.25 : 0.06,
        wireframe,
        clippingPlanes: [
          scrubPlane,
          new THREE.Plane(new THREE.Vector3(0, 1, 0), -effectiveSwapY),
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

    // Auto-frame camera
    const maxDim = Math.max(scaledDims.x, scaledDims.y, scaledDims.z, 70);
    const dist = Math.min(480, Math.max(150, maxDim * 2.1));
    const camPos = new THREE.Vector3(dist * 0.82, dist * 0.68, dist * 0.92);
    defaultCameraPosRef.current = camPos.clone();
    camera.position.copy(camPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.target.set(0, Math.min(scaledDims.z * 0.45, 70), 0);
    controls.autoRotate = autoRotate;
    controls.autoRotateSpeed = 1.2;
    controls.minDistance = 40;
    controls.maxDistance = 850;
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
      envelopeGeo.dispose();
      envelopeEdges.dispose();
      envelopeMat.dispose();
      renderer.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [metrics, secondaryColor?.id, swapHeightMm, scaleFactor]);

  // Live update filament color & wireframe
  useEffect(() => {
    if (baseMatRef.current) {
      baseMatRef.current.color.set(color.hex);
      baseMatRef.current.roughness =
        color.finish === 'Matte' || color.finish === 'CF-Weave' ? 0.72 : 0.36;
      baseMatRef.current.metalness = color.finish === 'CF-Weave' ? 0.25 : 0.06;
      baseMatRef.current.wireframe = wireframe;
      baseMatRef.current.needsUpdate = true;
    }
    if (topMatRef.current && secondaryColor) {
      topMatRef.current.color.set(secondaryColor.hex);
      topMatRef.current.wireframe = wireframe;
      topMatRef.current.needsUpdate = true;
    }
  }, [color, secondaryColor, wireframe]);

  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate;
    }
  }, [autoRotate]);

  // Live layer scrubber plane height
  useEffect(() => {
    const clipY = layerPct >= 100 ? 999 : Math.max(0.2, (totalHeightMm * layerPct) / 100);
    scrubPlaneRef.current.constant = clipY;
  }, [layerPct, totalHeightMm]);

  // Optional Play/Pause build simulation
  useEffect(() => {
    if (!playingBuild) return;
    const timer = window.setInterval(() => {
      setLayerPct((prev) => {
        if (prev >= 100) return 4;
        return Math.min(100, prev + 2);
      });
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
    <div className="relative overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950">
      {/* Top HUD Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 bg-zinc-900/90 px-4 py-2.5 text-xs">
        <div className="flex items-center gap-2 truncate">
          <span className="font-mono font-semibold text-white">{fileName}</span>
          <span className="hidden font-mono text-zinc-500 sm:inline">
            ({metrics.triangleCount.toLocaleString()} tris)
          </span>
        </div>

        <div className="flex items-center gap-2">
          {secondaryColor && (
            <span className="hidden rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 font-mono text-[10px] text-amber-300 sm:inline-block">
              2-Tone Preview
            </span>
          )}
          {fitsP2S ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Fits P2S Bed (256³ mm)
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 font-mono text-[11px] text-amber-300">
              <AlertTriangle className="h-3.5 w-3.5" />
              Exceeds 256 mm — Scale or Split
            </span>
          )}
        </div>
      </div>

      {/* Interactive 3D Canvas */}
      <div
        ref={containerRef}
        className="h-[340px] w-full cursor-grab active:cursor-grabbing sm:h-[400px]"
      />

      {/* Interactive Print-Layer Scrubber */}
      <div className="flex flex-wrap items-center gap-3 border-t border-zinc-800/80 bg-zinc-950 px-4 py-2 text-xs">
        <button
          type="button"
          onClick={() => {
            if (!playingBuild && layerPct >= 100) setLayerPct(5);
            setPlayingBuild((v) => !v);
          }}
          className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20"
        >
          {playingBuild ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
          {playingBuild ? 'Pause' : 'Simulate Print'}
        </button>
        <div className="flex flex-1 items-center gap-2">
          <Layers className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
          <input
            type="range"
            min={5}
            max={100}
            value={layerPct}
            onChange={(e) => {
              setPlayingBuild(false);
              setLayerPct(Number(e.target.value));
            }}
            className="w-full accent-emerald-500"
          />
        </div>
        <span className="font-mono text-[11px] text-zinc-400">
          Layer {currentLayer}/{totalLayers} ({layerPct}%)
        </span>
      </div>

      {/* Bottom Controls + Dimensions HUD */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800 bg-zinc-900/90 px-4 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-4 font-mono text-zinc-300">
          <span>
            <span className="text-zinc-500">X:</span> {scaledDims.x} mm
          </span>
          <span>
            <span className="text-zinc-500">Y:</span> {scaledDims.y} mm
          </span>
          <span>
            <span className="text-zinc-500">Z:</span> {scaledDims.z} mm
          </span>
          <span className="hidden sm:inline">
            <span className="text-zinc-500">Vol:</span>{' '}
            {(metrics.volumeCm3 * scaleFactor ** 3).toFixed(1)} cm³
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
              autoRotate
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                : 'border-zinc-700 bg-zinc-900 text-zinc-400 hover:text-white'
            }`}
          >
            <RefreshCw className="h-3 w-3" />
            Orbit
          </button>
          <button
            type="button"
            onClick={() => setWireframe((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
              wireframe
                ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                : 'border-zinc-700 bg-zinc-900 text-zinc-400 hover:text-white'
            }`}
          >
            <Grid3X3 className="h-3 w-3" />
            Mesh
          </button>
          <button
            type="button"
            onClick={resetCamera}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-[11px] font-medium text-zinc-300 hover:bg-zinc-800 hover:text-white"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        </div>
      </div>
    </div>
  );
}
