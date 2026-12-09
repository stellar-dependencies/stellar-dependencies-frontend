// ---------------------------------------------------------------------------
// Shared modules
//
// Shortlist logic, CSV export and sample data live in their own modules so
// they are unit-tested and not duplicated here.
// ---------------------------------------------------------------------------

import {
  deduplicateShortlist,
  exportShortlist,
  addToShortlist as addToList,
  removeFromShortlist,
  toggleShortlistItem,
  isShortlisted,
  loadSampleData as loadSampleDataset,
} from './shortlist.js';
import { buildApiUrl as buildApiUrlFrom } from './api-url.js';

export { deduplicateShortlist, exportShortlist };

// ---------------------------------------------------------------------------
// App state
// ---------------------------------------------------------------------------

const appState = {
  packages: [],
  shortlist: [],
  isSampleData: false,
  demoLabel: null,
};

// ---------------------------------------------------------------------------
// DOM helpers
// ---------------------------------------------------------------------------

function getElement(id) {
  if (typeof document === 'undefined') {
    return null;
  }
  return document.getElementById(id);
}

function renderDemoLabel() {
  const label = getElement('demo-label');
  if (!label) {
    return;
  }
  if (appState.isSampleData && appState.demoLabel) {
    label.textContent = appState.demoLabel.text;
    label.hidden = !appState.demoLabel.visible;
    label.setAttribute('data-demo', 'true');
  } else {
    label.textContent = '';
    label.hidden = true;
    label.removeAttribute('data-demo');
  }
}

function renderShortlist() {
  const container = getElement('shortlist');
  if (!container) {
    return;
  }

  const rows = deduplicateShortlist(appState.shortlist);
  container.textContent = '';

  if (rows.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'muted';
    empty.textContent = 'No packages shortlisted yet.';
    container.appendChild(empty);
    return;
  }

  const list = document.createElement('ul');
  list.className = 'shortlist-list';
  for (const row of rows) {
    const item = document.createElement('li');
    item.className = 'shortlist-item';
    item.setAttribute('data-package', row.name);

    const label = document.createElement('span');
    label.textContent = row.version ? `${row.name}@${row.version}` : row.name;
    item.appendChild(label);

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'btn';
    remove.textContent = 'Remove';
    remove.setAttribute('aria-label', `Remove ${row.name} from shortlist`);
    remove.addEventListener('click', () => {
      appState.shortlist = removeFromShortlist(appState.shortlist, row);
      renderAll();
    });
    item.appendChild(remove);
    list.appendChild(item);
  }
  container.appendChild(list);
}

// Re-render everything that depends on shortlist membership.
function renderAll() {
  renderDemoLabel();
  renderShortlist();
  if (appHooks.refreshResults) {
    appHooks.refreshResults();
  }
}

const appHooks = { refreshResults: null };

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

/**
 * Load the fictional sample data. Uses only local fixtures — never fetch.
 */
export function loadSampleData() {
  const sample = loadSampleDataset();
  appState.demoLabel = sample.demoLabel;
  appState.isSampleData = true;
  setPackages(sample.entries, { sample: true });
  return sample.entries;
}

/**
 * Replace the packages shown in the results list.
 *
 * @param {Array<object>} packages
 * @param {{ sample?: boolean }} [options]
 */
export function setPackages(packages, options = {}) {
  appState.packages = Array.isArray(packages) ? packages : [];
  if (!options.sample) {
    appState.isSampleData = false;
    appState.demoLabel = null;
  }
  renderAll();
}

/**
 * Clear the shortlist and remove the demo label.
 */
export function clearShortlist() {
  appState.shortlist = [];
  renderAll();
}

/**
 * Add a package to the shortlist (ignored if already present).
 */
export function addToShortlist(entry) {
  if (!entry || typeof entry !== 'object') {
    return;
  }
  appState.shortlist = addToList(appState.shortlist, entry);
  renderAll();
}

/**
 * Add or remove a package depending on whether it is shortlisted.
 */
