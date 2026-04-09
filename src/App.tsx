/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { motion, AnimatePresence } from 'motion/react';
import { Play, Pause, Upload, Music, Settings2, Sparkles, Zap, Ghost } from 'lucide-react';

// --- Types & Constants ---

type Vibe = 'Synthwave' | 'Minimalist' | 'Electric';

interface VibeConfig {
  primary: string;
  secondary: string;
  background: string;
  particleCount: number;
  bloom: boolean;
  wireframe: boolean;
}

const VIBES: Record<Vibe, VibeConfig> = {
  Synthwave: {
    primary: '#ff00ff',
    secondary: '#00ffff',
    background: '#050505',
    particleCount: 1000,
    bloom: true,
    wireframe: false,
  },
  Minimalist: {
    primary: '#ffffff',
    secondary: '#444444',
    background: '#000000',
    particleCount: 200,
    bloom: false,
    wireframe: true,
  },
  Electric: {
    primary: '#ffff00',
    secondary: '#00ff00',
    background: '#0a0a0a',
    particleCount: 2000,
    bloom: true,
    wireframe: false,
  },
};

// --- Components ---

export default function App() {
  const [vibe, setVibe] = useState<Vibe>('Synthwave');
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioData, setAudioData] = useState<Uint8Array | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const audioBufferRef = useRef<AudioBuffer | null>(null);
  const startTimeRef = useRef<number>(0);
  const offsetRef = useRef<number>(0);

  // Three.js Refs
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const dnaGroupRef = useRef<THREE.Group | null>(null);
  const particlesRef = useRef<THREE.Points | null>(null);

  const [isDecoding, setIsDecoding] = useState(false);

  // --- Audio Logic ---

  const initAudio = useCallback(async (file: File) => {
    if (audioContextRef.current) {
      audioContextRef.current.close();
    }

    setIsDecoding(true);
    try {
      const context = new (window.AudioContext || (window as any).webkitAudioContext)();
      const analyser = context.createAnalyser();
      analyser.fftSize = 256;
      
      const arrayBuffer = await file.arrayBuffer();
      const audioBuffer = await context.decodeAudioData(arrayBuffer);

      audioContextRef.current = context;
      analyserRef.current = analyser;
      audioBufferRef.current = audioBuffer;
      offsetRef.current = 0;
      
      setAudioFile(file);
      setIsPlaying(true);
      playAudio(0);
    } catch (err) {
      console.error("Failed to decode audio:", err);
    } finally {
      setIsDecoding(false);
    }
  }, []);

  const playAudio = (offset: number) => {
    if (!audioContextRef.current || !audioBufferRef.current || !analyserRef.current) return;

    if (sourceRef.current) {
      sourceRef.current.stop();
    }

    const source = audioContextRef.current.createBufferSource();
    source.buffer = audioBufferRef.current;
    source.connect(analyserRef.current);
    analyserRef.current.connect(audioContextRef.current.destination);
    
    source.start(0, offset);
    sourceRef.current = source;
    startTimeRef.current = audioContextRef.current.currentTime;
    offsetRef.current = offset;

    source.onended = () => {
      const currentTime = audioContextRef.current?.currentTime ?? 0;
      const duration = audioBufferRef.current?.duration ?? 0;
      if (currentTime - startTimeRef.current >= duration - offset) {
        setIsPlaying(false);
      }
    };
  };

  const togglePlayback = () => {
    if (!audioContextRef.current) return;

    if (isPlaying) {
      sourceRef.current?.stop();
      offsetRef.current += audioContextRef.current.currentTime - startTimeRef.current;
      setIsPlaying(false);
    } else {
      playAudio(offsetRef.current % audioBufferRef.current!.duration);
      setIsPlaying(true);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('audio/')) {
      initAudio(file);
    }
  };

  // --- Three.js Logic ---

  useEffect(() => {
    if (!canvasRef.current) return;

    // Scene Setup
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(VIBES[vibe].background);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.z = 15;
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ canvas: canvasRef.current, antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    rendererRef.current = renderer;

    // DNA Spiral
    const dnaGroup = new THREE.Group();
    const sphereGeom = new THREE.SphereGeometry(0.2, 16, 16);
    const lineGeom = new THREE.CylinderGeometry(0.05, 0.05, 4, 8);

    const numPairs = 40;
    const helixRadius = 3;
    const helixHeight = 20;

    for (let i = 0; i < numPairs; i++) {
      const angle = (i / numPairs) * Math.PI * 4;
      const y = (i / numPairs) * helixHeight - helixHeight / 2;

      // Helix 1
      const x1 = Math.cos(angle) * helixRadius;
      const z1 = Math.sin(angle) * helixRadius;
      const sphere1 = new THREE.Mesh(sphereGeom, new THREE.MeshPhongMaterial({ 
        color: VIBES[vibe].primary,
        wireframe: VIBES[vibe].wireframe 
      }));
      sphere1.position.set(x1, y, z1);
      dnaGroup.add(sphere1);

      // Helix 2
      const x2 = Math.cos(angle + Math.PI) * helixRadius;
      const z2 = Math.sin(angle + Math.PI) * helixRadius;
      const sphere2 = new THREE.Mesh(sphereGeom, new THREE.MeshPhongMaterial({ 
        color: VIBES[vibe].secondary,
        wireframe: VIBES[vibe].wireframe 
      }));
      sphere2.position.set(x2, y, z2);
      dnaGroup.add(sphere2);

      // Connector
      const connector = new THREE.Mesh(lineGeom, new THREE.MeshPhongMaterial({ 
        color: 0x444444, 
        transparent: true, 
        opacity: 0.5,
        wireframe: VIBES[vibe].wireframe 
      }));
      connector.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
      connector.rotation.z = Math.PI / 2;
      connector.rotation.y = -angle;
      dnaGroup.add(connector);
    }

    scene.add(dnaGroup);
    dnaGroupRef.current = dnaGroup;

    // Particles
    const particlesCount = VIBES[vibe].particleCount;
    const posArray = new Float32Array(particlesCount * 3);
    for (let i = 0; i < particlesCount * 3; i++) {
      posArray[i] = (Math.random() - 0.5) * 50;
    }
    const particlesGeom = new THREE.BufferGeometry();
    particlesGeom.setAttribute('position', new THREE.BufferAttribute(posArray, 3));
    const particlesMat = new THREE.PointsMaterial({
      size: 0.05,
      color: VIBES[vibe].primary,
      transparent: true,
      opacity: 0.6,
    });
    const particles = new THREE.Points(particlesGeom, particlesMat);
    scene.add(particles);
    particlesRef.current = particles;

    // Lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
    scene.add(ambientLight);
    const pointLight = new THREE.PointLight(0xffffff, 1);
    pointLight.position.set(5, 5, 5);
    scene.add(pointLight);

    // Animation
    const animate = () => {
      requestAnimationFrame(animate);

      let avgFreq = 0;
      if (analyserRef.current) {
        const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
        analyserRef.current.getByteFrequencyData(dataArray);
        setAudioData(dataArray);
        
        avgFreq = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
      }

      const scale = 1 + avgFreq / 128;
      if (dnaGroupRef.current) {
        dnaGroupRef.current.rotation.y += 0.005 + (avgFreq / 1000);
        dnaGroupRef.current.scale.set(scale, scale, scale);
        
        // Dynamic coloring
        dnaGroupRef.current.children.forEach((child, idx) => {
          if (child instanceof THREE.Mesh) {
            const mat = child.material as THREE.MeshPhongMaterial;
            if (idx % 3 === 0) mat.color.set(VIBES[vibe].primary).lerp(new THREE.Color(0xffffff), avgFreq / 255);
            if (idx % 3 === 1) mat.color.set(VIBES[vibe].secondary).lerp(new THREE.Color(0xffffff), avgFreq / 255);
          }
        });
      }

      if (particlesRef.current) {
        particlesRef.current.rotation.y += 0.001;
        particlesRef.current.position.y = Math.sin(Date.now() * 0.001) * 2;
      }

      renderer.render(scene, camera);
    };

    animate();

    const handleResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };

    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      renderer.dispose();
    };
  }, [vibe]);

  return (
    <div 
      className="relative w-full h-full select-none"
      onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
    >
      <canvas ref={canvasRef} className="absolute inset-0 z-0" />

      {/* Overlay UI */}
      <div className="absolute inset-0 z-10 flex flex-col pointer-events-none">
        
        {/* Header */}
        <header className="p-8 flex justify-between items-start">
          <div className="pointer-events-auto">
            <h1 className="text-4xl font-bold tracking-tighter bg-clip-text text-transparent bg-gradient-to-r from-white to-gray-500">
              G-TECH
            </h1>
            <p className="text-xs font-mono text-gray-500 uppercase tracking-widest mt-1">
              3D Audio Reactive Helix
            </p>
          </div>

          <div className="flex gap-4 pointer-events-auto">
            {(['Synthwave', 'Minimalist', 'Electric'] as Vibe[]).map((v) => (
              <button
                key={v}
                onClick={() => setVibe(v)}
                className={`px-4 py-2 rounded-full text-xs font-bold transition-all duration-300 border ${
                  vibe === v 
                    ? 'bg-white text-black border-white shadow-[0_0_20px_rgba(255,255,255,0.3)]' 
                    : 'bg-black/50 text-white border-white/20 hover:border-white/50'
                }`}
              >
                {v.toUpperCase()}
              </button>
            ))}
          </div>
        </header>

        {/* Center Prompt */}
        <AnimatePresence>
          {!audioFile && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.1 }}
              className="flex-1 flex items-center justify-center"
            >
              <div className={`p-12 rounded-3xl border-2 border-dashed transition-all duration-500 flex flex-col items-center gap-6 ${
                isDragging ? 'border-white bg-white/10 scale-105' : 'border-white/20 bg-black/40'
              }`}>
                {isDecoding ? (
                  <div className="flex flex-col items-center gap-4">
                    <div className="w-16 h-16 border-4 border-white/20 border-t-white rounded-full animate-spin" />
                    <p className="text-xl font-bold">Decoding your sound...</p>
                  </div>
                ) : (
                  <>
                    <div className="w-20 h-20 rounded-full bg-white/10 flex items-center justify-center">
                      <Upload className="w-10 h-10 text-white" />
                    </div>
                    <div className="text-center">
                      <h2 className="text-2xl font-bold">Drop your sound</h2>
                      <p className="text-gray-400 mt-2">MP3, WAV, or OGG files supported</p>
                    </div>
                    <label className="pointer-events-auto cursor-pointer px-8 py-3 bg-white text-black rounded-full font-bold hover:scale-105 transition-transform active:scale-95">
                      Browse Files
                      <input 
                        type="file" 
                        className="hidden" 
                        accept="audio/*" 
                        onChange={(e) => e.target.files?.[0] && initAudio(e.target.files[0])} 
                      />
                    </label>
                  </>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Footer Controls */}
        {audioFile && (
          <footer className="p-8 mt-auto flex justify-between items-end">
            <div className="pointer-events-auto flex items-center gap-6 bg-black/60 backdrop-blur-xl p-4 rounded-2xl border border-white/10">
              <button 
                onClick={togglePlayback}
                className="w-12 h-12 rounded-full bg-white text-black flex items-center justify-center hover:scale-110 transition-transform active:scale-90"
              >
                {isPlaying ? <Pause fill="currentColor" /> : <Play fill="currentColor" className="ml-1" />}
              </button>
              
              <div>
                <p className="text-sm font-bold truncate max-w-[200px]">{audioFile.name}</p>
                <div className="flex gap-1 mt-2 h-4 items-end">
                  {audioData && Array.from(audioData).slice(0, 32).map((val, i) => (
                    <div 
                      key={i} 
                      className="w-1 bg-white/40 rounded-full" 
                      style={{ height: `${(Number(val) / 255) * 100}%`, backgroundColor: i % 2 === 0 ? VIBES[vibe].primary : VIBES[vibe].secondary }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="pointer-events-auto flex gap-4">
              <div className="p-4 bg-black/60 backdrop-blur-xl rounded-2xl border border-white/10 flex items-center gap-4">
                <div className="flex flex-col items-end">
                  <span className="text-[10px] text-gray-500 uppercase font-bold">Current Vibe</span>
                  <span className="text-sm font-bold">{vibe}</span>
                </div>
                <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ backgroundColor: VIBES[vibe].primary + '20' }}>
                  {vibe === 'Synthwave' && <Sparkles className="text-pink-500" />}
                  {vibe === 'Minimalist' && <Ghost className="text-white" />}
                  {vibe === 'Electric' && <Zap className="text-yellow-400" />}
                </div>
              </div>
            </div>
          </footer>
        )}
      </div>

      {/* Visual Effects */}
      <div className="absolute inset-0 pointer-events-none z-20">
        <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-black opacity-40" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_0%,black_100%)] opacity-60" />
      </div>
    </div>
  );
}
