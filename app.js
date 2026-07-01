// Crisis-Map La Guaira - Core Application Logic

// Constants
const LOCAL_STORAGE_KEY = 'crisis_reports';
const SEED_DATA_PATH = './data/reports.json';
const MAP_CENTER = [10.6012, -66.9312]; // La Guaira, Venezuela
const MAP_ZOOM = 13;

// App State
let state = {
  reports: [],
  map: null,
  markers: {},
  activeFilters: {
    search: '',
    status: 'All'
  },
  pinningMode: false,
  tempPinMarker: null
};

// Initialize Application
document.addEventListener('DOMContentLoaded', async () => {
  await initData();
  initMap();
  initEventListeners();
  renderSidebar();
  renderMapMarkers();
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
    zoomControl: false // Custom position zoom control
  }).setView(MAP_CENTER, MAP_ZOOM);

  // Custom Zoom Control Position
  L.control.zoom({
    position: 'bottomright'
  }).addTo(state.map);

  // CartoDB Dark Matter Tile Layer (Modern dark theme tile set)
  L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
    subdomains: 'abcd',
    maxZoom: 20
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
  // Clear existing markers
  Object.values(state.markers).forEach(marker => state.map.removeLayer(marker));
  state.markers = {};

  // Filter for approved reports and current filter criteria
  const activeReports = getFilteredReports().filter(r => r.triageStatus === 'Approved');

  activeReports.forEach(report => {
    const lat = report.lastSeenLocation.latitude;
    const lng = report.lastSeenLocation.longitude;

    const popupContent = `
      <div style="font-family: 'Outfit', sans-serif; min-width: 220px; color:#f8fafc; padding: 4px;">
        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px;">
          <h4 style="margin: 0; font-size: 1.05rem; font-weight: 600;">${report.fullName}</h4>
          <span class="status-badge ${report.status.toLowerCase()}" style="font-size: 0.65rem;">${report.status}</span>
        </div>
        ${report.photoUrl ? `<img src="${report.photoUrl}" style="width: 100%; height: 110px; object-fit: cover; border-radius: 8px; margin-bottom: 8px; border: 1px solid rgba(255,255,255,0.1);" alt="${report.fullName}">` : ''}
        <div style="font-size: 0.8rem; color: #94a3b8; margin-bottom: 6px;">
          <strong>Last Seen:</strong> ${report.lastSeenLocation.description}
        </div>
        ${report.medicalCondition ? `<div style="font-size: 0.8rem; color: #fca5a5; margin-bottom: 6px; padding: 4px 6px; background: rgba(239, 68, 68, 0.1); border-radius: 4px;"><strong>Needs:</strong> ${report.medicalCondition}</div>` : ''}
        <div style="font-size: 0.7rem; color: #64748b; margin-top: 6px; border-top: 1px solid rgba(255,255,255,0.05); padding-top: 6px; display: flex; justify-content: space-between;">
          <span>Reported by: ${report.reportedBy.name.split(' ')[0]}</span>
          <span>${formatDate(report.reportedAt)}</span>
        </div>
      </div>
    `;

    const marker = L.marker([lat, lng], {
      icon: createCustomMarker(report)
    }).bindPopup(popupContent);

    marker.addTo(state.map);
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

  if (approvedReports.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
        <p>No matching reports found.</p>
      </div>
    `;
    return;
  }

  approvedReports.forEach(report => {
    const card = document.createElement('div');
    card.className = 'person-card';
    card.dataset.id = report.id;
    
    const photoSrc = report.photoUrl || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=200';

    card.innerHTML = `
      <img src="${photoSrc}" class="person-avatar" alt="${report.fullName}">
      <div class="person-info">
        <div>
          <div style="display: flex; justify-content: space-between; align-items: start;">
            <h3>${report.fullName}</h3>
            <span class="status-badge ${report.status.toLowerCase()}">${report.status}</span>
          </div>
          <div class="location-desc">
            <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2a8 8 0 0 0-8 8c0 5.25 8 12 8 12s8-6.75 8-12a8 8 0 0 0-8-8z"/><circle cx="12" cy="10" r="3"/></svg>
            ${truncateText(report.lastSeenLocation.description, 42)}
          </div>
        </div>
        <div class="card-meta">
          <span>By: ${report.reportedBy.name}</span>
          <span>${formatDate(report.reportedAt)}</span>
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
    searchInput.addEventListener('input', (e) => {
      state.activeFilters.search = e.target.value;
      renderSidebar();
      renderMapMarkers();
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
}

// Handle Map Pin Selection workflow
function enablePinningMode() {
  state.pinningMode = true;
  document.getElementById('btn-pick-location').textContent = 'Click on the Map to Drop Pin...';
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
  if (pickerBtn) {
    pickerBtn.textContent = 'Pin Picked ✓ Re-Pin Location';
    pickerBtn.classList.remove('pinned');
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
    alert('Please fill out all required fields and pick a coordinate on the map.');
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
  
  alert('Report Submitted! It is currently in the verification queue. A system administrator will review it before it goes live on the public map.');
  
  resetForm();
  callback();
}

function resetForm() {
  document.getElementById('report-intake-form').reset();
  document.getElementById('lat-input').value = '';
  document.getElementById('lng-input').value = '';
  
  const pickerBtn = document.getElementById('btn-pick-location');
  if (pickerBtn) {
    pickerBtn.textContent = 'Pin Location on Map';
    pickerBtn.className = 'location-picker-indicator';
  }

  if (state.tempPinMarker) {
    state.map.removeLayer(state.tempPinMarker);
    state.tempPinMarker = null;
  }
}

// 5. Utility Formatting Helpers
function formatDate(dateString) {
  const date = new Date(dateString);
  return date.toLocaleDateString(undefined, { 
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
