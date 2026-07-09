// Alertave - Community Audit & Data Export Dashboard Logic (v2.0)

const LOCAL_STORAGE_KEY = APP_CONFIG.localStorageKey;
const SEED_DATA_PATH = APP_CONFIG.seedDataPath;

// Supabase Client Initialization
let supabaseClient = null;
if (typeof APP_CONFIG !== 'undefined' && APP_CONFIG.supabase && APP_CONFIG.supabase.enabled && window.supabase && APP_CONFIG.supabase.url && APP_CONFIG.supabase.anonKey) {
  try {
    const { createClient } = window.supabase;
    supabaseClient = createClient(APP_CONFIG.supabase.url, APP_CONFIG.supabase.anonKey);
  } catch (err) {
    console.error("Failed to initialize Supabase client in admin:", err);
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

// Helper: Convert raw Postgres or localStorage row to v2.0 standardized object
function normalizeReport(row) {
  const id = String(row.id || Date.now());
  const fullName = row.fullName || row.full_name || 'Desconocido / Unknown';
  const cedula = (row.cedula || row.id_number || '').trim() || null;
  const status = row.status || 'Missing';
  const lastSeenLocation = row.lastSeenLocation || row.last_seen_location || { latitude: 0, longitude: 0, description: 'No location specified' };
  const photoUrl = resolvePhotoUrl(row.photoUrl || row.photo_url || null);
  const reportedAt = row.reportedAt || row.reported_at || new Date().toISOString();
  const reportedBy = row.reportedBy || row.reported_by || { name: 'Anónimo / Anonymous', contact: '' };
  const medicalCondition = row.medicalCondition || row.medical_condition || null;
  
  // v2.0 Consensus score
  let score = typeof row.verificationScore === 'number' ? row.verificationScore : (typeof row.verification_score === 'number' ? row.verification_score : 0);
  let triageStatus = row.triageStatus || row.triage_status || 'Pending';
  
  // Align status with consensus score thresholds if not merged
  if (triageStatus !== 'Merged') {
    if (score >= 3 || triageStatus === 'Approved' || triageStatus === 'Verified') {
      triageStatus = 'Approved';
      if (score < 3) score = 3;
    } else if (score <= -3 || triageStatus === 'Rejected' || triageStatus === 'Flagged') {
      triageStatus = 'Rejected';
      if (score > -3) score = -3;
    } else {
      triageStatus = 'Pending';
    }
  }

  // v2.0 Living Profiles timeline initialization
  let timeline = row.timeline || [];
  if (!Array.isArray(timeline) || timeline.length === 0) {
    timeline = [{
      id: 'evt_' + id + '_init',
      status: status,
      location: lastSeenLocation,
      timestamp: reportedAt,
      note: 'Reporte inicial registrado en el sistema.',
      reportedBy: reportedBy
    }];
  }

  const mergedIntoId = row.mergedIntoId || row.merged_into_id || null;
  const potentialDuplicates = Array.isArray(row.potentialDuplicates) ? row.potentialDuplicates : (Array.isArray(row.potential_duplicates) ? row.potential_duplicates : []);

  return {
    id,
    fullName,
    cedula,
    status,
    lastSeenLocation,
    photoUrl,
    reportedAt,
    reportedBy,
    medicalCondition,
    verificationScore: score,
    triageStatus,
    timeline,
    mergedIntoId,
    potentialDuplicates
  };
}

// Helper: Convert JS object to Postgres snake_case row
function jsToDb(obj) {
  return {
    id: obj.id,
    full_name: obj.fullName,
    cedula: obj.cedula,
    status: obj.status,
    last_seen_location: obj.lastSeenLocation,
    photo_url: resolvePhotoUrl(obj.photoUrl) || null,
    reported_at: obj.reportedAt,
    reported_by: obj.reportedBy,
    medical_condition: obj.medicalCondition || null,
    verification_score: obj.verificationScore,
    triage_status: obj.triageStatus,
    timeline: obj.timeline,
    merged_into_id: obj.mergedIntoId,
    potential_duplicates: obj.potentialDuplicates
  };
}

let reports = [];
let activeFilter = 'all';
let currentMergeSourceId = null;

let state = {
  theme: localStorage.getItem('theme') || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'),
  lang: localStorage.getItem('lang') || 'es'
};

const translations = {
  es: {
    brand_title: `${APP_CONFIG.appNameBase.toUpperCase()} - PANEL DE AUDITORÍA Y EXPORTACIÓN`,
    brand_subtitle: "Consola de Auditoría Comunitaria (v2.0)",
    btn_back_map: "Volver al Mapa Público",
    metric_title: "Métricas de Consenso v2.0",
    metric_total: "Total Registros:",
    metric_approved: "Verificados (Consenso >= +3):",
    metric_pending: "Pendientes Consenso:",
    metric_rejected: "Marcados Spam (<= -3):",
    metric_merged: "Fusionados (Duplicados):",
    db_title: "Respaldo y Exportación",
    db_desc: "Descarga instantánea de la base de datos en JSON para sincronizar commits de GitHub o respaldos offline.",
    btn_download: "Descargar JSON (Sincronizar)",
    btn_reset: "Restablecer Base Semilla",
    dedup_title: "Sugerencias de Fusión de Duplicados (Smart Deduplication)",
    dedup_desc: "El motor de deduplicación detecta similitudes fonéticas (Levenshtein >= 80%) o Cédulas idénticas. Revisa y ejecuta la fusión para unificar líneas de tiempo.",
    dedup_loading: "Escaneando base de datos en busca de posibles duplicados...",
    dedup_empty: "No se detectaron posibles duplicados pendientes. El motor algorítmico monitorea en tiempo real.",
    dedup_match_cedula: "⚠️ COINCIDENCIA DE CÉDULA EXACTA",
    dedup_match_name: "⚠️ COINCIDENCIA FONÉTICA ALTA (LEVENSHTEIN)",
    btn_execute_merge: "Fusionar en Perfil Canónico",
    queue_title: "Registro General y Auditoría de Consenso",
    tab_all: "Todos",
    tab_verified: "Verificados (+3)",
    tab_pending: "Pendientes",
    tab_flagged: "Spam (-3)",
    tab_merged: "Fusionados",
    table_photo: "Foto / Cédula",
    table_name: "Nombre Completo / Perfil",
    table_status: "Consenso / Estado",
    table_location: "Última Ubicación / Historial",
    table_reporter: "Reporte / Fecha",
    table_actions: "Intervención / Fusión",
    btn_verify_force: "Verificar (+3)",
    btn_flag_force: "Marcar (-3)",
    btn_merge_open: "Fusionar...",
    btn_timeline: "⏱️ Historial",
    no_cedula: "Sin Cédula",
    score_label: "Score",
    status_verified_badge: "Verificado (+3)",
    status_flagged_badge: "Spam (-3)",
    status_pending_badge: "Pendiente",
    status_merged_badge: "Fusionado",
    table_empty: "No se encontraron registros en esta pestaña.",
    table_loading: "Cargando registros del sistema...",
    needs_label: "Necesita:",
    events_count: "eventos registrados",
    timeline_events_title: "Registro Cronológico de Eventos:",
    merge_modal_title: "Fusionar Perfil Duplicado",
    merge_modal_desc: "Selecciona el ID o Nombre del perfil canónico principal. Al fusionar, los eventos cronológicos del reporte actual se transferirán al canónico.",
    merge_target_label: "Perfil Canónico Destino:",
    btn_cancel: "Cancelar",
    btn_confirm_merge: "Confirmar Fusión",
    confirm_reset: "¿Está seguro de que desea restablecer todos los reportes a la base de datos semilla predeterminada? Se eliminarán los envíos personalizados.",
    reset_success: "Restablecimiento de la base de datos exitoso.",
    merge_success: "¡Fusión ejecutada con éxito! Las líneas de tiempo han sido unificadas en el perfil canónico.",
    
    // Status
    status_missing: "Desaparecido",
    status_found: "Encontrado",
    status_hospitalized: "Hospitalizado",
    status_safe: "Sano y Salvo",
    status_deceased: "Fallecido",
    
    // Cloud & Auth
    cloud_status_title: "Estado de Supabase (Nube)",
    cloud_sync_label: "Sincronización:",
    cloud_sync_active: "Activa (En Tiempo Real)",
    cloud_coord_label: "Coordinador:",
    btn_logout: "Cerrar Sesión",
    auth_title: "Acceso de Auditoría (Supabase Auth)",
    auth_desc: "Ingresa tus credenciales de coordinador para ejecutar fusiones o realizar intervenciones manuales de consenso.",
    auth_email: "Correo Electrónico *",
    auth_pass: "Contraseña *",
    auth_submit: "Iniciar Sesión",
    auth_unauthenticated: "No autenticado",
    auth_error_prefix: "Error de acceso: ",
    alert_cloud_error: "Error de sincronización con Supabase: ",
    
    // Theme
    toggle_theme_light: "Modo Claro",
    toggle_theme_dark: "Modo Oscuro",
    toggle_theme: "Cambiar tema"
  },
  en: {
    brand_title: `${APP_CONFIG.appNameBase.toUpperCase()} - AUDIT & EXPORT DASHBOARD`,
    brand_subtitle: "Community Audit Console (v2.0)",
    btn_back_map: "Back to Public Map",
    metric_title: "v2.0 Consensus Metrics",
    metric_total: "Total Records:",
    metric_approved: "Verified (Consensus >= +3):",
    metric_pending: "Pending Consensus:",
    metric_rejected: "Flagged Spam (<= -3):",
    metric_merged: "Merged (Duplicates):",
    db_title: "Backup & Export",
    db_desc: "Instant JSON database download to synchronize GitHub repository commits or offline backups.",
    btn_download: "Download JSON (Sync)",
    btn_reset: "Reset Seed Database",
    dedup_title: "Suggested Duplicate Merges (Smart Deduplication)",
    dedup_desc: "The deduplication engine detects phonetic similarity (Levenshtein >= 80%) or identical Cédula IDs. Review and execute merges to unify timelines.",
    dedup_loading: "Scanning database for potential duplicate candidates...",
    dedup_empty: "No pending duplicates detected. The algorithmic engine monitors submissions in real time.",
    dedup_match_cedula: "⚠️ EXACT CÉDULA ID MATCH",
    dedup_match_name: "⚠️ HIGH PHONETIC SIMILARITY (LEVENSHTEIN)",
    btn_execute_merge: "Merge into Canonical Profile",
    queue_title: "General Registry & Consensus Audit",
    tab_all: "All Records",
    tab_verified: "Verified (+3)",
    tab_pending: "Pending",
    tab_flagged: "Spam (-3)",
    tab_merged: "Merged",
    table_photo: "Photo / ID",
    table_name: "Full Name / Profile",
    table_status: "Consensus / State",
    table_location: "Last Location / History",
    table_reporter: "Reporter / Date",
    table_actions: "Intervention / Merge",
    btn_verify_force: "Verify (+3)",
    btn_flag_force: "Flag (-3)",
    btn_merge_open: "Merge...",
    btn_timeline: "⏱️ Timeline",
    no_cedula: "No ID / Cédula",
    score_label: "Score",
    status_verified_badge: "Verified (+3)",
    status_flagged_badge: "Spam (-3)",
    status_pending_badge: "Pending",
    status_merged_badge: "Merged",
    table_empty: "No records found in this tab.",
    table_loading: "Loading system records...",
    needs_label: "Needs:",
    events_count: "events recorded",
    timeline_events_title: "Chronological Event Log:",
    merge_modal_title: "Merge Duplicate Profile",
    merge_modal_desc: "Select the ID or Name of the primary canonical profile. Upon merging, chronological events from this report will transfer to the canonical profile.",
    merge_target_label: "Target Canonical Profile:",
    btn_cancel: "Cancel",
    btn_confirm_merge: "Confirm Merge",
    confirm_reset: "Are you sure you want to reset all reports back to the default seed database? Any custom submissions will be deleted.",
    reset_success: "Database reset successful.",
    merge_success: "Merge executed successfully! Timelines have been unified under the canonical profile.",
    
    // Status
    status_missing: "Missing",
    status_found: "Found",
    status_hospitalized: "Hospitalized",
    status_safe: "Safe and Sound",
    status_deceased: "Deceased",
    
    // Cloud & Auth
    cloud_status_title: "Supabase Status (Cloud)",
    cloud_sync_label: "Synchronization:",
    cloud_sync_active: "Active (Real-Time)",
    cloud_coord_label: "Coordinator:",
    btn_logout: "Sign Out",
    auth_title: "Audit Access (Supabase Auth)",
    auth_desc: "Enter your coordinator credentials to execute merges or perform manual consensus interventions.",
    auth_email: "Email Address *",
    auth_pass: "Password *",
    auth_submit: "Sign In",
    auth_unauthenticated: "Not authenticated",
    auth_error_prefix: "Login error: ",
    alert_cloud_error: "Supabase sync error: ",
    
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

  const baseTitle = `${APP_CONFIG.appNameBase}`;
  const suffix = lang === 'es' ? 'Panel de Auditoría' : 'Audit Panel';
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

  updateStats();
  renderDeduplicationSection();
  renderAuditTable();
}

function getLocalizedStatusText(status) {
  const statusKey = `status_${status.toLowerCase()}`;
  const lang = state.lang || 'es';
  if (translations[lang] && translations[lang][statusKey]) {
    return translations[lang][statusKey];
  }
  return status;
}

async function checkSupabaseAuth() {
  if (!supabaseClient) return;
  const statusCard = document.getElementById('supabase-status-card');
  const authModal = document.getElementById('auth-modal');
  const emailEl = document.getElementById('auth-user-email');
  
  if (statusCard) statusCard.style.display = 'block';
  
  const { data: { session } } = await supabaseClient.auth.getSession();
  if (session && session.user) {
    if (authModal) authModal.style.display = 'none';
    if (emailEl) emailEl.textContent = session.user.email;
  } else {
    if (authModal) authModal.style.display = 'flex';
    if (emailEl) emailEl.textContent = translations[state.lang || 'es'].auth_unauthenticated;
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  if (supabaseClient) {
    await checkSupabaseAuth();
  }
  await loadReports();
  detectDuplicates(); // Layer 2 automated algorithmic scan
  applyTheme(state.theme);
  applyLanguage(state.lang);
  updateStats();
  initEventListeners();
});

// Load records from local storage or remote seed
async function loadReports() {
  if (supabaseClient) {
    try {
      const { data: { session } } = await supabaseClient.auth.getSession();
      if (session) {
        const { data, error } = await supabaseClient
          .from('reports')
          .select('*')
          .order('reported_at', { ascending: false });
          
        if (error) {
          console.error("Supabase admin fetch error:", error);
        } else if (data) {
          reports = data.map(normalizeReport);
          saveReports();
          return;
        }
      } else {
        reports = [];
        return;
      }
    } catch (err) {
      console.error("Supabase admin load error:", err);
    }
  }

  const localData = localStorage.getItem(LOCAL_STORAGE_KEY);
  if (localData) {
    try {
      const parsed = JSON.parse(localData);
      reports = parsed.map(normalizeReport);
      return;
    } catch (e) {
      console.error('Failed to parse local storage records, resetting...', e);
    }
  }

  try {
    const response = await fetch(SEED_DATA_PATH);
    if (response.ok) {
      const raw = await response.json();
      reports = raw.map(normalizeReport);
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

// Levenshtein distance calculation for string similarity (Layer 2)
function levenshteinDistance(s1, s2) {
  s1 = (s1 || '').toLowerCase().trim();
  s2 = (s2 || '').toLowerCase().trim();
  const len1 = s1.length;
  const len2 = s2.length;
  const matrix = [];

  for (let i = 0; i <= len1; i++) matrix[i] = [i];
  for (let j = 0; j <= len2; j++) matrix[0][j] = j;

  for (let i = 1; i <= len1; i++) {
    for (let j = 1; j <= len2; j++) {
      const cost = s1.charAt(i - 1) === s2.charAt(j - 1) ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost
      );
    }
  }
  return matrix[len1][len2];
}

// Automatically detect potential duplicates across active reports
function detectDuplicates() {
  const active = reports.filter(r => r.triageStatus !== 'Merged' && r.triageStatus !== 'Rejected');
  let hasChanges = false;

  for (let i = 0; i < active.length; i++) {
    for (let j = i + 1; j < active.length; j++) {
      const r1 = active[i];
      const r2 = active[j];
      
      let isCandidate = false;
      
      // Check 1: Exact Cédula match
      if (r1.cedula && r2.cedula && r1.cedula.toUpperCase() === r2.cedula.toUpperCase()) {
        isCandidate = true;
      }
      
      // Check 2: Levenshtein phonetic distance
      if (!isCandidate) {
        const dist = levenshteinDistance(r1.fullName, r2.fullName);
        const maxLen = Math.max(r1.fullName.length, r2.fullName.length);
        const similarity = (maxLen - dist) / maxLen;
        if (dist <= 2 || similarity >= 0.80) {
          isCandidate = true;
        }
      }

      if (isCandidate) {
        if (!r1.potentialDuplicates.includes(r2.id)) {
          r1.potentialDuplicates.push(r2.id);
          hasChanges = true;
        }
        if (!r2.potentialDuplicates.includes(r1.id)) {
          r2.potentialDuplicates.push(r1.id);
          hasChanges = true;
        }
      }
    }
  }

  if (hasChanges) {
    saveReports();
  }
}

// Compute and render summary counts
function updateStats() {
  const total = reports.length;
  const approved = reports.filter(r => r.triageStatus === 'Approved' || r.verificationScore >= 3).length;
  const pending = reports.filter(r => r.triageStatus === 'Pending' && r.verificationScore > -3 && r.verificationScore < 3).length;
  const rejected = reports.filter(r => r.triageStatus === 'Rejected' || r.verificationScore <= -3).length;
  const merged = reports.filter(r => r.triageStatus === 'Merged').length;

  document.getElementById('stat-total').textContent = total;
  document.getElementById('stat-approved').textContent = approved;
  document.getElementById('stat-pending').textContent = pending;
  document.getElementById('stat-rejected').textContent = rejected;
  document.getElementById('stat-merged').textContent = merged;

  const t = translations[state.lang || 'es'];
  const tabs = document.querySelectorAll('.filter-tab');
  tabs.forEach(tab => {
    const filter = tab.getAttribute('data-filter');
    if (filter === 'all') tab.textContent = `${t.tab_all} (${total})`;
    if (filter === 'verified') tab.textContent = `${t.tab_verified} (${approved})`;
    if (filter === 'pending') tab.textContent = `${t.tab_pending} (${pending})`;
    if (filter === 'flagged') tab.textContent = `${t.tab_flagged} (${rejected})`;
    if (filter === 'merged') tab.textContent = `${t.tab_merged} (${merged})`;
  });
}

// Render Layer 3: Suggested Duplicate Merges
function renderDeduplicationSection() {
  const container = document.getElementById('dedup-container');
  if (!container) return;

  const t = translations[state.lang || 'es'];
  const activeReports = reports.filter(r => r.triageStatus !== 'Merged' && r.potentialDuplicates && r.potentialDuplicates.length > 0);

  if (activeReports.length === 0) {
    container.innerHTML = `
      <div class="triage-empty" style="grid-column: 1 / -1; padding: 24px; background: var(--surface-bg); border-radius: var(--radius-md); text-align: center;">
        <p style="font-weight: 500; color: var(--text-secondary); margin: 0;">${t.dedup_empty}</p>
      </div>
    `;
    return;
  }

  container.innerHTML = '';
  const renderedPairs = new Set();
  const fragment = document.createDocumentFragment();

  activeReports.forEach(r1 => {
    r1.potentialDuplicates.forEach(dupId => {
      const r2 = reports.find(r => r.id === dupId && r.triageStatus !== 'Merged');
      if (!r2) return;

      const pairKey = [r1.id, r2.id].sort().join('_');
      if (renderedPairs.has(pairKey)) return;
      renderedPairs.add(pairKey);

      const isCedulaMatch = r1.cedula && r2.cedula && r1.cedula.toUpperCase() === r2.cedula.toUpperCase();
      const matchLabel = isCedulaMatch ? t.dedup_match_cedula : t.dedup_match_name;

      const card = document.createElement('div');
      card.className = 'dedup-card';
      card.innerHTML = `
        <div class="dedup-header">
          <span class="dedup-match-type">${matchLabel}</span>
          <span style="font-size: 0.75rem; color: var(--text-muted);">IDs: #${r1.id} & #${r2.id}</span>
        </div>
        <div class="dedup-compare">
          <div class="dedup-item">
            <h4>${r1.fullName}</h4>
            <p><strong>Cédula:</strong> ${r1.cedula || t.no_cedula}</p>
            <p><strong>Estado:</strong> <span class="status-badge ${r1.status.toLowerCase()}">${getLocalizedStatusText(r1.status)}</span></p>
            <p><strong>Score:</strong> ${r1.verificationScore}</p>
            <p><strong>Fecha:</strong> ${formatDate(r1.reportedAt, state.lang)}</p>
          </div>
          <div class="dedup-item">
            <h4>${r2.fullName}</h4>
            <p><strong>Cédula:</strong> ${r2.cedula || t.no_cedula}</p>
            <p><strong>Estado:</strong> <span class="status-badge ${r2.status.toLowerCase()}">${getLocalizedStatusText(r2.status)}</span></p>
            <p><strong>Score:</strong> ${r2.verificationScore}</p>
            <p><strong>Fecha:</strong> ${formatDate(r2.reportedAt, state.lang)}</p>
          </div>
        </div>
        <div style="display: flex; gap: 8px; justify-content: flex-end;">
          <button class="btn btn-sm btn-primary" style="background: #8b5cf6;" onclick="openMergeModal('${r2.id}')">
            ${t.btn_execute_merge}: #${r2.id} ➔ #${r1.id}
          </button>
        </div>
      `;
      fragment.appendChild(card);
    });
  });

  container.appendChild(fragment);
}

// Render Main Audit Table with tabs
function renderAuditTable() {
  const tableBody = document.getElementById('triage-tbody');
  if (!tableBody) return;

  const t = translations[state.lang || 'es'];

  let filtered = reports;
  if (activeFilter === 'verified') {
    filtered = reports.filter(r => r.triageStatus === 'Approved' || r.verificationScore >= 3);
  } else if (activeFilter === 'pending') {
    filtered = reports.filter(r => r.triageStatus === 'Pending' && r.verificationScore > -3 && r.verificationScore < 3);
  } else if (activeFilter === 'flagged') {
    filtered = reports.filter(r => r.triageStatus === 'Rejected' || r.verificationScore <= -3);
  } else if (activeFilter === 'merged') {
    filtered = reports.filter(r => r.triageStatus === 'Merged');
  }

  if (filtered.length === 0) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="6" class="triage-empty">
          <p style="font-size: 0.95rem; margin: 16px 0; color: var(--text-muted);">${t.table_empty}</p>
        </td>
      </tr>
    `;
    return;
  }

  tableBody.innerHTML = '';
  const fragment = document.createDocumentFragment();

  filtered.forEach(report => {
    const tr = document.createElement('tr');
    
    const photoHtml = getAvatarHtml(report.photoUrl, 'triage-avatar', report.fullName, '', 20);
    const locationStr = `${report.lastSeenLocation.description} (${Number(report.lastSeenLocation.latitude).toFixed(4)}, ${Number(report.lastSeenLocation.longitude).toFixed(4)})`;
    const statusText = getLocalizedStatusText(report.status);

    let badgeClass = 'score-neutral';
    let badgeText = `${t.status_pending_badge} (${report.verificationScore})`;
    if (report.triageStatus === 'Merged') {
      badgeClass = 'score-merged';
      badgeText = `${t.status_merged_badge} ➔ #${report.mergedIntoId || 'N/A'}`;
    } else if (report.triageStatus === 'Approved' || report.verificationScore >= 3) {
      badgeClass = 'score-positive';
      badgeText = `${t.status_verified_badge} (+${report.verificationScore})`;
    } else if (report.triageStatus === 'Rejected' || report.verificationScore <= -3) {
      badgeClass = 'score-negative';
      badgeText = `${t.status_flagged_badge} (${report.verificationScore})`;
    }

    const cedulaDisplay = report.cedula ? `<span class="cedula-tag">${report.cedula}</span>` : `<span class="cedula-tag" style="opacity: 0.6;">${t.no_cedula}</span>`;
    const eventsCount = report.timeline ? report.timeline.length : 1;

    tr.innerHTML = `
      <td>
        ${photoHtml}
        <div style="text-align: center;">${cedulaDisplay}</div>
      </td>
      <td>
        <div style="font-weight: 600; color: var(--text-primary); font-size: 0.95rem;">${report.fullName}</div>
        <div style="font-size: 0.75rem; color: var(--text-secondary); margin-top: 2px;">ID: #${report.id}</div>
        <button class="btn btn-secondary btn-sm" style="margin-top: 6px; padding: 2px 8px; font-size: 0.75rem;" onclick="openTimelineModal('${report.id}')">
          ${t.btn_timeline} (${eventsCount})
        </button>
      </td>
      <td>
        <div style="margin-bottom: 6px;"><span class="status-badge ${report.status.toLowerCase()}">${statusText}</span></div>
        <div><span class="score-badge ${badgeClass}">${badgeText}</span></div>
      </td>
      <td>
        <div style="font-size: 0.85rem; color: var(--text-primary);">${locationStr}</div>
        ${report.medicalCondition ? `<div style="font-size: 0.8rem; color: var(--status-missing); margin-top: 4px; padding: 2px 6px; background: var(--status-missing-bg); border-radius: 4px; width: fit-content;">${t.needs_label} ${report.medicalCondition}</div>` : ''}
      </td>
      <td>
        <div style="font-weight: 500; font-size: 0.85rem; color: var(--text-primary);">${report.reportedBy.name}</div>
        <div style="font-size: 0.75rem; color: var(--text-secondary);">${report.reportedBy.contact}</div>
        <div style="font-size: 0.7rem; color: var(--text-muted); margin-top: 4px;">${formatDate(report.reportedAt, state.lang)}</div>
      </td>
      <td>
        ${report.triageStatus === 'Merged' ? `<span style="font-size: 0.8rem; color: var(--text-muted);">Perfil Fusionado</span>` : `
        <div class="triage-actions" style="display: flex; flex-direction: column; gap: 4px;">
          <button class="btn btn-sm btn-approve" style="padding: 4px 8px; font-size: 0.75rem;" onclick="forceVerify('${report.id}')">${t.btn_verify_force}</button>
          <button class="btn btn-sm btn-reject" style="padding: 4px 8px; font-size: 0.75rem;" onclick="forceFlag('${report.id}')">${t.btn_flag_force}</button>
          <button class="btn btn-sm btn-secondary" style="padding: 4px 8px; font-size: 0.75rem; border-color: #8b5cf6; color: #8b5cf6;" onclick="openMergeModal('${report.id}')">${t.btn_merge_open}</button>
        </div>`}
      </td>
    `;
    fragment.appendChild(tr);
  });

  tableBody.appendChild(fragment);
}

// Set filter tab
window.setAuditFilter = function(filter) {
  activeFilter = filter;
  document.querySelectorAll('.filter-tab').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-filter') === filter);
  });
  renderAuditTable();
};

