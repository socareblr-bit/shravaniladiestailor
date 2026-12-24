import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

interface AtelierHero3DProps {
  darkMode: boolean;
  accentColor: string;
}

const SWATCHES = [
  { name: 'Rani Silk', hex: '#B81D5E' },
  { name: 'Saffron Gold', hex: '#C2881E' },
  { name: 'Peacock Teal', hex: '#0F766E' },
  { name: 'Royal Plum', hex: '#6B21A8' },
];

export const AtelierHero3D: React.FC<AtelierHero3DProps> = ({ darkMode, accentColor }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const silkMatRef = useRef<THREE.MeshPhysicalMaterial | null>(null);
  const bgRef = useRef<THREE.Scene | null>(null);
  const [selectedHex, setSelectedHex] = useState(accentColor);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    setSelectedHex(accentColor);
  }, [accentColor]);

  useEffect(() => {
    if (silkMatRef.current) {
      silkMatRef.current.color.set(selectedHex);
      silkMatRef.current.sheenColor.set('#FDE68A');
      silkMatRef.current.needsUpdate = true;
    }
  }, [selectedHex]);

  useEffect(() => {
    if (!bgRef.current) return;
    const bgHex = darkMode ? 0x1a121a : 0xf9eee7;
    bgRef.current.background = new THREE.Color(bgHex);
    bgRef.current.fog = new THREE.Fog(bgHex, 6.5, 16);
  }, [darkMode]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = container.clientWidth || 560;
    const height = container.clientHeight || 400;

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    bgRef.current = scene;
    const bgHex = darkMode ? 0x1a121a : 0xf9eee7;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.Fog(bgHex, 6.2, 13.5);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const aspect = width / height;
    const camera = new THREE.PerspectiveCamera(36, aspect, 0.1, 40);
    const baseDist = aspect < 1.15 ? 5.7 : 4.85;
    camera.position.set(2.4, 2.25, baseDist);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 3.0;
    controls.maxDistance = 7.5;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.target.set(0, 1.15, 0);
    controls.update();

    // Warm/cool studio lighting rig
    const hemi = new THREE.HemisphereLight(0xfff5ec, 0x4c2838, 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff2dc, 2.2);
    keyLight.position.set(4.2, 6.2, 3.8);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -3;
    keyLight.shadow.camera.right = 3;
    keyLight.shadow.camera.top = 3;
    keyLight.shadow.camera.bottom = -3;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xf6d57e, 1.15);
    rimLight.position.set(-4.0, 3.4, -3.5);
    scene.add(rimLight);

    // Procedural marble floor texture
    const canvasTex = document.createElement('canvas');
    canvasTex.width = 256;
    canvasTex.height = 256;
    const ctx = canvasTex.getContext('2d');
    if (ctx) {
      ctx.fillStyle = darkMode ? '#291d29' : '#f4e8e0';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = darkMode ? 'rgba(228,178,79,0.18)' : 'rgba(184,126,20,0.14)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.moveTo(0, i * 44);
        ctx.bezierCurveTo(90, i * 44 + 28, 170, i * 44 - 22, 256, i * 44 + 12);
        ctx.stroke();
      }
    }
    const marbleMap = new THREE.CanvasTexture(canvasTex);
    marbleMap.colorSpace = THREE.SRGBColorSpace;
    marbleMap.wrapS = THREE.RepeatWrapping;
    marbleMap.wrapT = THREE.RepeatWrapping;
    marbleMap.repeat.set(2, 2);

    // Shared materials
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xd9a441,
      metalness: 0.92,
      roughness: 0.22,
    });
    const silkMat = new THREE.MeshPhysicalMaterial({
      color: selectedHex,
      roughness: 0.48,
      metalness: 0.06,
      sheen: 0.65,
      sheenRoughness: 0.42,
      sheenColor: new THREE.Color('#f6d57e'),
      clearcoat: 0.12,
    });
    silkMatRef.current = silkMat;

    const ivoryMat = new THREE.MeshStandardMaterial({
      color: 0xfaf3ee,
      roughness: 0.72,
      metalness: 0.05,
    });
    const walnutMat = new THREE.MeshStandardMaterial({
      color: 0x4b2434,
      roughness: 0.65,
      metalness: 0.1,
    });

    // Grounded Atelier Pedestal (Composite Group)
    const atelierGroup = new THREE.Group();
    scene.add(atelierGroup);

    const floorDisk = new THREE.Mesh(
      new THREE.CylinderGeometry(8.0, 8.0, 0.08, 64),
      new THREE.MeshStandardMaterial({ map: marbleMap, roughness: 0.62, metalness: 0.05 }),
    );
    floorDisk.position.y = -0.04;
    floorDisk.receiveShadow = true;
    atelierGroup.add(floorDisk);

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.28, 0.16, 48), walnutMat);
    plinth.position.y = 0.08;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    atelierGroup.add(plinth);

    const plinthTrim = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.028, 16, 64), goldMat);
    plinthTrim.rotation.x = Math.PI / 2;
    plinthTrim.position.y = 0.16;
    atelierGroup.add(plinthTrim);

    // Hero 1: Bespoke Tailor's Dress Form Mannequin (LatheGeometry silhouette)
    const mannequin = new THREE.Group();
    atelierGroup.add(mannequin);

    const baseFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.08, 32), goldMat);
    baseFoot.position.y = 0.2;
    baseFoot.castShadow = true;
    mannequin.add(baseFoot);

    const standPole = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.048, 0.85, 20), goldMat);
    standPole.position.y = 0.64;
    standPole.castShadow = true;
    mannequin.add(standPole);

    const torsoProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.36, 0.04),
      new THREE.Vector2(0.39, 0.22),
      new THREE.Vector2(0.24, 0.52),
      new THREE.Vector2(0.34, 0.78),
      new THREE.Vector2(0.38, 0.96),
      new THREE.Vector2(0.32, 1.12),
      new THREE.Vector2(0.12, 1.24),
      new THREE.Vector2(0.11, 1.34),
      new THREE.Vector2(0.0, 1.34),
    ];
    const torsoMesh = new THREE.Mesh(new THREE.LatheGeometry(torsoProfile, 40), silkMat);
    torsoMesh.position.y = 0.98;
    torsoMesh.castShadow = true;
    torsoMesh.receiveShadow = true;
    mannequin.add(torsoMesh);

    const collarCap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 24, 16), goldMat);
    collarCap.scale.set(1, 0.72, 1);
    collarCap.position.y = 2.34;
    mannequin.add(collarCap);

    // Waist Zari Sash Belt
    const waistBelt = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.032, 16, 48), goldMat);
    waistBelt.rotation.x = Math.PI / 2;
    waistBelt.position.y = 1.5;
    mannequin.add(waistBelt);

    // Draped pleated silk ribbon (TubeGeometry)
    const drapeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.28, 2.02, 0.14),
      new THREE.Vector3(0.0, 1.88, 0.36),
      new THREE.Vector3(0.34, 1.62, 0.24),
      new THREE.Vector3(0.46, 1.2, 0.1),
      new THREE.Vector3(0.56, 0.78, -0.04),
    ]);
    const silkDrape = new THREE.Mesh(
      new THREE.TubeGeometry(drapeCurve, 44, 0.045, 12, false),
      new THREE.MeshPhysicalMaterial({
        color: 0xe4b24f,
        metalness: 0.78,
        roughness: 0.28,
        clearcoat: 0.3,
      }),
    );
    silkDrape.castShadow = true;
    mannequin.add(silkDrape);

    // Hero 2: Silk Thread Spool Tower on Left
    const spoolColors = [0x0f766e, 0xb81d5e, 0xd9a441];
    spoolColors.forEach((col, i) => {
      const sg = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 0.24, 24),
        new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.52, sheen: 0.9, sheenColor: new THREE.Color('#fff7ed') }),
      );
      body.castShadow = true;
      const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 24), ivoryMat);
      capTop.position.y = 0.135;
      const capBot = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 24), ivoryMat);
      capBot.position.y = -0.135;
      sg.add(body, capTop, capBot);
      sg.position.set(-0.74, 0.31 + i * 0.295, 0.26 - i * 0.04);
      sg.rotation.y = i * 0.6;
      atelierGroup.add(sg);
    });

    // Hero 3: Floating Embroidery Hoop Halo behind mannequin
    const hoopRing = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.022, 16, 72), goldMat);
    hoopRing.position.set(0, 1.52, -0.45);
    hoopRing.rotation.y = 0.18;
    atelierGroup.add(hoopRing);

    // Decorative orbiting zari beads (InstancedMesh)
    const beadCount = 24;
    const beadGeo = new THREE.SphereGeometry(0.036, 12, 12);
    const beads = new THREE.InstancedMesh(beadGeo, goldMat, beadCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < beadCount; i++) {
      const angle = (i / beadCount) * Math.PI * 2;
      dummy.position.set(
        Math.cos(angle) * 0.95,
        1.52 + Math.sin(angle) * 0.95,
        -0.45 + Math.cos(angle) * 0.16,
      );
      dummy.scale.setScalar(i % 2 === 0 ? 1.0 : 0.72);
      dummy.updateMatrix();
      beads.setMatrixAt(i, dummy.matrix);
    }
    beads.computeBoundingSphere();
    atelierGroup.add(beads);

    // Gentle contact shadow disk beneath plinth
    const shadowPlane = new THREE.Mesh(
      new THREE.CircleGeometry(1.65, 32),
      new THREE.MeshBasicMaterial({
        color: 0x1a0c14,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      }),
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.005;
    atelierGroup.add(shadowPlane);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let frameId = 0;
    let disposed = false;
    let renderBusy = false;
    let renderDirty = false;
    const startMs = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        controls.update();
        renderer.render(scene, camera);
        const done = () => {
          renderBusy = false;
          if (renderDirty && !disposed) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    // Gentle continuous rotation only on hardware GPU; on software WebGL render on demand
    const onControlChange = () => requestRender();
    controls.addEventListener('change', onControlChange);

    function tick() {
      if (disposed) return;
      const elapsed = (performance.now() - startMs) * 0.001;
      mannequin.rotation.y = Math.sin(elapsed * 0.45) * 0.28;
      hoopRing.rotation.z = elapsed * 0.14;
      beads.rotation.z = elapsed * 0.14;
      controls.update();
      renderer.render(scene, camera);
      if (isSoftwareGl) {
        afterDraw(() => {
          if (!disposed) requestRender();
        });
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (isSoftwareGl) {
      requestRender();
    } else {
      tick();
    }

    const onResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || 560;
      const h = container.clientHeight || 400;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('change', onControlChange);
      controls.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      envTex.dispose();
      marbleMap.dispose();
      renderer.dispose();
    };
  }, []);

  if (webglFailed) {
    return (
      <div className="flex h-[340px] w-full flex-col items-center justify-center rounded-2xl border border-border bg-surface-muted p-6 text-center md:h-[420px]">
        <img
          src="/assets/aistudio/lehenga-blouse_1__a1a4d23f.jpg"
          alt="Shravani couture bridal lehenga"
          className="h-48 w-40 rounded-xl object-cover shadow-md"
        />
        <p className="mt-4 font-serif text-lg font-semibold text-ink">Interactive Couture Showcase</p>
        <p className="text-xs text-ink-muted">Drag preview unavailable in this browser view.</p>
      </div>
    );
  }

  return (
    <div className="relative h-[340px] w-full overflow-hidden rounded-2xl border border-border bg-surface shadow-xl md:h-[440px]">
      <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />
      <div className="pointer-events-none absolute top-3 left-3 rounded-md bg-surface/92 px-3 py-1.5 text-xs font-semibold text-ink shadow-sm border border-border">
        Drag to orbit · 3D Silk Form
      </div>
      <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-lg border border-border bg-surface/95 px-3 py-2 shadow-md">
        {SWATCHES.map((sw) => (
          <button
            key={sw.hex}
            type="button"
            onClick={() => setSelectedHex(sw.hex)}
            title={sw.name}
            aria-label={`Change silk color to ${sw.name}`}
            className={`h-6 w-6 rounded-full border-2 transition-transform hover:scale-110 ${
              selectedHex === sw.hex ? 'border-ink scale-110' : 'border-white'
            }`}
            style={{ backgroundColor: sw.hex }}
          />
        ))}
      </div>
    </div>
  );
};
