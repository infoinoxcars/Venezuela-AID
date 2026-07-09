// Alertave - Core Application Logic

// Constants from Config
const LOCAL_STORAGE_KEY = APP_CONFIG.localStorageKey;
const SEED_DATA_PATH = APP_CONFIG.seedDataPath;
const MAP_CENTER = APP_CONFIG.mapCenter;
const MAP_ZOOM = APP_CONFIG.mapZoom;

// Supabase Client Initialization
let supabaseClient = null;
if (typeof APP_CONFIG !== 'undefined' && APP_CONFIG.supabase && APP_CONFIG.supabase.enabled && window.supabase && APP_CONFIG.supabase.url && APP_CONFIG.supabase.anonKey) {
  try {
    const { createClient } = window.supabase;
    supabaseClient = createClient(APP_CONFIG.supabase.url, APP_CONFIG.supabase.anonKey);
  } catch (err) {
    console.error("Failed to initialize Supabase client:", err);
  }
}

// Helper: Resolve photo URLs (remove unsplash placeholders, prefix relative paths)
function resolvePhotoUrl(url) {
  if (!url || typeof url !== 'string' || url.trim() === '') {
    return null;
  }
  if (url.includes('images.unsplash.com') || url.includes('unsplash.com')) {
    return null;
  }
  if (url.startsWith('/')) {
    return 'https://venezuelatebusca.com' + url;
  }
  return url.trim();
}
window.resolvePhotoUrl = resolvePhotoUrl;

// Helper: Generate dignified avatar HTML (with inline error handler and silhouette fallback)
function getAvatarHtml(url, className, altText = '', customStyle = '', iconSize = 24) {
  const resolved = resolvePhotoUrl(url);
  const silhouetteStyle = `display: flex; align-items: center; justify-content: center; background-color: rgba(255, 255, 255, 0.05); color: #8a99ad; ${customStyle}`;
  const silhouetteHtml = `<div class="${className} no-photo" title="Sin foto disponible / No photo available" style="${silhouetteStyle}"><svg xmlns="http://www.w3.org/2000/svg" width="${iconSize}" height="${iconSize}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></div>`;
  
  if (!resolved) {
    return silhouetteHtml;
  }
  
  const hiddenSilhouetteStyle = `display: none; align-items: center; justify-content: center; background-color: rgba(255, 255, 255, 0.05); color: #8a99ad; ${customStyle}`;
  const hiddenSilhouetteHtml = `<div class="${className} no-photo" title="Sin foto disponible / No photo available" style="${hiddenSilhouetteStyle}"><svg xmlns="http://www.w3.org/2000/svg" width="${iconSize}" height="${iconSize}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></div>`;
  
  return `<img src="${resolved}" class="${className}" style="${customStyle}" alt="${altText}" loading="lazy" decoding="async" onerror="this.onerror=null; this.style.display='none'; if(this.nextElementSibling) { this.nextElementSibling.style.display='flex'; }">${hiddenSilhouetteHtml}`;
}
window.getAvatarHtml = getAvatarHtml;

// Helper: Convert Postgres snake_case row to JS camelCase object
function dbToJs(row) {
  return {
    id: row.id || String(Date.now()),
    fullName: row.full_name || '',
    cedula: row.cedula || null,
    status: row.status || 'Missing',
    lastSeenLocation: row.last_seen_location || { latitude: 0, longitude: 0, description: '' },
    photoUrl: resolvePhotoUrl(row.photo_url || row.photoUrl || null),
    reportedAt: row.reported_at || new Date().toISOString(),
    reportedBy: row.reported_by || { name: 'Anonymous / Anónimo', contact: '' },
    medicalCondition: row.medical_condition || null,
    triageStatus: row.triage_status || 'Pending',
    potentialDuplicates: row.potential_duplicates || row.potentialDuplicates || [],
    verificationScore: row.verification_score !== undefined ? row.verification_score : (row.verificationScore || 0),
    upvotes: row.upvotes || 0,
    flags: row.flags || 0,
    timeline: row.timeline || []
  };
}

// Helper: Convert JS camelCase object to Postgres snake_case row
function jsToDb(obj) {
  return {
    id: obj.id,
    full_name: obj.fullName,
    cedula: obj.cedula || null,
    status: obj.status,
    last_seen_location: obj.lastSeenLocation,
    photo_url: resolvePhotoUrl(obj.photoUrl) || null,
    reported_at: obj.reportedAt,
    reported_by: obj.reportedBy,
    medical_condition: obj.medicalCondition || null,
    triage_status: obj.triageStatus,
    potential_duplicates: obj.potentialDuplicates || [],
    verification_score: obj.verificationScore || 0,
    upvotes: obj.upvotes || 0,
    flags: obj.flags || 0,
    timeline: obj.timeline || []
  };
}

// App State
let state = {
  reports: [],
  facilities: [],
  activeTab: 'people',
  map: null,
  tileLayer: null,
  markers: {},
  markerLayerGroup: null,
  activeFilters: {
    search: '',
    status: 'All',
    facilityType: 'All'
  },
  pinningMode: false,
  tempPinMarker: null,
  theme: localStorage.getItem('theme') || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'),
  lang: localStorage.getItem('lang') || 'es',
  mapVisible: localStorage.getItem('mapVisible') !== null ? localStorage.getItem('mapVisible') === 'true' : true
};

let reportsData = state.reports;
window.reportsData = state.reports;

