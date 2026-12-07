"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

interface MirageSceneProps {
  /** Normalized 0..1 scroll or interactive clarity factor */
  clarity?: number;
  className?: string;
  compact?: boolean;
}

export function MirageScene({
  clarity = 0.5,
  className = "",
  compact = false,
}: MirageSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const clarityRef = useRef(clarity);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    clarityRef.current = clarity;
  }, [clarity]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = container.clientWidth || 600;
    const height = container.clientHeight || 500;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0.7, compact ? 6.8 : 6.2);

    // Palette Colors: Merino #F5EEDD, Rock Blue #84B3CE, Venice Blue #14537B
    const MERINO = 0xf5eedd;
    const ROCK_BLUE = 0x84b3ce;
    const VENICE_BLUE = 0x14537b;
    const VENICE_DEEP = 0x0b324c;

    // Lighting
    const ambient = new THREE.AmbientLight(MERINO, 1.3);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(MERINO, 2.4);
    keyLight.position.set(5, 7, 5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(ROCK_BLUE, 2.8);
    rimLight.position.set(-6, -2, 4);
    scene.add(rimLight);

    const coreLight = new THREE.PointLight(ROCK_BLUE, 4.5, 14);
    coreLight.position.set(0, 0.4, 2.5);
    scene.add(coreLight);

    // Central Group
    const prismGroup = new THREE.Group();
    prismGroup.position.y = compact ? 0.1 : 0.25;
    scene.add(prismGroup);

    // 1. Inner Provenance Core (Octahedron - sharp confirmed truth)
    const coreGeo = new THREE.OctahedronGeometry(0.82, 0);
    const coreMat = new THREE.MeshStandardMaterial({
      color: VENICE_BLUE,
      emissive: VENICE_DEEP,
      emissiveIntensity: 0.45,
      metalness: 0.72,
      roughness: 0.16,
      flatShading: true,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    prismGroup.add(coreMesh);

    // 2. Outer Refractive Prism Shell (Icosahedron glass)
    const shellGeo = new THREE.IcosahedronGeometry(1.48, 0);
    const shellMat = new THREE.MeshPhysicalMaterial({
      color: ROCK_BLUE,
      metalness: 0.08,
      roughness: 0.12,
      transmission: 0.55,
      transparent: true,
      opacity: 0.48,
      ior: 1.45,
      thickness: 1.2,
      flatShading: true,
    });
    const shellMesh = new THREE.Mesh(shellGeo, shellMat);
    prismGroup.add(shellMesh);

    // 3. Crisp Wireframe Cage around Prism (Provenance Gate lattice)
    const wireGeo = new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1.58, 1));
    const wireMat = new THREE.LineBasicMaterial({
      color: VENICE_BLUE,
      transparent: true,
      opacity: 0.42,
    });
    const wireMesh = new THREE.LineSegments(wireGeo, wireMat);
    prismGroup.add(wireMesh);

    // 4. Orbital Scope Rings (3 tilted rings for Confirmed / Unclear / Missing)
    const ringGeo1 = new THREE.TorusGeometry(2.15, 0.022, 16, 120);
    const ringMat1 = new THREE.MeshStandardMaterial({
      color: VENICE_BLUE,
      metalness: 0.6,
      roughness: 0.25,
    });
    const ring1 = new THREE.Mesh(ringGeo1, ringMat1);
    ring1.rotation.set(Math.PI / 2.6, 0.3, 0);
    prismGroup.add(ring1);

    const ringGeo2 = new THREE.TorusGeometry(2.55, 0.015, 16, 120);
    const ringMat2 = new THREE.MeshStandardMaterial({
      color: ROCK_BLUE,
      metalness: 0.4,
      roughness: 0.3,
      transparent: true,
      opacity: 0.85,
    });
    const ring2 = new THREE.Mesh(ringGeo2, ringMat2);
    ring2.rotation.set(-Math.PI / 3.2, -0.45, 0.2);
    prismGroup.add(ring2);

    // 5. Orbiting Faceted Shards (Points extracted by the gate)
    const shardGroup = new THREE.Group();
    prismGroup.add(shardGroup);
    const shardGeo = new THREE.OctahedronGeometry(0.14, 0);
    const shards: Array<{
      mesh: THREE.Mesh;
      radius: number;
      speed: number;
      phase: number;
      yAmp: number;
    }> = [];

    const shardColors = [VENICE_BLUE, ROCK_BLUE, MERINO, VENICE_BLUE, ROCK_BLUE, MERINO];
    for (let i = 0; i < 12; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: shardColors[i % shardColors.length],
        metalness: 0.45,
        roughness: 0.2,
        flatShading: true,
      });
      const mesh = new THREE.Mesh(shardGeo, mat);
      const radius = 2.0 + (i % 3) * 0.42;
      const phase = (i / 12) * Math.PI * 2;
      const speed = 0.28 + (i % 4) * 0.08;
      const yAmp = 0.35 + (i % 3) * 0.2;
      shardGroup.add(mesh);
      shards.push({ mesh, radius, speed, phase, yAmp });
    }

    // 6. Undulating 3D Mirage Wave Plane underneath
    const planeGeo = new THREE.PlaneGeometry(16, 10, 48, 30);
    planeGeo.rotateX(-Math.PI / 2);
    const planePositions = planeGeo.attributes.position as THREE.BufferAttribute;
    const baseY = new Float32Array(planePositions.count);
    for (let i = 0; i < planePositions.count; i++) {
      baseY[i] = planePositions.getY(i);
    }

    const planeMat = new THREE.MeshBasicMaterial({
      color: ROCK_BLUE,
      wireframe: true,
      transparent: true,
      opacity: 0.28,
    });
    const wavePlane = new THREE.Mesh(planeGeo, planeMat);
    wavePlane.position.y = -2.15;
    scene.add(wavePlane);

    // 7. Floating Atmospheric Particles
    const particleCount = 110;
    const particleGeo = new THREE.BufferGeometry();
    const particlePos = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      particlePos[i * 3] = (Math.random() - 0.5) * 11;
      particlePos[i * 3 + 1] = (Math.random() - 0.5) * 6.5;
      particlePos[i * 3 + 2] = (Math.random() - 0.5) * 6;
    }
    particleGeo.setAttribute("position", new THREE.BufferAttribute(particlePos, 3));
    const particleMat = new THREE.PointsMaterial({
      color: VENICE_BLUE,
      size: 0.045,
      transparent: true,
      opacity: 0.45,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    // Pointer tracking
    const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
    const handlePointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      pointer.targetX = Math.max(-1, Math.min(1, nx));
      pointer.targetY = Math.max(-1, Math.min(1, ny));
    };
    window.addEventListener("pointermove", handlePointerMove, { passive: true });

    // Resize observer
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 600;
      const h = container.clientHeight || 500;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    // Animation loop
    let animId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      const currentClarity = clarityRef.current;

      // Smooth pointer damping
      pointer.x += (pointer.targetX - pointer.x) * 0.05;
      pointer.y += (pointer.targetY - pointer.y) * 0.05;

      // Prism rotation & subtle float
      coreMesh.rotation.y = t * 0.55;
      coreMesh.rotation.x = Math.sin(t * 0.4) * 0.35;

      shellMesh.rotation.y = -t * 0.25 + pointer.x * 0.45;
      shellMesh.rotation.x = t * 0.15 + pointer.y * 0.35;

      wireMesh.rotation.y = t * 0.18 + pointer.x * 0.3;
      wireMesh.rotation.z = Math.sin(t * 0.22) * 0.2;

      const breath = 1 + Math.sin(t * 1.4) * 0.03;
      prismGroup.scale.setScalar(breath);
      prismGroup.position.y = (compact ? 0.1 : 0.25) + Math.sin(t * 1.1) * 0.12;
      prismGroup.rotation.y = pointer.x * 0.35;
      prismGroup.rotation.x = -pointer.y * 0.22;

      ring1.rotation.z = t * 0.35;
      ring2.rotation.z = -t * 0.28;

      // Orbiting shards
      for (const s of shards) {
        const angle = t * s.speed + s.phase;
        s.mesh.position.x = Math.cos(angle) * s.radius;
        s.mesh.position.z = Math.sin(angle) * s.radius;
        s.mesh.position.y = Math.sin(angle * 2 + t) * s.yAmp;
        s.mesh.rotation.x = t * 0.8;
        s.mesh.rotation.y = t * 0.6;
      }

      // Mirage wave displacement: higher clarity calms the mirage distortion
      const waveAmp = THREE.MathUtils.lerp(0.55, 0.14, currentClarity);
      for (let i = 0; i < planePositions.count; i++) {
        const px = planePositions.getX(i);
        const pz = planePositions.getZ(i);
        const wave =
          Math.sin(px * 0.75 + t * 1.35) * Math.cos(pz * 0.85 + t * 1.05) * waveAmp +
          Math.sin((px + pz) * 0.45 - t * 0.9) * (waveAmp * 0.45);
        planePositions.setY(i, baseY[i] + wave);
      }
      planePositions.needsUpdate = true;

      particles.rotation.y = t * 0.04 + pointer.x * 0.08;

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("pointermove", handlePointerMove);
      resizeObserver.disconnect();

      coreGeo.dispose();
      coreMat.dispose();
      shellGeo.dispose();
      shellMat.dispose();
      wireGeo.dispose();
      wireMat.dispose();
      ringGeo1.dispose();
      ringMat1.dispose();
      ringGeo2.dispose();
      ringMat2.dispose();
      shardGeo.dispose();
      shards.forEach((s) => (s.mesh.material as THREE.Material).dispose());
      planeGeo.dispose();
      planeMat.dispose();
      particleGeo.dispose();
      particleMat.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [compact]);

  if (webglFailed) {
    return (
      <div
        className={`relative flex items-center justify-center ${className}`}
        aria-hidden="true"
      >
        <div className="w-64 h-64 rounded-full bg-gradient-to-br from-rock/40 via-venice/20 to-merino border border-venice/30 animate-pulse flex items-center justify-center">
          <div className="w-32 h-32 rotate-45 bg-venice/80 rounded-2xl shadow-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full ${className}`}
      aria-label="Interactive 3D Unmirage Prism"
    />
  );
}
