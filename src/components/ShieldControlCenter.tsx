import React, { useState, useEffect, useRef } from 'react';
import { 
  Play, 
  X,
  Download,
  Award,
  DollarSign,
  Clock,
  CheckCircle
} from 'lucide-react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { ShieldAIService } from '../services/ShieldAIService';
import type { AIAnalysisResult } from '../services/ShieldAIService';
import { EvChassisModel } from './3d/EvChassisModel';

interface ShieldControlCenterProps {
  colorMode: 'dark' | 'light';
  gate1Status: 'nominal' | 'microcrack_detected';
  setGate1Status: (s: 'nominal' | 'microcrack_detected') => void;
  gate2Status: 'nominal' | 'cold_weld_detected';
  setGate2Status: (s: 'nominal' | 'cold_weld_detected') => void;
  gate3Status: 'nominal' | 'uneven_load_detected';
  setGate3Status: (s: 'nominal' | 'uneven_load_detected') => void;
  boltTensions: number[];
  setBoltTensions: React.Dispatch<React.SetStateAction<number[]>>;
  addConsoleLog: (text: string, type?: 'info' | 'warning' | 'system') => void;
  materialType: 'steel' | 'aluminum' | 'mmc';
  setMaterialType?: (m: 'steel' | 'aluminum' | 'mmc') => void;
  mmcConcentration: number;
  senLoadVal: number;
  senVibeVal: number;
  senDistVal: number;
  hardwareConnected: boolean;
  setSenLoadVal?: (v: number) => void;
  setSenVibeVal?: (v: number) => void;
  setSenDistVal?: (v: number) => void;
}

// Rotating wrapper for smooth rotation in 3D scene
const RotatingModel: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const ref = useRef<any>(null);
  useFrame((_, delta) => {
    if (ref.current) {
      ref.current.rotation.y += delta * 0.4;
    }
  });
  return <group ref={ref}>{children}</group>;
};

// 3D Mini Digital Twin Component - Redesigned to render the shared EvChassisModel
const MiniDigitalTwin: React.FC<{ 
  activeStation: number; 
  hasFailed: boolean;
  failStation: number;
  colorMode: 'dark' | 'light';
  gate1Status: string;
  gate2Status: string;
  gate3Status: string;
  materialType: string;
  onJointClick: (id: string, name: string, status: 'nominal' | 'anomaly', event: any) => void;
  clamping: number;
  frequency: number;
  clearance: number;
  coolingRate: number;
}> = ({ 
  activeStation, 
  hasFailed, 
  failStation, 
  colorMode,
  gate1Status, 
  gate2Status, 
  gate3Status, 
  materialType, 
  onJointClick,
  clamping,
  frequency,
  clearance,
  coolingRate
}) => {
  // Silence warnings
  void colorMode;

  return (
    <Canvas camera={{ position: [2.3, 1.6, 2.3], fov: 40 }}>
      {/* 3-point Studio Lighting */}
      <ambientLight intensity={1.8} />
      <directionalLight position={[5, 8, 5]} intensity={2.5} castShadow />
      <directionalLight position={[-5, 4, -5]} intensity={1.5} color="#00F0FF" /> {/* Cyan rim light */}
      <pointLight position={[0, 3, 0]} intensity={0.8} />
      
      <RotatingModel>
        <EvChassisModel 
          activeStation={activeStation}
          hasFailed={hasFailed}
          failStation={failStation}
          gate1Status={gate1Status}
          gate2Status={gate2Status}
          gate3Status={gate3Status}
          materialType={materialType}
          onJointClick={onJointClick}
          clamping={clamping}
          frequency={frequency}
          clearance={clearance}
          coolingRate={coolingRate}
          isInteractive={true}
        />
      </RotatingModel>

      {/* Camera Controls with Damping and Auto-Rotation */}
      <OrbitControls 
        enableDamping={true} 
        dampingFactor={0.05}
        autoRotate={activeStation === 0 && !hasFailed} 
        autoRotateSpeed={0.5} 
      />
    </Canvas>
  );
};

interface FinalReport {
  vin: string;
  inspId: string;
  time: string;
  duration: string;
  gate1: 'PASS' | 'FAIL';
  gate2: 'PASS' | 'FAIL';
  gate3: 'PASS' | 'FAIL';
  score: number;
  status: 'PASS' | 'FAIL';
}

