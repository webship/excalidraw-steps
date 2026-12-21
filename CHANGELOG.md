# Changelog

## 2.0.1 (2026-12-21)

- The steps use webship-js 2.0.22's step-pack helpers in place of the pack's own copies: a click goes through
  `clickLocator` (its failure says why: nothing matches, hidden, disabled, or what is on top of it), and with
  `whiteboard.wait` unset a step waits webship-js's `waitBudget` (`worldParameters.timeouts`). A wait that fails for
  another reason than its time is no longer reported as "not there". Requires webship-js ^2.0.22. No step phrase
  changed (#3).

## 2.0.0 (2026-12-21)

- First release: 50 step definitions for the open-source whiteboard: the board, drawing, selecting, undo and redo,
  the look and files, proven in CI on Node.js 24 and 26 (#1).