const translations = {
  es: {
    brand_title: `${APP_CONFIG.appNameBase.toUpperCase()}`,
    brand_subtitle: APP_CONFIG.eventDetails.es,
    btn_admin_portal: "Panel de Triage",
    btn_open_form: "Reportar Persona",
    search_placeholder: "Buscar por nombre o lugar...",
    filter_all: "Todos",
    filter_missing: "Desaparecidos",
    filter_found: "Encontrados",
    filter_hospitalized: "Hospitalizados",
    filter_safe: "A Salvo",
    filter_deceased: "Fallecidos",
    map_instruction: "Selecciona un marcador para ver detalles de la persona.",
    empty_state: "Cargando registros...",
    empty_state_no_results: "No se encontraron reportes coincidentes.",
    
    // Facilities & Tabs
    tab_people: "Personas",
    tab_facilities: "Edificios y Centros",
    filter_fac_all: "Todos",
    filter_fac_hospital: "Hospitales 🏥",
    filter_fac_fast_clinic: "Clínicas Rápidas / CDIs ⚕️",
    filter_fac_triage_clinic: "Puestos Triage / Campaña 🚨",
    filter_fac_clinic: "Clínicas ⚕️",
    filter_fac_morgue: "Morgues ⛪",
    filter_fac_shelter: "Refugios ⛺",
    label_facility: "Centro Médico / Refugio / Edificio (Opcional)",
    option_no_facility: "-- Ninguno / Especificar en descripción --",
    fac_roster_btn: "Ver Personas Registradas aquí",
    fac_empty: "No se encontraron edificios o centros coincidentes.",
    fac_type_hospital: "Hospital",
    fac_type_fast_clinic: "Clínica Rápida / CDI",
    fac_type_triage_clinic: "Puesto Triage / Campaña",
    fac_type_clinic: "Clínica",
    fac_type_morgue: "Morgue",
    fac_type_shelter: "Refugio",
    
    // Modal Translation
    modal_title: "Reportar Persona Desaparecida / Estatus",
    label_full_name: "Nombre Completo de la Persona *",
    placeholder_full_name: "Ej: Juan Carlos Pérez",
    label_status: "Estado Actual *",
    status_missing: "Desaparecido",
    status_found: "Encontrado (Requiere Triage)",
    status_hospitalized: "Hospitalizado",
    status_safe: "Sano y Salvo",
    status_deceased: "Fallecido",
    label_gps: "Coordenadas GPS *",
    btn_pick_location: "Ubicar en el Mapa",
    btn_pick_location_active: "Haz clic en el mapa para colocar el pin...",
    btn_pick_location_done: "Pin Ubicado ✓ Reubicar Coordenadas",
    label_loc_desc: "Último Lugar Visto (Descripción detallada) *",
    placeholder_loc_desc: "Ej: Cerca de la Plaza Bolívar, bajo escombros de farmacia o cuadra colindante.",
    label_photo_url: "URL de la Foto (Enlace público o temporal)",
    placeholder_photo_url: "https://example.com/foto.jpg",
    label_reporter_name: "Nombre de quien Reporta *",
    placeholder_reporter_name: "Ej: Ana Pérez (Hermana)",
    label_reporter_contact: "Contacto de quien Reporta (Tlf/Email) *",
    placeholder_reporter_contact: "Ej: +58 412-555-0123",
    label_medical: "Condiciones Médicas / Observaciones",
    placeholder_medical: "Ej: Requiere insulina diariamente, vestía camisa azul.",
    btn_cancel: "Cancelar",
    btn_submit: "Enviar Reporte para Validación",
    
    // Popup translations
    popup_last_seen: "Último Lugar Visto:",
    popup_needs: "Necesidades:",
    popup_reported_by: "Reportado por:",
    
    // Card translations
    card_by: "Por:",
    
    // Alerts
    alert_missing_fields: "Por favor, complete todos los campos obligatorios y seleccione una coordenada en el mapa.",
    alert_success: "¡Reporte enviado! Actualmente está en la cola de verificación. Un administrador del sistema lo revisará antes de que se publique en el mapa.",
    alert_cloud_error: "Aviso de red: No se pudo enviar a la nube. Se guardará localmente. Detalle: ",
    
    // Map view
    toggle_map_hide: "Ocultar Mapa",
    toggle_map_show: "Ver Mapa",
    
    // Theme
    toggle_theme_light: "Modo Claro",
    toggle_theme_dark: "Modo Oscuro",
    toggle_theme: "Cambiar tema",
    
    // Modal Details & Profile Labels
    modal_name: "Nombre:",
    modal_cedula: "(Cédula:",
    modal_status: "Estado:",
    modal_last_seen: "Último Lugar Visto:",
    modal_needs: "Condiciones Médicas / Necesidades:",
    modal_reported_by: "Reportado Por:",
    modal_date: "Fecha del Reporte:",
    modal_anonymous: "Anónimo",
    modal_no_medical: "Sin detalles médicos u observaciones adicionales registrados.",
    modal_timeline_title: "Línea de Tiempo de Actividad",
    
    // Voting Buttons
    btn_confirm: "Confirmar",
    btn_flag: "Reportar",
    btn_add_sighting: "Agregar Avistamiento / Actualización",
    btn_suggest_merge: "Sugerir Fusión",
    
    // Map Popup
    popup_view_details: "🔍 Ver Detalles, Línea de Tiempo y Votar",
    popup_updates: "actualizaciones",
    
    // Timeline Feed Headers & System Notes
    timeline_update: "Actualización",
    timeline_created: "Registro Inicial 📍",
    timeline_sighting: "Avistamiento 👁️",
    timeline_status_update: "Actualización de Estado 📋",
    timeline_location_update: "Nueva Ubicación 📍",
    timeline_merge_suggestion: "Sugerencia de Fusión 🔀",
    timeline_imported_report: "Reporte importado desde venezuelatebusca.com. Estado registrado:",
    timeline_initial_report: "Reporte inicial registrado por",
    
    // Sighting Modal
    sighting_modal_title: "➕ Agregar Avistamiento / Actualización",
    sighting_label_type: "Tipo de Actualización",
    sighting_opt_sighting: "Avistamiento 👁️",
    sighting_opt_status: "Actualización de Estado 📋",
    sighting_opt_location: "Nueva Ubicación 📍",
    sighting_btn_save: "➕ Guardar Actualización"
  },
  en: {
    brand_title: `${APP_CONFIG.appNameBase.toUpperCase()}`,
    brand_subtitle: APP_CONFIG.eventDetails.en,
    btn_admin_portal: "Triage Panel",
    btn_open_form: "Report Person",
    search_placeholder: "Search by name or location...",
    filter_all: "All",
    filter_missing: "Missing",
    filter_found: "Found",
    filter_hospitalized: "Hospitalized",
    filter_safe: "Safe",
    filter_deceased: "Deceased",
    map_instruction: "Select a marker to view person details.",
    empty_state: "Loading records...",
    empty_state_no_results: "No matching reports found.",
    
    // Facilities & Tabs
    tab_people: "People",
    tab_facilities: "Facilities & Buildings",
    filter_fac_all: "All",
    filter_fac_hospital: "Hospitals 🏥",
    filter_fac_fast_clinic: "Fast Clinics / CDIs ⚕️",
    filter_fac_triage_clinic: "Triage / Field Clinics 🚨",
    filter_fac_clinic: "Clinics ⚕️",
    filter_fac_morgue: "Morgues ⛪",
    filter_fac_shelter: "Shelters ⛺",
    label_facility: "Medical Center / Shelter / Building (Optional)",
    option_no_facility: "-- None / Specify in description --",
    fac_roster_btn: "View People Registered Here",
    fac_empty: "No matching facilities or centers found.",
    fac_type_hospital: "Hospital",
    fac_type_fast_clinic: "Fast Clinic / CDI",
    fac_type_triage_clinic: "Triage / Field Clinic",
    fac_type_clinic: "Clinic",
    fac_type_morgue: "Morgue",
    fac_type_shelter: "Shelter",
    
    // Modal Translation
    modal_title: "Report Missing Person / Status",
    label_full_name: "Full Name of Person *",
    placeholder_full_name: "e.g. John Doe",
    label_status: "Current Status *",
    status_missing: "Missing",
    status_found: "Found (Requires Triage)",
    status_hospitalized: "Hospitalized",
    status_safe: "Safe and Sound",
    status_deceased: "Deceased",
    label_gps: "GPS Coordinates *",
    btn_pick_location: "Locate on Map",
    btn_pick_location_active: "Click on the Map to Drop Pin...",
    btn_pick_location_done: "Pin Picked ✓ Re-Pin Location",
    label_loc_desc: "Last Seen Location (Detailed Description) *",
    placeholder_loc_desc: "e.g. Near Plaza Bolivar, under drugstore debris or adjacent block.",
    label_photo_url: "Photo URL (Public link or temporary)",
    placeholder_photo_url: "https://example.com/foto.jpg",
    label_reporter_name: "Reporter's Name *",
    placeholder_reporter_name: "e.g. Ana Perez (Sister)",
    label_reporter_contact: "Reporter's Contact (Phone/Email) *",
    placeholder_reporter_contact: "e.g. +58 412-555-0123",
    label_medical: "Medical Conditions / Notes",
    placeholder_medical: "e.g. Needs insulin daily, was wearing a blue shirt.",
    btn_cancel: "Cancel",
    btn_submit: "Submit Report for Validation",
    
    // Popup translations
    popup_last_seen: "Last Seen:",
    popup_needs: "Needs:",
    popup_reported_by: "Reported by:",
    
    // Card translations
    card_by: "By:",
    
    // Alerts
    alert_missing_fields: "Please fill out all required fields and pick a coordinate on the map.",
    alert_success: "Report Submitted! It is currently in the verification queue. A system administrator will review it before it goes live on the public map.",
    alert_cloud_error: "Network notice: Could not send to cloud. Saving locally. Detail: ",
    
    // Map view
    toggle_map_hide: "Hide Map",
    toggle_map_show: "Show Map",
    
    // Theme
    toggle_theme_light: "Light Mode",
    toggle_theme_dark: "Dark Mode",
    toggle_theme: "Toggle Theme",
    
    // Modal Details & Profile Labels
    modal_name: "Name:",
    modal_cedula: "(ID / Cédula:",
    modal_status: "Status:",
    modal_last_seen: "Last Seen Location:",
    modal_needs: "Medical Conditions / Needs:",
    modal_reported_by: "Reported By:",
    modal_date: "Report Date:",
    modal_anonymous: "Anonymous",
    modal_no_medical: "No medical details or additional observations recorded.",
    modal_timeline_title: "Activity Timeline",
    
    // Voting Buttons
    btn_confirm: "Confirm",
    btn_flag: "Flag",
    btn_add_sighting: "Add Sighting / Status Update",
    btn_suggest_merge: "Suggest Merge",
    
    // Map Popup
    popup_view_details: "🔍 View Details, Timeline & Vote",
    popup_updates: "updates",
    
    // Timeline Feed Headers & System Notes
    timeline_update: "Update",
    timeline_created: "Initial Report 📍",
    timeline_sighting: "Sighting 👁️",
    timeline_status_update: "Status Update 📋",
    timeline_location_update: "New Location 📍",
    timeline_merge_suggestion: "Merge Suggestion 🔀",
    timeline_imported_report: "Report imported from venezuelatebusca.com. Registered status:",
    timeline_initial_report: "Initial report registered by",
    
    // Sighting Modal
    sighting_modal_title: "➕ Add Sighting / Status Update",
    sighting_label_type: "Update Type",
    sighting_opt_sighting: "Sighting 👁️",
    sighting_opt_status: "Status Update 📋",
    sighting_opt_location: "Location Update 📍",
    sighting_btn_save: "➕ Save Update"
  }
};

function applyTheme(theme) {
  state.theme = theme;
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('theme', theme);

  const sunIcon = document.getElementById('theme-icon-sun');
  const moonIcon = document.getElementById('theme-icon-moon');
  const themeText = document.getElementById('theme-toggle-text');

  if (theme === 'light') {
    if (sunIcon) sunIcon.style.display = 'none';
    if (moonIcon) moonIcon.style.display = 'inline-block';
    if (themeText) themeText.textContent = state.lang === 'es' ? 'Modo Oscuro' : 'Dark Mode';
  } else {
    if (sunIcon) sunIcon.style.display = 'inline-block';
    if (moonIcon) moonIcon.style.display = 'none';
    if (themeText) themeText.textContent = state.lang === 'es' ? 'Modo Claro' : 'Light Mode';
  }

  updateMapTileLayer(theme);
}

