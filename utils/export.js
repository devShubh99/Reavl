export function exportAsJSON(scanResult) {
  const exportData = {
    exportedAt: new Date().toISOString(),
    exportedBy: 'Reavl v1.0.0',
    ...scanResult
  };

  const dataStr = JSON.stringify(exportData, null, 2);
  const blob = new Blob([dataStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  
  const a = document.createElement('a');
  a.href = url;
  const dateStr = new Date().toISOString().split('T')[0];
  a.download = `reavl-${scanResult.owner}-${scanResult.repo}-${dateStr}.json`;
  
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportAsPDF() {
  document.body.classList.add('print-mode');
  window.addEventListener('afterprint', () => {
    document.body.classList.remove('print-mode');
  }, { once: true });
  window.print();
}