export function diffScans(previousScan, currentScan) {
  if (!previousScan) {
    return { isFirstScan: true };
  }

  const prevFindingsMap = new Map();
  previousScan.findings.forEach(f => prevFindingsMap.set(`${f.category}:${f.file}:${f.title}`, f));

  const currFindingsMap = new Map();
  currentScan.findings.forEach(f => currFindingsMap.set(`${f.category}:${f.file}:${f.title}`, f));

  const newFindings = [];
  const persistingFindings = [];
  const resolvedFindings = [];

  currentScan.findings.forEach(f => {
    const key = `${f.category}:${f.file}:${f.title}`;
    if (prevFindingsMap.has(key)) {
      persistingFindings.push(f);
    } else {
      newFindings.push(f);
    }
  });

  previousScan.findings.forEach(f => {
    const key = `${f.category}:${f.file}:${f.title}`;
    if (!currFindingsMap.has(key)) {
      resolvedFindings.push(f);
    }
  });

  const countSeverity = (arr, sev) => arr.filter(f => f.severity === sev).length;

  return {
    isFirstScan: false,
    daysSinceLastScan: Math.floor((currentScan.timestamp - previousScan.timestamp) / 86400000),
    riskScoreDelta: currentScan.riskScore - previousScan.riskScore,
    newFindings,
    resolvedFindings,
    persistingFindings,
    newCritical: countSeverity(newFindings, 'CRITICAL'),
    newHigh: countSeverity(newFindings, 'HIGH'),
    resolvedCritical: countSeverity(resolvedFindings, 'CRITICAL'),
    resolvedHigh: countSeverity(resolvedFindings, 'HIGH')
  };
}

export function formatDiffSummary(diff) {
  if (diff.isFirstScan) return "First scan for this repository";
  
  if (diff.newFindings.length === 0 && diff.resolvedFindings.length === 0) {
    return `No change in findings since ${diff.daysSinceLastScan} days ago`;
  }

  if (diff.newFindings.length > 0 && diff.resolvedFindings.length > 0) {
    const criticalStr = diff.newCritical > 0 ? `${diff.newCritical} new critical findings` : `${diff.newFindings.length} new findings`;
    return `vs ${diff.daysSinceLastScan} days ago: ${criticalStr}, ${diff.resolvedFindings.length} issues resolved`;
  }

  if (diff.resolvedFindings.length > 0) {
    return `vs ${diff.daysSinceLastScan} days ago: ${diff.resolvedFindings.length} issues resolved — good progress`;
  }

  if (diff.newFindings.length > 0) {
    const sevStr = diff.newCritical > 0 ? 'critical' : (diff.newHigh > 0 ? 'high' : 'new');
    return `vs ${diff.daysSinceLastScan} days ago: ${diff.newFindings.length} new ${sevStr} finding(s)`;
  }
}