function updateMapTileLayer(theme) {
  if (!state.map) return;
  if (state.tileLayer) {
    state.map.removeLayer(state.tileLayer);
  }
  const tileUrl = theme === 'light' 
    ? 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png'
    : 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png';
    
  state.tileLayer = L.tileLayer(tileUrl, {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
    subdomains: 'abcd',
    maxZoom: 20
  }).addTo(state.map);
}

function applyLanguage(lang) {
  state.lang = lang;
  document.documentElement.lang = lang;
  localStorage.setItem('lang', lang);

  const baseTitle = `${APP_CONFIG.appNameBase}`;
  const suffix = lang === 'es' ? 'Localizador de Personas' : 'Missing Persons Locator';
  document.title = `${baseTitle} - ${suffix}`;

  const langText = document.getElementById('lang-toggle-text');
  if (langText) {
    langText.textContent = lang === 'es' ? 'English' : 'Español';
  }

  const themeText = document.getElementById('theme-toggle-text');
  if (themeText) {
    if (state.theme === 'light') {
      themeText.textContent = lang === 'es' ? 'Modo Oscuro' : 'Dark Mode';
    } else {
      themeText.textContent = lang === 'es' ? 'Modo Claro' : 'Light Mode';
    }
  }

  const mapToggleText = document.getElementById('map-toggle-text');
  if (mapToggleText && translations[lang]) {
    if (state.mapVisible === false) {
      mapToggleText.textContent = translations[lang].toggle_map_show;
    } else {
      mapToggleText.textContent = translations[lang].toggle_map_hide;
    }
  }

  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (translations[lang] && translations[lang][key]) {
      if (key === 'btn_pick_location') {
        const pickerBtn = document.getElementById('btn-pick-location');
        const pickerText = document.getElementById('btn-pick-location-text');
        if (pickerBtn && pickerText) {
          if (pickerBtn.classList.contains('pinned')) {
            pickerText.textContent = translations[lang].btn_pick_location_done;
          } else if (state.pinningMode) {
            pickerText.textContent = translations[lang].btn_pick_location_active;
          } else {
            pickerText.textContent = translations[lang].btn_pick_location;
          }
        }
      } else {
        el.textContent = translations[lang][key];
      }
    }
  });

  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    const key = el.getAttribute('data-i18n-placeholder');
    if (translations[lang] && translations[lang][key]) {
      el.placeholder = translations[lang][key];
    }
  });

  const facOpt = document.querySelector('#facility-input option[value=""]');
  if (facOpt && translations[lang] && translations[lang].option_no_facility) {
    facOpt.textContent = translations[lang].option_no_facility;
  }

  renderSidebar();
  renderMapMarkers();

  if (state.currentOpenReportId && document.getElementById('report-details-modal')?.style.display === 'flex') {
    openReportDetailsModal(state.currentOpenReportId);
  }
}

function applyMapView(visible) {
  if (visible !== undefined) {
    state.mapVisible = visible;
  }
  const appContent = document.querySelector('.app-content');
  const btnText = document.getElementById('map-toggle-text');
  const iconOn = document.getElementById('map-toggle-icon-on');
  const iconOff = document.getElementById('map-toggle-icon-off');
  const t = translations[state.lang] || translations.es;

  if (state.mapVisible === false) {
    if (appContent) appContent.classList.add('map-hidden');
    if (btnText && t) btnText.textContent = t.toggle_map_show;
    if (iconOn) iconOn.style.display = 'none';
    if (iconOff) iconOff.style.display = 'inline';
  } else {
    if (appContent) appContent.classList.remove('map-hidden');
    if (btnText && t) btnText.textContent = t.toggle_map_hide;
    if (iconOn) iconOn.style.display = 'inline';
    if (iconOff) iconOff.style.display = 'none';
    
    if (state.map) {
      setTimeout(() => {
        state.map.invalidateSize();
      }, 250);
    }
  }
  localStorage.setItem('mapVisible', state.mapVisible);
}

function getLocalizedStatusText(status) {
  if (!status) return '';
  let cleanStatus = String(status).trim();
  const lower = cleanStatus.toLowerCase();
  let mapped = lower;
  if (lower === 'desaparecido' || lower === 'desaparecida') mapped = 'missing';
  else if (lower === 'encontrado' || lower === 'encontrada') mapped = 'found';
  else if (lower === 'hospitalizado' || lower === 'hospitalizada') mapped = 'hospitalized';
  else if (lower === 'a salvo' || lower === 'sano y salvo' || lower === 'sana y salva') mapped = 'safe';
  else if (lower === 'fallecido' || lower === 'fallecida') mapped = 'deceased';

  const statusKey = `status_${mapped}`;
  const lang = state.lang || 'es';
  if (translations[lang] && translations[lang][statusKey]) {
    return translations[lang][statusKey];
  }
  return cleanStatus;
}

// Initialize Application
document.addEventListener('DOMContentLoaded', async () => {
  await initData();
  initMap();
  applyTheme(state.theme);
  applyLanguage(state.lang);
  applyMapView(state.mapVisible);
  initEventListeners();
});

// 1. Data Initialization & Storage Operations
async function initData() {
  await fetchFacilities();

  // If Supabase is active, fetch approved and public reports directly from the cloud
  if (supabaseClient) {
    try {
      const { data, error } = await supabaseClient
        .from('reports')
        .select('*')
        .in('triage_status', ['Approved', 'Public', 'Verified'])
        .order('reported_at', { ascending: false });
        
      if (error) {
        console.error("Supabase fetch error, falling back to local/seed:", error);
      } else if (data) {
        state.reports = data.map(dbToJs);
        // Sync to local storage for offline resilience
        saveToLocalStorage();
        return;
      }
    } catch (err) {
      console.error("Supabase connection error, falling back:", err);
    }
  }

  const localData = localStorage.getItem(LOCAL_STORAGE_KEY);
  if (localData) {
    try {
      state.reports = JSON.parse(localData);
      syncReportsData();
      return;
    } catch (e) {
      console.error('Failed to parse local storage reports, resetting...', e);
    }
  }

  // Load from seed data if local storage empty or broken
  try {
    const response = await fetch(SEED_DATA_PATH);
    if (response.ok) {
      state.reports = await response.json();
      saveToLocalStorage();
    } else {
      console.error('Failed to fetch seed reports. Starting with empty state.');
      state.reports = [];
    }
  } catch (err) {
    console.error('Network error fetching seed data:', err);
    state.reports = [];
  }
  syncReportsData();
}

async function fetchFacilities() {
  try {
    const res = await fetch('data/facilities.json');
    if (res.ok) {
      state.facilities = await res.json();
      populateFacilitySelect();
    }
  } catch (err) {
    console.error("Failed to load facilities:", err);
    state.facilities = [];
  }
}

function populateFacilitySelect() {
  const select = document.getElementById('facility-input');
  if (!select) return;
  
  const firstOption = select.querySelector('option[value=""]');
  select.innerHTML = '';
  if (firstOption) select.appendChild(firstOption);
  
  state.facilities.forEach(fac => {
    const opt = document.createElement('option');
    opt.value = fac.id;
    opt.textContent = `${fac.name} (${fac.type})`;
    select.appendChild(opt);
  });
}

function syncReportsData() {
  reportsData = state.reports;
  window.reportsData = state.reports;
}

function saveToLocalStorage() {
  syncReportsData();
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state.reports));
}

// ==========================================
// ALERTAVE v2.0 DEDUPLICATION & VOTING
// ==========================================

function normalizeString(str) {
  if (!str) return '';
  return str
    .toString()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}
window.normalizeString = normalizeString;

function calculateSimilarity(str1, str2) {
  const s1 = normalizeString(str1);
  const s2 = normalizeString(str2);
  if (!s1 && !s2) return 100;
  if (!s1 || !s2) return 0;
  if (s1 === s2) return 100;

  const len1 = s1.length;
  const len2 = s2.length;
  const matrix = [];

  for (let i = 0; i <= len1; i++) {
    matrix[i] = [i];
  }
  for (let j = 0; j <= len2; j++) {
    matrix[0][j] = j;
  }

  for (let i = 1; i <= len1; i++) {
    for (let j = 1; j <= len2; j++) {
      const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost
      );
    }
  }

  const distance = matrix[len1][len2];
  const maxLen = Math.max(len1, len2);
  const similarity = ((maxLen - distance) / maxLen) * 100;
  return Math.round(similarity * 100) / 100;
}
window.calculateSimilarity = calculateSimilarity;

function getOrGenerateUserToken() {
  let token = localStorage.getItem('alertave_user_token');
  if (!token) {
    token = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
      const r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
    localStorage.setItem('alertave_user_token', token);
  }
  return token;
}
window.getOrGenerateUserToken = getOrGenerateUserToken;

const VOTES_STORAGE_KEY = LOCAL_STORAGE_KEY + '_votes';

function getUserVotes() {
  const votesJson = localStorage.getItem(VOTES_STORAGE_KEY);
  if (votesJson) {
    try {
      return JSON.parse(votesJson);
    } catch (e) {
      console.error("Error parsing user votes", e);
    }
  }
  return {};
}

function saveUserVotes(votes) {
  localStorage.setItem(VOTES_STORAGE_KEY, JSON.stringify(votes));
}