export const ShieldControlCenter: React.FC<ShieldControlCenterProps> = (props) => {
  const {
    colorMode,
    gate1Status,
    setGate1Status,
    gate2Status,
    setGate2Status,
    gate3Status,
    setGate3Status,
    boltTensions,
    setBoltTensions,
    addConsoleLog,
    materialType,
    setMaterialType,
    mmcConcentration,
    senLoadVal,
    senVibeVal,
    senDistVal,
    hardwareConnected,
    setSenLoadVal,
    setSenVibeVal,
    setSenDistVal
  } = props;

  // Silence unused prop warnings
  void colorMode;
  void gate1Status;
  void gate2Status;
  void gate3Status;
  void boltTensions;
  void mmcConcentration;
  void setGate1Status;
  void setGate2Status;
  void setGate3Status;
  void setBoltTensions;
  void setSenLoadVal;
  void setSenVibeVal;
  void setSenDistVal;

  // UI state variables
  const [activeStation, setActiveStation] = useState<number>(0); // 0: Entry, 1: ST1, 2: ST2, 3: ST3, 4: Complete
  const [vehiclePos, setVehiclePos] = useState<number>(5);
  const [stationProgress, setStationProgress] = useState<number>(0);
  const [stationElapsedTime, setStationElapsedTime] = useState<number>(0);
  const [finalReport, setFinalReport] = useState<FinalReport | null>(null);
  const [inspectionState, setInspectionState] = useState<'idle' | 'running' | 'complete'>('idle');
  const [currentVIN, setCurrentVIN] = useState<string>('TATA-EV-2026-X8F4');
  const [currentInspId, setCurrentInspId] = useState<string>('INSP-00000');
  const [currentStationName, setCurrentStationName] = useState<string>('Vehicle Entry Standby');
  const [currentTime, setCurrentTime] = useState<string>('');

  // Dashboard Stats
  const [prodTotal, setProdTotal] = useState<number>(42);
  const [prodPass, setProdPass] = useState<number>(40);
  const [prodFail, setProdFail] = useState<number>(2);

  // Financial Stats
  const [downtimeMinutesSaved, setDowntimeMinutesSaved] = useState<number>(185);
  const [costSavedUSD, setCostSavedUSD] = useState<number>(4720);

  // Chaos Injection state
  const [chaosMode, setChaosMode] = useState<'none' | 'stamping' | 'welding' | 'marriage' | 'nominal'>('none');
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(true);
  const [isLedgerOpen, setIsLedgerOpen] = useState<boolean>(false);

  // AI & Extra Sensor Telemetry
  const [aiResult, setAiResult] = useState<AIAnalysisResult | null>(null);
  const [thermalCooling, setThermalCooling] = useState<number>(18);
  const [hasFailed, setHasFailed] = useState<boolean>(false);
  const [failStation, setFailStation] = useState<number>(0);
  const [failReason, setFailReason] = useState<string>('');
  const [progress, setProgress] = useState<number>(0);
  const [integrityScore, setIntegrityScore] = useState<number>(100);

  // Audio Context Ref
  const audioContextRef = useRef<AudioContext | null>(null);
  const canvasContainerRef = useRef<HTMLDivElement>(null);

  // Floating Hotspot Tooltip state
  const [activeTooltip, setActiveTooltip] = useState<{
    id: string;
    name: string;
    status: 'nominal' | 'anomaly';
    x: number;
    y: number;
  } | null>(null);
  // Silence unused state variables to satisfy TS6133
  useEffect(() => {
    void stationProgress;
    void stationElapsedTime;
    void currentStationName;
    void currentTime;
    void failReason;
    void progress;
  }, [stationProgress, stationElapsedTime, currentStationName, currentTime, failReason, progress]);
  // Time stamp ticker
  useEffect(() => {
    const updateTime = () => {
      const d = new Date();
      setCurrentTime(d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }));
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // Alarm sound trigger
  const playAlarmSound = () => {
    try {
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      const ctx = audioContextRef.current;
      const now = ctx.currentTime;
      
      const osc1 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.type = 'sawtooth';
      osc1.frequency.setValueAtTime(650, now);
      osc1.frequency.linearRampToValueAtTime(320, now + 0.35);
      osc1.frequency.linearRampToValueAtTime(650, now + 0.7);

      gain.gain.setValueAtTime(0.12, now);
      gain.gain.linearRampToValueAtTime(0, now + 0.9);

      osc1.connect(gain);
      gain.connect(ctx.destination);

      osc1.start(now);
      osc1.stop(now + 0.9);
    } catch (e) {
      console.warn("Buzzer failed to play: ", e);
    }
  };

  // Telemetry Mapper and Override handler
  const getActiveTelemetry = () => {
    let clamping = hardwareConnected ? senLoadVal * 5.2 : 24.2;
    let frequency = hardwareConnected ? (senVibeVal > 0.28 ? 320 : 500) : 500;
    let clearance = hardwareConnected ? senDistVal : 12.5;

    if (chaosMode === 'nominal') {
      clamping = 24.2;
      frequency = 500;
      clearance = 12.5;
    } else if (chaosMode === 'stamping') {
      frequency = 420; // Anomaly for steel, MMC alloy damping absorbs this!
    } else if (chaosMode === 'welding') {
      clearance = 7.5; // Welder alignment gap anomaly (<10mm)
    } else if (chaosMode === 'marriage') {
      clamping = 11.8; // Fastener tension drop anomaly (<15 kN)
    }

    return { clamping, frequency, clearance };
  };

  const activeTele = getActiveTelemetry();

  // Active AI evaluation loop on telemetry changes
  useEffect(() => {
    const res = ShieldAIService.evaluateStation(
      activeStation === 0 ? 1 : activeStation, 
      {
        clampingForce: activeTele.clamping,
        frequency: activeTele.frequency,
        clearance: activeTele.clearance,
        coolingRate: thermalCooling
      },
      materialType
    );
    setAiResult(res);
    setIntegrityScore(res.integrityScore);
  }, [activeStation, activeTele.clamping, activeTele.frequency, activeTele.clearance, thermalCooling, materialType]);

  const generateNewVIN = () => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let vin = 'TATA-EV-2026-';
    for (let i = 0; i < 4; i++) {
      vin += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return vin;
  };

  const generateHash = (str: string) => {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = (hash << 5) - hash + str.charCodeAt(i);
      hash |= 0;
    }
    const absHash = Math.abs(hash).toString(16).padStart(8, '0');
    return (absHash + '8a7e4b9d0c1f2e3a5f6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f').slice(0, 64);
  };

  // Start checking simulation
  const handleStartInspection = () => {
    if (inspectionState === 'running') return;

    setInspectionState('running');
    setHasFailed(false);
    setFailStation(0);
    setFailReason('');
    setIntegrityScore(100);
    setProgress(0);
    setActiveStation(0);
    setVehiclePos(5);
    setStationProgress(0);
    setStationElapsedTime(0);
    setFinalReport(null);
    setActiveTooltip(null);
    setCurrentStationName('Vehicle Entry Standby');

    if (!hardwareConnected && chaosMode === 'none') {
      setSenVibeVal?.(0.06);
      setSenLoadVal?.(4.2);
      setSenDistVal?.(12.5);
    }
    
    const newVIN = generateNewVIN();
    const newInsp = `INSP-${Math.floor(Math.random() * 90000 + 10000)}`;
    setCurrentVIN(newVIN);
    setCurrentInspId(newInsp);

    addConsoleLog(`[SHIELD CORE] Inspection session initialized. VIN: ${newVIN}.`, 'system');
  };

  // Dynamic status timeline controller
  useEffect(() => {
    if (inspectionState !== 'running') return;

    const stages = [
      { name: 'Vehicle Entering', startPct: 5, endPct: 30, type: 'move', stationId: 0, durationMs: 1000 },
      { name: 'Station 1: Stamping check (ARS)', startPct: 30, endPct: 30, type: 'scan', stationId: 1, durationMs: 3200 },
      { name: 'Moving to Station 2...', startPct: 30, endPct: 55, type: 'move', stationId: 1, durationMs: 1000 },
      { name: 'Station 2: Flange Welding Verification', startPct: 55, endPct: 55, type: 'scan', stationId: 2, durationMs: 3200 },
      { name: 'Moving to Station 3...', startPct: 55, endPct: 80, type: 'move', stationId: 2, durationMs: 1000 },
      { name: 'Station 3: Battery Marriage clamp verify', startPct: 80, endPct: 80, type: 'scan', stationId: 3, durationMs: 3200 },
      { name: 'Moving to Quality Exit...', startPct: 80, endPct: 95, type: 'move', stationId: 3, durationMs: 1000 },
      { name: 'Quality Evaluation Complete', startPct: 95, endPct: 95, type: 'scan', stationId: 4, durationMs: 800 }
    ];

    let stageIdx = 0;
    let stageElapsed = 0;
    
    // Local tracking variables to prevent stale state closures during sequential runs
    let localGate1: 'PASS' | 'FAIL' = 'PASS';
    let localGate2: 'PASS' | 'FAIL' = 'PASS';
    let localGate3: 'PASS' | 'FAIL' = 'PASS';
    let localHasFailed = false;

    const timer = setInterval(() => {
      stageElapsed += 100;
      const stage = stages[stageIdx];
      const ratio = Math.min(1.0, stageElapsed / stage.durationMs);

      let currentPos = stage.startPct;
      if (stage.type === 'move') {
        currentPos = stage.startPct + (stage.endPct - stage.startPct) * ratio;
        setStationProgress(0);
        setStationElapsedTime(0);
      } else {
        currentPos = stage.startPct;
        setStationProgress(Math.round(ratio * 100));
        setStationElapsedTime(stageElapsed);
      }

      setVehiclePos(currentPos);
      setActiveStation(stage.stationId);
      setCurrentStationName(stage.name);

      const totalElapsedBefore = stages.slice(0, stageIdx).reduce((acc, s) => acc + s.durationMs, 0);
      const totalElapsed = totalElapsedBefore + stageElapsed;
      const totalDuration = stages.reduce((acc, s) => acc + s.durationMs, 0);
      setProgress(Math.round((totalElapsed / totalDuration) * 100));

      // Sensor value simulator ticks
      if (!hardwareConnected && chaosMode === 'none') {
        if (stage.type === 'scan') {
          if (stage.stationId === 1) {
            setSenVibeVal?.(0.04 + Math.random() * 0.02);
          } else if (stage.stationId === 2) {
            setSenLoadVal?.(4.5 + Math.random() * 0.3);
            setThermalCooling(18.0 + Math.random() * 2);
          } else if (stage.stationId === 3) {
            setSenDistVal?.(12.2 + Math.random() * 0.6);
          }
        }
      }

      // Perform AI evaluation at this tick
      const telemetryVal = getActiveTelemetry();
      const evaluation = ShieldAIService.evaluateStation(
        stage.stationId === 0 ? 1 : stage.stationId,
        {
          clampingForce: telemetryVal.clamping,
          frequency: telemetryVal.frequency,
          clearance: telemetryVal.clearance,
          coolingRate: thermalCooling
        },
        materialType
      );

      // Verify bounds and check if station fails
      if (stageElapsed >= stage.durationMs) {
        if (stage.type === 'scan' && stage.stationId > 0 && stage.stationId <= 3) {
          if (evaluation.riskLevel === 'High') {
            localHasFailed = true;
            setHasFailed(true);
            setFailStation(stage.stationId);
            setFailReason(evaluation.anomaliesDetected[0] || 'Quality defect threshold limit exceeded');
            
            if (stage.stationId === 1) {
              setGate1Status('microcrack_detected');
              localGate1 = 'FAIL';
            }
            if (stage.stationId === 2) {
              setGate2Status('cold_weld_detected');
              localGate2 = 'FAIL';
            }
            if (stage.stationId === 3) {
              setGate3Status('uneven_load_detected');
              localGate3 = 'FAIL';
            }

            playAlarmSound();
            addConsoleLog(`[AI ALARM] Station ${stage.stationId} quality check failed: ${evaluation.anomaliesDetected[0]}`, 'warning');
          } else {
            if (stage.stationId === 1) {
              setGate1Status('nominal');
              localGate1 = 'PASS';
            }
            if (stage.stationId === 2) {
              setGate2Status('nominal');
              localGate2 = 'PASS';
            }
            if (stage.stationId === 3) {
              setGate3Status('nominal');
              localGate3 = 'PASS';
              setBoltTensions(Array(12).fill(24.2));
            }
            addConsoleLog(`[AI CORE] Station ${stage.stationId} verification nominal. Clearance OK.`, 'info');
          }
        }

        // Increment to next conveyor node
        stageIdx++;
        stageElapsed = 0;

        if (stageIdx >= stages.length) {
          setInspectionState('complete');
          setProdTotal(t => t + 1);

          if (localHasFailed) {
            setProdFail(f => f + 1);
            setFinalReport({
              vin: currentVIN,
              inspId: currentInspId,
              time: new Date().toLocaleTimeString(),
              duration: `${(totalDuration / 1000).toFixed(1)}s`,
              gate1: localGate1,
              gate2: localGate2,
              gate3: localGate3,
              score: Math.max(30, 100 - (localGate1 === 'FAIL' ? 35 : 0) - (localGate2 === 'FAIL' ? 35 : 0) - (localGate3 === 'FAIL' ? 30 : 0)),
              status: 'FAIL'
            });
            addConsoleLog(`[SHIELD SYSTEM] VIN ${currentVIN} inspection completed with FAILURES. Ledger updated.`, 'warning');
          } else {
            setProdPass(p => p + 1);
            setDowntimeMinutesSaved(d => d + 15);
            setCostSavedUSD(c => c + 350);

            setFinalReport({
              vin: currentVIN,
              inspId: currentInspId,
              time: new Date().toLocaleTimeString(),
              duration: `${(totalDuration / 1000).toFixed(1)}s`,
              gate1: 'PASS',
              gate2: 'PASS',
              gate3: 'PASS',
              score: evaluation.integrityScore,
              status: 'PASS'
            });
            addConsoleLog(`[SHIELD SYSTEM] VIN ${currentVIN} fully certified. Cryptographic ledger block registered.`, 'system');
          }

          clearInterval(timer);
        }
      }
    }, 100);

    return () => clearInterval(timer);
  }, [inspectionState, chaosMode, hardwareConnected, materialType, thermalCooling]);

  const handleAcknowledgeReset = () => {
    setChaosMode('none');
    setHasFailed(false);
    setFailStation(0);
    setFailReason('');
    setGate1Status('nominal');
    setGate2Status('nominal');
    setGate3Status('nominal');
    setIntegrityScore(100);
    setInspectionState('idle');
    setVehiclePos(5);
    setProgress(0);
    setStationProgress(0);
    setFinalReport(null);
    setActiveTooltip(null);
    setSenVibeVal?.(0.06);
    setSenLoadVal?.(4.2);
    setSenDistVal?.(12.5);
    addConsoleLog('[SHIELD COMMAND] Command Center alarms reset. Inspection system back online.', 'system');
  };

  const handleJointClick = (id: string, name: string, status: 'nominal' | 'anomaly', e: any) => {
    const container = canvasContainerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    setActiveTooltip({ id, name, status, x, y });
  };

  const getJointHistory = (id: string) => {
    const actualV = getActiveTelemetry();
    switch (id) {
      case 'joint_stamping':
        return {
          title: 'ARS Acoustic Resonance Trend',
          unit: 'Hz',
          history: [
            { run: 'Run #38', val: 500, label: 'NOMINAL' },
            { run: 'Run #39', val: 512, label: 'NOMINAL' },
            { run: 'Run #40', val: 495, label: 'NOMINAL' },
            { run: 'Run #41', val: 420, label: materialType === 'mmc' ? 'NOMINAL' : 'ANOMALY' },
            { run: 'Run #42 (Active)', val: actualV.frequency, label: actualV.frequency < (materialType === 'mmc' ? 380 : 450) ? 'ANOMALY' : 'NOMINAL' }
          ],
          recommendation: materialType === 'mmc'
            ? 'Nominal: MMC ceramic nanoparticles successfully dampened shockwave fissure.'
            : 'Fissure Warning: Acoustic frequency shifted. Perform ultrasonic weld repair.'
        };
      case 'joint_welding':
        return {
          title: 'Weld Flange Alignment Gap',
          unit: 'mm',
          history: [
            { run: 'Run #38', val: 12.2, label: 'NOMINAL' },
            { run: 'Run #39', val: 12.5, label: 'NOMINAL' },
            { run: 'Run #40', val: 7.2, label: 'VOID ANOMALY' },
            { run: 'Run #41', val: 12.4, label: 'NOMINAL' },
            { run: 'Run #42 (Active)', val: actualV.clearance, label: actualV.clearance < 10 ? 'ANOMALY' : 'NOMINAL' }
          ],
          recommendation: actualV.clearance >= 10
            ? 'Nominal: Flange weld seam thickness holds specification limits.'
            : 'Immediate Line Stop: Void gap detected. Refactor laser weld path.'
        };
      case 'joint_marriage':
        return {
          title: 'Axial Fastener Clamping load',
          unit: 'kN',
          history: [
            { run: 'Run #38', val: 24.2, label: 'NOMINAL' },
            { run: 'Run #39', val: 24.0, label: 'NOMINAL' },
            { run: 'Run #40', val: 11.5, label: 'SLIP FAULT' },
            { run: 'Run #41', val: 24.3, label: 'NOMINAL' },
            { run: 'Run #42 (Active)', val: actualV.clamping, label: actualV.clamping < 15 ? 'ANOMALY' : 'NOMINAL' }
          ],
          recommendation: actualV.clamping >= 15
            ? 'Nominal: Nut-runner torque matches load requirements.'
            : 'Rework Required: Fastener torque below 15 kN threshold. Retighten mount.'
        };
      default:
        return null;
    }
  };

  const getIntegrityColor = (score: number) => {
    if (score >= 85) return 'var(--accent-cyan)';
    if (score >= 60) return '#FFB000';
    return '#FF2A6D';
  };

  const passRate = prodTotal > 0 ? ((prodPass / prodTotal) * 100).toFixed(1) : '100.0';

  return (
    <div style={{
      width: '100%',
      minHeight: 'calc(100vh - 56px)',
      background: '#080B11',
      color: '#cbd5e1',
      fontFamily: 'var(--font-sans)',
      padding: '16px',
      position: 'relative',
      overflowY: 'auto',
      display: 'flex',
      flexDirection: 'column',
      gap: '16px'
    }}>
      
      {/* 4. DYNAMIC COMMAND CENTER ALERT BANNER */}
      <div style={{
        width: '100%',
        padding: '12px 20px',
        background: aiResult?.riskLevel === 'High' 
          ? 'rgba(255, 42, 109, 0.15)' 
          : (aiResult?.riskLevel === 'Medium' ? 'rgba(255, 176, 0, 0.12)' : 'rgba(0, 240, 255, 0.06)'),
        border: `1.5px solid ${
          aiResult?.riskLevel === 'High' 
            ? '#FF2A6D' 
            : (aiResult?.riskLevel === 'Medium' ? '#FFB000' : '#00F0FF')
        }`,
        borderRadius: '8px',
        boxShadow: `0 0 15px ${
          aiResult?.riskLevel === 'High' 
            ? 'rgba(255, 42, 109, 0.15)' 
            : (aiResult?.riskLevel === 'Medium' ? 'rgba(255, 176, 0, 0.1)' : 'rgba(0, 240, 255, 0.05)')
        }`,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        transition: 'all 0.3s ease',
        animation: aiResult?.riskLevel === 'High' ? 'alert-pulse 1.5s infinite alternate' : 'none'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            width: '10px',
            height: '10px',
            borderRadius: '50%',
            background: aiResult?.riskLevel === 'High' 
              ? '#FF2A6D' 
              : (aiResult?.riskLevel === 'Medium' ? '#FFB000' : '#00F0FF'),
            boxShadow: `0 0 10px ${
              aiResult?.riskLevel === 'High' 
                ? '#FF2A6D' 
                : (aiResult?.riskLevel === 'Medium' ? '#FFB000' : '#00F0FF')
            }`
          }} />
          <span style={{ 
            fontSize: '11px', 
            fontWeight: '900', 
            fontFamily: 'var(--font-mono)', 
            letterSpacing: '0.08em',
            color: aiResult?.riskLevel === 'High' 
              ? '#FF2A6D' 
              : (aiResult?.riskLevel === 'Medium' ? '#FFB000' : 'var(--accent-cyan)')
          }}>
            {aiResult?.riskLevel === 'High' 
              ? 'CRITICAL ALERT // IMMEDIATE LINE STOP ORDERED' 
              : (aiResult?.riskLevel === 'Medium' ? 'ANOMALY DETECTED // REWORK ROUTING ENGAGED' : 'SYSTEM NOMINAL // ALL STATIONS SECURE')}
          </span>
        </div>
        
        {/* Reset Action Button */}
        {hasFailed && (
          <button 
            onClick={handleAcknowledgeReset}
            style={{
              padding: '6px 14px',
              background: '#FF2A6D',
              color: '#fff',
              border: 'none',
              borderRadius: '4px',
              fontSize: '10px',
              fontWeight: 'bold',
              fontFamily: 'var(--font-mono)',
              cursor: 'pointer',
              boxShadow: '0 0 10px rgba(255, 42, 109, 0.4)',
              transition: 'transform 0.15s ease'
            }}
            onMouseDown={(e) => e.currentTarget.style.transform = 'scale(0.95)'}
            onMouseUp={(e) => e.currentTarget.style.transform = 'scale(1)'}
          >
            ACKNOWLEDGE & RESET
          </button>
        )}
      </div>

      {/* Main Grid: Dashboard & Side Panels */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: isSidebarOpen ? '1fr 280px' : '1fr',
        gap: '16px',
        flex: 1,
        transition: 'grid-template-columns 0.3s ease'
      }}>
        
        {/* Left Column: Dashboard Elements */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          
          {/* Dashboard Control Row */}
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            background: 'rgba(15, 23, 42, 0.45)',
            backdropFilter: 'blur(12px)',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            padding: '12px 16px',
            borderRadius: '8px'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <button 
                onClick={handleStartInspection}
                disabled={inspectionState === 'running'}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '8px 18px',
                  background: inspectionState === 'running' ? '#475569' : 'linear-gradient(135deg, #00F0FF, #0369a1)',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '4px',
                  fontWeight: '900',
                  fontSize: '11px',
                  fontFamily: 'var(--font-mono)',
                  letterSpacing: '0.04em',
                  cursor: inspectionState === 'running' ? 'not-allowed' : 'pointer',
                  boxShadow: inspectionState === 'running' ? 'none' : '0 0 15px rgba(0, 240, 255, 0.25)',
                  transition: 'opacity 0.2s'
                }}
              >
                <Play size={12} fill="#fff" />
                START SYSTEM INSPECTION
              </button>

              {/* 1. Sleek Segmented Material Switcher Toggle */}
              <div style={{ display: 'flex', background: 'rgba(0,0,0,0.3)', padding: '2px', borderRadius: '4px', border: '1px solid rgba(255,255,255,0.06)' }}>
                <button 
                  onClick={() => setMaterialType?.('steel')}
                  style={{
                    padding: '5px 12px',
                    background: materialType === 'steel' ? 'rgba(0, 240, 255, 0.15)' : 'transparent',
                    border: 'none',
                    color: materialType === 'steel' ? 'var(--accent-cyan)' : '#94a3b8',
                    fontWeight: 'bold',
                    fontSize: '10px',
                    borderRadius: '3px',
                    fontFamily: 'var(--font-mono)',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                >
                  STANDARD STEEL
                </button>
                <button 
                  onClick={() => setMaterialType?.('mmc')}
                  style={{
                    padding: '5px 12px',
                    background: materialType === 'mmc' ? 'rgba(0, 240, 255, 0.15)' : 'transparent',
                    border: 'none',
                    color: materialType === 'mmc' ? 'var(--accent-cyan)' : '#94a3b8',
                    fontWeight: 'bold',
                    fontSize: '10px',
                    borderRadius: '3px',
                    fontFamily: 'var(--font-mono)',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                >
                  AL-SICP MMC
                </button>
              </div>
            </div>

            {/* Panel Toggles */}
            <div style={{ display: 'flex', gap: '8px' }}>
              <button 
                onClick={() => setIsLedgerOpen(true)}
                disabled={hasFailed || inspectionState !== 'complete'}
                style={{
                  padding: '6px 12px',
                  background: 'rgba(16, 185, 129, 0.15)',
                  border: '1.5px solid #10b981',
                  color: '#10b981',
                  borderRadius: '4px',
                  fontSize: '10px',
                  fontWeight: 'bold',
                  fontFamily: 'var(--font-mono)',
                  cursor: hasFailed || inspectionState !== 'complete' ? 'not-allowed' : 'pointer',
                  opacity: hasFailed || inspectionState !== 'complete' ? 0.45 : 1.0,
                  transition: 'all 0.2s'
                }}
              >
                CLEARANCE LEDGER CERTIFICATE
              </button>
              <button 
                onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                style={{
                  padding: '6px 12px',
                  background: 'rgba(255,255,255,0.04)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  color: '#94a3b8',
                  borderRadius: '4px',
                  fontSize: '10px',
                  fontWeight: 'bold',
                  fontFamily: 'var(--font-mono)',
                  cursor: 'pointer'
                }}
              >
                {isSidebarOpen ? 'HIDE CHAOS PANEL' : 'SHOW CHAOS PANEL'}
              </button>
            </div>
          </div>

          {/* SVG Circular HUD Gauges Grid */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            gap: '16px'
          }}>
            
            {/* SVG Circular HUD Gauge 1: Structural Integrity */}
            <div className="shield-card" style={{
              background: 'rgba(15, 23, 42, 0.45)',
              backdropFilter: 'blur(12px)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              padding: '16px',
              borderRadius: '8px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              position: 'relative'
            }}>
              <span style={{ fontSize: '9px', fontWeight: 'bold', color: '#94a3b8', marginBottom: '12px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Structural Integrity
              </span>
              
              <div style={{ position: 'relative', width: '92px', height: '92px' }}>
                <svg width="92" height="92" viewBox="0 0 92 92">
                  <circle cx="46" cy="46" r="40" fill="none" stroke="rgba(255,255,255,0.03)" strokeWidth="6" />
                  <circle 
                    cx="46" 
                    cy="46" 
                    r="40" 
                    fill="none" 
                    stroke={getIntegrityColor(integrityScore)} 
                    strokeWidth="6" 
                    strokeDasharray="251.2"
                    strokeDashoffset={251.2 - (251.2 * integrityScore) / 100}
                    strokeLinecap="round"
                    style={{
                      transition: 'stroke-dashoffset 0.8s cubic-bezier(0.4, 0, 0.2, 1)',
                      transform: 'rotate(-90deg)',
                      transformOrigin: '46px 46px'
                    }}
                  />
                </svg>
                <div style={{
                  position: 'absolute',
                  top: 0, left: 0, right: 0, bottom: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  alignItems: 'center'
                }}>
                  <span style={{ fontSize: '18px', fontWeight: '900', color: '#fff', fontFamily: 'var(--font-mono)' }}>
                    {integrityScore}%
                  </span>
                  <span style={{ fontSize: '7px', color: '#64748b', fontWeight: 'bold', textTransform: 'uppercase' }}>
                    INDEX
                  </span>
                </div>
              </div>
            </div>

            {/* SVG Circular HUD Gauge 2: Clamping Force */}
            <div className="shield-card" style={{
              background: 'rgba(15, 23, 42, 0.45)',
              backdropFilter: 'blur(12px)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              padding: '16px',
              borderRadius: '8px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              position: 'relative'
            }}>
              <span style={{ fontSize: '9px', fontWeight: 'bold', color: '#94a3b8', marginBottom: '12px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Clamping Force
              </span>
              
              <div style={{ position: 'relative', width: '92px', height: '92px' }}>
                <svg width="92" height="92" viewBox="0 0 92 92">
                  <circle cx="46" cy="46" r="40" fill="none" stroke="rgba(255,255,255,0.03)" strokeWidth="6" />
                  <circle 
                    cx="46" 
                    cy="46" 
                    r="40" 
                    fill="none" 
                    stroke={activeTele.clamping >= 15 ? 'var(--accent-cyan)' : '#FF2A6D'} 
                    strokeWidth="6" 
                    strokeDasharray="251.2"
                    strokeDashoffset={251.2 - (251.2 * Math.min(activeTele.clamping, 30)) / 30}
                    strokeLinecap="round"
                    style={{
                      transition: 'stroke-dashoffset 0.8s cubic-bezier(0.4, 0, 0.2, 1)',
                      transform: 'rotate(-90deg)',
                      transformOrigin: '46px 46px'
                    }}
                  />
                </svg>
                <div style={{
                  position: 'absolute',
                  top: 0, left: 0, right: 0, bottom: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  alignItems: 'center'
                }}>
                  <span style={{ fontSize: '18px', fontWeight: '900', color: '#fff', fontFamily: 'var(--font-mono)' }}>
                    {activeTele.clamping.toFixed(1)}
                  </span>
                  <span style={{ fontSize: '7px', color: '#64748b', fontWeight: 'bold' }}>
                    kN (T &gt;= 15)
                  </span>
                </div>
              </div>
            </div>

            {/* SVG Circular HUD Gauge 3: Vibration Frequency */}
            <div className="shield-card" style={{
              background: 'rgba(15, 23, 42, 0.45)',
              backdropFilter: 'blur(12px)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              padding: '16px',
              borderRadius: '8px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              position: 'relative'
            }}>
              <span style={{ fontSize: '9px', fontWeight: 'bold', color: '#94a3b8', marginBottom: '12px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Vibe Frequency
              </span>
              
              <div style={{ position: 'relative', width: '92px', height: '92px' }}>
                <svg width="92" height="92" viewBox="0 0 92 92">
                  <circle cx="46" cy="46" r="40" fill="none" stroke="rgba(255,255,255,0.03)" strokeWidth="6" />
                  <circle 
                    cx="46" 
                    cy="46" 
                    r="40" 
                    fill="none" 
                    stroke={
                      activeTele.frequency >= (materialType === 'mmc' ? 380 : 450) && 
                      activeTele.frequency <= (materialType === 'mmc' ? 620 : 580)
                        ? 'var(--accent-cyan)' 
                        : '#FF2A6D'
                    } 
                    strokeWidth="6" 
                    strokeDasharray="251.2"
                    strokeDashoffset={251.2 - (251.2 * Math.min(activeTele.frequency, 800)) / 800}
                    strokeLinecap="round"
                    style={{
                      transition: 'stroke-dashoffset 0.8s cubic-bezier(0.4, 0, 0.2, 1)',
                      transform: 'rotate(-90deg)',
                      transformOrigin: '46px 46px'
                    }}
                  />
                </svg>
                <div style={{
                  position: 'absolute',
                  top: 0, left: 0, right: 0, bottom: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  alignItems: 'center'
                }}>
                  <span style={{ fontSize: '18px', fontWeight: '900', color: '#fff', fontFamily: 'var(--font-mono)' }}>
                    {activeTele.frequency.toFixed(0)}
                  </span>
                  <span style={{ fontSize: '7px', color: '#64748b', fontWeight: 'bold' }}>
                    Hz (400-600)
                  </span>
                </div>
              </div>
            </div>

            {/* SVG Circular HUD Gauge 4: Clearance Distance */}
            <div className="shield-card" style={{
              background: 'rgba(15, 23, 42, 0.45)',
              backdropFilter: 'blur(12px)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              padding: '16px',
              borderRadius: '8px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              position: 'relative'
            }}>
              <span style={{ fontSize: '9px', fontWeight: 'bold', color: '#94a3b8', marginBottom: '12px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Clearance Gap
              </span>
              
              <div style={{ position: 'relative', width: '92px', height: '92px' }}>
                <svg width="92" height="92" viewBox="0 0 92 92">
                  <circle cx="46" cy="46" r="40" fill="none" stroke="rgba(255,255,255,0.03)" strokeWidth="6" />
                  <circle 
                    cx="46" 
                    cy="46" 
                    r="40" 
                    fill="none" 
                    stroke={activeTele.clearance >= 10 && activeTele.clearance <= 15 ? 'var(--accent-cyan)' : '#FF2A6D'} 
                    strokeWidth="6" 
                    strokeDasharray="251.2"
                    strokeDashoffset={251.2 - (251.2 * Math.min(activeTele.clearance, 30)) / 30}
                    strokeLinecap="round"
                    style={{
                      transition: 'stroke-dashoffset 0.8s cubic-bezier(0.4, 0, 0.2, 1)',
                      transform: 'rotate(-90deg)',
                      transformOrigin: '46px 46px'
                    }}
                  />
                </svg>
                <div style={{
                  position: 'absolute',
                  top: 0, left: 0, right: 0, bottom: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  alignItems: 'center'
                }}>
                  <span style={{ fontSize: '18px', fontWeight: '900', color: '#fff', fontFamily: 'var(--font-mono)' }}>
                    {activeTele.clearance.toFixed(1)}
                  </span>
                  <span style={{ fontSize: '7px', color: '#64748b', fontWeight: 'bold' }}>
                    mm (10-15)
                  </span>
                </div>
              </div>
            </div>

          </div>

          {/* Assembly Line SVG & 3D digital Twin Side-by-Side Row */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: '1.2fr 1fr',
            gap: '16px'
          }}>
            
            {/* SVG Interactive Conveyor Schematic */}
            <div style={{
              background: 'rgba(15, 23, 42, 0.45)',
              backdropFilter: 'blur(12px)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              padding: '16px',
              borderRadius: '8px',
              display: 'flex',
              flexDirection: 'column',
              height: '320px'
            }}>
              <span style={{ fontSize: '10px', fontWeight: 'bold', color: '#94a3b8', letterSpacing: '0.04em', textTransform: 'uppercase', marginBottom: '12px' }}>
                Real-time Conveyor Belt Assembly Flow
              </span>
              
              <div style={{
                flex: 1,
                position: 'relative',
                width: '100%',
                background: 'rgba(0,0,0,0.2)',
                borderRadius: '8px',
                border: '1.5px dashed rgba(255,255,255,0.06)',
                overflow: 'hidden',
                display: 'flex',
                alignItems: 'center'
              }}>
                {/* Track Line */}
                <div style={{
                  position: 'absolute',
                  left: '6%',
                  right: '6%',
                  height: '4px',
                  background: 'rgba(255,255,255,0.06)',
                  borderRadius: '2px',
                  zIndex: 1
                }} />

                {/* Dashed moving visualizer */}
                {inspectionState === 'running' && (
                  <div style={{
                    position: 'absolute',
                    left: '6%',
                    right: '6%',
                    height: '4px',
                    backgroundImage: 'linear-gradient(90deg, var(--accent-cyan-dim) 50%, transparent 50%)',
                    backgroundSize: '16px 100%',
                    animation: 'conveyor-run 0.7s linear infinite',
                    opacity: 0.35,
                    zIndex: 2
                  }} />
                )}

                {/* Stations markers */}
                {[
                  { label: 'Chassis Entry', pct: 6, active: activeStation >= 0 },
                  { label: 'ST1: Stamping', pct: 30, active: activeStation >= 1 },
                  { label: 'ST2: Welding', pct: 55, active: activeStation >= 2 },
                  { label: 'ST3: Marriage', pct: 80, active: activeStation >= 3 },
                  { label: 'Cleared Exit', pct: 94, active: activeStation >= 4 }
                ].map((marker, idx) => (
                  <div key={idx} style={{
                    position: 'absolute',
                    left: `${marker.pct}%`,
                    transform: 'translate(-50%, -50%)',
                    top: '50%',
                    zIndex: 3,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center'
                  }}>
                    <div style={{
                      width: '16px',
                      height: '16px',
                      borderRadius: '50%',
                      background: marker.active 
                        ? (hasFailed && failStation === idx ? '#FF2A6D' : 'var(--accent-cyan)') 
                        : '#334155',
                      border: '2px solid #080B11',
                      boxShadow: marker.active ? `0 0 10px ${hasFailed && failStation === idx ? '#FF2A6D' : 'var(--accent-cyan)'}` : 'none',
                      transition: 'all 0.3s ease'
                    }} />
                    <span style={{
                      fontSize: '8px',
                      color: marker.active ? '#fff' : '#64748b',
                      fontWeight: 'bold',
                      marginTop: '16px',
                      fontFamily: 'var(--font-mono)',
                      whiteSpace: 'nowrap'
                    }}>{marker.label}</span>
                  </div>
                ))}

                {/* Moving vehicle schematic */}
                {(inspectionState === 'running' || (inspectionState === 'complete' && activeStation > 0)) && (
                  <div style={{
                    position: 'absolute',
                    left: `${vehiclePos}%`,
                    top: '50%',
                    transform: 'translate(-50%, -50%)',
                    zIndex: 4,
                    transition: 'left 0.1s linear',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center'
                  }}>
                    {/* Laser sweep scanner lines */}
                    {inspectionState === 'running' && (vehiclePos === 30 || vehiclePos === 55 || vehiclePos === 80) && (
                      <div style={{
                        position: 'absolute',
                        top: '-25px',
                        bottom: '-25px',
                        width: '4px',
                        background: activeStation === 1 ? '#00F0FF' : (activeStation === 2 ? '#FFB000' : '#FF2A6D'),
                        boxShadow: `0 0 10px ${activeStation === 1 ? '#00F0FF' : (activeStation === 2 ? '#FFB000' : '#FF2A6D')}`,
                        animation: 'scan-sweep 1s ease-in-out infinite alternate',
                        zIndex: 5
                      }} />
                    )}

                    {/* SVG EV Chassis */}
                    <svg width="64" height="34" viewBox="0 0 60 35" style={{ filter: hasFailed ? 'drop-shadow(0 0 8px rgba(255, 42, 109, 0.5))' : 'none' }}>
                      <rect x="8" y="1" width="12" height="5" rx="1.5" fill="#334155" />
                      <rect x="40" y="1" width="12" height="5" rx="1.5" fill="#334155" />
                      <rect x="8" y="29" width="12" height="5" rx="1.5" fill="#334155" />
                      <rect x="40" y="29" width="12" height="5" rx="1.5" fill="#334155" />
                      <rect x="4" y="6" width="52" height="23" rx="3" 
                        fill={hasFailed ? 'rgba(255, 42, 109, 0.1)' : 'rgba(0, 240, 255, 0.05)'} 
                        stroke={hasFailed ? '#FF2A6D' : 'var(--accent-cyan)'} 
                        strokeWidth="2" 
                      />
                      <rect x="16" y="9" width="28" height="17" rx="1" 
                        fill={activeStation >= 2 ? (hasFailed && failStation === 2 ? 'rgba(255, 42, 109, 0.3)' : 'rgba(0, 240, 255, 0.25)') : 'rgba(71, 85, 105, 0.15)'} 
                        stroke={activeStation >= 2 ? (hasFailed && failStation === 2 ? '#FF2A6D' : '#00F0FF') : '#334155'}
                        strokeWidth="1" 
                      />
                      <line x1="25" y1="12" x2="25" y2="23" stroke="#cbd5e1" strokeWidth="1.5" />
                      <line x1="33" y1="12" x2="33" y2="23" stroke="#cbd5e1" strokeWidth="1.5" />
                    </svg>
                  </div>
                )}
              </div>
            </div>

            {/* 3D Mini Digital Twin Canvas Container (Safe Tooltip overlay anchor) */}
            <div 
              ref={canvasContainerRef}
              style={{
                background: 'rgba(15, 23, 42, 0.45)',
                backdropFilter: 'blur(12px)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '8px',
                height: '320px',
                position: 'relative',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden'
              }}
            >
              <span style={{ 
                position: 'absolute', 
                top: '12px', 
                left: '16px', 
                fontSize: '10px', 
                fontWeight: 'bold', 
                color: '#94a3b8', 
                letterSpacing: '0.04em', 
                textTransform: 'uppercase',
                zIndex: 10
              }}>
                R3F Spaceframe Digital Twin
              </span>
              
              <div style={{ flex: 1 }}>
                <MiniDigitalTwin 
                  activeStation={activeStation}
                  hasFailed={hasFailed}
                  failStation={failStation}
                  colorMode={colorMode}
                  gate1Status={gate1Status}
                  gate2Status={gate2Status}
                  gate3Status={gate3Status}
                  materialType={materialType}
                  onJointClick={handleJointClick}
                  clamping={senLoadVal}
                  frequency={senVibeVal}
                  clearance={senDistVal}
                  coolingRate={thermalCooling}
                />
              </div>

              {/* 2. Sleek Floating HTML Tooltip overlay over R3F Canvas */}
              {activeTooltip && (
                <div 
                  className="joint-tooltip-card border-glow"
                  style={{
                    position: 'absolute',
                    left: `${Math.min(activeTooltip.x, (canvasContainerRef.current?.clientWidth || 300) - 245)}px`,
                    top: `${Math.min(activeTooltip.y, (canvasContainerRef.current?.clientHeight || 300) - 195)}px`,
                    zIndex: 90,
                    width: '230px',
                    background: 'rgba(8, 11, 17, 0.95)',
                    backdropFilter: 'blur(12px)',
                    border: `1.5px solid ${activeTooltip.status === 'anomaly' ? '#FF2A6D' : '#00F0FF'}`,
                    borderRadius: '6px',
                    padding: '10px',
                    boxShadow: `0 0 15px ${activeTooltip.status === 'anomaly' ? 'rgba(255,42,109,0.2)' : 'rgba(0,240,255,0.1)'}`,
                    pointerEvents: 'auto',
                    fontFamily: 'var(--font-sans)',
                    animation: 'label-entrance 0.2s ease-out'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '3px' }}>
                    <span style={{ fontSize: '9px', fontWeight: 'bold', color: '#fff', letterSpacing: '0.02em' }}>
                      {activeTooltip.name}
                    </span>
                    <button 
                      onClick={() => setActiveTooltip(null)}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: '#64748b',
                        cursor: 'pointer',
                        fontSize: '10px',
                        fontWeight: 'bold'
                      }}
                    >
                      ✕
                    </button>
                  </div>

                  {/* SVG Historical Chart */}
                  {(() => {
                    const data = getJointHistory(activeTooltip.id);
                    if (!data) return null;
                    return (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        <span style={{ fontSize: '7.5px', color: '#94a3b8', fontFamily: 'var(--font-mono)' }}>
                          5-SESSION CALIBRATION HISTORY ({data.title})
                        </span>
                        
                        <div style={{ height: '40px', background: 'rgba(0,0,0,0.25)', borderRadius: '3px', border: '1px solid rgba(255,255,255,0.05)' }}>
                          <svg width="100%" height="100%" viewBox="0 0 200 40">
                            {(() => {
                              const points = data.history.map((h, idx) => {
                                const x = 15 + idx * 42;
                                const maxVal = Math.max(...data.history.map(x => typeof x.val === 'number' ? x.val : 0));
                                const minVal = Math.min(...data.history.map(x => typeof x.val === 'number' ? x.val : 0));
                                const range = maxVal - minVal || 1;
                                const y = 32 - (((h.val as number) - minVal) / range) * 24;
                                return { x, y, run: h.run, val: h.val, label: h.label };
                              });

                              const pathD = points.reduce((acc, p, idx) => {
                                return idx === 0 ? `M ${p.x} ${p.y}` : `${acc} L ${p.x} ${p.y}`;
                              }, '');

                              return (
                                <>
                                  <path d={pathD} fill="none" stroke={activeTooltip.status === 'anomaly' ? '#FF2A6D' : '#00F0FF'} strokeWidth="1.5" />
                                  {points.map((p, idx) => (
                                    <g key={idx}>
                                      <circle 
                                        cx={p.x} 
                                        cy={p.y} 
                                        r="2.5" 
                                        fill={p.label === 'ANOMALY' ? '#FF2A6D' : '#00F0FF'} 
                                      />
                                      <text x={p.x} y={p.y - 5} fill="#fff" fontSize="5.5" textAnchor="middle" fontFamily="monospace">
                                        {(p.val as number).toFixed(0)}
                                      </text>
                                    </g>
                                  ))}
                                </>
                              );
                            })()}
                          </svg>
                        </div>
                        
                        <div style={{
                          background: activeTooltip.status === 'anomaly' ? 'rgba(255, 42, 109, 0.1)' : 'rgba(0, 240, 255, 0.05)',
                          border: `1px solid ${activeTooltip.status === 'anomaly' ? '#FF2A6D' : '#00F0FF'}`,
                          borderRadius: '3px',
                          padding: '4px 6px',
                          fontSize: '8px',
                          color: activeTooltip.status === 'anomaly' ? '#FF2A6D' : 'var(--accent-cyan)',
                          fontWeight: 'bold',
                          lineHeight: '1.2'
                        }}>
                          {data.recommendation}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>

          </div>

          {/* Explainable AI (XAI) Attribution & Real-time Console Logs */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '16px'
          }}>
            
            {/* 7. Explainable AI (XAI) Feature Attribution Widget */}
            <div style={{
              background: 'rgba(15, 23, 42, 0.45)',
              backdropFilter: 'blur(12px)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              padding: '16px',
              borderRadius: '8px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '10px', fontWeight: 'bold', color: '#94a3b8', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                  Explainable AI (XAI) Feature Attribution
                </span>
                <span style={{ fontSize: '8px', fontFamily: 'var(--font-mono)', color: 'var(--accent-cyan)' }}>
                  COVARIANCE COEFFICIENT
                </span>
              </div>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '4px' }}>
                
                {/* Clamping Force Attribution */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '9px', fontFamily: 'var(--font-mono)', marginBottom: '4px' }}>
                    <span>Clamping Force (ST3):</span>
                    <span style={{ color: aiResult?.penalties?.clamping ? '#FF2A6D' : '#94a3b8' }}>
                      -{aiResult?.penalties?.clamping || 0}% Penalty
                    </span>
                  </div>
                  <div style={{ width: '100%', height: '5px', background: 'rgba(255,255,255,0.04)', borderRadius: '2.5px', overflow: 'hidden' }}>
                    <div style={{ 
                      width: `${(aiResult?.penalties?.clamping || 0) * 100 / 35}%`, 
                      height: '100%', 
                      background: '#FF2A6D',
                      transition: 'width 0.6s cubic-bezier(0.4, 0, 0.2, 1)'
                    }} />
                  </div>
                </div>

                {/* Stamping Frequency Attribution */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '9px', fontFamily: 'var(--font-mono)', marginBottom: '4px' }}>
                    <span>Stamping Resonance Freq (ST1):</span>
                    <span style={{ color: aiResult?.penalties?.frequency ? '#FFB000' : '#94a3b8' }}>
                      -{aiResult?.penalties?.frequency || 0}% Penalty
                    </span>
                  </div>
                  <div style={{ width: '100%', height: '5px', background: 'rgba(255,255,255,0.04)', borderRadius: '2.5px', overflow: 'hidden' }}>
                    <div style={{ 
                      width: `${(aiResult?.penalties?.frequency || 0) * 100 / 35}%`, 
                      height: '100%', 
                      background: '#FFB000',
                      transition: 'width 0.6s cubic-bezier(0.4, 0, 0.2, 1)'
                    }} />
                  </div>
                </div>

                {/* Clearance Distance Attribution */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '9px', fontFamily: 'var(--font-mono)', marginBottom: '4px' }}>
                    <span>Clearance Alignment Gap (ST2):</span>
                    <span style={{ color: aiResult?.penalties?.clearance ? '#ef4444' : '#94a3b8' }}>
                      -{aiResult?.penalties?.clearance || 0}% Penalty
                    </span>
                  </div>
                  <div style={{ width: '100%', height: '5px', background: 'rgba(255,255,255,0.04)', borderRadius: '2.5px', overflow: 'hidden' }}>
                    <div style={{ 
                      width: `${(aiResult?.penalties?.clearance || 0) * 100 / 30}%`, 
                      height: '100%', 
                      background: '#ef4444',
                      transition: 'width 0.6s cubic-bezier(0.4, 0, 0.2, 1)'
                    }} />
                  </div>
                </div>

              </div>
            </div>

            {/* Neural Net Inference latency logger console */}
            <div style={{
              background: 'rgba(15, 23, 42, 0.45)',
              backdropFilter: 'blur(12px)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              padding: '16px',
              borderRadius: '8px',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
              maxHeight: '135px',
              overflowY: 'auto'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', fontWeight: 'bold', color: '#94a3b8' }}>
                <span>AI INFERENCE LOGS</span>
                {aiResult && (
                  <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent-cyan)' }}>
                    LATENCY: {aiResult.inferenceTimeMs.toFixed(2)}ms
                  </span>
                )}
              </div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '8px', color: '#94a3b8', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                {aiResult?.anomaliesDetected.length ? (
                  aiResult.anomaliesDetected.map((anom, idx) => (
                    <div key={idx} style={{ color: '#FF2A6D' }}>
                      [ANOMALY] {anom}
                    </div>
                  ))
                ) : (
                  <>
                    <div style={{ color: '#10b981' }}>[SYSTEM] Neural net weights validated. Nominals matching.</div>
                    <div style={{ color: '#64748b' }}>[SYSTEM] Multi-station covariance threshold fits limits.</div>
                  </>
                )}
              </div>
            </div>

          </div>

        </div>

        {/* 5. Collapsible Sidebar Panel (Chaos Engineering & Production stats) */}
        {isSidebarOpen && (
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
            transition: 'all 0.3s ease'
          }}>
            
            {/* CHAOS ENGINEERING CONTROL BOX */}
            <div className="shield-card border-glow" style={{
              background: 'rgba(15, 23, 42, 0.45)',
              backdropFilter: 'blur(12px)',
              border: '1.5px solid rgba(255, 176, 0, 0.25)',
              boxShadow: '0 0 10px rgba(255, 176, 0, 0.05)',
              padding: '16px',
              borderRadius: '8px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px'
            }}>
              <span style={{ fontSize: '10px', fontWeight: 'bold', color: '#FFB000', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                ⚡ CHAOS ENGINEERING DEMO PANEL
              </span>
              <p style={{ fontSize: '8.5px', color: '#94a3b8', lineHeight: '1.3' }}>
                Inject telemetry anomalies on the fly to simulate structural defects and demonstrate Closed-Loop AI intervention.
              </p>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '4px' }}>
                <button 
                  onClick={() => setChaosMode('nominal')}
                  style={{
                    padding: '8px',
                    background: chaosMode === 'nominal' ? 'rgba(0, 240, 255, 0.15)' : 'rgba(255,255,255,0.03)',
                    border: `1px solid ${chaosMode === 'nominal' ? '#00F0FF' : 'rgba(255,255,255,0.08)'}`,
                    borderRadius: '4px',
                    color: chaosMode === 'nominal' ? '#00F0FF' : '#cbd5e1',
                    fontSize: '9.5px',
                    fontWeight: 'bold',
                    fontFamily: 'var(--font-mono)',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                >
                  SIMULATE NOMINAL RUN
                </button>
                <button 
                  onClick={() => setChaosMode('stamping')}
                  style={{
                    padding: '8px',
                    background: chaosMode === 'stamping' ? 'rgba(255, 42, 109, 0.15)' : 'rgba(255,255,255,0.03)',
                    border: `1px solid ${chaosMode === 'stamping' ? '#FF2A6D' : 'rgba(255,255,255,0.08)'}`,
                    borderRadius: '4px',
                    color: chaosMode === 'stamping' ? '#FF2A6D' : '#cbd5e1',
                    fontSize: '9.5px',
                    fontWeight: 'bold',
                    fontFamily: 'var(--font-mono)',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                >
                  ST1: MICRO-FISSURE (VIBE)
                </button>
                <button 
                  onClick={() => setChaosMode('welding')}
                  style={{
                    padding: '8px',
                    background: chaosMode === 'welding' ? 'rgba(255, 42, 109, 0.15)' : 'rgba(255,255,255,0.03)',
                    border: `1px solid ${chaosMode === 'welding' ? '#FF2A6D' : 'rgba(255,255,255,0.08)'}`,
                    borderRadius: '4px',
                    color: chaosMode === 'welding' ? '#FF2A6D' : '#cbd5e1',
                    fontSize: '9.5px',
                    fontWeight: 'bold',
                    fontFamily: 'var(--font-mono)',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                >
                  ST2: COLD-WELD VOID (GAP)
                </button>
                <button 
                  onClick={() => setChaosMode('marriage')}
                  style={{
                    padding: '8px',
                    background: chaosMode === 'marriage' ? 'rgba(255, 42, 109, 0.15)' : 'rgba(255,255,255,0.03)',
                    border: `1px solid ${chaosMode === 'marriage' ? '#FF2A6D' : 'rgba(255,255,255,0.08)'}`,
                    borderRadius: '4px',
                    color: chaosMode === 'marriage' ? '#FF2A6D' : '#cbd5e1',
                    fontSize: '9.5px',
                    fontWeight: 'bold',
                    fontFamily: 'var(--font-mono)',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                >
                  ST3: LOOSE MARRIAGE CLAMP
                </button>
              </div>
            </div>

            {/* 8. INDUSTRY 4.0 FINANCIAL IMPACT CARD */}
            <div style={{
              background: 'rgba(15, 23, 42, 0.45)',
              backdropFilter: 'blur(12px)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              padding: '16px',
              borderRadius: '8px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px'
            }}>
              <span style={{ fontSize: '10px', fontWeight: 'bold', color: '#94a3b8', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                🏭 INDUSTRY 4.0 SHIELD SAVINGS
              </span>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ display: 'flex', justifyItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.04)', paddingBottom: '6px' }}>
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <span style={{ fontSize: '8px', color: '#64748b' }}>LINE DOWNTIME PREVENTED</span>
                    <span style={{ fontSize: '15px', fontWeight: 'bold', color: '#fff', fontFamily: 'var(--font-mono)' }}>
                      {downtimeMinutesSaved} Min
                    </span>
                  </div>
                  <Clock size={16} style={{ color: 'var(--accent-cyan)' }} />
                </div>
                
                <div style={{ display: 'flex', justifyItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.04)', paddingBottom: '6px' }}>
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <span style={{ fontSize: '8px', color: '#64748b' }}>SCRAP & REWORK SAVED</span>
                    <span style={{ fontSize: '15px', fontWeight: 'bold', color: '#fff', fontFamily: 'var(--font-mono)' }}>
                      ₹ {(costSavedUSD * 83).toLocaleString()} / ${costSavedUSD.toLocaleString()}
                    </span>
                  </div>
                  <DollarSign size={16} style={{ color: 'var(--accent-cyan)' }} />
                </div>
                
                <div style={{ display: 'flex', justifyItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <span style={{ fontSize: '8px', color: '#64748b' }}>FIRST TIME RIGHT RATE</span>
                    <span style={{ fontSize: '15px', fontWeight: 'bold', color: '#10b981', fontFamily: 'var(--font-mono)' }}>
                      {passRate}%
                    </span>
                  </div>
                  <CheckCircle size={16} style={{ color: '#10b981' }} />
                </div>
              </div>
            </div>

            {/* Production Stats Box */}
            <div style={{
              background: 'rgba(15, 23, 42, 0.45)',
              backdropFilter: 'blur(12px)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              padding: '16px',
              borderRadius: '8px',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px'
            }}>
              <span style={{ fontSize: '9px', fontWeight: 'bold', color: '#94a3b8' }}>PRODUCTION WORKSPACE COUNTS</span>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginTop: '4px' }}>
                <div style={{ background: 'rgba(0,0,0,0.2)', padding: '6px', borderRadius: '4px', textAlign: 'center' }}>
                  <p style={{ fontSize: '7px', color: '#64748b' }}>TOTAL</p>
                  <p style={{ fontSize: '14px', fontWeight: 'bold', color: '#fff', fontFamily: 'var(--font-mono)' }}>{prodTotal}</p>
                </div>
                <div style={{ background: 'rgba(0,0,0,0.2)', padding: '6px', borderRadius: '4px', textAlign: 'center' }}>
                  <p style={{ fontSize: '7px', color: '#10b981' }}>PASSED</p>
                  <p style={{ fontSize: '14px', fontWeight: 'bold', color: '#10b981', fontFamily: 'var(--font-mono)' }}>{prodPass}</p>
                </div>
                <div style={{ background: 'rgba(0,0,0,0.2)', padding: '6px', borderRadius: '4px', textAlign: 'center' }}>
                  <p style={{ fontSize: '7px', color: '#FF2A6D' }}>FAILED</p>
                  <p style={{ fontSize: '14px', fontWeight: 'bold', color: '#FF2A6D', fontFamily: 'var(--font-mono)' }}>{prodFail}</p>
                </div>
              </div>
            </div>

          </div>
        )}

      </div>

      {/* 8. QUALITY CLEARANCE & LEDGER CERTIFICATE MODAL */}
      {isLedgerOpen && (
        <div style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.85)',
          backdropFilter: 'blur(8px)',
          zIndex: 999,
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center'
        }}>
          <div style={{
            background: '#0c0f17',
            border: '2px solid var(--accent-cyan)',
            boxShadow: '0 0 30px rgba(0, 240, 255, 0.25)',
            width: '450px',
            borderRadius: '12px',
            overflow: 'hidden',
            fontFamily: 'var(--font-sans)',
            display: 'flex',
            flexDirection: 'column'
          }}>
            {/* Header */}
            <div style={{
              background: 'linear-gradient(90deg, rgba(0, 240, 255, 0.15), transparent)',
              padding: '16px 20px',
              borderBottom: '1px solid rgba(0, 240, 255, 0.2)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Award size={18} style={{ color: 'var(--accent-cyan)' }} />
                <span style={{ fontSize: '13px', fontWeight: '900', color: '#fff', letterSpacing: '0.06em', fontFamily: 'var(--font-mono)' }}>
                  SHIELD AUTOMOTIVE QUALITY CLEARANCE
                </span>
              </div>
              <button 
                onClick={() => setIsLedgerOpen(false)}
                style={{ background: 'transparent', border: 'none', color: '#64748b', cursor: 'pointer' }}
              >
                <X size={16} />
              </button>
            </div>

            {/* Certificate Body */}
            <div style={{ padding: '24px 20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ textAlign: 'center', borderBottom: '1.5px dashed rgba(255,255,255,0.06)', paddingBottom: '16px' }}>
                <p style={{ fontSize: '9px', color: '#64748b', letterSpacing: '0.04em' }}>VEHICLE QUALITY BIRTH CERTIFICATE</p>
                <p style={{ fontSize: '20px', fontWeight: 'bold', color: '#00F0FF', fontFamily: 'var(--font-mono)', marginTop: '4px' }}>
                  {finalReport?.vin || currentVIN}
                </p>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '10.5px', fontFamily: 'var(--font-mono)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>Inspection Session:</span>
                  <span style={{ color: '#fff' }}>{finalReport?.inspId || currentInspId}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>Release Timestamp:</span>
                  <span style={{ color: '#fff' }}>{new Date().toLocaleString()}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>Chassis Material:</span>
                  <span style={{ color: 'var(--accent-cyan)', fontWeight: 'bold' }}>
                    {materialType === 'mmc' ? 'Al-SiCp MMC Composite' : (materialType === 'aluminum' ? 'Aluminum Alloy' : 'High Strength Steel')}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>Stamping Status:</span>
                  <span style={{ color: '#10b981', fontWeight: 'bold' }}>✓ PASSED</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>Welding Seams:</span>
                  <span style={{ color: '#10b981', fontWeight: 'bold' }}>✓ PASSED</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>Marriage Mount Clamps:</span>
                  <span style={{ color: '#10b981', fontWeight: 'bold' }}>✓ PASSED</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '10px', marginTop: '6px' }}>
                  <span style={{ color: '#64748b' }}>FTR Integrity Index:</span>
                  <span style={{ color: '#10b981', fontWeight: 'bold' }}>{integrityScore} / 100</span>
                </div>
              </div>

              {/* SHA-256 Ledger Section */}
              <div style={{
                background: 'rgba(0,0,0,0.3)',
                border: '1px solid rgba(0, 240, 255, 0.1)',
                borderRadius: '6px',
                padding: '10px',
                fontFamily: 'var(--font-mono)',
                fontSize: '8px',
                color: '#64748b',
                display: 'flex',
                flexDirection: 'column',
                gap: '4px'
              }}>
                <span style={{ color: 'var(--accent-cyan)', fontWeight: 'bold' }}>🔒 TAMPER-PROOF BLOCKCHAIN LEDGER HASH:</span>
                <span style={{ color: '#fff', wordBreak: 'break-all' }}>
                  {generateHash(`${currentVIN}-${integrityScore}-${materialType}`)}
                </span>
              </div>
            </div>

            {/* Footer */}
            <div style={{
              background: 'rgba(0,0,0,0.2)',
              padding: '12px 20px',
              borderTop: '1px solid rgba(255,255,255,0.06)',
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '10px'
            }}>
              <button 
                onClick={() => setIsLedgerOpen(false)}
                style={{
                  padding: '6px 14px',
                  background: 'transparent',
                  border: '1px solid rgba(255,255,255,0.1)',
                  color: '#94a3b8',
                  borderRadius: '4px',
                  fontSize: '10px',
                  cursor: 'pointer'
                }}
              >
                CLOSE
              </button>
              <button 
                onClick={() => {
                  alert("Clearance certificate successfully exported to line manufacturing ledger repository.");
                  setIsLedgerOpen(false);
                }}
                style={{
                  padding: '6px 14px',
                  background: 'var(--accent-cyan)',
                  border: 'none',
                  color: '#080B11',
                  fontWeight: 'bold',
                  borderRadius: '4px',
                  fontSize: '10px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                <Download size={11} />
                EXPORT LEDGER
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Global CSS transition animations */}
      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes scan-sweep {
          0% { transform: translate(-20px, -50%); }
          100% { transform: translate(20px, -50%); }
        }
        @keyframes conveyor-run {
          0% { background-position: 0 0; }
          100% { background-position: -16px 0; }
        }
        @keyframes alert-pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.82; }
        }
        @keyframes label-entrance {
          from { transform: scale(0.95); opacity: 0; }
          to { transform: scale(1); opacity: 1; }
        }
      `}} />

    </div>
  );
};
