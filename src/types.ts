export type FixtureType = 'Fresnel' | 'Ellipsoidal' | 'PAR' | 'Wall Sconce' | 'Sun Ray';
export type BeamAngle = 'Narrow' | 'Medium' | 'Wide';

export interface Fixture {
  id: string;
  name: string;
  type: FixtureType;
  x: number;       // 0–100% of canvas width
  y: number;       // 0–100% of canvas height (mount height)
  z: number;       // 0–100 depth (0=front of stage, 100=back of stage)
  targetY: number; // 0–100% of canvas height (floor target)
  rotation: number; // -70 to +70 degrees (beam tilt left/right)
  focus: number;   // 0=hard edge, 100=soft edge
  beamAngle: BeamAngle;
  intensity: number; // 0–100
  color: string;   // hex color
  enabled: boolean;
}