function hasUserVoted(reportId) {
  const votes = getUserVotes();
  return !!votes[reportId];
}
window.hasUserVoted = hasUserVoted;

function getVerificationBadgeHtml(report) {
  const score = report.verificationScore || 0;
  if (score >= 3) {
    const text = state.lang === 'es' ? `🟢 Verificado por la Comunidad (+${score})` : `🟢 Community Verified (+${score})`;
    return `<span class="v2-badge verified">${text}</span>`;
  } else if (score <= -3) {
    const text = state.lang === 'es' ? `🔴 Marcado / Flagged (${score})` : `🔴 Flagged (${score})`;
    return `<span class="v2-badge flagged">${text}</span>`;
  } else {
    const text = state.lang === 'es' ? `🟡 Pendiente de Revisión Comunitaria (${score > 0 ? '+' + score : score})` : `🟡 Pending Community Review (${score > 0 ? '+' + score : score})`;
    return `<span class="v2-badge pending">${text}</span>`;
  }
}
window.getVerificationBadgeHtml = getVerificationBadgeHtml;

async function handleVoteClick(event, reportId, voteType) {
  if (event) event.stopPropagation();
  
  if (hasUserVoted(reportId)) {
    alert(state.lang === 'es' ? "Ya has votado en este reporte desde este navegador." : "You have already voted on this report from this browser.");
    return;
  }
  
  const report = reportsData.find(r => r.id === reportId);
  if (!report) return;
  
  report.verificationScore = report.verificationScore || 0;
  report.upvotes = report.upvotes || 0;
  report.flags = report.flags || 0;
  
  if (voteType === 'confirm') {
    report.upvotes += 1;
    report.verificationScore += 1;
  } else if (voteType === 'flag') {
    report.flags += 1;
    report.verificationScore -= 1;
  }
  
  const votes = getUserVotes();
  votes[reportId] = voteType;
  saveUserVotes(votes);
  
  report.timeline = report.timeline || [];
  report.timeline.push({
    id: 'vote_' + Date.now(),
    timestamp: new Date().toISOString(),
    type: 'status_update',
    content: voteType === 'confirm' ? `👍 Voto de confirmación (+1) registrado por miembro de la comunidad.` : `⚠️ Alerta/Bandera (-1) registrada para revisión comunitaria.`,
    authorToken: getOrGenerateUserToken(),
    reporter: 'Miembro de la Comunidad / Community Member'
  });
  
  if (supabaseClient) {
    try {
      await supabaseClient.rpc('vote_on_report', {
        report_id: reportId,
        vote_type: voteType,
        user_token: getOrGenerateUserToken()
      });
    } catch (err) {
      console.error("Supabase RPC vote_on_report error:", err);
    }
  }
  
  saveToLocalStorage();
  
  renderMapMarkers();
  renderSidebar();
  
  const detailsModal = document.getElementById('report-details-modal');
  if (detailsModal && detailsModal.style.display !== 'none') {
    openReportDetailsModal(reportId);
  } else {
    const marker = state.markers[reportId];
    if (marker && marker.isPopupOpen && marker.isPopupOpen()) {
      marker.openPopup();
    }
  }
}
window.handleVoteClick = handleVoteClick;

function renderTimelineFeed(report, container) {
  container.innerHTML = '';
  const timeline = report.timeline || [];
  const t = translations[state.lang || 'es'];
  
  if (timeline.length === 0) {
    const repName = report.reportedBy ? report.reportedBy.name : (t.modal_anonymous || 'Anónimo');
    timeline.push({
      id: 'init_' + report.id,
      timestamp: report.reportedAt || new Date().toISOString(),
      type: 'created',
      content: `Reporte inicial registrado por ${repName}. Estado: ${getLocalizedStatusText(report.status)}. ${report.lastSeenLocation.description}`,
      authorToken: 'system',
      reporter: repName
    });
  }
  
  const sorted = [...timeline].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  
  const fragment = document.createDocumentFragment();

  sorted.forEach(item => {
    const itemEl = document.createElement('div');
    itemEl.className = `timeline-item ${item.type || 'sighting'}`;
    
    let typeLabel = t.timeline_update || 'Actualización / Update';
    let dotClass = 'sighting';
    if (item.type === 'created') {
      typeLabel = t.timeline_created || 'Registro Inicial / Initial Report 📍';
      dotClass = 'created';
    } else if (item.type === 'sighting') {
      typeLabel = t.timeline_sighting || 'Avistamiento / Sighting 👁️';
      dotClass = 'sighting';
    } else if (item.type === 'status_update' || item.type === 'status_change') {
      typeLabel = t.timeline_status_update || 'Estado / Status 📋';
      dotClass = 'status_update';
    } else if (item.type === 'location_update') {
      typeLabel = t.timeline_location_update || 'Nueva Ubicación / Location 📍';
      dotClass = 'location_update';
    } else if (item.type === 'merge_suggestion') {
      typeLabel = t.timeline_merge_suggestion || 'Sugerencia de Fusión / Merge Suggestion 🔀';
      dotClass = 'merge_suggestion';
    }
    
    let displayContent = item.content || '';
    if (displayContent.includes('Reporte importado desde venezuelatebusca.com.')) {
      const parts = displayContent.trim().replace(/\.$/, '').split(/[\s:]+/);
      const statusVal = parts[parts.length - 1];
      const localizedStatusText = getLocalizedStatusText(statusVal);
      displayContent = `${t.timeline_imported_report} ${localizedStatusText}.`;
    } else if (displayContent.startsWith('Reporte inicial registrado por') || item.type === 'created') {
      let reporterName = item.reporter;
      if (!reporterName) {
        const match = displayContent.match(/^Reporte inicial registrado por ([^.]+)\./);
        if (match && match[1]) {
          reporterName = match[1].trim();
        } else {
          reporterName = report.reportedBy ? report.reportedBy.name : t.modal_anonymous;
        }
      }
      if (reporterName === 'Anónimo' || reporterName === 'Anonymous') {
        reporterName = t.modal_anonymous;
      }
      displayContent = `${t.timeline_initial_report} ${reporterName}. ${t.modal_status} ${getLocalizedStatusText(report.status)}. ${report.lastSeenLocation.description}`;
    }
    
    const reporterDisplay = item.reporter ? (item.reporter === 'Anónimo' || item.reporter === 'Anonymous' ? t.modal_anonymous : item.reporter) : '';
    
    itemEl.innerHTML = `
      <div class="timeline-dot ${dotClass}"></div>
      <div class="timeline-content-card">
        <div class="timeline-header">
          <span class="timeline-type-label">${typeLabel}</span>
          <span class="timeline-time">${formatDate(item.timestamp, state.lang)}</span>
        </div>
        <div class="timeline-body">${displayContent}</div>
        ${reporterDisplay ? `<div class="timeline-author">${t.card_by || 'Por:'} ${reporterDisplay}</div>` : ''}
      </div>
    `;
    fragment.appendChild(itemEl);
  });

  container.appendChild(fragment);
}
window.renderTimelineFeed = renderTimelineFeed;

