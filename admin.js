// Crisis-Map La Guaira - Admin Dashboard Logic

const LOCAL_STORAGE_KEY = 'crisis_reports';
const SEED_DATA_PATH = './data/reports.json';

let reports = [];

document.addEventListener('DOMContentLoaded', async () => {
  await loadReports();
  updateStats();
  renderTriageQueue();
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

  if (pendingReports.length === 0) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="6" class="triage-empty">
          <p style="font-size: 1rem; margin-bottom: 8px;">No pending reports to triage.</p>
          <span style="font-size: 0.8rem; color: var(--text-muted);">New reports submitted by the public form will appear here.</span>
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

    tr.innerHTML = `
      <td>
        <img src="${photoSrc}" class="triage-avatar" alt="${report.fullName}">
      </td>
      <td>
        <div style="font-weight: 600;">${report.fullName}</div>
        <div style="font-size: 0.75rem; color: var(--text-secondary); margin-top: 4px;">ID: ${report.id}</div>
      </td>
      <td>
        <span class="status-badge ${report.status.toLowerCase()}">${report.status}</span>
      </td>
      <td>
        <div>${locationStr}</div>
        ${report.medicalCondition ? `<div style="font-size: 0.8rem; color: #fca5a5; margin-top: 4px; padding: 2px 6px; background: rgba(239, 68, 68, 0.1); border-radius: 4px; width: fit-content;">Needs: ${report.medicalCondition}</div>` : ''}
      </td>
      <td>
        <div style="font-weight: 500;">${report.reportedBy.name}</div>
        <div style="font-size: 0.75rem; color: var(--text-secondary);">${report.reportedBy.contact}</div>
        <div style="font-size: 0.7rem; color: var(--text-muted); margin-top: 4px;">${formatDate(report.reportedAt)}</div>
      </td>
      <td>
        <div class="triage-actions">
          <button class="btn btn-sm btn-approve" onclick="approveReport('${report.id}')">Approve</button>
          <button class="btn btn-sm btn-reject" onclick="rejectReport('${report.id}')">Reject</button>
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
      if (confirm('Are you sure you want to reset all reports back to the default seed database? Any custom submissions will be deleted.')) {
        localStorage.removeItem(LOCAL_STORAGE_KEY);
        loadReports().then(() => {
          updateStats();
          renderTriageQueue();
          alert('Database reset successful.');
        });
      }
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

function formatDate(dateString) {
  const date = new Date(dateString);
  return date.toLocaleDateString(undefined, { 
    month: 'short', 
    day: 'numeric', 
    hour: '2-digit', 
    minute: '2-digit' 
  });
}
