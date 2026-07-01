// Alerta La Guaira - Admin Dashboard Logic

const LOCAL_STORAGE_KEY = APP_CONFIG.localStorageKey;
const SEED_DATA_PATH = APP_CONFIG.seedDataPath;

let reports = [];
let state = {
  theme: localStorage.getItem('theme') || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'),
  lang: localStorage.getItem('lang') || 'es'
};

const translations = {
  es: {
    brand_title: `${APP_CONFIG.appNameBase.toUpperCase()} ${APP_CONFIG.region.toUpperCase()} - PANEL DE CONTROL`,
    brand_subtitle: "Consola de Voluntarios",
    btn_back_map: "Volver al Mapa Público",
    metric_title: "Métricas del Registro",
    metric_total: "Total Reportes:",
    metric_pending: "Pendientes Triage:",
    metric_approved: "Aprobados (En Mapa):",
    metric_rejected: "Rechazados:",
    db_title: "Herramientas de Base de Datos",
    db_desc: "Descarga la base de datos local en formato JSON para sincronizarla y guardarla en el repositorio de GitHub.",
    btn_download: "Descargar JSON (Sincronizar)",
    btn_reset: "Restablecer Base Semilla",
    queue_title: "Cola de Validación Pendiente (Triage)",
    table_photo: "Foto",
    table_name: "Nombre Completo",
    table_status: "Estado",
    table_location: "Último Lugar Visto / Coordenadas",
    table_reporter: "Reportado Por / Fecha",
    table_actions: "Acciones",
    btn_approve: "Aprobar",
    btn_reject: "Rechazar",
    queue_empty: "No hay reportes pendientes de triage.",
    queue_empty_desc: "Los nuevos reportes enviados por el formulario público aparecerán aquí.",
    confirm_reset: "¿Está seguro de que desea restablecer todos los reportes a la base de datos semilla predeterminada? Se eliminarán los envíos personalizados.",
    reset_success: "Restablecimiento de la base de datos exitoso.",
    table_loading: "Cargando cola de triage...",
    needs_label: "Necesita:",
    
    // Status
    status_missing: "Desaparecido",
    status_found: "Encontrado (Requiere Triage)",
    status_hospitalized: "Hospitalizado",
    status_safe: "Sano y Salvo",
    status_deceased: "Fallecido",
    
    // Theme
    toggle_theme_light: "Modo Claro",
    toggle_theme_dark: "Modo Oscuro",
    toggle_theme: "Cambiar tema"
  },
  en: {
    brand_title: `${APP_CONFIG.appNameBase.toUpperCase()} ${APP_CONFIG.region.toUpperCase()} - CONTROL PANEL`,
    brand_subtitle: "Volunteer Console",
    btn_back_map: "Back to Public Map",
    metric_title: "Registry Metrics",
    metric_total: "Total Reports:",
    metric_pending: "Pending Triage:",
    metric_approved: "Approved (On Map):",
    metric_rejected: "Rejected:",
    db_title: "Database Tools",
    db_desc: "Download the local database in JSON format to sync and save it to the GitHub repository.",
    btn_download: "Download JSON (Sync)",
    btn_reset: "Reset Seed Database",
    queue_title: "Pending Validation Queue (Triage)",
    table_photo: "Photo",
    table_name: "Full Name",
    table_status: "Status",
    table_location: "Last Seen Location / Coordinates",
    table_reporter: "Reported By / Date",
    table_actions: "Actions",
    btn_approve: "Approve",
    btn_reject: "Reject",
    queue_empty: "No pending reports to triage.",
    queue_empty_desc: "New reports submitted by the public form will appear here.",
    confirm_reset: "Are you sure you want to reset all reports back to the default seed database? Any custom submissions will be deleted.",
    reset_success: "Database reset successful.",
    table_loading: "Loading triage queue...",
    needs_label: "Needs:",
    
    // Status
    status_missing: "Missing",
    status_found: "Found (Requires Triage)",
    status_hospitalized: "Hospitalized",
    status_safe: "Safe and Sound",
    status_deceased: "Deceased",
    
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
}

function applyLanguage(lang) {
  state.lang = lang;
  document.documentElement.lang = lang;
  localStorage.setItem('lang', lang);

  const baseTitle = `${APP_CONFIG.appNameBase} ${APP_CONFIG.region}`;
  const suffix = lang === 'es' ? 'Panel de Triage' : 'Triage Panel';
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
      el.textContent = translations[lang][key];
    }
  });

  renderTriageQueue();
}

function getLocalizedStatusText(status) {
  const statusKey = `status_${status.toLowerCase()}`;
  const lang = state.lang || 'es';
  if (translations[lang] && translations[lang][statusKey]) {
    return translations[lang][statusKey];
  }
  return status;
}

document.addEventListener('DOMContentLoaded', async () => {
  await loadReports();
  applyTheme(state.theme);
  applyLanguage(state.lang);
  updateStats();
  initEventListeners();
});