function openReportDetailsModal(reportId) {
  state.currentOpenReportId = reportId;
  const report = reportsData.find(r => r.id === reportId);
  if (!report) return;
  
  const modal = document.getElementById('report-details-modal');
  if (!modal) return;
  
  const t = translations[state.lang || 'es'];
  const titleEl = document.getElementById('details-modal-title');
  const badgeContainer = document.getElementById('details-v2-badge');
  const mainInfo = document.getElementById('details-main-info-content');
  const timelineContainer = document.getElementById('timelineContainer');
  const timelineTitleEl = modal.querySelector('.timeline-title');
  
  if (titleEl) titleEl.textContent = `${report.fullName} - ${getLocalizedStatusText(report.status)}`;
  if (badgeContainer) badgeContainer.innerHTML = getVerificationBadgeHtml(report);
  if (timelineTitleEl && t.modal_timeline_title) timelineTitleEl.textContent = t.modal_timeline_title;
  
  const photoHtml = getAvatarHtml(report.photoUrl, 'details-photo-preview', report.fullName, '', 48);
  const statusText = getLocalizedStatusText(report.status);
  
  if (mainInfo) {
    const repBy = report.reportedBy ? (report.reportedBy.name === 'Anónimo' || report.reportedBy.name === 'Anonymous' ? t.modal_anonymous : report.reportedBy.name) : t.modal_anonymous;
    const repContact = report.reportedBy && report.reportedBy.contact ? ` (${report.reportedBy.contact})` : '';
    const medicalHtml = report.medicalCondition ? 
      `<div class="details-field"><strong>${t.modal_needs}</strong> ${report.medicalCondition}</div>` : 
      `<div class="details-field"><strong>${t.modal_needs}</strong> <span style="color: var(--text-muted); font-style: italic;">${t.modal_no_medical}</span></div>`;
      
    mainInfo.innerHTML = `
      <div style="margin-bottom: 16px; text-align: center;">${photoHtml}</div>
      <div class="details-field">
        <strong>${t.modal_name}</strong> ${report.fullName} ${report.cedula ? `${t.modal_cedula} ${report.cedula})` : ''}
      </div>
      <div class="details-field">
        <strong>${t.modal_status}</strong> <span class="status-badge ${report.status.toLowerCase()}">${statusText}</span>
      </div>
      <div class="details-field">
        <strong>${t.modal_last_seen}</strong> ${report.lastSeenLocation.description}
      </div>
      ${medicalHtml}
      <div class="details-field">
        <strong>${t.modal_reported_by}</strong> ${repBy}${repContact}
      </div>
      <div class="details-field">
        <strong>${t.modal_date}</strong> ${formatDate(report.reportedAt, state.lang)}
      </div>
    `;
  }
  
  const btnConfirm = document.getElementById('btnVoteConfirm');
  const btnFlag = document.getElementById('btnVoteFlag');
  const btnAddSighting = document.getElementById('btnAddSightingBtn');
  const btnSuggestMerge = document.getElementById('btnSuggestMerge');
  
  const userVoted = hasUserVoted(report.id);
  if (btnConfirm) {
    btnConfirm.innerHTML = '👍 <span data-i18n="btn_confirm">' + t.btn_confirm + '</span> <strong id="scoreConfirmCount" class="vote-count">(+' + (report.upvotes || 0) + ')</strong>';
    btnConfirm.className = `btn-vote btn-confirm ${userVoted ? 'voted' : ''}`;
    btnConfirm.onclick = (e) => handleVoteClick(e, report.id, 'confirm');
  }
  if (btnFlag) {
    btnFlag.innerHTML = '⚠️ <span data-i18n="btn_flag">' + t.btn_flag + '</span> <strong id="scoreFlagCount" class="vote-count">(-' + (report.flags || 0) + ')</strong>';
    btnFlag.className = `btn-vote btn-flag ${userVoted ? 'voted' : ''}`;
    btnFlag.onclick = (e) => handleVoteClick(e, report.id, 'flag');
  }
  if (btnAddSighting) {
    btnAddSighting.innerHTML = '➕ <span data-i18n="btn_add_sighting">' + t.btn_add_sighting + '</span>';
    btnAddSighting.onclick = () => {
      openSightingModal(report.id);
    };
  }
  if (btnSuggestMerge) {
    btnSuggestMerge.innerHTML = '🔀 <span data-i18n="btn_suggest_merge">' + t.btn_suggest_merge + '</span>';
    btnSuggestMerge.onclick = () => {
      handleSuggestMerge(report.id);
    };
  }
  
  if (timelineContainer) {
    renderTimelineFeed(report, timelineContainer);
  }
  
  modal.style.display = 'flex';
}
window.openReportDetailsModal = openReportDetailsModal;

function openSightingModal(reportId) {
  const report = reportsData.find(r => r.id === reportId);
  if (!report) return;
  
  const modal = document.getElementById('sighting-modal');
  if (!modal) return;
  
  document.getElementById('sighting-report-id').value = report.id;
  document.getElementById('sighting-content-input').value = '';
  
  const targetInfo = document.getElementById('sighting-target-info');
  if (targetInfo) {
    targetInfo.innerHTML = `<strong>Agregando información a:</strong> ${report.fullName} ${report.cedula ? `(${report.cedula})` : ''} - <em>Estado actual: ${getLocalizedStatusText(report.status)}</em>`;
  }
  
  modal.style.display = 'flex';
}
window.openSightingModal = openSightingModal;

async function submitSightingForm() {
  const reportId = document.getElementById('sighting-report-id').value;
  const sightingType = document.getElementById('sighting-type-input').value || 'sighting';
  const content = document.getElementById('sighting-content-input').value.trim();
  const reporter = document.getElementById('sighting-reporter-input').value.trim() || (state.lang === 'es' ? 'Anónimo / Anonymous' : 'Anonymous / Anónimo');
  
  if (!content) return;
  
  const report = reportsData.find(r => r.id === reportId);
  if (!report) return;
  
  report.timeline = report.timeline || [];
  const newEvent = {
    id: 'sight_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
    timestamp: new Date().toISOString(),
    type: sightingType,
    content: content,
    authorToken: getOrGenerateUserToken(),
    reporter: reporter
  };
  
  report.timeline.push(newEvent);
  
  if (supabaseClient) {
    try {
      await supabaseClient
        .from('reports')
        .update({ timeline: report.timeline })
        .eq('id', report.id);
    } catch (err) {
      console.error("Supabase timeline update error:", err);
    }
  }
  
  saveToLocalStorage();
  
  const sightingModal = document.getElementById('sighting-modal');
  if (sightingModal) sightingModal.style.display = 'none';
  
  alert(state.lang === 'es' ? "¡Actualización agregada exitosamente a la línea de tiempo!" : "Update added successfully to the timeline!");
  
  renderMapMarkers();
  renderSidebar();
  
  const detailsModal = document.getElementById('report-details-modal');
  if (detailsModal && detailsModal.style.display !== 'none') {
    openReportDetailsModal(reportId);
  } else {
    const marker = state.markers[reportId];
    if (marker && marker.isPopupOpen && marker.isPopupOpen()) {
      marker.openPopup();
    }
  }
}

function handleSuggestMerge(reportId) {
  const report = reportsData.find(r => r.id === reportId);
  if (!report) return;
  
  const promptText = state.lang === 'es' ? 
    `Ingrese el nombre o Cédula/ID de la persona duplicada con la cual sugerir fusionar a "${report.fullName}":` : 
    `Enter the name or ID of the duplicate profile to merge with "${report.fullName}":`;
    
  const target = prompt(promptText);
  if (!target || !target.trim()) return;
  
  report.timeline = report.timeline || [];
  report.timeline.push({
    id: 'merge_' + Date.now(),
    timestamp: new Date().toISOString(),
    type: 'merge_suggestion',
    content: `🔀 Sugerencia de fusión registrada por la comunidad. Sugerido fusionar con perfil duplicado: "${target.trim()}". Requiere revisión de administrador de triage.`,
    authorToken: getOrGenerateUserToken(),
    reporter: 'Comunidad / Community'
  });
  
  saveToLocalStorage();
  alert(state.lang === 'es' ? "Sugerencia de fusión registrada en la línea de tiempo para revisión del equipo de Triage." : "Merge suggestion recorded on the timeline for Triage team review.");
  
  const detailsModal = document.getElementById('report-details-modal');
  if (detailsModal && detailsModal.style.display !== 'none') {
    openReportDetailsModal(reportId);
  }
}
window.handleSuggestMerge = handleSuggestMerge;

// 2. Leaflet Map Construction
function initMap() {
  state.map = L.map('map', {
    zoomControl: false, // Custom position zoom control
    preferCanvas: true, // Renders vector layers on Canvas instead of DOM
    wheelDebounceTime: 100, // Smooths out scroll-wheel zooming
    zoomSnap: 0.5 // Allows fractional zoom levels for smoother scaling
  }).setView(MAP_CENTER, MAP_ZOOM);

  state.markerLayerGroup = L.layerGroup().addTo(state.map);

  // Custom Zoom Control Position
  L.control.zoom({
    position: 'bottomright'
  }).addTo(state.map);

  // Map click listener for interactive location pinning
  state.map.on('click', (e) => {
    if (state.pinningMode) {
      setPinLocation(e.latlng.lat, e.latlng.lng);
    }
  });
}

// Create custom colored markers based on report status
function createCustomMarker(report) {
  const statusClass = `pin-${report.status.toLowerCase()}`;
  const htmlMarkup = `<div class="marker-pin ${statusClass}"></div>`;
  
  return L.divIcon({
    className: 'custom-div-icon',
    html: htmlMarkup,
    iconSize: [30, 42],
    iconAnchor: [15, 42],
    popupAnchor: [0, -36]
  });
}

function createFacilityMarker(facility) {
  const typeClass = `pin-fac-${facility.type.toLowerCase().replace(/\s+/g, '-')}`;
  const htmlMarkup = `<div class="marker-pin ${typeClass}"></div>`;
  
  return L.divIcon({
    className: 'custom-div-icon',
    html: htmlMarkup,
    iconSize: [34, 46],
    iconAnchor: [17, 46],
    popupAnchor: [0, -38]
  });
}

