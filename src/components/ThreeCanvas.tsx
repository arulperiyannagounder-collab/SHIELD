import React, { useRef, useState, useEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Grid, Environment } from '@react-three/drei';
import * as THREE from 'three';
import { CarModel } from './CarModel';
import { 
  Maximize2, 
  Compass, 
  Move, 
  RotateCw, 
  Maximize,
  Focus,
  RotateCcw
} from 'lucide-react';
import type { VehicleComponent, Sensor, VehicleStructure } from '../App';

interface ThreeCanvasProps {
  driveProfile?: 'static' | 'braking' | 'acceleration' | 'slalom' | 'pothole' | 'side_impact';
  activeTab: 'stamping' | 'welding' | 'marriage' | 'twin' | 'mmc';
  vehicleStructure: VehicleStructure;
  placedSensors: Sensor[];
  setPlacedSensors: React.Dispatch<React.SetStateAction<Sensor[]>>;
  components: VehicleComponent[];
  setComponents: React.Dispatch<React.SetStateAction<VehicleComponent[]>>;
  activePlacingSensor: string | null;
  setActivePlacingSensor: (type: string | null) => void;
  activePlacingComponent: string | null;
  setActivePlacingComponent: (type: string | null) => void;
  selectedComponentId: string | null;
  setSelectedComponentId: (id: string | null) => void;
  selectedSensorId: string | null;
  setSelectedSensorId: (id: string | null) => void;
  focusTargetId: string | null;
  setFocusTargetId: (id: string | null) => void;
  addConsoleLog: (text: string, type?: 'info' | 'warning' | 'system') => void;
  simulating: boolean;
  timelineVal: number;
  viewMode: 'realistic' | 'structural' | 'exploded';
  setViewMode: (mode: 'realistic' | 'structural' | 'exploded') => void;
  transformMode: 'translate' | 'rotate' | 'scale';
  setTransformMode: (mode: 'translate' | 'rotate' | 'scale') => void;
  viewTheme: 'engineering' | 'realistic' | 'study';
  colorMode: 'dark' | 'light';

  // Custom states
  stampingStrike: boolean;
  weldInspect: boolean;
  ultrasonicPulse: boolean;
  boltTensions: number[];
  selectedBolt: number | null;
  setSelectedBolt: (index: number | null) => void;
  materialType: 'steel' | 'aluminum' | 'mmc';
  mmcConcentration: number;
  sillThickness: number;
  gate1Status: 'nominal' | 'microcrack_detected';
  gate2Status: 'nominal' | 'cold_weld_detected';
  gate3Status: 'nominal' | 'uneven_load_detected';
}

// Function to compute component centers
export const getComponentCenter = (component: VehicleComponent): [number, number, number] => {
  return component.position;
};

// Interpolates Camera focus & Presets
const CameraController = ({ 
  focusTargetId, 
  setFocusTargetId, 
  components,
  presetView,
  setPresetView
}: { 
  focusTargetId: string | null; 
  setFocusTargetId: (id: string | null) => void;
  components: VehicleComponent[];
  presetView: string | null;
  setPresetView: (view: string | null) => void;
}) => {
  const controlsRef = useRef<any>(null);
  
  const targetLookAt = useRef(new THREE.Vector3(0, 0.4, 0));
  const targetCamPos = useRef(new THREE.Vector3(4.5, 2.5, 4.5));
  const [transitioning, setTransitioning] = useState(false);

  // Triggered on component focus click
  useEffect(() => {
    if (focusTargetId) {
      const component = components.find(c => c.id === focusTargetId);
      if (component) {
        const center = getComponentCenter(component);
        targetLookAt.current.set(center[0], center[1], center[2]);
        // Offset camera position relative to component center
        targetCamPos.current.set(center[0] + 1.8, center[1] + 1.0, center[2] + 2.0);
        setTransitioning(true);
      }
      setFocusTargetId(null);
    }
  }, [focusTargetId, components, setFocusTargetId]);

  // Triggered on Preset View click
  useEffect(() => {
    if (presetView) {
      if (presetView === 'iso') {
        targetLookAt.current.set(0, 0.4, 0);
        targetCamPos.current.set(4.5, 2.5, 4.5);
      } else if (presetView === 'front') {
        targetLookAt.current.set(0, 0.4, 0);
        targetCamPos.current.set(6.0, 0.4, 0.001); // offset slightly Z to prevent camera gymbal lock
      } else if (presetView === 'rear') {
        targetLookAt.current.set(0, 0.4, 0);
        targetCamPos.current.set(-6.0, 0.4, 0);
      } else if (presetView === 'side') {
        targetLookAt.current.set(0, 0.4, 0);
        targetCamPos.current.set(0, 0.4, 6.0);
      } else if (presetView === 'top') {
        targetLookAt.current.set(0, 0.2, 0);
        targetCamPos.current.set(0.001, 7.0, 0);
      } else if (presetView === 'bottom') {
        targetLookAt.current.set(0, 0.2, 0);
        targetCamPos.current.set(0.001, -5.0, 0);
      }
      setTransitioning(true);
      setPresetView(null);
    }
  }, [presetView, setPresetView]);

  useFrame((state) => {
    if (transitioning && controlsRef.current) {
      controlsRef.current.target.lerp(targetLookAt.current, 0.08);
      state.camera.position.lerp(targetCamPos.current, 0.08);
      controlsRef.current.update();
      
      const distLook = controlsRef.current.target.distanceTo(targetLookAt.current);
      const distCam = state.camera.position.distanceTo(targetCamPos.current);
      if (distLook < 0.02 && distCam < 0.02) {
        setTransitioning(false);
      }
    }
  });

  return (
    <OrbitControls 
      ref={controlsRef} 
      enableDamping 
      dampingFactor={0.05} 
      minDistance={1.0} 
      maxDistance={15}
      target={[0, 0.4, 0]}
    />
  );
};

