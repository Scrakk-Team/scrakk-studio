// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

/**
 * Interfaz con profundidad (experimental).
 *
 * API:
 *   - isDepthUIEnabled / setDepthUIEnabled / subscribeToDepthUI
 *   - installDepthUI() al arrancar
 *   - Los componentes se suman al efecto con el atributo `data-depth-surface`.
 */

export {
  isDepthUIEnabled,
  setDepthUIEnabled,
  isDepthUIPanelsEnabled,
  setDepthUIPanelsEnabled,
  isDepthUIActivityBarEnabled,
  setDepthUIActivityBarEnabled,
  subscribeToDepthUI,
  installDepthUI,
  _resetDepthUIForTests
} from './settings'