// Populate Leaflet Map Markers
function renderMapMarkers() {
  if (!state.map) return;
  if (!state.markerLayerGroup) {
    state.markerLayerGroup = L.layerGroup().addTo(state.map);
  }
  // Clear existing markers via batch operation on the layer group
  state.markerLayerGroup.clearLayers();
  state.markers = {};
  const t = translations[state.lang];

  if (state.activeTab === 'facilities') {
    const facilities = getFilteredFacilities();
    facilities.forEach(fac => {
      const peopleHere = getPeopleForFacility(fac);
      const typeKey = `fac_type_${fac.type.toLowerCase().replace(/\s+/g, '_')}`;
      const typeText = t[typeKey] || fac.type;
      const typeIcon = fac.type === 'Hospital' ? '🏥' : (fac.type === 'Fast Clinic' || fac.type === 'Clinic' ? '⚕️' : (fac.type === 'Triage Clinic' ? '🚨' : (fac.type === 'Morgue' ? '⛪' : '⛺')));
      
      let rosterHtml = '';
      if (peopleHere.length > 0) {
        rosterHtml = `<div style="margin-top: 8px; border-top: 1px solid var(--border-glass); padding-top: 6px; max-height: 120px; overflow-y: auto;">
          <strong style="font-size: 0.75rem; color: var(--text-secondary);">Personas Registradas (${peopleHere.length}):</strong>
          ${peopleHere.map(p => `<div style="font-size: 0.75rem; margin-top: 2px;">• ${p.fullName} (${getLocalizedStatusText(p.status)})</div>`).join('')}
        </div>`;
      }

      const popupContent = `
        <div class="map-popup-container">
          <div class="map-popup-header">
            <h4>${typeIcon} ${fac.name}</h4>
            <span class="facility-type-badge">${typeText}</span>
          </div>
          <div class="map-popup-field" style="margin-top: 6px;">
            <strong>Región / Distancia:</strong> ${fac.region || APP_CONFIG.region} (~${fac.distanceMiles || 0} mi)
          </div>
          <div class="map-popup-field">
            <strong>Dirección:</strong> ${fac.address}
          </div>
          <div class="map-popup-field">
            <strong>Contacto:</strong> ${fac.phone}
          </div>
          <div class="map-popup-field">
            <strong>Capacidad:</strong> ${fac.capacityStatus}
          </div>
          ${rosterHtml}
        </div>
      `;

      const marker = L.marker([fac.latitude, fac.longitude], {
        icon: createFacilityMarker(fac)
      }).bindPopup(popupContent);

      marker.addTo(state.markerLayerGroup);
      state.markers[`fac-${fac.id}`] = marker;
    });
    return;
  }

  // Filter for active/public reports and current filter criteria
  const activeReports = getFilteredReports().filter(r => r.triageStatus === 'Approved' || r.triageStatus === 'Public' || r.triageStatus === 'Verified' || r.verificationScore >= 3);

  activeReports.forEach(report => {
    const lat = report.lastSeenLocation.latitude;
    const lng = report.lastSeenLocation.longitude;
    const statusText = getLocalizedStatusText(report.status);
    const photoUrl = report.photoUrl;
    const badgeHtml = getVerificationBadgeHtml(report);

    const popupContent = `
      <div class="map-popup-container" data-report-id="${report.id}">
        <div class="map-popup-header">
          <h4>${report.fullName}</h4>
          <span class="status-badge ${report.status.toLowerCase()}">${statusText}</span>
        </div>
        <div style="margin: 6px 0;">${badgeHtml}</div>
        ${getAvatarHtml(report.photoUrl, 'map-popup-image', report.fullName, '', 32)}
        <div class="map-popup-field">
          <strong>${t.popup_last_seen}</strong> ${report.lastSeenLocation.description}
        </div>
        ${report.medicalCondition ? `<div class="map-popup-medical"><strong>${t.popup_needs}</strong> ${report.medicalCondition}</div>` : ''}
        <div class="map-popup-footer">
          <span>${t.popup_reported_by} ${report.reportedBy.name.split(' ')[0]}</span>
          <span>${formatDate(report.reportedAt, state.lang)}</span>
        </div>
        <button type="button" class="popup-details-btn" onclick="openReportDetailsModal('${report.id}')">
          ${t.popup_view_details} (${report.timeline ? report.timeline.length : 0} ${t.popup_updates})
        </button>
      </div>
    `;

    const marker = L.marker([lat, lng], {
      icon: createCustomMarker(report)
    }).bindPopup(popupContent);

    marker.addTo(state.markerLayerGroup);
    state.markers[report.id] = marker;
  });
}

// 3. Sidebar Render & Filtering Logic
function getFilteredReports() {
  return state.reports.filter(report => {
    // Check search query
    const nameMatch = report.fullName.toLowerCase().includes(state.activeFilters.search.toLowerCase());
    const locMatch = report.lastSeenLocation.description.toLowerCase().includes(state.activeFilters.search.toLowerCase());
    const cedulaMatch = report.cedula && report.cedula.toLowerCase().includes(state.activeFilters.search.toLowerCase());
    const searchMatch = nameMatch || locMatch || cedulaMatch;

    // Check status filter
    const statusMatch = state.activeFilters.status === 'All' || report.status === state.activeFilters.status;

    return searchMatch && statusMatch;
  });
}

function renderSidebar() {
  const container = document.getElementById('people-list');
  if (!container) return;

  container.innerHTML = '';
  const t = translations[state.lang];

  if (state.activeTab === 'facilities') {
    renderFacilitiesSidebar(container, t);
    return;
  }
  
  // Only display approved/public records to the public
  const approvedReports = getFilteredReports().filter(r => r.triageStatus === 'Approved' || r.triageStatus === 'Public' || r.triageStatus === 'Verified' || r.verificationScore >= 3);

  if (approvedReports.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
        <p>${t.empty_state_no_results}</p>
      </div>
    `;
    return;
  }

  const fragment = document.createDocumentFragment();

  approvedReports.forEach(report => {
    const card = document.createElement('div');
    card.className = 'person-card';
    card.dataset.id = report.id;
    
    const statusText = getLocalizedStatusText(report.status);
    const badgeHtml = getVerificationBadgeHtml(report);

    card.innerHTML = `
      ${getAvatarHtml(report.photoUrl, 'person-avatar', report.fullName, '', 28)}
      <div class="person-info">
        <div>
          <div style="display: flex; justify-content: space-between; align-items: start;">
            <h3>${report.fullName}</h3>
            <span class="status-badge ${report.status.toLowerCase()}">${statusText}</span>
          </div>
          <div style="margin: 4px 0;">${badgeHtml}</div>
          <div class="location-desc">
            <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2a8 8 0 0 0-8 8c0 5.25 8 12 8 12s8-6.75 8-12a8 8 0 0 0-8-8z"/><circle cx="12" cy="10" r="3"/></svg>
            ${truncateText(report.lastSeenLocation.description, 42)}
          </div>
        </div>
        <div class="card-meta">
          <span>${t.card_by} ${report.reportedBy.name}</span>
          <span>${formatDate(report.reportedAt, state.lang)}</span>
        </div>
      </div>
    `;

    // Click behavior to pan map & focus marker
    card.addEventListener('click', () => {
      document.querySelectorAll('.person-card, .facility-card').forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
      
      const lat = report.lastSeenLocation.latitude;
      const lng = report.lastSeenLocation.longitude;
      
      if (state.map && state.mapVisible !== false) {
        state.map.setView([lat, lng], 15);
        const marker = state.markers[report.id];
        if (marker) {
          marker.openPopup();
        }
      }
      openReportDetailsModal(report.id);
    });

    fragment.appendChild(card);
  });

  container.appendChild(fragment);
}

function getPeopleForFacility(facility) {
  const approvedReports = state.reports.filter(r => r.triageStatus === 'Approved' || r.triageStatus === 'Public' || r.triageStatus === 'Verified' || r.verificationScore >= 3);
  return approvedReports.filter(report => {
    if (report.facilityId === facility.id) return true;
    const desc = (report.lastSeenLocation.description || '').toLowerCase();
    const facName = facility.name.toLowerCase();
    const shortName = facName.replace(/de la guaira/g, '').trim();
    return desc.includes(facName) || (shortName.length > 4 && desc.includes(shortName));
  });
}

function getFilteredFacilities() {
  return state.facilities.filter(fac => {
    const searchMatch = fac.name.toLowerCase().includes(state.activeFilters.search.toLowerCase()) ||
                        fac.address.toLowerCase().includes(state.activeFilters.search.toLowerCase()) ||
                        fac.type.toLowerCase().includes(state.activeFilters.search.toLowerCase());
    const typeMatch = state.activeFilters.facilityType === 'All' || fac.type === state.activeFilters.facilityType;
    return searchMatch && typeMatch;
  });
}

function renderFacilitiesSidebar(container, t) {
  const facilities = getFilteredFacilities();
  if (facilities.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18"></path><path d="M9 8h1"></path><path d="M9 12h1"></path><path d="M9 16h1"></path><path d="M14 8h1"></path><path d="M14 12h1"></path><path d="M14 16h1"></path><path d="M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16"></path></svg>
        <p>${t.fac_empty || 'No matching facilities found.'}</p>
      </div>
    `;
    return;
  }

  const fragment = document.createDocumentFragment();

  facilities.forEach(fac => {
    const card = document.createElement('div');
    card.className = 'facility-card';
    card.dataset.id = fac.id;

    const peopleHere = getPeopleForFacility(fac);
    
    const counts = { Hospitalized: 0, Found: 0, Deceased: 0, Safe: 0, Missing: 0 };
    peopleHere.forEach(p => {
      if (counts[p.status] !== undefined) counts[p.status]++;
      else counts.Found++;
    });

    const typeKey = `fac_type_${fac.type.toLowerCase().replace(/\s+/g, '_')}`;
    const typeText = t[typeKey] || fac.type;
    const typeIcon = fac.type === 'Hospital' ? '🏥' : (fac.type === 'Fast Clinic' || fac.type === 'Clinic' ? '⚕️' : (fac.type === 'Triage Clinic' ? '🚨' : (fac.type === 'Morgue' ? '⛪' : '⛺')));

    card.innerHTML = `
      <div class="facility-header">
        <div>
          <div class="facility-title">${typeIcon} ${fac.name}</div>
          <div class="location-desc" style="margin-top: 2px;">
            <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2a8 8 0 0 0-8 8c0 5.25 8 12 8 12s8-6.75 8-12a8 8 0 0 0-8-8z"/><circle cx="12" cy="10" r="3"/></svg>
            ${fac.address} <span style="color: var(--text-secondary); font-size: 0.75rem;">(${fac.region || APP_CONFIG.region}, ~${fac.distanceMiles || 0} mi)</span>
          </div>
        </div>
        <span class="facility-type-badge">${typeText}</span>
      </div>
      
      <div class="facility-counters">
        ${counts.Hospitalized > 0 ? `<span class="facility-counter" style="color: var(--status-hospital); border-color: var(--status-hospital);">🔴 ${counts.Hospitalized} ${getLocalizedStatusText('Hospitalized')}</span>` : ''}
        ${counts.Found > 0 ? `<span class="facility-counter" style="color: var(--status-found); border-color: var(--status-found);">🟢 ${counts.Found} ${getLocalizedStatusText('Found')}</span>` : ''}
        ${counts.Deceased > 0 ? `<span class="facility-counter" style="color: #ef4444; border-color: #ef4444;">⚫ ${counts.Deceased} ${getLocalizedStatusText('Deceased')}</span>` : ''}
        ${counts.Safe > 0 ? `<span class="facility-counter" style="color: var(--status-safe); border-color: var(--status-safe);">🔵 ${counts.Safe} ${getLocalizedStatusText('Safe')}</span>` : ''}
        ${counts.Missing > 0 ? `<span class="facility-counter" style="color: var(--status-missing); border-color: var(--status-missing);">🟡 ${counts.Missing} ${getLocalizedStatusText('Missing')}</span>` : ''}
        ${peopleHere.length === 0 ? `<span class="facility-counter" style="color: var(--text-muted);">0 Registros</span>` : ''}
      </div>

      <button type="button" class="facility-roster-btn">
        <span>${t.fac_roster_btn} (${peopleHere.length})</span>
        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"></polyline></svg>
      </button>
      
      <div class="facility-roster" style="display: none;"></div>
    `;

    const rosterBtn = card.querySelector('.facility-roster-btn');
    const rosterDiv = card.querySelector('.facility-roster');

    rosterBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const isHidden = rosterDiv.style.display === 'none';
      if (isHidden) {
        rosterDiv.style.display = 'flex';
        rosterDiv.innerHTML = '';
        if (peopleHere.length === 0) {
          rosterDiv.innerHTML = `<div style="font-size: 0.8rem; color: var(--text-muted); padding: 4px;">No hay personas registradas actualmente en este edificio.</div>`;
        } else {
          peopleHere.forEach(p => {
            const item = document.createElement('div');
            item.className = 'roster-item';
            item.innerHTML = `
              ${getAvatarHtml(p.photoUrl, 'roster-avatar', p.fullName, '', 18)}
              <div class="roster-info">
                <div class="roster-name">${p.fullName} <span style="font-size: 0.7rem; color: var(--text-muted);">(${getLocalizedStatusText(p.status)})</span></div>
                <div class="roster-notes">${truncateText(p.medicalCondition || p.lastSeenLocation.description, 45)}</div>
              </div>
            `;
            item.addEventListener('click', (ev) => {
              ev.stopPropagation();
              state.map.setView([p.lastSeenLocation.latitude, p.lastSeenLocation.longitude], 17);
              const m = state.markers[p.id];
              if (m) m.openPopup();
            });
            rosterDiv.appendChild(item);
          });
        }
      } else {
        rosterDiv.style.display = 'none';
      }
    });

    card.addEventListener('click', () => {
      document.querySelectorAll('.facility-card, .person-card').forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
      if (state.mapVisible === false) {
        applyMapView(true);
      }
      if (state.map) {
        state.map.setView([fac.latitude, fac.longitude], 16);
        const m = state.markers[`fac-${fac.id}`];
        if (m) m.openPopup();
      }
    });

    fragment.appendChild(card);
  });

  container.appendChild(fragment);
}

