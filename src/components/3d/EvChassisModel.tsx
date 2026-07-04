import React, { useState } from 'react';
import { Html, Edges } from '@react-three/drei';
import * as THREE from 'three';

// 1. Procedural Helix Curve Class for suspension springs (Fixed TS1294 erasable syntax)
class HelixCurve extends THREE.Curve<THREE.Vector3> {
  radius: number;
  height: number;
  turns: number;

  constructor(radius: number = 0.024, height: number = 0.12, turns: number = 5) {
    super();
    this.radius = radius;
    this.height = height;
    this.turns = turns;
  }

  getPoint(t: number, optionalTarget = new THREE.Vector3()) {
    const angle = t * Math.PI * 2 * this.turns;
    const x = this.radius * Math.cos(angle);
    const y = t * this.height - this.height / 2;
    const z = this.radius * Math.sin(angle);
    return optionalTarget.set(x, y, z);
  }
}

export interface EvChassisModelProps {
  activeStation?: number;
  hasFailed?: boolean;
  failStation?: number;
  gate1Status?: string;
  gate2Status?: string;
  gate3Status?: string;
  materialType?: string;
  onJointClick?: (id: string, name: string, status: 'nominal' | 'anomaly', event: any) => void;
  clamping?: number;
  frequency?: number;
  clearance?: number;
  coolingRate?: number;
  isInteractive?: boolean;
}

