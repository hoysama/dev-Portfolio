import * as THREE from 'three';

export interface SceneContext {
  onProgress: (p: number, stageIndex: number) => void;
}

function resolveStageIndex(progress: number): number {
  if (progress < 0.28) return 0;
  if (progress < 0.56) return 1;
  return 2;
}

export function init3DScene(canvas: HTMLCanvasElement | null, ctx: SceneContext) {
  let renderer: THREE.WebGLRenderer | null = null;
  let scene: THREE.Scene | null = null;
  let camera: THREE.PerspectiveCamera | null = null;
  let particles: THREE.Points | null = null;
  let contextLost = false;

  if (canvas) {
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;

      scene = new THREE.Scene();
      // Neutral carbon fog
      scene.fog = new THREE.FogExp2(0x09090b, 0.018);

      camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 400);
      camera.position.set(0, 0, 10);

      // -------------------------------------------------------------
      // Neutral Monochrome Studio Lighting
      // -------------------------------------------------------------
      // Ambient neutral light
      const ambientLight = new THREE.AmbientLight(0xd4d4d8, 1.4);
      scene.add(ambientLight);

      // Main key spotlight
      const keySpot = new THREE.SpotLight(0xffffff, 4.5, 80, Math.PI / 3, 0.6, 1.2);
      keySpot.position.set(8, 16, 10);
      scene.add(keySpot);

      // Cool backfill light
      const coolFill = new THREE.PointLight(0x94a3b8, 2.5, 50);
      coolFill.position.set(-8, -6, -15);
      scene.add(coolFill);

      const centerRimGlow = new THREE.PointLight(0xe4e4e7, 2.0, 35);
      centerRimGlow.position.set(0, 2, -25);
      scene.add(centerRimGlow);

      // -------------------------------------------------------------
      // Subtle Silver Stardust Particles
      // -------------------------------------------------------------
      const particleCount = 280;
      const particleGeo = new THREE.BufferGeometry();
      const particlePos = new Float32Array(particleCount * 3);
      const particleColors = new Float32Array(particleCount * 3);

      const colorBright = new THREE.Color(0xffffff);
      const colorMuted = new THREE.Color(0xa1a1aa);

      for (let i = 0; i < particleCount; i++) {
        const i3 = i * 3;
        particlePos[i3] = (Math.random() - 0.5) * 45;
        particlePos[i3 + 1] = (Math.random() - 0.5) * 30;
        particlePos[i3 + 2] = -Math.random() * 160 + 10;

        const c = Math.random() > 0.55 ? colorBright : colorMuted;
        particleColors[i3] = c.r;
        particleColors[i3 + 1] = c.g;
        particleColors[i3 + 2] = c.b;
      }

      particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePos, 3));
      particleGeo.setAttribute('color', new THREE.BufferAttribute(particleColors, 3));

      const particleMat = new THREE.PointsMaterial({
        size: 0.12,
        vertexColors: true,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
      });
      particles = new THREE.Points(particleGeo, particleMat);
      scene.add(particles);
    } catch {
      // Graceful fallback when WebGL is disabled/unavailable (e.g. Chrome 159 headless / Browser Run)
      renderer = null;
      scene = null;
      camera = null;
      particles = null;
      canvas.style.display = 'none';
      canvas.setAttribute('aria-hidden', 'true');
    }
  }

  const onContextLost = (event: Event) => {
    event.preventDefault();
    contextLost = true;
  };
  const onContextRestored = () => {
    contextLost = false;
  };
  if (canvas && renderer) {
    canvas.addEventListener('webglcontextlost', onContextLost, false);
    canvas.addEventListener('webglcontextrestored', onContextRestored, false);
  }

  // -------------------------------------------------------------
  // Scroll Controller (runs even without WebGL)
  // -------------------------------------------------------------
  let targetProgress = 0;
  let currentProgress = 0;
  let rafId: number | null = null;

  function updateProgress() {
    const scrollMax = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    targetProgress = Math.min(1, Math.max(0, window.scrollY / scrollMax));
  }

  window.addEventListener('scroll', updateProgress, { passive: true });
  updateProgress();
  currentProgress = targetProgress;

  function onWindowResize() {
    if (!camera || !renderer) return;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }
  window.addEventListener('resize', onWindowResize);

  function animate() {
    rafId = requestAnimationFrame(animate);

    // Smooth scroll camera lerp
    currentProgress += (targetProgress - currentProgress) * 0.08;

    const stageIndex = resolveStageIndex(currentProgress);
    ctx.onProgress(currentProgress, stageIndex);

    if (renderer && scene && camera && !contextLost) {
      const targetZ = 10 - currentProgress * 110;
      camera.position.z += (targetZ - camera.position.z) * 0.1;
      camera.position.y = Math.sin(currentProgress * Math.PI) * 0.35;
      camera.position.x = Math.sin(currentProgress * Math.PI * 2) * 0.5;
      camera.lookAt(0, 0, camera.position.z - 20);

      // Gentle particle floating
      if (particles) {
        particles.rotation.y += 0.0006;
        particles.rotation.x = Math.sin(currentProgress * Math.PI) * 0.1;
      }

      renderer.render(scene, camera);
    }
  }

  animate();

  return {
    webglEnabled: Boolean(renderer),
    scrollToStage: (stageRatio: number) => {
      const scrollMax = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      window.scrollTo({
        top: stageRatio * scrollMax,
        behavior: 'smooth',
      });
    },
    destroy: () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', updateProgress);
      window.removeEventListener('resize', onWindowResize);
      if (canvas && renderer) {
        canvas.removeEventListener('webglcontextlost', onContextLost, false);
        canvas.removeEventListener('webglcontextrestored', onContextRestored, false);
      }
      renderer?.dispose();
    },
  };
}