// Force Verify override (+3)
window.forceVerify = async function(id) {
  const idx = reports.findIndex(r => r.id === id);
  if (idx !== -1) {
    reports[idx].verificationScore = Math.max(3, reports[idx].verificationScore + 3);
    reports[idx].triageStatus = 'Approved';
    
    // Add timeline event
    reports[idx].timeline.push({
      id: 'evt_' + Date.now(),
      status: reports[idx].status,
      location: reports[idx].lastSeenLocation,
      timestamp: new Date().toISOString(),
      note: 'Verificación comunitaria / auditoría confirmada (Consenso >= +3).',
      reportedBy: { name: 'Auditoría Comunitaria', contact: 'Consenso v2.0' }
    });

    saveReports();
    updateStats();
    renderDeduplicationSection();
    renderAuditTable();
    
    if (supabaseClient) {
      try {
        await supabaseClient.from('reports').update({ 
          verification_score: reports[idx].verificationScore,
          triage_status: 'Approved',
          timeline: reports[idx].timeline
        }).eq('id', id);
      } catch (err) { console.error("Cloud sync error:", err); }
    }
  }
};

// Force Flag override (-3)
window.forceFlag = async function(id) {
  const idx = reports.findIndex(r => r.id === id);
  if (idx !== -1) {
    reports[idx].verificationScore = Math.min(-3, reports[idx].verificationScore - 3);
    reports[idx].triageStatus = 'Rejected';
    
    reports[idx].timeline.push({
      id: 'evt_' + Date.now(),
      status: reports[idx].status,
      location: reports[idx].lastSeenLocation,
      timestamp: new Date().toISOString(),
      note: 'Marcado como spam o desinformación por consenso de auditoría (Score <= -3).',
      reportedBy: { name: 'Auditoría Comunitaria', contact: 'Consenso v2.0' }
    });

    saveReports();
    updateStats();
    renderDeduplicationSection();
    renderAuditTable();
    
    if (supabaseClient) {
      try {
        await supabaseClient.from('reports').update({ 
          verification_score: reports[idx].verificationScore,
          triage_status: 'Rejected',
          timeline: reports[idx].timeline
        }).eq('id', id);
      } catch (err) { console.error("Cloud sync error:", err); }
    }
  }
};