// 4. Input & Interactive Event Handling
function initEventListeners() {
  // Search filter typing
  const searchInput = document.getElementById('search-box');
  if (searchInput) {
    let searchTimeout;
    searchInput.addEventListener('input', (e) => {
      state.activeFilters.search = e.target.value;
      clearTimeout(searchTimeout);
      searchTimeout = setTimeout(() => {
        renderSidebar();
        renderMapMarkers();
      }, 200);
    });
  }

  // Sidebar tab clicks
  document.querySelectorAll('.sidebar-tab').forEach(tabBtn => {
    tabBtn.addEventListener('click', () => {
      document.querySelectorAll('.sidebar-tab').forEach(t => t.classList.remove('active'));
      tabBtn.classList.add('active');
      
      state.activeTab = tabBtn.dataset.tab;
      
      const peopleFilters = document.getElementById('people-filters');
      const facilityFilters = document.getElementById('facility-filters');
      
      if (state.activeTab === 'facilities') {
        if (peopleFilters) peopleFilters.style.display = 'none';
        if (facilityFilters) facilityFilters.style.display = 'flex';
      } else {
        if (peopleFilters) peopleFilters.style.display = 'flex';
        if (facilityFilters) facilityFilters.style.display = 'none';
      }
      
      renderSidebar();
      renderMapMarkers();
    });
  });

  // Filter pill clicks
  document.querySelectorAll('.filter-pill').forEach(pill => {
    pill.addEventListener('click', (e) => {
      if (pill.dataset.status !== undefined) {
        document.querySelectorAll('#people-filters .filter-pill').forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        state.activeFilters.status = pill.dataset.status;
      } else if (pill.dataset.facilityType !== undefined) {
        document.querySelectorAll('#facility-filters .filter-pill').forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        state.activeFilters.facilityType = pill.dataset.facilityType;
      }
      renderSidebar();
      renderMapMarkers();
    });
  });

  // Modal Open/Close Controls
  const openModalBtn = document.getElementById('btn-open-form');
  const closeModalBtn = document.getElementById('btn-close-form');
  const cancelFormBtn = document.getElementById('btn-cancel-form');
  const modalOverlay = document.getElementById('form-modal');

  if (openModalBtn && modalOverlay) {
    openModalBtn.addEventListener('click', () => {
      modalOverlay.style.display = 'flex';
      resetForm();
    });
  }

  const closeForm = () => {
    if (modalOverlay) modalOverlay.style.display = 'none';
    disablePinningMode();
  };

  if (closeModalBtn) closeModalBtn.addEventListener('click', closeForm);
  if (cancelFormBtn) cancelFormBtn.addEventListener('click', closeForm);

  // Interactive Location Pin Selection click
  const pickLocationBtn = document.getElementById('btn-pick-location');
  if (pickLocationBtn) {
    pickLocationBtn.addEventListener('click', () => {
      enablePinningMode();
    });
  }

  // Form submit handler
  const reportForm = document.getElementById('reportForm') || document.getElementById('report-intake-form');
  if (reportForm) {
    reportForm.addEventListener('submit', (e) => {
      e.preventDefault();
      submitReportForm(reportForm, closeForm);
    });
  }

  // Layer 1: Real-time duplicate checking on name and cedula inputs
  const nameInputEl = document.getElementById('reportFullName') || document.getElementById('name-input');
  const cedulaInputEl = document.getElementById('reportCedula');
  
  const handleDuplicateCheck = () => {
    const nameVal = nameInputEl ? nameInputEl.value.trim() : '';
    const cedulaVal = cedulaInputEl ? cedulaInputEl.value.trim() : '';
    
    if (nameVal.length < 3 && cedulaVal.length < 3) {
      const warnCard = document.getElementById('duplicateWarningCard');
      if (warnCard) warnCard.style.display = 'none';
      return;
    }
    
    const matched = reportsData.find(report => {
      if (cedulaVal.length >= 3 && report.cedula && normalizeString(report.cedula) === normalizeString(cedulaVal)) {
        return true;
      }
      if (nameVal.length >= 3 && calculateSimilarity(report.fullName, nameVal) > 80) {
        return true;
      }
      return false;
    });
    
    const warnCard = document.getElementById('duplicateWarningCard');
    const warnContent = document.getElementById('duplicateWarningContent');
    const btnSwitch = document.getElementById('btnSwitchToUpdate');
    
    if (matched && warnCard && warnContent) {
      warnCard.style.display = 'block';
      const statusText = getLocalizedStatusText(matched.status);
      warnContent.innerHTML = `
        <div class="duplicate-match-info">
          <strong>Coincidencia Encontrada / Match Found:</strong> ${matched.fullName} ${matched.cedula ? `(Cédula: ${matched.cedula})` : ''}<br>
          <strong>Estado / Status:</strong> <span class="status-badge ${matched.status.toLowerCase()}">${statusText}</span><br>
          <strong>Último Lugar Visto / Last Seen:</strong> ${matched.lastSeenLocation.description}
        </div>
      `;
      
      if (btnSwitch) {
        btnSwitch.onclick = (e) => {
          e.preventDefault();
          closeForm();
          openSightingModal(matched.id);
        };
      }
    } else if (warnCard) {
      warnCard.style.display = 'none';
    }
  };
  
  if (nameInputEl) nameInputEl.addEventListener('input', handleDuplicateCheck);
  if (cedulaInputEl) cedulaInputEl.addEventListener('input', handleDuplicateCheck);

  // Report Details Modal close controls
  const closeDetailsBtn = document.getElementById('btn-close-details');
  const detailsModal = document.getElementById('report-details-modal');
  if (closeDetailsBtn && detailsModal) {
    closeDetailsBtn.addEventListener('click', () => {
      state.currentOpenReportId = null;
      detailsModal.style.display = 'none';
    });
  }
  
  // Add Sighting Modal close controls
  const closeSightingBtn = document.getElementById('btn-close-sighting');
  const cancelSightingBtn = document.getElementById('btn-cancel-sighting');
  const sightingModal = document.getElementById('sighting-modal');
  const closeSighting = () => {
    if (sightingModal) sightingModal.style.display = 'none';
  };
  if (closeSightingBtn) closeSightingBtn.addEventListener('click', closeSighting);
  if (cancelSightingBtn) cancelSightingBtn.addEventListener('click', closeSighting);
  
  // Sighting Form Submit
  const sightingForm = document.getElementById('sighting-form');
  if (sightingForm) {
    sightingForm.addEventListener('submit', (e) => {
      e.preventDefault();
      submitSightingForm();
    });
  }

  // Theme Toggle Button
  const themeToggleBtn = document.getElementById('btn-theme-toggle');
  if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', () => {
      const nextTheme = state.theme === 'light' ? 'dark' : 'light';
      applyTheme(nextTheme);
    });
  }

  // Language Toggle Button
  const langToggleBtn = document.getElementById('btn-lang-toggle');
  if (langToggleBtn) {
    langToggleBtn.addEventListener('click', () => {
      const nextLang = state.lang === 'es' ? 'en' : 'es';
      applyLanguage(nextLang);
    });
  }

  // Map Toggle Button
  const mapToggleBtn = document.getElementById('btn-map-toggle');
  if (mapToggleBtn) {
    mapToggleBtn.addEventListener('click', () => {
      applyMapView(!state.mapVisible);
    });
  }
}

