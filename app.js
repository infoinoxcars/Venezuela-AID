// Alerta La Guaira - Core Application Logic

// Constants from Config
const LOCAL_STORAGE_KEY = APP_CONFIG.localStorageKey;
const SEED_DATA_PATH = APP_CONFIG.seedDataPath;
const MAP_CENTER = APP_CONFIG.mapCenter;
const MAP_ZOOM = APP_CONFIG.mapZoom;

// App State
let state = {
  reports: [],
  map: null,
  tileLayer: null,
  markers: {},
  markerLayerGroup: null,
  activeFilters: {
    search: '',
    status: 'All'
  },
  pinningMode: false,
  tempPinMarker: null,
  theme: localStorage.getItem('theme') || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'),
  lang: localStorage.getItem('lang') || 'es'
};

const translations = {
  es: {
    brand_title: `${APP_CONFIG.appNameBase.toUpperCase()} ${APP_CONFIG.region.toUpperCase()}`,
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
    
    // Theme
    toggle_theme_light: "Modo Claro",
    toggle_theme_dark: "Modo Oscuro",
    toggle_theme: "Cambiar tema"
  },
  en: {
    brand_title: `${APP_CONFIG.appNameBase.toUpperCase()} ${APP_CONFIG.region.toUpperCase()}`,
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
    
    // Theme
    toggle_theme_light: "Light Mode",
    toggle_theme_dark: "Dark Mode",
    toggle_theme: "Toggle Theme"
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

  const baseTitle = `${APP_CONFIG.appNameBase} ${APP_CONFIG.region}`;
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

  renderSidebar();
  renderMapMarkers();
}

function getLocalizedStatusText(status) {
  const statusKey = `status_${status.toLowerCase()}`;
  const lang = state.lang || 'es';
  if (translations[lang] && translations[lang][statusKey]) {
    return translations[lang][statusKey];
  }
  return status;
}

// Initialize Application
document.addEventListener('DOMContentLoaded', async () => {
  await initData();
  initMap();
  applyTheme(state.theme);
  applyLanguage(state.lang);
  initEventListeners();
});

// 1. Data Initialization & Storage Operations
async function initData() {
  const localData = localStorage.getItem(LOCAL_STORAGE_KEY);
  if (localData) {
    try {
      state.reports = JSON.parse(localData);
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
}

function saveToLocalStorage() {
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state.reports));
}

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

// Populate Leaflet Map Markers
function renderMapMarkers() {
  if (!state.map) return;
  if (!state.markerLayerGroup) {
    state.markerLayerGroup = L.layerGroup().addTo(state.map);
  }
  // Clear existing markers via batch operation on the layer group
  state.markerLayerGroup.clearLayers();
  state.markers = {};

  // Filter for approved reports and current filter criteria
  const activeReports = getFilteredReports().filter(r => r.triageStatus === 'Approved');

  activeReports.forEach(report => {
    const lat = report.lastSeenLocation.latitude;
    const lng = report.lastSeenLocation.longitude;
    const t = translations[state.lang];
    const statusText = getLocalizedStatusText(report.status);
    const photoUrl = report.photoUrl;

    const popupContent = `
      <div class="map-popup-container">
        <div class="map-popup-header">
          <h4>${report.fullName}</h4>
          <span class="status-badge ${report.status.toLowerCase()}">${statusText}</span>
        </div>
        ${photoUrl ? `<img src="${photoUrl}" class="map-popup-image" alt="${report.fullName}">` : ''}
        <div class="map-popup-field">
          <strong>${t.popup_last_seen}</strong> ${report.lastSeenLocation.description}
        </div>
        ${report.medicalCondition ? `<div class="map-popup-medical"><strong>${t.popup_needs}</strong> ${report.medicalCondition}</div>` : ''}
        <div class="map-popup-footer">
          <span>${t.popup_reported_by} ${report.reportedBy.name.split(' ')[0]}</span>
          <span>${formatDate(report.reportedAt, state.lang)}</span>
        </div>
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
    const searchMatch = nameMatch || locMatch;

    // Check status filter
    const statusMatch = state.activeFilters.status === 'All' || report.status === state.activeFilters.status;

    return searchMatch && statusMatch;
  });
}

function renderSidebar() {
  const container = document.getElementById('people-list');
  if (!container) return;

  container.innerHTML = '';
  
  // Only display approved records to the public
  const approvedReports = getFilteredReports().filter(r => r.triageStatus === 'Approved');
  const t = translations[state.lang];

  if (approvedReports.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
        <p>${t.empty_state_no_results}</p>
      </div>
    `;
    return;
  }

  approvedReports.forEach(report => {
    const card = document.createElement('div');
    card.className = 'person-card';
    card.dataset.id = report.id;
    
    const photoSrc = report.photoUrl || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=200';
    const statusText = getLocalizedStatusText(report.status);

    card.innerHTML = `
      <img src="${photoSrc}" class="person-avatar" alt="${report.fullName}">
      <div class="person-info">
        <div>
          <div style="display: flex; justify-content: space-between; align-items: start;">
            <h3>${report.fullName}</h3>
            <span class="status-badge ${report.status.toLowerCase()}">${statusText}</span>
          </div>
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
      document.querySelectorAll('.person-card').forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
      
      const lat = report.lastSeenLocation.latitude;
      const lng = report.lastSeenLocation.longitude;
      
      state.map.setView([lat, lng], 15);
      
      const marker = state.markers[report.id];
      if (marker) {
        marker.openPopup();
      }
    });

    container.appendChild(card);
  });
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

  // Filter pill clicks
  document.querySelectorAll('.filter-pill').forEach(pill => {
    pill.addEventListener('click', (e) => {
      document.querySelectorAll('.filter-pill').forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      
      state.activeFilters.status = pill.dataset.status;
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
  const reportForm = document.getElementById('report-intake-form');
  if (reportForm) {
    reportForm.addEventListener('submit', (e) => {
      e.preventDefault();
      submitReportForm(reportForm, closeForm);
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
}

// Handle Map Pin Selection workflow
function enablePinningMode() {
  state.pinningMode = true;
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
function submitReportForm(formElement, callback) {
  const fullName = document.getElementById('name-input').value.trim();
  const status = document.getElementById('status-input').value;
  const lat = parseFloat(document.getElementById('lat-input').value);
  const lng = parseFloat(document.getElementById('lng-input').value);
  const locationDesc = document.getElementById('loc-desc-input').value.trim();
  const photoUrlInput = document.getElementById('photo-url-input').value.trim();
  const reporterName = document.getElementById('reporter-name-input').value.trim();
  const reporterContact = document.getElementById('reporter-contact-input').value.trim();
  const medicalCondition = document.getElementById('medical-input').value.trim();

  // Basic check validation
  if (!fullName || !status || isNaN(lat) || isNaN(lng) || !locationDesc || !reporterName || !reporterContact) {
    alert(translations[state.lang].alert_missing_fields);
    return;
  }

  const newReport = {
    id: Date.now().toString(),
    fullName,
    status,
    lastSeenLocation: {
      latitude: lat,
      longitude: lng,
      description: locationDesc
    },
    photoUrl: photoUrlInput || null,
    reportedAt: new Date().toISOString(),
    reportedBy: {
      name: reporterName,
      contact: reporterContact
    },
    medicalCondition: medicalCondition || null,
    triageStatus: 'Pending' // Requires admin triage approval
  };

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
