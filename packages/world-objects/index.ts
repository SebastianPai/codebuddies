/**
 * @codebuddies/world-objects
 *
 * Contrato declarativo + máquina de estados de los World Objects
 * interactivos del Marketplace. TS puro: ni Phaser, ni React, ni Prisma, ni
 * una sola dependencia — para que lo puedan importar los tres apps.
 *
 *   apps/api   → valida lo que el creador manda y resuelve la transición que
 *                persiste y difunde a la sala.
 *   apps/game  → ejecuta el runtime y recorta el frame del atlas.
 *   apps/web   → el configurador y el preview, con la MISMA lógica que el
 *                juego (por eso "preview == game" sale gratis).
 *
 * Mismo patrón que `@codebuddies/visual-effects`: paquete de workspace en TS
 * crudo, sin build. Existe precisamente para no repetir el caso de
 * `footprintRotation.ts`, duplicado a mano en cliente y servidor "porque hoy
 * no comparten paquete".
 *
 * REGLA DE ORO: `behavior = null` ⇒ objeto de siempre, comportamiento actual
 * intacto. Nada de acá inventa un behavior por defecto.
 */

export { WORLD_OBJECT_LIMITS, type WorldObjectLimits } from './limits';

export {
  // enums
  WORLD_TRIGGERS,
  WORLD_ACTIONS,
  WORLD_COMPLETION_ACTIONS,
  IMPLEMENTED_TRIGGERS,
  // tipos
  type WorldTrigger,
  type WorldAction,
  type WorldCompletionAction,
  type WorldAnimation,
  type WorldObjectState,
  type WorldCompletion,
  type WorldTransition,
  type WorldBehavior,
  type ValidationResult,
  // puertas de entrada
  validateBehavior,
  readBehavior,
} from './behavior';

export {
  type AnimationFrame,
  clampFps,
  animationDurationMs,
  computeAnimationFrame,
  animationCell,
  animationRowSpan,
  resolveAtlasGeometry,
  type AtlasGeometry,
} from './frames';

export {
  BEHAVIOR_STATE_KEY,
  type PersistedBehaviorState,
  readPersistedState,
  writePersistedState,
  isTransitionInFlight,
  effectiveStateKey,
  buildPersistedState,
  toRemoteUpdate,
  createRuntimeFromPersisted,
} from './persistence';

export {
  EXAMPLE_BEHAVIORS,
  CHAIR_BEHAVIOR,
  PALM_BEHAVIOR,
  TV_BEHAVIOR,
  BATHTUB_BEHAVIOR,
  DOOR_BEHAVIOR,
  FOUNTAIN_BEHAVIOR,
} from './examples';

export {
  type WorldObjectRuntime,
  type RemoteStateUpdate,
  type TriggerResolution,
  type TriggerOutcome,
  type ActiveAnimation,
  type WorldObjectKindLabel,
  resolveState,
  findAnimation,
  findTransition,
  hasTrigger,
  describeBehaviorKind,
  resolveTrigger,
  createRuntime,
  createRuntimeFromRaw,
  isBusy,
  applyTrigger,
  tick,
  applyRemoteState,
  activeAnimation,
} from './machine';

export {
  type PaletteKind,
  SKIN_FREE_COLORS,
  SKIN_PREMIUM_COLORS,
  COLOR_FREE_COLORS,
  COLOR_PREMIUM_COLORS,
  paletteColors,
  isPremiumColor,
  canUseColor,
} from './palettes';

export {
  type ItemUpgradeDefinition,
  upgradeableStates,
  lockedStatesFor,
  applyLockedStates,
} from './upgrades';

export {
  BUDDY_LANGUAGE,
  BUDDY_MOODS,
  BUDDY_MAX_STEPS,
  BUDDY_RUNTIME,
  buddyFriendlyError,
  BUDDY_FRIENDLY_ERRORS,
  BUDDY_FRIENDLY_ERRORS_BY_LANG,
  BUDDY_NOT_YET,
  BUDDY_COMMANDS,
  BUDDY_PROPERTIES,
  BUDDY_MOOD_NAMES,
  friendlyLang,
  type FriendlyLang,
  type BuddyMood,
  type BuddyState,
  type BuddyStep,
} from './buddy';

export { buddySvg, BUDDY_CSS } from './buddyArt';

export {
  NAVE_LANGUAGE,
  NAVE_COLUMNS,
  NAVE_ROWS,
  NAVE_MAX_STEPS,
  NAVE_KEYS,
  NAVE_RUNTIME,
  NAVE_FRIENDLY_ERRORS,
  NAVE_FRIENDLY_ERRORS_BY_LANG,
  NAVE_NOT_YET,
  NAVE_GLOBALS,
  NAVE_COMMANDS,
  NAVE_PROPERTIES,
  NAVE_GAME_COMMANDS,
  NAVE_KEY_NAMES,
  NAVE_COLOR_NAMES,
  naveFriendlyError,
  naveLevelFrom,
  naveSvg,
  alienSvg,
  boomSvg,
  type NaveLevel,
  type NaveStep,
} from './nave';
export {
  PYTHON_LANGUAGE,
  PYODIDE_VERSION,
  PYODIDE_CDN,
  PYTHON_TIMEOUT_MS,
  PYTHON_HARNESS,
  PYTHON_FRIENDLY_ERRORS,
  PYTHON_FRIENDLY_ERRORS_BY_LANG,
  PYTHON_TEXTS,
  pythonMsgLang,
  type PythonMsgLang,
  type PythonFriendlyError,
  PYTHON_SUSPICIOUS,
  parsePythonChecks,
  pythonFriendlyError,
  pythonResultMessage,
  pythonTimeoutRun,
  type PythonRun,
} from './python';

// Arnés de pruebas de ejercicios de JavaScript y páginas web (api + web).
export {
  splitJsChecks,
  buildWebCheckDoc,
  buildWebPreviewDoc,
  composeWebDocument,
  jsCheckTestsScript,
  JS_CHECK_PRELUDE,
  JS_CHECK_HARDEN,
  JS_CHECK_LOCK,
  JS_CHECK_HELPERS,
} from './webcheck';

// Alturas de la sala: tope de apilado, altura libre para caminar, puertas.
export {
  ROOM_MAX_ELEVATION,
  WALK_HEAD_CLEARANCE,
  MAX_ITEMS_PER_TILE_LEVEL,
  isOpenStateKey,
  itemLevelHeight,
  levelsOverlap,
} from './room-height';
