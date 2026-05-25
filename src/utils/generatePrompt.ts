import type { Fixture } from '../types';

function positionX(x: number): string {
  if (x < 15) return 'far stage-left';
  if (x < 35) return 'stage-left';
  if (x < 65) return 'center stage';
  if (x < 85) return 'stage-right';
  return 'far stage-right';
}

function mountHeight(y: number): string {
  if (y < 12) return 'high-mounted at the rig';
  if (y < 30) return 'mid-high mounted';
  if (y < 55) return 'mid-level mounted';
  return 'low-mounted';
}

function targetDesc(targetY: number): string {
  if (targetY < 40) return 'the upstage area';
  if (targetY < 65) return 'the mid-stage floor';
  if (targetY < 82) return 'the downstage floor';
  return 'the very front of the stage';
}

function intensityDesc(intensity: number): string {
  if (intensity < 25) return 'very dim';
  if (intensity < 50) return 'moderate';
  if (intensity < 75) return 'bright';
  return 'full intensity';
}

function focusDesc(focus: number): string {
  if (focus < 20) return 'hard-edged';
  if (focus < 50) return 'medium-soft';
  if (focus < 75) return 'soft';
  return 'highly diffused';
}

function beamDesc(angle: string): string {
  if (angle === 'Narrow') return 'tight narrow beam';
  if (angle === 'Wide') return 'wide wash beam';
  return 'medium beam';
}

function colorName(hex: string): string {
  const h = hex.toLowerCase();
  // Map common hex values to color names
  if (h === '#f5c08a' || h === '#f4c08a') return 'warm amber';
  if (h === '#f48fb1') return 'pink';
  if (h === '#90caf9') return 'soft blue';
  if (h === '#7c4dff') return 'deep violet';
  if (h === '#ef5350') return 'red';
  if (h === '#ffee58') return 'yellow';
  if (h === '#b0bec5') return 'cool white';
  if (h === '#ce93d8') return 'lavender purple';
  if (h === '#80cbc4') return 'teal';

  // Parse RGB and guess
  const r = parseInt(h.slice(1, 3), 16);
  const g = parseInt(h.slice(3, 5), 16);
  const b = parseInt(h.slice(5, 7), 16);

  const max = Math.max(r, g, b);
  if (max < 60) return 'deep dark light';
  if (r > g + 60 && r > b + 60) return 'red';
  if (g > r + 40 && g > b + 40) return 'green';
  if (b > r + 40 && b > g + 20) return 'blue';
  if (r > 200 && g > 200 && b < 100) return 'yellow';
  if (r > 200 && g < 100 && b > 150) return 'magenta';
  if (r > 220 && g > 140 && b < 80) return 'amber';
  if (r > 200 && g > 200 && b > 200) return 'white';
  if (b > 160 && r > 160 && g < 120) return 'purple';
  if (r > 160 && g > 160 && b > 200) return 'cool blue-white';
  return 'colored';
}

function fixtureTypeName(type: string): string {
  if (type === 'Ellipsoidal') return 'Ellipsoidal spotlight';
  if (type === 'PAR') return 'PAR can';
  if (type === 'Wall Sconce') return 'wall sconce';
  return 'Fresnel spotlight';
}

function ambientDesc(ambient: number): string {
  if (ambient < 10) return 'near total darkness with no ambient light';
  if (ambient < 30) return 'very dark ambient — almost no fill light';
  if (ambient < 55) return 'low ambient light creating deep shadows';
  if (ambient < 75) return 'moderate ambient light';
  if (ambient < 90) return 'bright ambient fill light';
  return 'fully lit ambient stage';
}

export function generatePrompt(fixtures: Fixture[], ambientLight: number): string {
  const active = fixtures.filter(f => f.enabled && f.intensity > 0);

  if (active.length === 0) {
    return `A dark theatrical stage with ${ambientDesc(ambientLight)}, no spotlights active, dramatic empty stage atmosphere.`;
  }

  const fixtureDescs = active.map((f) => {
    const color = colorName(f.color);
    const type = fixtureTypeName(f.type);
    const posX = positionX(f.x);
    const mount = mountHeight(f.y);
    const target = targetDesc(f.targetY);
    const intens = intensityDesc(f.intensity);
    const focus = focusDesc(f.focus);
    const beam = beamDesc(f.beamAngle);

    return `a ${type} positioned ${posX} ${mount}, casting a ${beam} of ${color} light at ${intens} with a ${focus} edge onto ${target}`;
  });

  const count = active.length;
  const lightList = count === 1
    ? fixtureDescs[0]
    : fixtureDescs.slice(0, -1).join('; ') + '; and ' + fixtureDescs[count - 1];

  const ambient = ambientDesc(ambientLight);

  const mood = ambientLight < 30
    ? 'creating a dramatic, moody atmosphere with deep shadows and bold colored light'
    : ambientLight < 70
    ? 'creating atmospheric volumetric lighting with intersecting colored beams'
    : 'creating a brightly illuminated theatrical scene with colorful stage lighting';

  return `A professional theatrical stage lighting scene: ${lightList}. The stage has ${ambient}, ${mood}. Photorealistic, high quality, stage photography, volumetric light, cinematic.`;
}
