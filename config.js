// Global configuration for the crisis mapping application
const APP_CONFIG = {
  region: "Venezuela", // The target region/country name
  appNameBase: "Alertave", // Brand name of the application (alertave.org)
  mapCenter: [10.6012, -66.9312], // Coordinates to center the map
  mapZoom: 13,
  seedDataPath: './data/reports.json',
  localStorageKey: 'alertave_reports', // Storage key for user data

  // Incident/Event details (useful for headers/subtitles)
  eventDetails: {
    es: "Sismo 2026",
    en: "Earthquake 2026"
  },

  // Supabase Backend Configuration
  // To enable cloud synchronization:
  // 1. Set enabled to true
  // 2. Paste your project URL and public Anon Key from Supabase Dashboard -> Settings -> API
  supabase: {
    enabled: true,
    url: "https://ckkecgcsfbirzrbubokw.supabase.co",
    anonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNra2VjZ2NzZmJpcnpyYnVib2t3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODMwMTMyMzYsImV4cCI6MjA5ODU4OTIzNn0.aGs4z6JaawioCeRsx0XVHq3BONTjJKsBfxphZtRudHw"
  }
};
