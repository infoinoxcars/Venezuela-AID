// Global configuration for the crisis mapping application
const APP_CONFIG = {
  region: "La Guaira", // The region/city name (e.g., "La Guaira", "Caracas", etc.)
  appNameBase: "Alerta", // Base name of the application
  mapCenter: [10.6012, -66.9312], // Coordinates to center the map (La Guaira)
  mapZoom: 13,
  seedDataPath: './data/reports.json',
  localStorageKey: 'alerta_reports_la_guaira', // Storage key for user data
  
  // Incident/Event details (useful for headers/subtitles)
  eventDetails: {
    es: "Sismo 2026",
    en: "Earthquake 2026"
  }
};