export const ThreeCanvas: React.FC<ThreeCanvasProps> = ({
  activeTab,
  driveProfile = 'static',
  vehicleStructure,
  placedSensors,
  setPlacedSensors,
  components,
  setComponents,
  activePlacingSensor,
  setActivePlacingSensor,
  activePlacingComponent,
  setActivePlacingComponent,
  selectedComponentId,
  setSelectedComponentId,
  selectedSensorId,
  setSelectedSensorId,
  focusTargetId,
  setFocusTargetId,
  addConsoleLog,
  simulating,
  timelineVal,
  viewMode,
  transformMode,
  setTransformMode,
  viewTheme,
  colorMode,
  
  // Custom props
  stampingStrike,
  weldInspect,
  ultrasonicPulse,
  boltTensions,
  selectedBolt,
  setSelectedBolt,
  materialType,
  mmcConcentration,
  sillThickness,
  gate1Status,
  gate2Status,
  gate3Status
}) => {
  const [presetView, setPresetView] = useState<string | null>(null);
  
  // Placement coordinates for snapping ghost rendering
  const [ghostPos, setGhostPos] = useState<[number, number, number] | null>(null);
  const [ghostComp, setGhostComp] = useState<string | null>(null);

  // Clear ghost indicators if placement mode is deactivated
  useEffect(() => {
    if (!activePlacingSensor && !activePlacingComponent) {
      setGhostPos(null);
      setGhostComp(null);
    }
  }, [activePlacingSensor, activePlacingComponent]);

  return (
    <div className="canvas-container">
      {/* Raycast Snap Mode Notification Indicator */}
      {(activePlacingSensor || activePlacingComponent) && (
        <div className="ghost-indicator">
          <Maximize2 size={12} />
          <span>
            {activePlacingSensor 
              ? `RAYCAST SENSOR PLACEMENT: Hover over chassis rails to snap sensor ghost node`
              : `CAD ASSEMBLY SNAP: Hover over chassis to place new structural component`
            }
          </span>
        </div>
      )}

      {/* CAD Gizmo mode selector toolbar overlaying WebGL */}
      {selectedComponentId && viewMode !== 'realistic' && (
        <div className="canvas-hud-toolbar" title="CAD Transform Gizmo Mode">
          <button 
            className={`hud-tool-btn ${transformMode === 'translate' ? 'active' : ''}`}
            onClick={() => setTransformMode('translate')}
            title="Translate Gizmo (Move)"
          >
            <Move size={14} />
          </button>
          <button 
            className={`hud-tool-btn ${transformMode === 'rotate' ? 'active' : ''}`}
            onClick={() => setTransformMode('rotate')}
            title="Rotate Gizmo (Turn)"
          >
            <RotateCw size={14} />
          </button>
          <button 
            className={`hud-tool-btn ${transformMode === 'scale' ? 'active' : ''}`}
            onClick={() => setTransformMode('scale')}
            title="Scale Gizmo (Size)"
          >
            <Maximize size={14} />
          </button>
        </div>
      )}

      {/* R3F Canvas */}
      <Canvas 
        shadows 
        camera={{ position: [4.5, 2.5, 4.5], fov: 45 }}
        style={{ background: 'var(--bg-darker)' }}
        gl={{ antialias: true, alpha: false, preserveDrawingBuffer: true }}
      >
        <color attach="background" args={[colorMode === 'light' ? '#f1f5f9' : '#030406']} />

        {/* Advanced Realistic Studio Lighting */}
        <ambientLight intensity={viewTheme === 'realistic' ? 0.8 : 0.4} />
        
        {/* Primary Studio Spot / Highlight Keylight */}
        <directionalLight 
          position={[5, 8, 5]} 
          intensity={viewTheme === 'realistic' ? 2.2 : 1.2} 
          castShadow 
          shadow-mapSize={[2048, 2048]}
          shadow-bias={-0.0001}
          shadow-camera-far={15}
          shadow-camera-left={-4}
          shadow-camera-right={4}
          shadow-camera-top={4}
          shadow-camera-bottom={-4}
        />
        
        {/* Soft fill light */}
        <directionalLight position={[-5, 4, -5]} intensity={0.6} />
        <pointLight position={[0, 4, 0]} intensity={0.5} color="#e0f2fe" />
        
        {/* Dynamic Studio HDR reflections in Realistic vehicle mode */}
        {viewTheme === 'realistic' && <Environment preset="city" />}
        
        {/* Floor grid helper shown only in structural/exploded/engineering modes */}
        {viewTheme !== 'realistic' && (
          <Grid 
            position={[0, 0, 0]}
            args={[20, 20]}
            cellSize={0.5}
            cellThickness={0.5}
            cellColor={colorMode === 'light' ? '#cbd5e1' : '#1e293b'}
            sectionSize={2}
            sectionThickness={1.0}
            sectionColor={colorMode === 'light' ? '#94a3b8' : '#334155'}
            fadeDistance={12}
            fadeStrength={1}
            infiniteGrid
          />
        )}

        {/* Dynamic parametric components & SUV model */}
        <CarModel 
          activeTab={activeTab}
          driveProfile={driveProfile}
          vehicleStructure={vehicleStructure}
          placedSensors={placedSensors}
          setPlacedSensors={setPlacedSensors}
          components={components}
          setComponents={setComponents}
          activePlacingSensor={activePlacingSensor}
          setActivePlacingSensor={setActivePlacingSensor}
          activePlacingComponent={activePlacingComponent}
          setActivePlacingComponent={setActivePlacingComponent}
          selectedComponentId={selectedComponentId}
          setSelectedComponentId={setSelectedComponentId}
          selectedSensorId={selectedSensorId}
          setSelectedSensorId={setSelectedSensorId}
          simulating={simulating}
          timelineVal={timelineVal}
          ghostPos={ghostPos}
          setGhostPos={setGhostPos}
          ghostComp={ghostComp}
          setGhostComp={setGhostComp}
          viewMode={viewMode}
          transformMode={transformMode}
          addConsoleLog={addConsoleLog}
          viewTheme={viewTheme}
          colorMode={colorMode}
          
          // Forward custom states to CarModel
          stampingStrike={stampingStrike}
          weldInspect={weldInspect}
          ultrasonicPulse={ultrasonicPulse}
          boltTensions={boltTensions}
          selectedBolt={selectedBolt}
          setSelectedBolt={setSelectedBolt}
          materialType={materialType}
          mmcConcentration={mmcConcentration}
          sillThickness={sillThickness}
          gate1Status={gate1Status}
          gate2Status={gate2Status}
          gate3Status={gate3Status}
        />

        {/* Camera Lerper and Auto Focus */}
        <CameraController 
          focusTargetId={focusTargetId}
          setFocusTargetId={setFocusTargetId}
          components={components}
          presetView={presetView}
          setPresetView={setPresetView}
        />
      </Canvas>

      {/* Preset CAD camera controls overlay */}
      <div className="view-overlay-tools">
        <button 
          className="overlay-btn" 
          onClick={() => setPresetView('iso')} 
          title="Isometric View (ISO)"
        >
          <Compass size={15} />
        </button>
        <button 
          className="overlay-btn" 
          onClick={() => setPresetView('top')} 
          title="Top Ortho View"
        >
          <span style={{ fontSize: '9px', fontWeight: 'bold' }}>TOP</span>
        </button>
        <button 
          className="overlay-btn" 
          onClick={() => setPresetView('front')} 
          title="Front Profile View"
        >
          <span style={{ fontSize: '9px', fontWeight: 'bold' }}>FRNT</span>
        </button>
        <button 
          className="overlay-btn" 
          onClick={() => setPresetView('rear')} 
          title="Rear Profile View"
        >
          <span style={{ fontSize: '9px', fontWeight: 'bold' }}>REAR</span>
        </button>
        <button 
          className="overlay-btn" 
          onClick={() => setPresetView('side')} 
          title="Side Profile View"
        >
          <span style={{ fontSize: '9px', fontWeight: 'bold' }}>SIDE</span>
        </button>
        <button 
          className="overlay-btn" 
          onClick={() => setPresetView('bottom')} 
          title="Bottom Floor View"
        >
          <span style={{ fontSize: '9px', fontWeight: 'bold' }}>BTTM</span>
        </button>
        <button 
          className="overlay-btn" 
          onClick={() => {
            if (selectedComponentId) {
              setFocusTargetId(selectedComponentId);
            } else {
              addConsoleLog('Select a component in the tree to focus camera.', 'warning');
            }
          }} 
          title="Focus Selected Part"
        >
          <Focus size={15} />
        </button>
        <button 
          className="overlay-btn" 
          onClick={() => setPresetView('iso')} 
          title="Reset Camera Workstation"
        >
          <RotateCcw size={15} />
        </button>
      </div>
    </div>
  );
};
export default ThreeCanvas;