// Handle Map Pin Selection workflow
function enablePinningMode() {
  state.pinningMode = true;
  if (state.mapVisible === false) {
    applyMapView(true);
  }
  const pickerText = document.getElementById('btn-pick-location-text');
  if (pickerText) {
    pickerText.textContent = translations[state.lang].btn_pick_location_active;
  }
  document.getElementById('btn-pick-location').classList.add('pinned');
  
  // Close modal temporarily to allow clean view of map
  document.getElementById('form-modal').style.opacity = '0';
  document.getElementById('form-modal').style.pointerEvents = 'none';
}

function setPinLocation(lat, lng) {
  document.getElementById('lat-input').value = lat.toFixed(6);
  document.getElementById('lng-input').value = lng.toFixed(6);

  // Manage placement of visual pin placement marker
  if (state.tempPinMarker) {
    state.map.removeLayer(state.tempPinMarker);
  }

  state.tempPinMarker = L.marker([lat, lng], {
    draggable: true
  }).addTo(state.map);

  // Handle marker dragging updates
  state.tempPinMarker.on('dragend', function (event) {
    const position = event.target.getLatLng();
    document.getElementById('lat-input').value = position.lat.toFixed(6);
    document.getElementById('lng-input').value = position.lng.toFixed(6);
  });

  disablePinningMode();
}

function disablePinningMode() {
  state.pinningMode = false;
  const pickerBtn = document.getElementById('btn-pick-location');
  const pickerText = document.getElementById('btn-pick-location-text');
  
  if (pickerBtn) {
    pickerBtn.classList.remove('pinned');
  }
  if (pickerText) {
    pickerText.textContent = translations[state.lang].btn_pick_location_done;
  }

  // Return user focus to form modal
  const formModal = document.getElementById('form-modal');
  if (formModal) {
    formModal.style.opacity = '1';
    formModal.style.pointerEvents = 'auto';
  }
}

// Intake Form Submission Execution
async function submitReportForm(formElement, callback) {
  const nameInput = document.getElementById('reportFullName') || document.getElementById('name-input');
  const fullName = nameInput ? nameInput.value.trim() : '';
  const cedulaEl = document.getElementById('reportCedula');
  const cedula = cedulaEl ? cedulaEl.value.trim() : null;
  const status = document.getElementById('status-input').value;
  const lat = parseFloat(document.getElementById('lat-input').value);
  const lng = parseFloat(document.getElementById('lng-input').value);
  const locationDesc = document.getElementById('loc-desc-input').value.trim();
  const photoUrlInput = document.getElementById('photo-url-input').value.trim();
  const reporterName = document.getElementById('reporter-name-input').value.trim();
  const reporterContact = document.getElementById('reporter-contact-input').value.trim();
  const medicalCondition = document.getElementById('medical-input').value.trim();
  const facilityInput = document.getElementById('facility-input');
  const facilityId = facilityInput && facilityInput.value ? facilityInput.value : null;

  // Basic check validation
  if (!fullName || !status || isNaN(lat) || isNaN(lng) || !locationDesc || !reporterName || !reporterContact) {
    alert(translations[state.lang].alert_missing_fields);
    return;
  }

  // Layer 2: Algorithmic Fuzzy Matching & Deduplication checking
  const potentialDuplicates = [];
  reportsData.forEach(existing => {
    const cedulaMatch = cedula && existing.cedula && normalizeString(existing.cedula) === normalizeString(cedula);
    const nameSimilarity = calculateSimilarity(existing.fullName, fullName);
    if (cedulaMatch || nameSimilarity > 80) {
      if (!potentialDuplicates.includes(existing.id)) {
        potentialDuplicates.push(existing.id);
      }
    }
  });

  const newReport = {
    id: Date.now().toString(),
    fullName,
    cedula: cedula || null,
    status,
    facilityId: facilityId || null,
    lastSeenLocation: {
      latitude: lat,
      longitude: lng,
      description: locationDesc
    },
    photoUrl: resolvePhotoUrl(photoUrlInput) || null,
    reportedAt: new Date().toISOString(),
    reportedBy: {
      name: reporterName,
      contact: reporterContact
    },
    medicalCondition: medicalCondition || null,
    triageStatus: 'Pending', // Requires admin triage approval
    potentialDuplicates: potentialDuplicates,
    verificationScore: 0,
    upvotes: 0,
    flags: 0,
    timeline: [
      {
        id: 'init_' + Date.now(),
        timestamp: new Date().toISOString(),
        type: 'created',
        content: `Reporte inicial registrado por ${reporterName} (${reporterContact}). Estado: ${getLocalizedStatusText(status)}. ${locationDesc}`,
        authorToken: getOrGenerateUserToken(),
        reporter: reporterName
      }
    ]
  };

  if (supabaseClient) {
    try {
      const { error } = await supabaseClient
        .from('reports')
        .insert([jsToDb(newReport)]);
        
      if (error) {
        console.error("Supabase insert error:", error);
        alert(translations[state.lang].alert_cloud_error + error.message);
      } else {
        // Successfully inserted to Supabase!
        state.reports.push(newReport);
        saveToLocalStorage();
        alert(translations[state.lang].alert_success);
        resetForm();
        callback();
        return;
      }
    } catch (err) {
      console.error("Supabase insert exception:", err);
    }
  }

  state.reports.push(newReport);
  saveToLocalStorage();
  
  alert(translations[state.lang].alert_success);
  
  resetForm();
  callback();
}

function resetForm() {
  document.getElementById('report-intake-form').reset();
  document.getElementById('lat-input').value = '';
  document.getElementById('lng-input').value = '';
  
  const pickerBtn = document.getElementById('btn-pick-location');
  const pickerText = document.getElementById('btn-pick-location-text');
  
  if (pickerBtn) {
    pickerBtn.className = 'location-picker-indicator';
  }
  if (pickerText) {
    pickerText.textContent = translations[state.lang].btn_pick_location;
  }

  if (state.tempPinMarker) {
    state.map.removeLayer(state.tempPinMarker);
    state.tempPinMarker = null;
  }
}

// 5. Utility Formatting Helpers
function formatDate(dateString, lang = 'es') {
  const date = new Date(dateString);
  const locale = lang === 'es' ? 'es-VE' : 'en-US';
  return date.toLocaleDateString(locale, { 
    month: 'short', 
    day: 'numeric', 
    hour: '2-digit', 
    minute: '2-digit' 
  });
}

function truncateText(text, length) {
  if (text.length <= length) return text;
  return text.substring(0, length) + '...';
}