// Load records from local storage or remote seed
async function loadReports() {
  const localData = localStorage.getItem(LOCAL_STORAGE_KEY);
  if (localData) {
    try {
      reports = JSON.parse(localData);
      return;
    } catch (e) {
      console.error('Failed to parse local storage records, resetting...', e);
    }
  }

  try {
    const response = await fetch(SEED_DATA_PATH);
    if (response.ok) {
      reports = await response.json();
      saveReports();
    } else {
      reports = [];
    }
  } catch (err) {
    console.error('Failed to load seed dataset:', err);
    reports = [];
  }
}

function saveReports() {
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(reports));
}

// Compute and render summary counts
function updateStats() {
  const total = reports.length;
  const pending = reports.filter(r => r.triageStatus === 'Pending').length;
  const approved = reports.filter(r => r.triageStatus === 'Approved').length;
  const rejected = reports.filter(r => r.triageStatus === 'Rejected').length;

  document.getElementById('stat-total').textContent = total;
  document.getElementById('stat-pending').textContent = pending;
  document.getElementById('stat-approved').textContent = approved;
  document.getElementById('stat-rejected').textContent = rejected;
}

// Render the queue table list
function renderTriageQueue() {
  const tableBody = document.getElementById('triage-tbody');
  if (!tableBody) return;

  const pendingReports = reports.filter(r => r.triageStatus === 'Pending');
  const t = translations[state.lang];

  if (pendingReports.length === 0) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="6" class="triage-empty">
          <p style="font-size: 1rem; margin-bottom: 8px;">${t.queue_empty}</p>
          <span style="font-size: 0.8rem; color: var(--text-muted);">${t.queue_empty_desc}</span>
        </td>
      </tr>
    `;
    return;
  }

  tableBody.innerHTML = '';
  
  pendingReports.forEach(report => {
    const tr = document.createElement('tr');
    
    const photoSrc = report.photoUrl || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=200';
    const locationStr = `${report.lastSeenLocation.description} (${report.lastSeenLocation.latitude.toFixed(4)}, ${report.lastSeenLocation.longitude.toFixed(4)})`;
    const statusText = getLocalizedStatusText(report.status);

    tr.innerHTML = `
      <td>
        <img src="${photoSrc}" class="triage-avatar" alt="${report.fullName}">
      </td>
      <td>
        <div style="font-weight: 600;">${report.fullName}</div>
        <div style="font-size: 0.75rem; color: var(--text-secondary); margin-top: 4px;">ID: ${report.id}</div>
      </td>
      <td>
        <span class="status-badge ${report.status.toLowerCase()}">${statusText}</span>
      </td>
      <td>
        <div>${locationStr}</div>
        ${report.medicalCondition ? `<div style="font-size: 0.8rem; color: var(--status-missing); margin-top: 4px; padding: 2px 6px; background: var(--status-missing-bg); border-radius: 4px; width: fit-content;">${t.needs_label} ${report.medicalCondition}</div>` : ''}
      </td>
      <td>
        <div style="font-weight: 500;">${report.reportedBy.name}</div>
        <div style="font-size: 0.75rem; color: var(--text-secondary);">${report.reportedBy.contact}</div>
        <div style="font-size: 0.7rem; color: var(--text-muted); margin-top: 4px;">${formatDate(report.reportedAt, state.lang)}</div>
      </td>
      <td>
        <div class="triage-actions">
          <button class="btn btn-sm btn-approve" onclick="approveReport('${report.id}')">${t.btn_approve}</button>
          <button class="btn btn-sm btn-reject" onclick="rejectReport('${report.id}')">${t.btn_reject}</button>
        </div>
      </td>
    `;
    tableBody.appendChild(tr);
  });
}

// Action Handlers (exposed globally for HTML onclick attributes)
window.approveReport = function(id) {
  const reportIndex = reports.findIndex(r => r.id === id);
  if (reportIndex !== -1) {
    reports[reportIndex].triageStatus = 'Approved';
    saveReports();
    updateStats();
    renderTriageQueue();
  }
};

window.rejectReport = function(id) {
  const reportIndex = reports.findIndex(r => r.id === id);
  if (reportIndex !== -1) {
    reports[reportIndex].triageStatus = 'Rejected';
    saveReports();
    updateStats();
    renderTriageQueue();
  }
};

// Interactive Operations & Navigation
function initEventListeners() {
  // Download Database Sync Payload
  const downloadBtn = document.getElementById('btn-download-db');
  if (downloadBtn) {
    downloadBtn.addEventListener('click', () => {
      exportDatabase();
    });
  }

  // Reset to original seed database (for testing)
  const resetBtn = document.getElementById('btn-reset-db');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      if (confirm(translations[state.lang].confirm_reset)) {
        localStorage.removeItem(LOCAL_STORAGE_KEY);
        loadReports().then(() => {
          updateStats();
          renderTriageQueue();
          alert(translations[state.lang].reset_success);
        });
      }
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

// Convert state back to file payload for download
function exportDatabase() {
  const jsonStr = JSON.stringify(reports, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  
  const a = document.createElement('a');
  a.href = url;
  a.download = 'reports.json';
  document.body.appendChild(a);
  a.click();
  
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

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
