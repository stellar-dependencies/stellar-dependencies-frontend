/**
 * Runtime configuration for the UI.
 *
 * This file is loaded before the other browser scripts so that the values
 * defined here are available to the application at startup.
 *
 * DEPENDENCYLENS_CONFIG.apiBaseUrl
 *   Base URL of the backend API service, without a trailing slash. It may be
 *   an absolute URL (e.g. "https://api.example.com") or a path relative to the
 *   UI origin (e.g. "/api"). When left empty, the UI calls the API on the
 *   same origin it was served from.
 *
 * To point the UI at a different backend, edit this value (or replace this
 * file during deployment) — no code change or rebuild is required.
 */
(function (global) {
  'use strict';

  // Edit this value to point the UI at your backend (no trailing slash).
  // Leave it empty to call the API on the same origin as the UI.
  var DEFAULT_API_BASE_URL = '';

  var existing = global.DEPENDENCYLENS_CONFIG || {};

  var config = {
    apiBaseUrl: typeof existing.apiBaseUrl === 'string' ? existing.apiBaseUrl : DEFAULT_API_BASE_URL,
  };

  global.DEPENDENCYLENS_CONFIG = config;

  // Legacy aliases kept so older scripts keep working while they migrate to
  // `DEPENDENCYLENS_CONFIG`.
  global.API_BASE_URL = global.API_BASE_URL || config.apiBaseUrl;
  global.AppConfig = global.AppConfig || config;
  global.APP_CONFIG = global.APP_CONFIG || config;
})(typeof globalThis !== 'undefined' ? globalThis : this);