export const EvChassisModel: React.FC<EvChassisModelProps> = ({
  activeStation = 0,
  hasFailed = false,
  failStation = 0,
  gate1Status = 'nominal',
  gate2Status = 'nominal',
  gate3Status = 'nominal',
  materialType = 'steel',
  onJointClick,
  clamping = 15.0,
  frequency = 420,
  clearance = 12.0,
  coolingRate = 18.0,
  isInteractive = true
}) => {
  const isStampingFail = gate1Status === 'microcrack_detected' && materialType !== 'mmc';
  const isWeldingFail = gate2Status === 'cold_weld_detected';
  const isMarriageFail = gate3Status === 'uneven_load_detected';

  const [hoveredNode, setHoveredNode] = useState<string | null>(null);

  // Silence TS6133 unused warnings
  void activeStation;
  void hasFailed;
  void failStation;

  // Anomaly reactivity colors
  const sillColor = isStampingFail ? '#FF2A6D' : '#C87D55';
  const subframeColor = isWeldingFail ? '#FF2A6D' : '#C87D55';
  const boltsColor = isMarriageFail ? '#FF2A6D' : '#CFD8DC';

  // Instantiate the spiral curve path
  const helixPath = React.useMemo(() => new HelixCurve(0.025, 0.12, 5), []);

  // STEP 1: MATHEMATICAL AERODYNAMIC SPLINE CONSTRUCTION (THREE.Shape)
  const fastbackShape = React.useMemo(() => {
    const shape = new THREE.Shape();
    // Contour points matching Porsche Mission E / Lucid Air fastback silhouette
    shape.moveTo(-2.3, 0.35);
    shape.lineTo(-1.3, 0.52);
    shape.quadraticCurveTo(-0.65, 1.25, -0.15, 1.35);
    shape.lineTo(0.75, 1.35);
    shape.quadraticCurveTo(1.65, 0.85, 2.2, 0.45);
    // Lower seam return and close
    shape.lineTo(2.2, 0.35);
    shape.lineTo(-2.3, 0.35);
    return shape;
  }, []);

  // STEP 2: HIGH-PRECISION BEVELED EXTRUSION (ExtrudeGeometry)
  const extrudeSettings = React.useMemo(() => ({
    depth: 1.85, 
    bevelEnabled: true, 
    bevelSegments: 8, 
    steps: 2, 
    bevelSize: 0.08, 
    bevelThickness: 0.08 
  }), []);

  return (
    <group>
      {/* 1. ANODIZED COPPER STRUCTURAL FRAME & SUBFRAMES */}
      <group>
        {/* Perimeter Side Sill - Left flank */}
        <mesh position={[0, -0.05, 0.42]}>
          <boxGeometry args={[1.5, 0.05, 0.05]} />
          <meshStandardMaterial color={sillColor} metalness={0.88} roughness={0.22} />
          <Edges threshold={15} color={isStampingFail ? '#FF2A6D' : '#C87D55'} />
        </mesh>
        
        {/* Perimeter Side Sill - Right flank */}
        <mesh position={[0, -0.05, -0.42]}>
          <boxGeometry args={[1.5, 0.05, 0.05]} />
          <meshStandardMaterial color={sillColor} metalness={0.88} roughness={0.22} />
          <Edges threshold={15} color={isStampingFail ? '#FF2A6D' : '#C87D55'} />
        </mesh>

        {/* Front Subframe Cradle Casting */}
        <group position={[0.7, -0.05, 0]}>
          {/* Main transverse sleeve */}
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.06, 0.06, 0.22, 12]} />
            <meshStandardMaterial color={subframeColor} metalness={0.88} roughness={0.22} />
            <Edges threshold={15} color={isWeldingFail ? '#FF2A6D' : '#C87D55'} />
          </mesh>
          {/* Linked tubular castings */}
          <mesh position={[-0.08, 0, 0.15]} rotation={[0.4, 0, 0]}>
            <cylinderGeometry args={[0.015, 0.015, 0.3, 8]} />
            <meshStandardMaterial color={subframeColor} metalness={0.88} roughness={0.22} />
          </mesh>
          <mesh position={[-0.08, 0, -0.15]} rotation={[-0.4, 0, 0]}>
            <cylinderGeometry args={[0.015, 0.015, 0.3, 8]} />
            <meshStandardMaterial color={subframeColor} metalness={0.88} roughness={0.22} />
          </mesh>
        </group>

        {/* Rear Subframe Cradle Casting */}
        <group position={[-0.7, -0.05, 0]}>
          {/* Main transverse sleeve */}
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.07, 0.07, 0.24, 12]} />
            <meshStandardMaterial color={subframeColor} metalness={0.88} roughness={0.22} />
            <Edges threshold={15} color={isWeldingFail ? '#FF2A6D' : '#C87D55'} />
          </mesh>
          {/* Linked tubular castings */}
          <mesh position={[0.08, 0, 0.16]} rotation={[0.4, 0, 0]}>
            <cylinderGeometry args={[0.015, 0.015, 0.3, 8]} />
            <meshStandardMaterial color={subframeColor} metalness={0.88} roughness={0.22} />
          </mesh>
          <mesh position={[0.08, 0, -0.16]} rotation={[-0.4, 0, 0]}>
            <cylinderGeometry args={[0.015, 0.015, 0.3, 8]} />
            <meshStandardMaterial color={subframeColor} metalness={0.88} roughness={0.22} />
          </mesh>
        </group>
      </group>

      {/* 2. GRAPHITE BATTERY CORE & REAR INVERTER UNIT */}
      <group>
        {/* Base flat graphite enclosure tray */}
        <mesh position={[0, -0.065, 0]}>
          <boxGeometry args={[1.2, 0.04, 0.76]} />
          <meshStandardMaterial color="#263238" roughness={0.35} metalness={0.65} />
          <Edges threshold={15} color="#00F0FF" />
        </mesh>
        {/* Top cover graphite plate */}
        <mesh position={[0, -0.045, 0]}>
          <boxGeometry args={[1.18, 0.01, 0.74]} />
          <meshStandardMaterial color="#263238" roughness={0.4} metalness={0.6} />
        </mesh>

        {/* 12 battery cell modules (4x3 grid) */}
        {[-0.42, -0.14, 0.14, 0.42].map((x) => 
          [-0.2, 0, 0.2].map((z) => (
            <mesh key={`cell-${x}-${z}`} position={[x, -0.035, z]}>
              <boxGeometry args={[0.18, 0.03, 0.18]} />
              <meshStandardMaterial 
                color="#00E5FF" 
                emissive="#00838F" 
                emissiveIntensity={0.4}
                roughness={0.2}
                metalness={0.6}
              />
            </mesh>
          ))
        )}

        {/* Rear Inverter power electronics box */}
        <mesh position={[-0.7, 0.08, 0]}>
          <boxGeometry args={[0.2, 0.15, 0.28]} />
          <meshStandardMaterial color="#263238" roughness={0.35} metalness={0.65} />
          <Edges threshold={15} color="#00F0FF" />
        </mesh>

        {/* Orange high-voltage spine cabling */}
        <mesh position={[0.42, -0.03, 0.06]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.012, 0.012, 0.4, 8]} />
          <meshStandardMaterial color="#FF6D00" emissive="#FF3D00" emissiveIntensity={0.6} />
        </mesh>
        <mesh position={[-0.42, -0.03, -0.06]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.012, 0.012, 0.4, 8]} />
          <meshStandardMaterial color="#FF6D00" emissive="#FF3D00" emissiveIntensity={0.6} />
        </mesh>
      </group>

      {/* 3. CURVED SMOKED TRANSLUCENT FASTBACK CANOPY (Extruded Geometry - NO BoxGeometry) */}
      <mesh position={[0, -0.15, -0.925]}>
        <extrudeGeometry args={[fastbackShape, extrudeSettings]} />
        <meshPhysicalMaterial 
          transparent={true} 
          opacity={0.22} 
          transmission={0.92} 
          roughness={0.06} 
          metalness={0.1} 
          ior={1.52} 
          clearcoat={1.0}
          color="#1E293B" 
        />
        <Edges threshold={12} color="#00F0FF" />
      </mesh>

      {/* 4. SUSPENSION & TURBINE ALLOY WHEELS */}
      <group>
        {/* Axle drive shafts */}
        <mesh position={[0.9, -0.05, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.018, 0.018, 0.9, 12]} />
          <meshStandardMaterial color="#64748b" metalness={0.9} roughness={0.1} />
        </mesh>
        <mesh position={[-0.9, -0.05, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.018, 0.018, 0.9, 12]} />
          <meshStandardMaterial color="#64748b" metalness={0.9} roughness={0.1} />
        </mesh>

        {/* 4 Helical Coil-Over Springs - 64-segment 3D tube geometries */}
        {[-0.8, 0.8].map((x) => 
          [-0.46, 0.46].map((z) => (
            <group key={`strut-${x}-${z}`} position={[x, 0.02, z]}>
              {/* Damper stem */}
              <mesh position={[0, -0.02, 0]}>
                <cylinderGeometry args={[0.008, 0.008, 0.16, 8]} />
                <meshStandardMaterial color="#B0BEC5" metalness={0.9} roughness={0.1} />
              </mesh>
              {/* Helical spring styled in anodized orange */}
              <mesh position={[0, -0.02, 0]}>
                <tubeGeometry args={[helixPath, 64, 0.005, 8, false]} />
                <meshStandardMaterial color="#FF6D00" metalness={0.6} roughness={0.2} />
              </mesh>
              {/* Lower control arm */}
              <mesh position={[-x * 0.08, -0.1, -z * 0.12]} rotation={[0.4, 0, x > 0 ? 0.3 : -0.3]}>
                <cylinderGeometry args={[0.01, 0.01, 0.2, 8]} />
                <meshStandardMaterial color="#78909C" metalness={0.9} />
              </mesh>
            </group>
          ))
        )}

        {/* 4 Outward-Facing Wheels (Turbine Alloys) */}
        {[-0.9, 0.9].map((x) => 
          [-0.52, 0.52].map((z) => (
            <group key={`wheel-${x}-${z}`} position={[x, -0.05, z]}>
              {/* Toroidal tire (charcoal rubber #111827) */}
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.22, 0.22, 0.12, 24]} />
                <meshStandardMaterial color="#111827" roughness={0.8} />
              </mesh>
              {/* Alloy rim face (Silver multi-spoke turbine rims) */}
              <mesh position={[0, 0, z > 0 ? 0.056 : -0.056]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.15, 0.15, 0.015, 16]} />
                <meshStandardMaterial color="#E0E0E0" metalness={0.95} roughness={0.08} />
              </mesh>
              {/* 12 spoke turbine alloy layout */}
              {Array.from({ length: 12 }).map((_, idx) => (
                <mesh 
                  key={`spoke-${idx}`} 
                  position={[0, 0, z > 0 ? 0.058 : -0.058]} 
                  rotation={[0, 0, (idx * Math.PI * 2) / 12 + (z > 0 ? 0.15 : -0.15)]}
                >
                  <boxGeometry args={[0.012, 0.15, 0.005]} />
                  <meshStandardMaterial color="#E0E0E0" metalness={0.95} roughness={0.08} />
                </mesh>
              ))}
              {/* Central hub cap */}
              <mesh position={[0, 0, z > 0 ? 0.062 : -0.062]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.035, 0.035, 0.008, 12]} />
                <meshStandardMaterial color="#212121" metalness={0.7} />
              </mesh>
            </group>
          ))
        )}
      </group>

      {/* 5. Perimeter Mount Bolts (responsive anomaly color) */}
      {[-0.55, 0, 0.55].map((x, idx) => 
        [-0.39, 0.39].map((z, jdx) => (
          <mesh key={`mount-bolt-${idx}-${jdx}`} position={[x, 0.015, z]}>
            <cylinderGeometry args={[0.02, 0.02, 0.04, 6]} />
            <meshStandardMaterial 
              color={boltsColor} 
              emissive={isMarriageFail ? '#FF2A6D' : '#000000'}
              emissiveIntensity={isMarriageFail ? 2.5 : 0}
              metalness={0.9}
              roughness={0.1}
            />
          </mesh>
        ))
      )}

      {/* 6. HOLOGRAPHIC WIREFRAME ANOMALY OVERLAY (DECISION 4B) */}
      {isStampingFail && (
        <group>
          {/* Ghost wireframe overlay for Left Sill */}
          <mesh position={[0, -0.05, 0.42]}>
            <boxGeometry args={[1.52, 0.07, 0.07]} />
            <meshBasicMaterial wireframe={true} color="#FF2A6D" transparent={true} opacity={0.85} />
          </mesh>
          {/* Ghost wireframe overlay for Right Sill */}
          <mesh position={[0, -0.05, -0.42]}>
            <boxGeometry args={[1.52, 0.07, 0.07]} />
            <meshBasicMaterial wireframe={true} color="#FF2A6D" transparent={true} opacity={0.85} />
          </mesh>
        </group>
      )}

      {isWeldingFail && (
        <group>
          {/* Ghost wireframe overlay for Front Subframe */}
          <group position={[0.7, -0.05, 0]}>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.07, 0.07, 0.24, 12]} />
              <meshBasicMaterial wireframe={true} color="#FF2A6D" transparent={true} opacity={0.85} />
            </mesh>
          </group>
          {/* Ghost wireframe overlay for Rear Subframe */}
          <group position={[-0.7, -0.05, 0]}>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.08, 0.08, 0.26, 12]} />
              <meshBasicMaterial wireframe={true} color="#FF2A6D" transparent={true} opacity={0.85} />
            </mesh>
          </group>
        </group>
      )}

      {isMarriageFail && (
        <group>
          {/* Ghost wireframe overlay for Battery core perimeter */}
          <mesh position={[0, -0.065, 0]}>
            <boxGeometry args={[1.22, 0.06, 0.78]} />
            <meshBasicMaterial wireframe={true} color="#FF2A6D" transparent={true} opacity={0.85} />
          </mesh>
          {/* Ghost wireframe overlays for Bolts */}
          {[-0.55, 0, 0.55].map((x, idx) => 
            [-0.39, 0.39].map((z, jdx) => (
              <mesh key={`bolt-ghost-${idx}-${jdx}`} position={[x, 0.015, z]}>
                <cylinderGeometry args={[0.03, 0.03, 0.06, 6]} />
                <meshBasicMaterial wireframe={true} color="#FF2A6D" transparent={true} opacity={0.85} />
              </mesh>
            ))
          )}
        </group>
      )}

      {/* 7. Precision Clickable Hotspots & Tooltips */}
      {isInteractive && (
        <group>
          {/* Hotspot 1: Front Pillar (ST1) */}
          <group position={[0.55, 0.16, 0.35]}>
            <mesh position={[0, -0.22, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.08, 0.12, 32]} />
              <meshBasicMaterial color={isStampingFail ? '#FF2A6D' : '#00F0FF'} side={THREE.DoubleSide} transparent opacity={0.4} wireframe />
            </mesh>
            <mesh 
              onPointerOver={() => setHoveredNode('stamping')}
              onPointerOut={() => setHoveredNode(null)}
              onClick={(e) => {
                e.stopPropagation();
                if (onJointClick) onJointClick('joint_stamping', 'Front Pillar', isStampingFail ? 'anomaly' : 'nominal', e);
              }}
              scale={[0.06, 0.06, 0.06]}
            >
              <sphereGeometry args={[1, 16, 16]} />
              <meshStandardMaterial 
                color={isStampingFail ? '#FF2A6D' : '#00F0FF'} 
                emissive={isStampingFail ? '#FF2A6D' : '#00F0FF'}
                emissiveIntensity={1.5}
              />
              
              {(hoveredNode === 'stamping') && (
                <Html distanceFactor={4} position={[0, 1.0, 0]}>
                  <div style={{
                    background: 'rgba(8, 11, 17, 0.95)',
                    backdropFilter: 'blur(12px)',
                    border: `1.5px solid ${isStampingFail ? '#FF2A6D' : '#00F0FF'}`,
                    boxShadow: `0 0 10px ${isStampingFail ? '#FF2A6D44' : '#00F0FF44'}`,
                    borderRadius: '6px',
                    padding: '8px 10px',
                    width: '185px',
                    color: '#fff',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '8px',
                    pointerEvents: 'none',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px'
                  }}>
                    <div style={{ fontWeight: 'bold', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '2px', color: isStampingFail ? '#FF2A6D' : '#00F0FF' }}>
                      Front Pillar Node (ST1)
                    </div>
                    <div>MPU6050 Frequency: {frequency.toFixed(0)} Hz</div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '2px' }}>
                      <span>AI SCAN:</span>
                      <span style={{ fontWeight: 'bold', color: isStampingFail ? '#FF2A6D' : '#10b981' }}>
                        {isStampingFail ? 'FISSURE WARNING' : 'NOMINAL'}
                      </span>
                    </div>
                  </div>
                </Html>
              )}
            </mesh>
          </group>

          {/* Hotspot 2: Rear Axle (ST2) */}
          <group position={[-0.7, 0.12, -0.22]}>
            <mesh position={[0, -0.18, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.08, 0.12, 32]} />
              <meshBasicMaterial color={isWeldingFail ? '#FF2A6D' : '#00F0FF'} side={THREE.DoubleSide} transparent opacity={0.4} wireframe />
            </mesh>
            <mesh 
              onPointerOver={() => setHoveredNode('welding')}
              onPointerOut={() => setHoveredNode(null)}
              onClick={(e) => {
                e.stopPropagation();
                if (onJointClick) onJointClick('joint_welding', 'Rear Axle Subframe Weld', isWeldingFail ? 'anomaly' : 'nominal', e);
              }}
              scale={[0.06, 0.06, 0.06]}
            >
              <sphereGeometry args={[1, 16, 16]} />
              <meshStandardMaterial 
                color={isWeldingFail ? '#FF2A6D' : '#00F0FF'} 
                emissive={isWeldingFail ? '#FF2A6D' : '#00F0FF'}
                emissiveIntensity={1.5}
              />
              
              {(hoveredNode === 'welding') && (
                <Html distanceFactor={4} position={[0, 1.0, 0]}>
                  <div style={{
                    background: 'rgba(8, 11, 17, 0.95)',
                    backdropFilter: 'blur(12px)',
                    border: `1.5px solid ${isWeldingFail ? '#FF2A6D' : '#00F0FF'}`,
                    boxShadow: `0 0 10px ${isWeldingFail ? '#FF2A6D44' : '#00F0FF44'}`,
                    borderRadius: '6px',
                    padding: '8px 10px',
                    width: '185px',
                    color: '#fff',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '8px',
                    pointerEvents: 'none',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px'
                  }}>
                    <div style={{ fontWeight: 'bold', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '2px', color: isWeldingFail ? '#FF2A6D' : '#00F0FF' }}>
                      Rear Axle Weld Seam (ST2)
                    </div>
                    <div>Alignment Gap: {clearance.toFixed(1)} mm</div>
                    <div>Cooling Rate: {coolingRate.toFixed(1)} °C/s</div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '2px' }}>
                      <span>AI SCAN:</span>
                      <span style={{ fontWeight: 'bold', color: isWeldingFail ? '#FF2A6D' : '#10b981' }}>
                        {isWeldingFail ? 'COLD WELD VOID' : 'NOMINAL'}
                      </span>
                    </div>
                  </div>
                </Html>
              )}
            </mesh>
          </group>

          {/* Hotspot 3: Battery Core (ST3) */}
          <group position={[0.0, 0.12, 0.0]}>
            <mesh position={[0, -0.18, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.08, 0.12, 32]} />
              <meshBasicMaterial color={isMarriageFail ? '#FF2A6D' : '#00F0FF'} side={THREE.DoubleSide} transparent opacity={0.4} wireframe />
            </mesh>
            <mesh 
              onPointerOver={() => setHoveredNode('marriage')}
              onPointerOut={() => setHoveredNode(null)}
              onClick={(e) => {
                e.stopPropagation();
                if (onJointClick) onJointClick('joint_marriage', 'Battery Core Lock Mount', isMarriageFail ? 'anomaly' : 'nominal', e);
              }}
              scale={[0.06, 0.06, 0.06]}
            >
              <sphereGeometry args={[1, 16, 16]} />
              <meshStandardMaterial 
                color={isMarriageFail ? '#FF2A6D' : '#00F0FF'} 
                emissive={isMarriageFail ? '#FF2A6D' : '#00F0FF'}
                emissiveIntensity={1.5}
              />
              
              {(hoveredNode === 'marriage') && (
                <Html distanceFactor={4} position={[0, 1.0, 0]}>
                  <div style={{
                    background: 'rgba(8, 11, 17, 0.95)',
                    backdropFilter: 'blur(12px)',
                    border: `1.5px solid ${isMarriageFail ? '#FF2A6D' : '#00F0FF'}`,
                    boxShadow: `0 0 10px ${isMarriageFail ? '#FF2A6D44' : '#00F0FF44'}`,
                    borderRadius: '6px',
                    padding: '8px 10px',
                    width: '185px',
                    color: '#fff',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '8px',
                    pointerEvents: 'none',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px'
                  }}>
                    <div style={{ fontWeight: 'bold', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '2px', color: isMarriageFail ? '#FF2A6D' : '#00F0FF' }}>
                      Battery Core Lock Mount (ST3)
                    </div>
                    <div>Clamping Tension: {clamping.toFixed(1)} kN</div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '2px' }}>
                      <span>AI SCAN:</span>
                      <span style={{ fontWeight: 'bold', color: isMarriageFail ? '#FF2A6D' : '#10b981' }}>
                        {isMarriageFail ? 'FASTEN FAIL' : 'NOMINAL'}
                      </span>
                    </div>
                  </div>
                </Html>
              )}
            </mesh>
          </group>
        </group>
      )}
    </group>
  );
};