// Open Timeline Modal
window.openTimelineModal = function(id) {
  const report = reports.find(r => r.id === id);
  if (!report) return;

  const modal = document.getElementById('timeline-modal');
  const summaryEl = document.getElementById('timeline-profile-summary');
  const listEl = document.getElementById('timeline-events-list');
  if (!modal || !summaryEl || !listEl) return;

  const t = translations[state.lang || 'es'];
  const photoHtml = getAvatarHtml(report.photoUrl, 'triage-avatar', report.fullName, 'width: 50px; height: 50px; border-radius: 50%; object-fit: cover;', 24);

  summaryEl.innerHTML = `
    <div style="display: flex; gap: 12px; align-items: center;">
      ${photoHtml}
      <div>
        <strong style="font-size: 1rem; color: var(--text-primary); display: block;">${report.fullName}</strong>
        <span style="font-size: 0.8rem; color: var(--text-secondary);">ID: #${report.id} | Cédula: ${report.cedula || t.no_cedula}</span>
        <div style="margin-top: 4px;"><span class="status-badge ${report.status.toLowerCase()}">${getLocalizedStatusText(report.status)}</span></div>
      </div>
    </div>
  `;

  listEl.innerHTML = '';
  const events = Array.isArray(report.timeline) ? report.timeline : [];

  events.forEach(evt => {
    const item = document.createElement('div');
    item.className = 'timeline-event';
    const locStr = evt.location ? `${evt.location.description} (${Number(evt.location.latitude).toFixed(4)}, ${Number(evt.location.longitude).toFixed(4)})` : 'Ubicación no especificada';
    
    item.innerHTML = `
      <div class="timeline-event-time">
        <strong>${formatDate(evt.timestamp, state.lang)}</strong>
      </div>
      <div class="timeline-event-body">
        <strong>Estado: <span style="color: var(--primary-color);">${getLocalizedStatusText(evt.status || report.status)}</span></strong>
        <p>📍 ${locStr}</p>
        ${evt.note ? `<p style="margin-top: 4px; font-style: italic; color: var(--text-primary);">"${evt.note}"</p>` : ''}
        <p style="font-size: 0.75rem; color: var(--text-muted); margin-top: 4px;">👤 Reportado por: ${evt.reportedBy ? evt.reportedBy.name : 'Anónimo'}</p>
      </div>
    `;
    listEl.appendChild(item);
  });

  modal.style.display = 'flex';
};