export function toggleShortlist(entry) {
  if (!entry || typeof entry !== 'object') {
    return;
  }
  appState.shortlist = toggleShortlistItem(appState.shortlist, entry);
  renderAll();
}

/**
 * Export the current shortlist.
 */
export function exportCurrentShortlist(format = 'json') {
  return exportShortlist(appState.shortlist, { format });
}

export function getState() {
  return {
    shortlist: deduplicateShortlist(appState.shortlist),
    packages: appState.packages.slice(),
    isSampleData: appState.isSampleData,
  };
}

// ---------------------------------------------------------------------------
// Package scanner (upstream)
// ---------------------------------------------------------------------------

(function () {
  'use strict';

  // ---------------------------------------------------------------------------
  // DOM helpers
  // ---------------------------------------------------------------------------

  function $(id) {
    return document.getElementById(id);
  }

  /**
   * Create an element with safe text content and optional attributes.
   * Never uses innerHTML; all text goes through textContent.
   */
  function el(tag, options) {
    var node = document.createElement(tag);
    var opts = options || {};
    if (opts.className) {
      node.className = opts.className;
    }
    if (opts.text !== undefined && opts.text !== null) {
      node.textContent = String(opts.text);
    }
    if (opts.attrs) {
      Object.keys(opts.attrs).forEach(function (name) {
        var value = opts.attrs[name];
        if (value !== undefined && value !== null) {
          node.setAttribute(name, String(value));
        }
      });
    }
    if (opts.children) {
      opts.children.forEach(function (child) {
        if (child) {
          node.appendChild(child);
        }
      });
    }
    return node;
  }

  /**
   * Returns a safe https: URL string, or null if the URL is missing,
   * malformed, or uses any other scheme (javascript:, data:, http:, etc.).
   */
  function safeHttpsUrl(raw) {
    if (typeof raw !== 'string') {
      return null;
    }
    var trimmed = raw.trim();
    if (!trimmed) {
      return null;
    }
    var parsed;
    try {
      parsed = new URL(trimmed);
    } catch (err) {
      return null;
    }
    if (parsed.protocol !== 'https:') {
      return null;
    }
    if (!parsed.hostname) {
      return null;
    }
    return parsed.href;
  }

  /**
   * Build a link element only when the URL is a valid https: URL.
   * Otherwise returns a plain text node so hostile metadata cannot
   * inject markup or javascript: links.
   */
  function safeLink(rawUrl, label, className) {
    var href = safeHttpsUrl(rawUrl);
    var text = label === undefined || label === null ? '' : String(label);
    if (!href) {
      return el('span', { className: className, text: text });
    }
    return el('a', {
      className: className,
      text: text,
      attrs: {
        href: href,
        rel: 'noopener noreferrer',
        target: '_blank'
      }
    });
  }

  function createEl(tag, className, text) {
    var el = document.createElement(tag);
    if (className) {
      el.className = className;
    }
    if (text !== undefined && text !== null) {
      el.textContent = text;
    }
    return el;
  }

  // ---------------------------------------------------------------------------
  // API base URL resolution
  //
  // The backend is a separate service. Its base URL comes from `config.js`
  // (DEPENDENCYLENS_CONFIG.apiBaseUrl) or a `<meta name="dependencies-api-base-url">`
  // tag. No host is hardcoded here; changing the backend requires only editing
  // config.js. Resolution itself lives in api-url.js.
  // ---------------------------------------------------------------------------

  function apiEnv() {
    var meta = document.querySelector(
      'meta[name="dependencies-api-base-url"], meta[name="api-base-url"]'
    );
    return {
      config: window.DEPENDENCYLENS_CONFIG || { apiBaseUrl: window.API_BASE_URL },
      metaContent: meta ? meta.getAttribute('content') || '' : ''
    };
  }

  function resolveApiBaseUrl() {
    return apiUrl('/').replace(/\/$/, '');
  }

  function apiUrl(path) {
    return buildApiUrlFrom(path, apiEnv());
  }

  // ---------------------------------------------------------------------------
  // Report view state
  // ---------------------------------------------------------------------------

  var reportState = {
    report: null,
    showOnlyFailures: false
  };

  function normalizeReport(raw) {
    var report = raw || {};
    var packages = Array.isArray(report.packages) ? report.packages : [];
    var lookups = Array.isArray(report.lookups) ? report.lookups : [];

    var normalizedLookups = lookups.map(function (lookup) {
      var failed = lookup.failed === true || lookup.status === 'failed' || lookup.status === 'error' || !!lookup.error || !!lookup.reason;
      return {
        name: lookup.name || lookup.package || lookup.packageName || '(unknown)',
        failed: failed,
        reason: lookup.reason || lookup.error || lookup.message || (failed ? 'Unknown failure' : null),
        raw: lookup
      };
    });

    var normalizedPackages = packages.map(function (pkg) {
      var failed = pkg.failed === true || pkg.status === 'failed' || pkg.status === 'error' || !!pkg.error || !!pkg.reason;
      return {
        name: pkg.name || pkg.package || pkg.packageName || '(unknown)',
        version: pkg.version || null,
        failed: failed,
        reason: pkg.reason || pkg.error || pkg.message || (failed ? 'Unknown failure' : null),
        raw: pkg
      };
    });

    return {
      packages: normalizedPackages,
      lookups: normalizedLookups
    };
  }

  function getFailures(report) {
    var failures = [];
    var seen = {};

    function addFailure(name, reason) {
      var key = name + '\u0000' + (reason || '');
      if (seen[key]) {
        return;
      }
      seen[key] = true;
      failures.push({ name: name, reason: reason || 'Unknown failure' });
    }

    report.lookups.forEach(function (lookup) {
      if (lookup.failed) {
        addFailure(lookup.name, lookup.reason);
      }
    });

    report.packages.forEach(function (pkg) {
      if (pkg.failed) {
        addFailure(pkg.name, pkg.reason);
      }
    });

    return failures;
  }

  function renderFailures(container, failures) {
    var section = createEl('section', 'failures-section');
    var heading = createEl('h2', 'failures-heading', 'Lookup Failures');
    section.appendChild(heading);

    if (failures.length === 0) {
      section.appendChild(createEl('p', 'failures-empty', 'No lookup failures.'));
      container.appendChild(section);
      return;
    }

    var count = createEl('p', 'failures-count', failures.length + ' failed lookup' + (failures.length === 1 ? '' : 's'));
    section.appendChild(count);

    var list = createEl('ul', 'failures-list');
    failures.forEach(function (failure) {
      var item = createEl('li', 'failure-item');
      item.setAttribute('data-package', failure.name);
      item.appendChild(createEl('span', 'failure-name', failure.name));
      item.appendChild(createEl('span', 'failure-reason', failure.reason));
      list.appendChild(item);
    });
    section.appendChild(list);

    container.appendChild(section);
  }

  function renderPackages(container, packages, showOnlyFailures) {
    var section = createEl('section', 'packages-section');
    section.appendChild(createEl('h2', 'packages-heading', 'Packages'));

    var visible = showOnlyFailures
      ? packages.filter(function (pkg) { return pkg.failed; })
      : packages;

    if (visible.length === 0) {
      section.appendChild(createEl('p', 'packages-empty', showOnlyFailures ? 'No failed packages.' : 'No packages.'));
      container.appendChild(section);
      return;
    }

    var list = createEl('ul', 'packages-list');
    visible.forEach(function (pkg) {
      var item = createEl('li', 'package-item' + (pkg.failed ? ' package-item--failed' : ''));
      item.setAttribute('data-package', pkg.name);
      item.appendChild(createEl('span', 'package-name', pkg.name));
      if (pkg.version) {
        item.appendChild(createEl('span', 'package-version', pkg.version));
      }
      if (pkg.failed) {
        item.appendChild(createEl('span', 'package-reason', pkg.reason));
      }
      list.appendChild(item);
    });
    section.appendChild(list);

    container.appendChild(section);
  }

  function renderToggle(container) {
    var wrapper = createEl('div', 'filter-toggle');
    var label = createEl('label', 'filter-toggle-label');
    var checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.id = 'show-only-failures';
    checkbox.checked = reportState.showOnlyFailures;
    checkbox.addEventListener('change', function () {
      reportState.showOnlyFailures = checkbox.checked;
      render();
    });
    label.appendChild(checkbox);
    label.appendChild(document.createTextNode(' Show only failures'));
    wrapper.appendChild(label);
    container.appendChild(wrapper);
  }

  function render() {
    var root = document.getElementById('report');
    if (!root) {
      return;
    }

    root.textContent = '';

    if (!reportState.report) {
      root.appendChild(createEl('p', 'report-empty', 'No report loaded.'));
      return;
    }

    renderToggle(root);

    var failures = getFailures(reportState.report);
    renderFailures(root, failures);
    renderPackages(root, reportState.report.packages, reportState.showOnlyFailures);
  }

  function setReport(raw) {
    reportState.report = normalizeReport(raw);
    render();
  }

  function loadReport(url) {
    var target = url;
    // Relative URLs are resolved against the configured API base URL.
    if (typeof url === 'string' && !/^[a-z][a-z0-9+.-]*:/i.test(url) && url.charAt(0) !== '/') {
      target = apiUrl(url);
    } else if (typeof url === 'string' && url.charAt(0) === '/') {
      target = apiUrl(url);
    }

    return fetch(target)
      .then(function (response) {
        if (!response.ok) {
          throw new Error('Failed to load report: ' + response.status);
        }
        return response.json();
      })
      .then(function (data) {
        setReport(data);
        return reportState.report;
      });
  }

  // ---------------------------------------------------------------------------
  // Package scanning
  // ---------------------------------------------------------------------------

  // Repository mappings are publisher-reported leads, never proof of ownership.
  function repositoryLabel() {
    var copy = window.AppCopy && window.AppCopy.repositoryMapping;
    return copy ? copy.label : 'Repository (publisher-reported)';
  }

  function repositoryBadge() {
    var copy = window.AppCopy && window.AppCopy.repositoryMapping;
    return copy ? copy.badge : 'Publisher-reported';
  }

  function renderPackage(pkg) {
    var item = el('li', { className: 'package' });

    var name = pkg && pkg.name !== undefined && pkg.name !== null ? String(pkg.name) : '(unknown)';
    var heading = el('h3', { className: 'package-name', text: name });
    if (pkg && pkg.version) {
      heading.appendChild(el('span', { className: 'package-version', text: ' ' + String(pkg.version) }));
    }
    item.appendChild(heading);

    if (pkg && pkg.license) {
      item.appendChild(el('p', { className: 'package-license', text: 'License: ' + String(pkg.license) }));
    }

    if (pkg && pkg.description) {
      item.appendChild(el('p', { className: 'package-description', text: String(pkg.description) }));
    }

    if (pkg && pkg.maintainer) {
      var maintainer = el('p', { className: 'package-maintainer' });
      maintainer.appendChild(el('span', { text: 'Maintainer: ' }));
      maintainer.appendChild(el('span', { text: String(pkg.maintainer) }));
      item.appendChild(maintainer);
    }

    if (pkg && pkg.repository) {
      var repo = el('p', { className: 'package-repository' });
      repo.appendChild(el('span', { text: repositoryLabel() + ': ' }));
      repo.appendChild(el('span', { className: 'badge', text: repositoryBadge() }));
      repo.appendChild(document.createTextNode(' '));
      repo.appendChild(safeLink(pkg.repository, String(pkg.repository), 'package-repository-link'));
      item.appendChild(repo);
    }

    if (pkg && pkg.homepage) {
      var home = el('p', { className: 'package-homepage' });
      home.appendChild(el('span', { text: 'Homepage: ' }));
      home.appendChild(safeLink(pkg.homepage, String(pkg.homepage), 'package-homepage-link'));
      item.appendChild(home);
    }

    if (pkg && pkg.name) {
      item.appendChild(renderShortlistButton(pkg, name));
    }

    return item;
  }

  function renderShortlistButton(pkg, name) {
    var inList = isShortlisted(getState().shortlist, pkg);
    var button = el('button', {
      className: 'btn' + (inList ? '' : ' btn-primary'),
      text: inList ? 'Remove from shortlist' : 'Add to shortlist',
      attrs: { type: 'button', 'aria-pressed': inList ? 'true' : 'false', 'aria-label': (inList ? 'Remove ' : 'Add ') + name + (inList ? ' from' : ' to') + ' shortlist' }
    });
    button.addEventListener('click', function () {
      toggleShortlist(pkg);
    });
    return button;
  }

  function clearChildren(node) {
    while (node && node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  var state = {
    status: 'idle', // idle | running | cancelled | done | error
    controller: null,
    total: 0,
    completed: 0
  };

  var ui = {};

  function announce(message) {
    if (ui.status) {
      ui.status.textContent = message;
    }
  }

  function setProgress(completed, total) {
    state.completed = completed;
    state.total = total;
    if (ui.progress) {
      if (total > 0) {
        ui.progress.max = String(total);
        ui.progress.value = String(completed);
        ui.progress.setAttribute('aria-valuemax', String(total));
        ui.progress.setAttribute('aria-valuenow', String(completed));
      } else {
        ui.progress.removeAttribute('value');
        ui.progress.removeAttribute('aria-valuenow');
      }
    }
    if (total > 0) {
      announce('Scanning package ' + completed + ' of ' + total + '…');
    } else {
      announce('Scanning…');
    }
  }

  function setControlsDisabled(disabled) {
    if (ui.scanButton) {
      ui.scanButton.disabled = disabled;
    }
    if (ui.input) {
      ui.input.disabled = disabled;
    }
    if (ui.cancelButton) {
      ui.cancelButton.disabled = !disabled;
    }
  }

  function setStatus(status, message) {
    state.status = status;
    if (ui.container) {
      ui.container.setAttribute('data-scan-status', status);
    }
    if (message) {
      announce(message);
    }
  }

  function resetResults() {
    if (ui.results) {
      clearChildren(ui.results);
    }
  }

  function renderResults(packages) {
    if (!ui.results) {
      return;
    }
    resetResults();
    if (!packages || packages.length === 0) {
      ui.results.appendChild(el('li', { className: 'empty', text: 'No packages found.' }));
      return;
    }
    packages.forEach(function (pkg) {
      ui.results.appendChild(renderPackage(pkg));
    });
  }

  function renderError(message) {
    if (!ui.results) {
      return;
    }
    resetResults();
    ui.results.appendChild(el('li', { className: 'error', text: message }));
  }

  function cancelScan() {
    if (state.status !== 'running' || !state.controller) {
      return;
    }
    state.controller.abort();
  }

  function parsePackageNames(raw) {
    if (!raw) {
      return [];
    }
    return String(raw)
      .split(/[\s,]+/)
      .map(function (s) { return s.trim(); })
      .filter(function (s) { return s.length > 0; });
  }

  function fetchPackage(name, signal) {
    var url = apiUrl('/api/packages/' + encodeURIComponent(name));
    return fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: signal
    }).then(function (response) {
      if (!response.ok) {
        throw new Error('Lookup failed for ' + name + ' (' + response.status + ')');
      }
      return response.json();
    });
  }

  function startScan() {
    if (state.status === 'running') {
      return;
    }

    var names = parsePackageNames(ui.input ? ui.input.value : '');
    if (names.length === 0) {
      setStatus('idle', 'Enter at least one package name to scan.');
      return;
    }

    var controller = new AbortController();
    state.controller = controller;
    state.total = names.length;
    state.completed = 0;

    setControlsDisabled(true);
    resetResults();
    setStatus('running');
    setProgress(0, names.length);

    var results = [];
    var failures = [];

    var chain = Promise.resolve();

    names.forEach(function (name, index) {
      chain = chain.then(function () {
        if (controller.signal.aborted) {
          return null;
        }
        return fetchPackage(name, controller.signal).then(function (pkg) {
          results.push(pkg);
        }).catch(function (err) {
          if (err && err.name === 'AbortError') {
            throw err;
          }
          failures.push({ name: name, message: err && err.message ? err.message : String(err) });
        }).then(function () {
          if (!controller.signal.aborted) {
            setProgress(index + 1, names.length);
          }
        });
      });
    });

    chain.then(function () {
      if (controller.signal.aborted) {
        return;
      }
      setPackages(results);
      showFailures(failures.map(function (failure) {
        return { name: failure.name, reason: failure.message };
      }));
      if (failures.length > 0) {
        var summary = failures.length + ' package(s) could not be loaded.';
        announce('Scan complete. ' + results.length + ' of ' + names.length + ' packages loaded. ' + summary);
      } else {
        announce('Scan complete. ' + results.length + ' of ' + names.length + ' packages loaded.');
      }
      setStatus('done');
    }).catch(function (err) {
      if (err && err.name === 'AbortError') {
        setStatus('cancelled', 'Scan cancelled.');
        renderError('Scan cancelled.');
        return;
      }
      setStatus('error', 'Scan failed: ' + (err && err.message ? err.message : String(err)));
      renderError('Scan failed. Please try again.');
    }).then(function () {
      state.controller = null;
      setControlsDisabled(false);
      if (ui.cancelButton) {
        ui.cancelButton.disabled = true;
      }
    });
  }

  // ---------------------------------------------------------------------------
  // Initialisation
  // ---------------------------------------------------------------------------

  var controls = null;

  function currentItems() {
    var shortlist = getState().shortlist;
    return getState().packages.map(function (pkg) {
      return Object.assign({}, pkg, { selected: isShortlisted(shortlist, pkg) });
    });
  }

  function refreshResults() {
    if (controls) {
      controls.apply();
    } else {
      renderResults(currentItems());
    }
  }

  function initResultsControls() {
    var mount = $('results-controls');
    if (window.ResultsControls && mount) {
      controls = new window.ResultsControls.ResultsControls({
        container: mount,
        getItems: currentItems,
        onChange: function (items) {
          // Nothing to show before the first scan, sample load or import.
          if (items.length === 0 && getState().packages.length === 0) {
            resetResults();
            return;
          }
          renderResults(items);
        }
      });
    }
    appHooks.refreshResults = refreshResults;
  }

  function initShortlistActions() {
    var sample = $('try-sample-data');
    if (sample) {
      sample.addEventListener('click', function () {
        loadSampleData();
        showFailures([]);
        announce('Loaded fictional sample data. No network requests were made.');
      });
    }
    var clear = $('clear-shortlist');
    if (clear) {
      clear.addEventListener('click', function () {
        clearShortlist();
        var out = $('export-output');
        if (out) {
          out.textContent = '';
        }
      });
    }
    var exportJson = $('export-shortlist');
    if (exportJson) {
      exportJson.addEventListener('click', function () {
        publishExport('json');
      });
    }
    var exportCsv = $('export-shortlist-csv');
    if (exportCsv) {
      exportCsv.addEventListener('click', function () {
        publishExport('csv');
      });
    }
  }

  var lastFailures = [];

  function initCaveat() {
    var target = $('metadata-caveat');
    var caveat = window.AppCopy && window.AppCopy.metadataCaveat;
    if (target && caveat) {
      target.textContent = caveat.text + ' ' + caveat.installedVersionNote;
    }
  }

  // Report JSON round-trips: export writes `items`, import reads it back.
  function buildReportExport() {
    return {
      title: 'DependencyLens report',
      generatedAt: new Date().toISOString(),
      items: getState().packages,
      failures: lastFailures
    };
  }

  function showFailures(failures) {
    lastFailures = failures;
    window.ReportView.setReport({
      packages: [],
      lookups: failures.map(function (failure) {
        return { name: failure.name, failed: true, reason: failure.reason || failure.message };
      })
    });
  }

  function loadImportedReport(data) {
    var items = Array.isArray(data.items) ? data.items : [];
    setPackages(items);
    showFailures(Array.isArray(data.failures) ? data.failures : []);
    announce('Imported "' + data.title + '" with ' + items.length + ' package(s). No network requests were made.');
  }

  function initReportImportExport() {
    var mount = $('import-mount');
    if (mount && window.ReportImport) {
      var control = window.ReportImport.createImportControl({
        errorContainer: $('import-error'),
        onLoad: loadImportedReport
      });
      mount.appendChild(control.element);
    }
    var exportReport = $('export-report');
    if (exportReport) {
      exportReport.addEventListener('click', function () {
        if (getState().packages.length === 0 && lastFailures.length === 0) {
          announce('There is no report to export yet.');
          return;
        }
        downloadText('report.json', JSON.stringify(buildReportExport(), null, 2), 'application/json');
        announce('Report exported as JSON.');
      });
    }
  }

  function publishExport(format) {
    var output = exportCurrentShortlist(format);
    var target = $('export-output');
    if (target) {
      target.textContent = output;
    }
    if (getState().shortlist.length === 0) {
      announce('The shortlist is empty; nothing to download.');
      return;
    }
    downloadText('shortlist.' + format, output, format === 'csv' ? 'text/csv' : 'application/json');
    announce('Exported ' + getState().shortlist.length + ' package(s) as ' + format.toUpperCase() + '.');
  }

  function downloadText(filename, text, mime) {
    if (typeof Blob === 'undefined' || !URL.createObjectURL) {
      return;
    }
    var url = URL.createObjectURL(new Blob([text], { type: mime + ';charset=utf-8' }));
    var link = el('a', { attrs: { href: url, download: filename } });
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(function () { URL.revokeObjectURL(url); }, 0);
  }

  function init() {
    ui.container = $('scan');
    ui.input = $('package-input');
    ui.scanButton = $('scan-button');
    ui.cancelButton = $('cancel-button');
    ui.progress = $('scan-progress');
    ui.status = $('scan-status');
    ui.results = $('results');

    if (ui.status) {
      ui.status.setAttribute('aria-live', 'polite');
      ui.status.setAttribute('role', 'status');
    }
    if (ui.results) {
      ui.results.setAttribute('aria-live', 'polite');
      ui.results.setAttribute('aria-busy', 'false');
    }
    if (ui.progress) {
      ui.progress.setAttribute('role', 'progressbar');
      ui.progress.setAttribute('aria-label', 'Scan progress');
    }
    if (ui.cancelButton) {
      ui.cancelButton.disabled = true;
    }
    if (ui.container) {
      ui.container.setAttribute('data-scan-status', 'idle');
      ui.container.addEventListener('submit', function (event) {
        event.preventDefault();
      });
    }

    initResultsControls();
    initShortlistActions();
    initReportImportExport();
    initCaveat();

    if (ui.scanButton) {
      ui.scanButton.addEventListener('click', function (event) {
        event.preventDefault();
        startScan();
      });
    }
    if (ui.cancelButton) {
      ui.cancelButton.addEventListener('click', function (event) {
        event.preventDefault();
        cancelScan();
      });
    }
    if (ui.input) {
      ui.input.addEventListener('keydown', function (event) {
        if (event.key === 'Enter') {
          event.preventDefault();
          startScan();
        }
      });
    }

    render();
  }

  window.ReportView = {
    setReport: setReport,
    loadReport: loadReport,
    render: render,
    getFailures: function () {
      return reportState.report ? getFailures(reportState.report) : [];
    }
  };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }

  // Expose a minimal API for tests.
  window.PackageScanner = {
    safeHttpsUrl: safeHttpsUrl,
    safeLink: safeLink,
    renderPackage: renderPackage,
    startScan: startScan,
    cancelScan: cancelScan,
    getApiBaseUrl: resolveApiBaseUrl,
    buildApiUrl: apiUrl,
    getState: function () { return state.status; }
  };
})();