export interface BrandingConfig {
  appName: string;
  tagline: string;
  institution: string;
  campusLabel: string;
  campusShort: string;
  regionNote: string;
  campusCoords: [number, number];
  emergencyHelpline: string;
  transportOfficeEmail: string;
  demoDisclaimer: string;
}

export const BRANDING: BrandingConfig = {
  appName: 'CampusConnect',
  tagline: 'Smarter Routes. Safer Journeys. Better Campus Life.',
  institution: 'Aditya University',
  campusLabel: 'Aditya University Campus (Surampalem)',
  campusShort: 'AU Campus',
  regionNote: 'East Godavari region, Andhra Pradesh (illustrative demo routes)',
  campusCoords: [17.0897, 82.0668],
  emergencyHelpline: '1800-000-DEMO (Simulated)',
  transportOfficeEmail: 'transport-demo@campusconnect.example',
  demoDisclaimer:
    'Prototype using synthetic seeded data, simulated GPS telemetry, and deterministic local algorithms. Routes, schedules, people, and savings are illustrative only.',
};