window.closeTimelineModal = function() {
  const modal = document.getElementById('timeline-modal');
  if (modal) modal.style.display = 'none';
};

// Open Merge Modal
window.openMergeModal = function(sourceId) {
  currentMergeSourceId = sourceId;
  const source = reports.find(r => r.id === sourceId);
  if (!source) return;

  const modal = document.getElementById('merge-modal');
  const selectEl = document.getElementById('merge-target-select');
  if (!modal || !selectEl) return;

  const t = translations[state.lang || 'es'];
  selectEl.innerHTML = '';

  const candidates = reports.filter(r => r.id !== sourceId && r.triageStatus !== 'Merged');
  
  if (candidates.length === 0) {
    selectEl.innerHTML = `<option value="">No hay otros perfiles disponibles para fusionar</option>`;
  } else {
    // Sort so suggested duplicates appear first!
    candidates.sort((a, b) => {
      const aIsDup = source.potentialDuplicates.includes(a.id) ? 0 : 1;
      const bIsDup = source.potentialDuplicates.includes(b.id) ? 0 : 1;
      return aIsDup - bIsDup;
    });

    candidates.forEach(c => {
      const isSuggested = source.potentialDuplicates.includes(c.id) ? ' [⭐ RECOMENDADO DUPLICADO]' : '';
      const opt = document.createElement('option');
      opt.value = c.id;
      opt.textContent = `ID #${c.id} - ${c.fullName} (${c.cedula || 'Sin Cédula'})${isSuggested}`;
      selectEl.appendChild(opt);
    });
  }

  modal.style.display = 'flex';
};

window.closeMergeModal = function() {
  const modal = document.getElementById('merge-modal');
  if (modal) modal.style.display = 'none';
  currentMergeSourceId = null;
};

// Execute Merge Action (Layer 3)
function initEventListeners() {
  const confirmMergeBtn = document.getElementById('btn-confirm-merge');
  if (confirmMergeBtn) {
    confirmMergeBtn.addEventListener('click', async () => {
      if (!currentMergeSourceId) return;
      const selectEl = document.getElementById('merge-target-select');
      const targetId = selectEl.value;
      if (!targetId) return;

      const sourceIdx = reports.findIndex(r => r.id === currentMergeSourceId);
      const targetIdx = reports.findIndex(r => r.id === targetId);
      if (sourceIdx === -1 || targetIdx === -1) return;

      const t = translations[state.lang || 'es'];
      const sourceReport = reports[sourceIdx];
      const targetReport = reports[targetIdx];

      // Mark source as Merged
      sourceReport.triageStatus = 'Merged';
      sourceReport.mergedIntoId = targetId;

      // Unify timelines into canonical target
      const transferredEvents = sourceReport.timeline.map(evt => ({
        ...evt,
        id: 'evt_merged_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
        note: `[Evento fusionado desde reporte duplicado #${sourceReport.id} (${sourceReport.fullName})]: ${evt.note || ''}`
      }));
      targetReport.timeline = [...targetReport.timeline, ...transferredEvents];

      // Sort timeline by timestamp ascending
      targetReport.timeline.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

      // Remove from potential duplicates
      targetReport.potentialDuplicates = targetReport.potentialDuplicates.filter(id => id !== sourceReport.id);
      sourceReport.potentialDuplicates = [];

      saveReports();
      updateStats();
      renderDeduplicationSection();
      renderAuditTable();
      closeMergeModal();
      alert(t.merge_success);

      if (supabaseClient) {
        try {
          await supabaseClient.from('reports').update({ triage_status: 'Merged', merged_into_id: targetId }).eq('id', sourceReport.id);
          await supabaseClient.from('reports').update({ timeline: targetReport.timeline, potential_duplicates: targetReport.potentialDuplicates }).eq('id', targetReport.id);
        } catch (err) { console.error("Cloud merge error:", err); }
      }
    });
  }

  // Admin Login Form Handler
  const loginForm = document.getElementById('admin-login-form');
  if (loginForm && supabaseClient) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('admin-email').value.trim();
      const password = document.getElementById('admin-password').value;
      const errorMsg = document.getElementById('auth-error-msg');
      if (errorMsg) errorMsg.style.display = 'none';
      
      try {
        const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
        if (error) {
          if (errorMsg) {
            errorMsg.textContent = translations[state.lang || 'es'].auth_error_prefix + error.message;
            errorMsg.style.display = 'block';
          }
        } else {
          document.getElementById('auth-modal').style.display = 'none';
          document.getElementById('auth-user-email').textContent = data.session.user.email;
          await loadReports();
          detectDuplicates();
          updateStats();
          renderDeduplicationSection();
          renderAuditTable();
        }
      } catch (err) {
        console.error("Login exception:", err);
      }
    });
  }

  // Admin Logout Button Handler
  const logoutBtn = document.getElementById('btn-admin-logout');
  if (logoutBtn && supabaseClient) {
    logoutBtn.addEventListener('click', async () => {
      await supabaseClient.auth.signOut();
      document.getElementById('auth-user-email').textContent = translations[state.lang || 'es'].auth_unauthenticated;
      document.getElementById('auth-modal').style.display = 'flex';
      reports = [];
      updateStats();
      renderDeduplicationSection();
      renderAuditTable();
    });
  }

  // Download Database Sync Payload
  const downloadBtn = document.getElementById('btn-download-db');
  if (downloadBtn) {
    downloadBtn.addEventListener('click', () => {
      exportDatabase();
    });
  }

  // Reset to original seed database
  const resetBtn = document.getElementById('btn-reset-db');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      if (confirm(translations[state.lang].confirm_reset)) {
        localStorage.removeItem(LOCAL_STORAGE_KEY);
        loadReports().then(() => {
          detectDuplicates();
          updateStats();
          renderDeduplicationSection();
          renderAuditTable();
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
  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return dateString || 'N/A';
    const locale = lang === 'es' ? 'es-VE' : 'en-US';
    return date.toLocaleDateString(locale, { 
      month: 'short', 
      day: 'numeric', 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  } catch (e) {
    return dateString || 'N/A';
  }
}

function truncateText(text, length) {
  if (!text) return '';
  if (text.length <= length) return text;
  return text.substring(0, length) + '...';
}
