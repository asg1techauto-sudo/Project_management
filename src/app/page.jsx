"use client";
import React, { useState, useReducer, useMemo, useEffect, useCallback, useRef } from "react";
import { Settings, Lightbulb, Network, LayoutDashboard, Target, Calendar, User, ChevronDown, ChevronUp, ChevronRight, Plus, Trash2, Edit3, Check, X, Lock, Search, Clock, FileText, Circle, CheckCircle2, GitBranch, ArrowRight, ArrowLeft, ArrowUp, ArrowDown, Sun, Moon, RotateCcw, Zap, Eye, Move, AlertTriangle, Layers, Shield, Download, Upload, Database, Copy, ClipboardPaste, FileJson, Archive, History, Bell, Mail, Phone, MapPin, Briefcase, Link2, ExternalLink, EyeOff, Key, Cake, UserCircle, FileSpreadsheet, Send, Mic } from "lucide-react";
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";

// Polyfill window.storage if missing (e.g. running in standard browser instead of Project Hub wrapper)
if (typeof window !== 'undefined' && !window.storage) {
  window.storage = {
    get: (k) => Promise.resolve({ value: typeof localStorage !== 'undefined' ? localStorage.getItem(k) : null }),
    set: (k, v) => { 
      try { if (typeof localStorage !== 'undefined') localStorage.setItem(k, v); } catch(e) {} 
      return Promise.resolve(); 
    },
    list: (prefix) => Promise.resolve(
      typeof localStorage !== 'undefined' 
        ? Object.keys(localStorage).filter(k => !prefix || k.startsWith(prefix))
        : []
    ),
    delete: (k) => { 
      if (typeof localStorage !== 'undefined') localStorage.removeItem(k); 
      return Promise.resolve(); 
    }
  };
}

/* ===== CODE VERSION & CHANGELOG =====
   Bump CODE_VERSION on every code change. Add a CHANGELOG entry describing what changed.
   This is metadata about the .jsx file itself — separate from user data backups in window.storage.
   Format: YYYY.MM.DD.N where N increments for multiple releases on the same day. */
const CODE_VERSION="2026.05.02.21";
const CODE_VERSION_NOTE="Phase D15 hotfix — Move two stale useMemo hooks above the early return in ManualTaskForm to fix React error #310 (Rules of Hooks violation surfaced by D15's adjacent hook additions)";
const CHANGELOG=[
  {v:"2026.05.02.21",date:"2026-05-02",notes:[
    "[D15 HOTFIX — REACT #310] ManualTaskForm crashed with 'Rendered more hooks than during the previous render' the moment a user clicked 'Assign New Task Manually' on the Task Delegation tab. Root cause: two useMemo hooks (goalOptions, planOptions) lived BELOW the `if(!open)return null;` early return — meaning they fired only when open=true, so the hook count differed between renders (closed=N, open=N+2). Latent since D2; masked by render timing until D15 added 4 useState + 5 useRef + 2 useEffect adjacent to them, which surfaced the violation consistently.",
    "[FIX] Moved goalOptions + planOptions + the `combo` derivation block ABOVE `if(!open)return null;` so all hooks fire on every render. No behavioural change — these derivations are cheap and read from props that don't change while closed",
    "[AUDIT] Verified TemplateForm, DelegationEntryModal, AIGenerateModal, ManualTaskForm all now have ZERO hooks after their early-return guards. The pattern is consistent across the four modal-form components",
    "[NO OTHER CHANGES] Voice note feature, recorder lifecycle, chip popovers, migration logic, save plumbing — all D15 functionality unchanged from v20",
  ]},
  {v:"2026.05.01.20",date:"2026-05-02",notes:[
    "[SUBJECT D — PHASE D15] Voice notes — closes the last of the 9 user-requested points. Tasks can now carry one optional voice note (≤ 60 s, ≤ 2 MB) recorded directly in ManualTaskForm via the browser MediaRecorder API. Native <audio controls> playback widget appears as soon as the recording stops. Voice-note chip on My Tasks + Task Delegation cards is clickable — opens a small popover with inline <audio controls> so the recipient can preview without opening the task editor (mirrors the D17 attachment-chip click-to-download pattern)",
    "[NEW CONSTANTS] VOICE_NOTE_MAX_BYTES = 2 MB (matches attachment cap so the 5 MB window.storage budget is shared predictably). VOICE_NOTE_MAX_DURATION_MS = 60_000. VOICE_NOTE_PREFERRED_MIMES = [audio/webm;codecs=opus, audio/webm, audio/mp4, audio/ogg;codecs=opus, audio/mp4;codecs=mp4a]. Picker walks the list and uses the first MediaRecorder.isTypeSupported() match — falls back to browser default if none supported (rare but covered)",
    "[NEW HELPER] formatDuration(ms) — converts millis to mm:ss for the recording timer + chip + popover. 0 → '0:00'; 67_412 → '1:07'",
    "[NEW COMPONENT] <VoiceChip voiceNote={...} variant='inline'|'pill'/> — self-contained chip + click-to-play popover. Renders the violet mic+duration look on cards; clicking toggles a small popover anchored below the chip. Popover shows duration + size + recordedAt + native <audio controls> with src=dataUrl. Closes on outside-click via ref + useEffect document listener (same pattern as AttachmentChip). Ignored audio: if voiceNote is malformed (no dataUrl), the chip silently doesn't render",
    "[REUSE] VoiceChip used in two places: MyTasksTab card chip row (variant='inline') and TaskDelegationTab task row (variant='pill'). Both inserted directly after the AttachmentChip slot so the rich-content chips cluster visually",
    "[MANUALTASKFORM — UI] New Section 9 'Voice note' inserted between Attachments (8) and Notes (renumbered 9 → 10). Three states stacked vertically per the design mockup: A·empty (Record button + permission hint), B·recording (red pulse + mm:ss timer + duration progress bar + Stop), C·recorded (native <audio controls> + Re-record + Delete icon buttons). State A swaps to a friendly 'mic blocked' fallback if getUserMedia is denied; user can dismiss + retry. Hard cutoff at VOICE_NOTE_MAX_DURATION_MS auto-stops the recorder. Post-stop size-check rejects blobs > VOICE_NOTE_MAX_BYTES with an inline error (auto-clears after 5 s)",
    "[MEDIARECORDER LIFECYCLE] Stream tracks are stopped on every exit path — successful stop, manual stop, delete, modal close, component unmount, error. Prevents the browser's mic indicator from staying on after the form is closed. MediaRecorder + stream are held in useRef (not state) to avoid re-render cascades during recording",
    "[STATE — MANUALTASKFORM] Adds: voiceNote (saved blob meta + dataUrl), voiceRecState ('idle'|'requesting'|'recording'|'denied'|'error'), voiceElapsedMs (live ticker, updates every 250 ms during recording), voiceError (transient string, auto-clears after 5 s). All four reset on form open/close. Templates do NOT prefill voice notes — voice is pick-at-instantiation like watchers and attachments",
    "[BF_DATA_VERSION] Bumped 12 → 13 to migrate existing user data. Migration backfills voiceNote: null on every existing task — additive, non-destructive, no other code reads the field as required so old paths are unaffected",
    "[BUILDTASKFROMMANUALDATA] Now passes voiceNote through. Defensive: drops the field unless data.voiceNote.dataUrl is a non-empty string. Shape is {dataUrl, mime, size, durationMs, recordedAt}. Same defensive pattern used for attachments",
    "[ANNUAL PLANNER INLINE DRAFT] Adds voiceNote: null default to the inline ADD_TASK shape. Inline path doesn't expose the recorder (single-line fast path stays single-line) but the data shape is consistent everywhere",
    "[NO BREAKING CHANGES] Existing tasks load unchanged; voiceNote stays null until the user records one. AttachmentChip behaviour is untouched. The renumbering of Notes 9 → 10 is purely visual — no code outside ManualTaskForm references section numbers",
  ]},
  {v:"2026.04.30.19",date:"2026-05-01",notes:[
    "[SUBJECT D — PHASE D17] Attachment chips now clickable — opens a small popover listing the task's attachments with click-to-download links. Closes the gap between 'file is uploaded' and 'file is retrievable'",
    "[NEW COMPONENT] <AttachmentChip taskAttachments={...}/> — self-contained chip + popover. Renders the existing slate paperclip+count look; clicking toggles a small popover anchored below the chip. Popover shows each file as a row with type-coloured tag (DOC/PDF/XLS/etc.), filename, size, and a Download button that triggers a native browser download by creating a temporary <a> element with the existing dataUrl. Closes on outside-click via a ref + useEffect document listener",
    "[REUSE] AttachmentChip used in three places: MyTasksTab card chip row, TaskDelegationTab task row, and TaskDelegationTab task row alongside the watcher chip. All three previously rendered an inline non-clickable <span> with a hover tooltip; now they render the clickable component with the same visual baseline (matching tooltip preserved)",
    "[NO DATA-MODEL CHANGES] BF_DATA_VERSION stays at 12. Pure UI addition — reads only task.attachments, doesn't write or modify",
    "[DOWNLOAD MECHANICS] Click 'Download' creates a transient <a href={dataUrl} download={filename}> element, programmatically clicks it, then removes it from the DOM. dataUrl already includes the correct MIME header so the browser handles file naming and saving with no further conversion. Works in all modern browsers",
    "[INTENTIONALLY OUT OF SCOPE — D17] No inline image preview (e.g., click an image attachment to view it in a lightbox). No download-all-as-zip. No edit (rename/replace) on existing attachments. These are future polish items if needed",
  ]},
  {v:"2026.04.30.18",date:"2026-05-01",notes:[
    "[SUBJECT D — PHASE D14] Attachments — inline file uploads on tasks. Basic prototype storage; full storage upgrade is a future phase",
    "[NEW TASK FIELD] attachments:[{id, name, size, mime, dataUrl, addedAt}] — array of file objects stored as base64 data URLs directly on the task. Empty array on tasks that don't have any. Mirrors the reminders/loopedIn pattern of additive array fields with empty defaults",
    "[BF_DATA_VERSION] Bumped 11 → 12 to migrate existing user data. Migration backfills attachments:[] on every existing task — additive, non-destructive, no other code reads the field as required",
    "[STORAGE REALITY] window.storage has a 5 MB per-key ceiling and the entire app state saves to one key (beos-app-state). So inline attachments share that ceiling with all other state. Honest limit: hard 2 MB per-file cap (validated client-side before FileReader runs); soft warning at 3+ attachments per task. If save fails because total state exceeds 5 MB, the existing try-catch in the persistence layer surfaces the failure — user can remove attachments and retry. Future phase: per-task attachment keys (beos-attachment-{taskId}) or external storage adapter to lift this ceiling",
    "[ALLOWED MIME TYPES] PDF, images (jpg/png/gif/webp), Office docs (doc/docx/xls/xlsx/ppt/pptx), txt, csv. Executables and unknown types are rejected with an inline error message. Type validation is best-effort (browser-reported MIME) — not a security boundary",
    "[NEW HELPER] formatBytes(n) — converts byte counts to human-readable strings (e.g., 1.4 MB, 320 KB). Used by the attachment chips and the per-file size labels in the form",
    "[MANUALTASKFORM — STATE] Added attachments state (FileMeta[]). Reset on open. Template prefill does NOT carry attachments — like owner/manager/dates, attachments are pick-at-instantiation. Save passes the attachments array in onSave data alongside the other fields",
    "[MANUALTASKFORM — UI] Section 8 'Attachments' stub replaced with a live picker. Layout: a dashed-border drop zone with file input + 'Pick file' button on top; below it, a list of attached files showing icon (by mime type), filename, size, and a delete button. When 3+ files are attached, a small amber notice reminds users about the storage ceiling. File reading uses FileReader.readAsDataURL — the resulting base64 data URL is stored verbatim, ready for <a href> download or <img src> preview without any extra conversion",
    "[BUILDTASKFROMMANUALDATA] Extended to read data.attachments (array; defaulted to []). Each entry's id is preserved if present, else newly generated. Filters out entries with missing dataUrl as a defensive measure",
    "[CARD CHIP] Task cards in MyTasksTab and TaskDelegationTab show a small slate paperclip icon + count when attachments.length > 0. Hover tooltip lists filenames. Hidden when no attachments. Mirrors the reminders/watcher chip placement",
    "[ANNUAL PLANNER INLINE DRAFT] Adds attachments:[] default to the inline ADD_TASK shape. Inline path doesn't expose the picker (single-line fast path stays single-line) but the data shape is consistent everywhere",
    "[INTENTIONALLY OUT OF SCOPE — D14] No preview gallery (click chip to view image inline) — that's a future polish stage. No drag-and-drop dropzone — file-picker button only. No attachment editing on existing tasks (attachments are set at create-time only) — edit-time attachment management is a future stage. Attachments cannot be added to TemplateForm — like owner/manager, attachments are pick-at-instantiation",
  ]},
  {v:"2026.04.30.17",date:"2026-05-01",notes:[
    "[SUBJECT D — PHASE D16] Task Delegation tab list-view polish — per-owner filter, Sort By dropdown, Export CSV button",
    "[NEW STATE] ownerFilter (string|null) — when set, the task list is scoped to one owner. Default null = show all owners. Drives the filtered useMemo and the counts useMemo so status pills reflect what's visible",
    "[NEW STATE] sortBy (string) — controls the list sort order. Options: 'due-asc' (default, nearest due first), 'due-desc' (furthest first), 'priority' (highest priority first), 'owner' (by owner name a-z), 'created' (newest first via task.id timestamp). Persisted in component state only — fresh default each session",
    "[CLICKABLE OWNER] Owner avatar + name in each task row are now clickable. Clicking either sets ownerFilter to that owner's ID — Image 2's mental model 'click an avatar to drill into one person's tasks'. Hover state shows a subtle violet ring on the avatar to telegraph clickability",
    "[ASSIGNED-TO PILL] When ownerFilter is set, a centred 'Assigned To: <name> ✕' pill appears below the header row. Click ✕ to clear the filter back to all owners. Mirrors Image 2's chip pattern",
    "[OWNER FILTER DROPDOWN] Header gains an 'Assigned To' dropdown alongside Month/Search — alternative path to set ownerFilter without scrolling. Lists only members who actually own delegated tasks (computed from delegated[] base list); 'All owners' is the default option",
    "[SORT BY DROPDOWN] Header gains a 'Sort By' dropdown (default 'Due ↑'). Selection is honoured by the filtered useMemo's sort callback. Sort applies AFTER all filters so you always sort the visible subset",
    "[EXPORT CSV] DownloadTasksCSVButton (existing component, used elsewhere in the app) added to header. Exports the currently visible filtered list — meaning you can scope to one owner / one status / one month and export just that slice. Doer role hidden as per the component's own rule (Doers don't delegate so they don't see this tab anyway)",
    "[COUNTS RESPECT OWNER FILTER] counts useMemo now derives from a base that respects ownerFilter, so pill numbers update live when you flip between owners. Avoids the misleading 'Pending: 3' display when the visible list only has 1 pending task for the selected owner",
    "[NO DATA-MODEL CHANGES] BF_DATA_VERSION stays at 11. Pure UI/state additions. No new fields on tasks, members, or templates",
  ]},
  {v:"2026.04.30.16",date:"2026-05-01",notes:[
    "[SUBJECT D — PHASE D13] Watchers / In Loop multi-list — task can now have multiple read-only watchers in addition to its single owner and single reviewer (the existing managerId)",
    "[NEW TASK FIELD] loopedIn:[memberId, ...] — array of member IDs who are CC'd on the task for visibility. Watchers are NOT the owner and NOT the reviewer; they're stakeholders who want to see progress. They get review-request CCs (existing notification mechanism, extended) but no approval power. Empty array on tasks that don't have any",
    "[BF_DATA_VERSION] Bumped 10 → 11 to migrate existing user data. Migration backfills loopedIn:[] on every existing task — safe additive change, no other code reads the field as required so old paths are unaffected",
    "[SUBMIT_FOR_REVIEW EXTENDED] The reducer's existing local 'loopedIn' variable (previously only included managerId when distinct from reviewer) now also unions task.loopedIn members, deduplicated, excluding the reviewer themselves. So when a task hits review, every watcher on the loopedIn array gets a review_request notification too. Mirrors the existing CC pattern — same notification shape, same delivery path",
    "[BUILDTASKFROMMANUALDATA] Extended to read data.loopedIn (array; defaulted to []). All four creation paths — direct manual via MyTasksTab, AI-drafted, template-instantiated, delegated via TaskDelegationTab — now carry watchers through to the saved task",
    "[MANUALTASKFORM — UI] Section 2 (Assignment) restructured: existing 'Loop in (optional)' field renamed to 'Reviewer (optional)' so its semantics (single, has approval power) are clear. NEW field 'In Loop · Watchers' added directly below — multi-pick chip UI: Add Watcher button opens an inline searchable member list with checkboxes, selected watchers appear as removable chips. Watchers cannot be the owner or the reviewer (the picker filters them out)",
    "[MANUALTASKFORM — STATE] Added loopedIn state (string[]). Reset on open. Template prefill does NOT carry watchers — like owner/manager/dates, watchers are pick-at-instantiation. Save passes loopedIn in onSave data alongside the existing fields",
    "[CARD CHIP] Task cards in MyTasksTab and TaskDelegationTab show a small slate eye icon + count when loopedIn.length > 0 (e.g., 'eye 3'). Hover tooltip lists watcher names. Hidden when no watchers set",
    "[ANNUAL PLANNER INLINE DRAFT] Adds loopedIn:[] default to the inline ADD_TASK shape. Inline path doesn't expose the picker (single-line fast path stays single-line) but the data shape is consistent everywhere",
    "[INTENTIONALLY OUT OF SCOPE — D13] No 'Watching' sidebar tab/view — that's a future stage. No reminders firing for watchers — D10/WhatsApp territory. No watchers on TemplateForm — like owner/manager/dates, this is pick-at-instantiation, not template-level",
  ]},
  {v:"2026.04.30.15",date:"2026-05-01",notes:[
    "[SUBJECT D — PHASE D12 STAGE 1] Recurrence picker extraction — pure refactor, zero behaviour change",
    "[NEW COMPONENT] <RecurrencePicker> — standalone presentational component carved out of ManualTaskForm. Accepts flat value+setter pairs (repeatOn/setRepeatOn, repeatType/setRepeatType, customWeekdays/setCustomWeekdays, recurrenceEndDate/setRecurrenceEndDate) plus dueDate, sectionNumber, color, and title props. State stays in the parent so save logic, prefill logic, and buildRecurrence() are untouched",
    "[VISUAL CONTRACT] Identical to the inlined version it replaces — same teal accent (#0d9488), same SectionHeader treatment (markup inlined inside the component to avoid external-helper coupling), same card chrome, same chip layout, same Mon-Sun weekday order, same live cadence preview. Save shape unchanged",
    "[MANUALTASKFORM] Section 4 'Recurrence' JSX block (~115 lines) replaced with a single <RecurrencePicker .../> invocation. State hooks (repeatOn etc.) and buildRecurrence() helper preserved verbatim — they're the props that flow into the new component",
    "[INTENTIONALLY OUT OF SCOPE THIS STAGE] TemplateForm keeps its own private recurrence section. Will refactor that once the RecurrencePicker API has shaken out via Stage 2's QuickDelegateForm. AnnualPlanner inline TasksSection has no recurrence UI so nothing to refactor there",
    "[RATIONALE — FLAT PROPS vs VALUE OBJECT] Flat value+setter pairs match how the parent already manages state (four useState hooks). A {value, onChange} reshape would force a derived object on the way in and a setState-from-update on the way out — more code, more re-render edges, no callsite benefit. Flat is simpler",
    "[STAGE 2 PREVIEW] Build <QuickDelegateForm> using <RecurrencePicker> — slim 5-field form (Title · Owner chips with 'My team only' toggle · Month + Week · Recurrence collapsed) wired into the Task Delegation tab's Manual card. Existing ManualTaskForm becomes the 'Open full form →' escape hatch",
    "[STAGE 3 PREVIEW] Wire QuickDelegateForm in place of ManualTaskForm on the Task Delegation tab Manual card. Annual Planner stays untouched per directive",
  ]},
  {v:"2026.04.30.14",date:"2026-05-01",notes:[
    "[SUBJECT D — PHASE D11] Task Delegation Tab — dedicated left-panel surface for delegating tasks to others",
    "[NEW TAB] Added 'Task Delegation' to sidebar (id: delegate, icon: Send, paperplane-style). Inserted between Task Templates and My Tasks. Default title: 'Task Delegation'. Available to Admin / Manager / Lead roles (Doer doesn't delegate so it's hidden for them)",
    "[NEW COMPONENT] <TaskDelegationTab> — single-screen layout with three sections: (1) sticky header with month dropdown + search, (2) HERO with three large delegation-method cards (Manual / Template / AI) styled as the primary entry point — same three options as DelegationEntryModal but inline rather than modal-popup, (3) status-filtered list of tasks the current user has delegated (assignedBy===cu && owner!==cu)",
    "[ENTRY HERO] Three big buttons matching the user's reference mockup — 'Assign New Task Manually' (blue, Edit3 icon), 'Use Task Template' (purple, Copy icon), 'Generate with AI Prompt' (cyan, Zap icon). Each card has hover-lift, colour-matched border-on-hover, and an explicit 'Choose →' CTA. Manual opens ManualTaskForm with selfMode=false; Template switches to the Templates tab via setActiveTab; AI opens AIGenerateModal then handoffs to ManualTaskForm",
    "[MONTH DROPDOWN] Small dropdown in the header for month context — defaults to first month in monthsList, has 'All months' option. The selected month is passed as defaultMonth to ManualTaskForm so newly-delegated tasks land in the right month bucket. Filter also scopes the delegated-tasks list shown below the hero",
    "[STATUS FILTER PILLS] OverDue / Pending / In Progress / Completed pills with live counts — same colour palette as the user's mockup. Pending is the default selected state. Status logic: OverDue = Delayed status OR (dueDate past AND not completed); Pending = Not Started; In Progress = In Progress; Completed = Completed",
    "[DELEGATED TASK LIST] Each row shows: owner-initials avatar (colour-hashed by owner ID), owner name, task ID (truncated), task title, and a relative time ('9 hours from now', '3 days overdue'). Empty state guides first-time users to pick from the three hero options",
    "[NEW ID PREFIX] Tasks created from this tab use idPrefix='T-DEL-' (vs 'T-SELF-' for My Tasks self-creation, 'T-AI-' for AI-drafted, 'T-TPL-' for template-instantiated). Provenance traceable in CSV exports. AI-drafted tasks created from this tab still get 'T-AI-' prefix to preserve AI-flow analytics",
    "[NEW CATEGORY] Tasks created from this tab use category='DELEGATED' (vs 'SELF' for self-tasks). Reserved for future filtering/reporting; doesn't change behaviour today",
    "[REUSE — FULL] No new task-creation form. ManualTaskForm, AIGenerateModal, TemplateForm, buildTaskFromManualData all reused with selfMode=false. AI 'Save as Template' handoff also wired identically to MyTasksTab — same toast, same TemplateForm, same ADD_TEMPLATE dispatch",
    "[ANNUAL PLANNER UNTOUCHED] Per the user's directive, Annual Planner inline TasksSection quick-add stays as the fast inline path. The Task Delegation tab is additive — it does NOT replace or rewire any existing entry point. The DelegationEntryModal modal-popup pattern in MyTasksTab still works as before",
    "[CROSS-TAB NAV] TaskDelegationTab receives setActiveTab as a prop so the 'Use Task Template' card can navigate to the Templates tab cleanly. App-level activeTab routing wires <TaskDelegationTab ... setActiveTab={setActiveTab}/> for activeTab==='delegate'",
  ]},
  {v:"2026.04.30.13",date:"2026-04-30",notes:[
    "[SUBJECT D — PHASE D8] Save AI Task as Template — bridge from D7's AI flow into D5's TemplateForm, prefilled",
    "[NEW BUTTON] ManualTaskForm footer now shows a 'Save as Template' button (purple, alongside Save Task) — but ONLY when prefillSource==='ai' AND a parent provides the onSaveAsTemplate callback. Clicking it captures the form's current values (title, description, functionComboId, priority, recurrence, subTasks, reminders, notes), closes ManualTaskForm, and opens TemplateForm prefilled. The user can then refine the template-specific fields before saving",
    "[NEW PROP — TEMPLATEFORM] prefillFromAI — when set on a non-edit open, populates the same fields as 'editing' but does NOT enter edit mode. Header reads 'New Template' (not 'Edit Template'), footer button reads 'Save Template' (not 'Update Template'), and a small cyan badge 'AI-drafted — review & save' appears next to the title to make the source clear. Justification: editing prop is for in-place updates; AI prefill is logically a new template",
    "[NEW PROP — MANUALTASKFORM] onSaveAsTemplate — optional callback. When provided AND prefillSource==='ai', the form renders the second footer button. The button collects the same data shape as the regular Save (just without owner/dates/hours/manager — those don't go on templates) and invokes the callback. Form remains responsible for closing itself; the callback decides whether to close",
    "[MYTASKSTAB STATE] One new piece: aiTemplatePrefill (the AI form-state-snapshot to feed TemplateForm, null otherwise). Flow: AI generates draft → ManualTaskForm opens prefilled → user clicks 'Save as Template' → snapshot captured + ManualTaskForm closes + TemplateForm opens with prefillFromAI=snapshot → user refines + saves → ADD_TEMPLATE dispatched + success toast + state reset",
    "[POST-SAVE TOAST] After a template is saved from the AI flow, an emerald toast appears top-right of MyTasksTab for ~4 seconds: 'Template saved — view it on the Task Templates tab.' Reuses the existing toast pattern from TaskTemplatesTab",
    "[REUSE — TEMPLATEFORM] TemplateForm is rendered inline in MyTasksTab for the AI-template handoff. No duplication of TemplateForm code; just two more JSX call sites with their own state. The component stays unaware of which surface is hosting it",
    "[NO DATA-MODEL CHANGES — D8] Templates from AI use the same data shape as templates from D5. The _aiPrompt that came with the draft from D7 is NOT persisted onto the template either — keeps templates clean. If we want audit later, easy to add",
    "[SUBJECT D — PHASE D9] Reminders — per-task notification picker, with offset chips for 30 min / 1 hour / 6 hours / 1 day before due",
    "[NEW SECTION — MANUALTASKFORM] 'Reminders' added as Section 5 (between Recurrence and Categorization). Existing sections 5-8 renumbered to 6-9: Categorization, Checklist, Attachments, Notes. The picker is gated on having a due date set — without ddate, the chips render disabled with the message 'Set a due date to enable reminders'. Once a due date is present, the chips become live multi-select",
    "[NEW SECTION — TEMPLATEFORM] 'Reminders' added as Section 4 (between Recurrence and Checklist). Existing sections 4-5 renumbered to 5-6: Checklist, Notes. Templates don't have a due date, so the chips are always live. Reminders set on a template are inherited by tasks instantiated from that template (D6 prefill path now includes them)",
    "[REMINDER OFFSETS] New top-level constant REMINDER_OFFSETS — [{minutes:30,label:'30 min'},{minutes:60,label:'1 hour'},{minutes:360,label:'6 hours'},{minutes:1440,label:'1 day'}]. Used by both forms and the card chip's tooltip helper to render reminder summaries consistently",
    "[CHANNEL] Every reminder is stored as {offsetMinutes,channel:'app'}. The 'app' is the only channel for now. D10 (deferred) will add a 'whatsapp' channel toggle once the WhatsApp endpoint is configured. Storing channel up-front means D10 won't need a data migration — it can just flip the default in the form picker",
    "[CARD CHIP] Task cards in MyTasksTab now show a small amber bell icon + count when reminders.length > 0 (e.g., '🔔 2'). The chip lives in the badge row alongside date / hours / recurrence / past-due. Hover tooltip lists the offsets in human-friendly form: 'Reminders at 30 min and 1 hour before due'. Hidden when no reminders set",
    "[BUILDTASKFROMMANUALDATA] Updated to read data.reminders (array; defaulted to []). All three creation paths — direct manual, AI, template-instantiated — now carry through whatever the form set",
    "[TEMPLATE → TASK INHERITANCE] When ManualTaskForm prefills from a template (D6 path), reminders are now copied from template.reminders into the form's reminders state. Previously dropped silently. Tested: a template with [30min, 1day] reminders → instantiated task has [30min, 1day] reminders",
    "[ANNUAL PLANNER INLINE QUICK-ADD] Stays unchanged — quick-add tasks default to reminders:[]. The full picker is intentionally only on ManualTaskForm so the inline path stays a single-line fast path",
    "[NO DATA-MODEL CHANGES — D9] reminders array field has been on the task shape since D1. D9 is purely UI + form wiring. BF_DATA_VERSION stays at 10",
    "File size: ~7051 → ~7400 lines (+~340 lines for both phases combined; D8 ~70 lines, D9 ~270 lines)",
  ]},
  {v:"2026.04.30.12",date:"2026-04-30",notes:[
    "[SUBJECT D — PHASE D7] AI Task Generation — third creation path is now live. 'Generate with AI Prompt' on the delegation picker no longer stubs; it opens AIGenerateModal, calls claude-sonnet-4-20250514, and feeds the JSON draft into ManualTaskForm for review-and-edit",
    "[NEW COMPONENT] <AIGenerateModal> — cyan-themed modal with: large prompt textarea (placeholder hints @-mentions), live @-mention chip preview that matches against teamMembers (visual only — the AI does not pick owner), Generate button with loading state ('Drafting your task...'), error banner for network/parse/empty failures. Modal stays open on error so the user can edit the prompt and retry without losing it",
    "[API CALL] fetch to https://api.anthropic.com/v1/messages with model='claude-sonnet-4-20250514', max_tokens=1000. System prompt includes ALL 44 function combos formatted as 'BF01-BTA-ROT: BTA — BTA - ROT (Be.Think.Act.)' so the model can pick semantically. Priority levels (0-3, with labels) and frequencies (once/daily/weekly/fortnightly/monthly/quarterly/yearly) are also enumerated. Output is strict JSON with no markdown fences",
    "[JSON SHAPE] The model returns {title, description, checklist:string[], functionComboId, priority:0-3, frequency}. Client-side normaliser converts this to the template-shape ManualTaskForm's prefill expects: {name, description, functionComboId, priority, subTasks:[{name}], recurrence:{freq,...}|null, notes:''}. Invalid functionComboId silently maps to null (form shows empty); invalid priority clamps to defaultPriority; invalid frequency drops recurrence entirely",
    "[ERROR HANDLING] Three failure modes surfaced to user: (1) network — 'Network error — please try again.' (2) non-2xx response — 'AI service responded with an error.' (3) JSON parse — 'Couldn't parse AI response — try rephrasing your prompt.' All errors keep the modal open with the prompt intact",
    "[REUSE — PREFILL] AI draft is funneled through ManualTaskForm's existing template prop (added in D6) — no separate prefill code path. Justification: the AI draft data shape and a template's data shape are isomorphic for the fields ManualTaskForm cares about. Avoids duplicating ~80 lines of prefill logic",
    "[NEW PROP] prefillSource on ManualTaskForm — optional 'template' | 'ai' | null. Defaults to 'template' for back-compat with D6's caller. When 'ai', the header badge reads 'AI-drafted — review & edit' on a cyan chip with a Zap icon, instead of 'From template: {name}' on a purple chip. The badge is purely visual; underlying prefill behaviour is identical",
    "[DELEGATIONENTRYMODAL] AI button no longer stubs. The setStub('ai') branch is removed; the button now wires to a new onPickAI prop that closes the entry modal and opens AIGenerateModal. The 'Coming in D7' inline notice is gone",
    "[MYTASKSTAB STATE] Two new pieces: aiOpen (bool — whether AIGenerateModal is mounted) and aiDraft (the parsed AI output, null when not in AI flow). Flow: + Add Task → entryModal → pick AI → entryModal closes, aiOpen=true → user prompts → on success, aiDraft set + aiOpen=false + adding=true → ManualTaskForm renders prefilled. On form close OR after save, aiDraft is reset to null",
    "[T-AI- ID PREFIX] Tasks saved from the AI flow use idPrefix='T-AI-' (vs 'T-SELF-' for direct manual and 'T-TPL-' for template-instantiated). buildTaskFromManualData honours the prefix passed in ctx; no helper changes needed. CSV exports / logs / debug now show provenance at-a-glance",
    "[@-MENTION PREVIEW] As the user types '@name' in the prompt, matching team members appear as small chips below the textarea (max 6 shown, plus a '+N more' counter). This is purely a visual aid — the AI does not receive these matches and does not assign owner. Owner is picked manually in the form like every other path. Reasoning: AI hallucinating user IDs would create silent assignment bugs",
    "[NO DATA-MODEL CHANGES] BF_DATA_VERSION stays at 10. No new task fields. The aiPrompt that generated a task is NOT persisted — by design, it's a transient input. If we want audit trail later, we can add an optional aiPrompt:string|null field in a future phase",
    "[BUILDTASKFROMMANUALDATA] No changes. The existing helper already accepts an arbitrary idPrefix in ctx, so the AI flow just passes idPrefix:'T-AI-'. templateId stays null for AI tasks (they don't have a source template)",
    "File size: ~6720 → ~6960 lines (+~240 lines, in line with the 250-330 estimate, slightly under because of the template-prop reuse decision)",
  ]},
  {v:"2026.04.30.11",date:"2026-04-30",notes:[
    "[SUBJECT D — PHASE D6] Use Template Flow — clicking [Use →] on a template card opens ManualTaskForm pre-filled from the template. User edits owner / dates / etc. and saves as a task with task.templateId set",
    "[ARCHITECTURAL NOTE — DEPARTMENTS = COMBOS] Locking in a direction reinforced this phase: function combos (BF01-BTA-ROT, BF02-FBM-ROL, ...) are the canonical 'department' axis for tagging tasks and templates. They are flat tags, not hierarchical filter chains. SF tree filter behaviour (D4 left panel SF rows) is therefore unused-by-design for templates and will likely be unused-by-design for tasks too. Future dashboard/SCORE work (Done · In Progress · Not Done · Delayed) should aggregate at combo level, not SF tree level. This decouples goals from tasks: combos do the planning-unit job that SF tree was over-providing",
    "[NEW PROP] template — added to ManualTaskForm. When non-null, the reset effect prefills: name → title, description → description, functionComboId → functionComboId, priority → priority, recurrence → repeatOn/repeatType/customWeekdays/recurrenceEndDate, subTasks → checklist (with new sub-ids generated), notes → notes. Owner/dates/hours/manager/week/month stay at form defaults — those are pick-at-instantiation values",
    "[UI INDICATOR] When the template prop is set, ManualTaskForm header subtitle shows 'From template: {name}' on a small purple badge so it's clear the form is pre-filled. Disappears for blank-form mode",
    "[NEW HELPER] buildTaskFromManualData(data, ctx) — extracts the task-construction logic that was inline in MyTasksTab. ctx provides currentUser, functionCombos, and an optional templateId to stamp. Both MyTasksTab and TaskTemplatesTab now call this helper, eliminating 30+ lines of duplication and ensuring the two creation surfaces produce identical task shapes",
    "[D4 STUB REMOVAL] handleUse in TaskTemplatesTab no longer shows 'Lands in D6' toast. It now opens ManualTaskForm with the template prefilled. The stubMessage state is now unused — kept in case D7+ need it for AI flow stubs",
    "[NEW STATE] TaskTemplatesTab gets useTemplate (the template being instantiated, null otherwise). Set on [Use →] click; cleared on form close or after save. Drives both the ManualTaskForm template prop and a small post-save success toast",
    "[POST-SAVE TOAST] After a task is created from a template, a success toast appears at the top-right of the Templates surface for ~4 seconds: 'Task created from template — view in My Tasks'. Uses the existing showToast pattern from elsewhere in the app",
    "[TEMPLATE ID TRACKING] task.templateId field (added in D1, defaulted to null on every task) is now actually populated. Tasks from templates carry templateId = source template's id. Useful for analytics, edits-back-to-template workflows, and any future 'tasks per template' rollup",
    "[FORM OPENS UNDER TEMPLATES TAB] User stays on the Templates tab while editing the task — they don't get auto-navigated to My Tasks. Reason: keeping the user's mental context on the templates surface means they can use multiple templates in a row without bouncing tabs. The success toast hints they can switch tabs to see the task",
    "[NO DATA MODEL CHANGES] Everything was provisioned by D1 and D5. BF_DATA_VERSION stays at 10",
    "File size: ~6613 → ~6760 lines (+~150 lines, in line with the 90-130 line estimate, slightly over due to the helper extraction and changelog)",
  ]},
  {v:"2026.04.30.10",date:"2026-04-30",notes:[
    "[SUBJECT D — PHASE D5] Create Template Flow — TemplateForm component, wired into D4's Add New and Edit buttons",
    "[NEW COMPONENT] <TemplateForm> — focused full-screen modal for creating/editing templates. 5 sections: Core (title*, description) · Function & Priority (function combo*, priority chips) · Recurrence (frequency, weekday picker for Custom, end date) · Checklist (add/remove/reorder) · Notes",
    "Deliberately NOT in TemplateForm (vs ManualTaskForm): owner, manager loop-in, dates/times, hours, week, month, attachments, linked goal, linked plan. Templates are reusable scaffolds — owner/dates are picked at instantiation time (D6)",
    "Required fields: title (must be non-empty) + function combo. Frequency defaults to 'Once' which is a valid template choice. Save button disabled until both required fields are set",
    "Edit mode: when D4's [Edit] is clicked, TemplateForm pre-fills from the existing template (name, description, function combo, priority, recurrence breakdown, checklist, notes). Header shows 'Edit Template' and footer button reads 'Update Template'",
    "[D4 STUB REMOVAL] handleAddNew and handleEdit in TaskTemplatesTab no longer show 'Coming in D5' toast. They now open TemplateForm. handleUse still shows 'Lands in D6' toast (D6 territory)",
    "[TEMPLATE DATA SHAPE] {id:'TPL-{ts}', name, description, businessFunction:bfId, subFunction:null, functionComboId, recurrence:{freq, weekdays?, dayOfMonth?, endDate?, stopped:false}|null, priority, subTasks, notes, createdBy, createdAt, updatedAt}",
    "[KNOWN LIMITATION] subFunction is stored as null on templates because the codebase's function-combos taxonomy (subName like 'BTA - ROT') doesn't match BF data's SF ids (like 'BF01-SF01'). D4's SF tree filter therefore won't match templates — only the BF tree filter and search work. This mirrors a pre-existing inconsistency in how ManualTaskForm stores tasks (it stores combo.subName as task.subFunction, which similarly doesn't match SF tree filters elsewhere). A future cleanup phase could normalise this",
    "[REUSE] TemplateForm shares the same SectionHeader pattern, FunctionComboPicker, priority chip styling, weekday picker, end-date logic, and checklist editor mechanics as ManualTaskForm — copied rather than abstracted (~150 lines of similar code) because the two forms diverge enough on field set that abstraction would add complexity. Future phase could refactor if desired",
    "[REDUCER] ADD_TEMPLATE and UPDATE_TEMPLATE were added in D4 — D5 just dispatches them. createdAt is set on first save; updatedAt is bumped on every save",
    "Recurrence object on templates uses the same shape as on tasks. When freq='once', recurrence is stored as null (matching task convention). When freq='custom' with no weekdays selected, save still allowed — engine returns null for next, but D6 instantiation will warn the user",
    "[NO DATA MODEL CHANGES] BF_DATA_VERSION stays at 10. state.taskTemplates already exists from D1 — D5 just populates it",
    "File size: ~6313 → ~6515 lines (+~205 lines, in line with the 150-200 line estimate, slightly over due to changelog density)",
  ]},
  {v:"2026.04.30.9",date:"2026-04-30",notes:[
    "[SUBJECT D — PHASE D4] Task Template Library — new sidebar surface for managing reusable task templates",
    "New sidebar tab 'Task Templates' (id: templates, icon: Copy). Inserted into tabDefs between Team Panel and My Tasks. Default title 'Task Templates'. Available to Admin and Manager roles (org-level asset; Lead/Doer don't see it)",
    "[NEW COMPONENT] <TaskTemplatesTab> — two-pane layout following the same idiom as ASGx Functions and Big Block tabs. Left panel: function tree (BFs as headers, SFs nested) with template counts shown as small badges per node. Right panel: search bar + function filter + '+ Add New' button + template cards",
    "Left panel includes an 'All Templates' entry at the top (with grand-total count) that clears the function filter. Clicking any BF or SF row sets the filter to that function combo",
    "Template cards show: title (bold), description (1-2 line truncate), function badge (BF colour), frequency badge ('Once' / 'Daily' / 'Weekly' / etc.), priority chip (matches priority colour), creator initials, and 3 action buttons — [Edit] [Delete] [Use Template]",
    "[STUB BUTTONS] Per Subject D phasing: '+ Add New' and '[Edit]' show 'Create/edit lands in D5' inline notice. '[Use Template]' shows 'Lands in D6' notice. '[Delete]' WORKS (simple confirmation + DELETE_TEMPLATE reducer action) — no point deferring it",
    "[REDUCER] Three new actions: ADD_TEMPLATE (appends to state.taskTemplates), UPDATE_TEMPLATE (id-match + spread updates), DELETE_TEMPLATE (filters out by id). State collection state.taskTemplates was added back in D1 — D4 just starts populating it",
    "[SEARCH + FILTER] Search bar matches title and description (case-insensitive substring). Function dropdown lists all 11 BFs + 'All'. Combined with the left-tree click, it's basically a chained filter pipe: tree click → sets function combo, search bar → narrows by text",
    "[EMPTY STATES] Three: (1) no templates at all yet — large centred card with 'No templates yet — D5 will let you create them'; (2) function filter active but zero matches — 'No templates under {bfName} yet'; (3) search active but zero matches — 'No templates match \"{query}\"'. Each empty state offers a 'Clear filter' or 'Add new' action where appropriate",
    "[ROLE ACCESS] Admin and Manager get the tab. Lead and Doer do not. Reasoning: templates are an org-level asset that managers curate. If your team flow needs Lead access, easy one-line change in roleAccess",
    "Tab order in sidebar: Settings · Backup · ASGx Functions · Big Block · Annual Planner · ABG Phases · Dashboard · Hierarchy · Team Panel · Task Templates · My Tasks (11 tabs)",
    "[NO DATA MODEL CHANGES] state.taskTemplates was added in D1, BF_DATA_VERSION stays at 10. D4 just adds the surface; D5 adds creation, D6 adds instantiation",
    "File size: ~6039 → ~6360 lines (+~320 lines, in line with the 290-350 line estimate)",
  ]},
  {v:"2026.04.30.8",date:"2026-04-30",notes:[
    "[SUBJECT D — PHASE D3] Recurrence Engine + UI — full recurrence picker integrated into ManualTaskForm",
    "New section in ManualTaskForm: 'Recurrence' (now Section 4). Toggle gates the picker — OFF means one-time task. ON exposes type chips, weekday picker (when Custom), end date picker, and a live cadence preview line",
    "Type chips cover the full Subject D list: Once · Daily · Weekly · Fortnightly · Monthly · Quarterly · Annual · Custom. Picking 'Once' is equivalent to toggling off (saves recurrence:null)",
    "[ANNUAL ↔ YEARLY] The roadmap labels yearly recurrence as 'Annual', the engine uses freq:'yearly'. We keep the internal id 'yearly' (engine unchanged) and just relabel in the UI. No data migration required",
    "Custom weekday picker uses the single-letter row M T W T F S S per spec. Each is a 28×28 round chip — tapped state shows teal background. Stored as recurrence.weekdays:[0..6] (0=Sun, 1=Mon, ...) — same shape the engine already understands",
    "[NEW FIELD] recurrence.endDate — optional ISO date that bounds when recurrence should stop. If unset, recurrence runs indefinitely. UI shows a date picker with min={dueDate} so end can't be before due. Empty value = 'No end date — repeats indefinitely' italic note",
    "Sections renumbered: Recurrence becomes 4, Categorization 5, Checklist 6, Attachments 7, Notes 8. Seven → eight sections total",
    "Removed the 'Repeat — set up in D3' footer badge from ManualTaskForm now that recurrence is wired",
    "[ENGINE] computeNextDueDate now honors recurrence.endDate. After computing the next date, if endDate is set and next > endDate, returns null. Auto-rearm logic in UPDATE_TASK reducer therefore terminates cleanly when the end date is reached — no further occurrences are created",
    "[ENGINE] New helper nextOccurrence(task, fromDate) — thin wrapper around computeNextDueDate for views/reminders that need to display upcoming instances. Returns null if task is not recurring, is stopped, has no due date, or has passed its endDate. fromDate parameter defaults to task.dueDate when omitted",
    "[NO MIGRATION NEEDED] recurrence.endDate is a purely optional new property within the existing nested recurrence object. Undefined behaves identically to null in the engine ('no end'). Tasks created before D3 keep working unchanged. BF_DATA_VERSION stays at 10",
    "[CADENCE PREVIEW] Live italic line below the picker — 'Repeats every Tuesday', 'Repeats on day 15 of each month', 'Repeats on Mon, Wed, Fri', etc. Updates as the user changes type/weekdays/due date. Same wording style as the old AddTaskForm preview",
    "MyTasksTab ADD_TASK call site now passes data.recurrence||null instead of hardcoded null. Brand-new tasks created via ManualTaskForm get their full recurrence object stored on the task",
    "[VALIDATION] Save button stays enabled even with Custom + zero weekdays selected — the save will treat that case as 'no valid weekdays' and the cadence preview shows 'Pick at least one weekday' as a soft warning. Picking Custom with empty weekdays still saves a valid recurrence object that the engine handles gracefully (computeNextDueDate returns null, so no rearm)",
    "Old AddTaskForm (DEPRECATED in D2) is untouched. It already had a working but slimmer recurrence picker. ManualTaskForm now exceeds it in capability",
    "File size: ~5859 → ~6065 lines (+~205 lines, in line with the 220-280 line estimate)",
  ]},
  {v:"2026.04.30.7",date:"2026-04-30",notes:[
    "[SUBJECT D — PHASE D2] Manual Task Creation — replaces the slim AddTaskForm with a full-screen <ManualTaskForm>",
    "New component <ManualTaskForm>: large modal overlay (max-w-3xl, scrollable body, sticky header + footer). Sections: Core (Title, Description) · Assignment (Owner, Manager loop-in, Priority chips) · Schedule (Due / Start dates+times, Hours, Month, Week) · Categorization (Function combo, Linked Goal, Linked Plan) · Checklist · Attachments stub · Notes",
    "Wired into the DelegationEntryModal — clicking 'Assign New Task Manually' now opens ManualTaskForm. The old slim AddTaskForm stays in the codebase but is no longer reachable from MyTasksTab; marked deprecated with a comment block so future cleanup can delete it",
    "[NEW FIELDS — DATA MODEL DELTAS] Bumped BF_DATA_VERSION 9 → 10. Two new task fields, defaulted on all existing tasks via the v10 migration: description (string, default '' — referenced as a CSV column since v2026.04.29.4 but never editable until now) and parentPlanId (string|null — points to a Big Block card id when a task is linked to a plan)",
    "[LINKED PLAN — INTERPRETATION] The roadmap's 'Linked Plan' is mapped to a Big Block card from state.ideation in this iteration. Big Block cards are the closest existing 'plan' surface in the workspace. The picker shows all cards across all columns of the current FY. If your interpretation of 'Plan' differs, the field is just a string id — easy to repoint later",
    "[LINKED GOAL] Goal picker is filtered by Function combo when one is set, else shows all goals across all SFs. Each option shows the SF context to disambiguate similarly-named goals",
    "[CHECKLIST EDITOR] Inline add input + list with up/down/delete buttons per item. Saved as subTasks:[{id, name, status:'Not Started'}]. Reuses the existing subTasks shape — no reducer changes",
    "[PRIORITY CHIPS] 4 colour-coded buttons (Critical / High / Medium / Low) replace the dropdown for faster selection. Visual matches priority dots elsewhere in the app",
    "[SMART DEFAULTS] Month auto-derives from Due Date when not explicitly set. selfMode locks Owner to current user (preserved from AddTaskForm). Manager loop-in filters to Admin/Manager roles excluding the owner. Hours defaults to 2 (matches Annual Planner inline default)",
    "[ATTACHMENTS] Stub tile only — 'Attach files (coming in a later phase)'. Greyed out, no file input wired. Placeholder for a future phase",
    "[RECURRENCE] Intentionally NOT included in D2 — D3 lands the full recurrence picker. A small 'Repeat — set up in D3' badge in the form footer makes this explicit",
    "[NOTES] Plain textarea — saves to existing task.notes field. No formatting (yet)",
    "Both ADD_TASK call sites (ManualTaskForm save in MyTasksTab, Annual Planner TasksSection inline draft) now default description:'' and parentPlanId:null on new tasks",
    "[SAFE-MIGRATION GUARANTEES] Existing tasks load with description:'' and parentPlanId:null silently filled. Old code paths that don't read these fields are unaffected. Tasks created before v10 keep all their existing data",
    "File size: ~5441 → ~5705 lines (+~265 lines, in line with the 260-320 line estimate)",
  ]},
  {v:"2026.04.30.6",date:"2026-04-30",notes:[
    "[SUBJECT D — PHASE D1] Delegation Entry Modal — three-button picker that fronts the rich task-creation flow",
    "New component <DelegationEntryModal>: three large buttons in a centred modal — 'Assign New Task Manually', 'Use Task Template', 'Generate with AI Prompt'. Backdrop dismiss + X button. Defined just above AddTaskForm",
    "'Assign New Task Manually' → opens the existing AddTaskForm flow (will be replaced by a full-page form in D2)",
    "'Use Task Template' / 'Generate with AI Prompt' → show inline 'Coming in D4 / D7' notice. Modal stays open, user can pick Manually or cancel. No dead-end clicks",
    "Wired into MyTasksTab — clicking '+ Add Task' now opens the modal first instead of going straight to AddTaskForm. selfMode logic preserved (the 'Manually' route still locks owner to current user when selfMode=true)",
    "Annual Planner inline TasksSection quick-add (Month Sheet) is UNTOUCHED — it stays as the fast path per Subject D principle",
    "[DATA MODEL DELTAS] Bumped BF_DATA_VERSION 8 → 9 to migrate existing user data",
    "New top-level collection: state.taskTemplates (empty array). Populated in D5 (Create Template) and D6 (Use Template). HYDRATE ensures the array exists on older saves",
    "Task shape extended with two new fields, defaulted on every existing task by the v9 migration: reminders:[] (array of {offsetMinutes, channel}; populated in D9) and templateId:null (set when a task is instantiated from a template; populated in D6)",
    "Both ADD_TASK call sites (MyTasksTab AddTaskForm save, and Annual Planner TasksSection inline draft) now default reminders:[] and templateId:null on new tasks",
    "[RECURRENCE — RECONCILIATION DECISION] The Subject D roadmap proposed flat fields recurrenceType / recurrenceWeekdays / recurrenceEndDate, but the codebase already has a working nested 'recurrence' object — {freq, weekdays, dayOfMonth, stopped} — plus a computeNextDueDate engine that depends on it. We KEEP the nested object as the single source of truth. In D3 we will (1) extend the recurrence-picker UI on the manual form, and (2) add recurrence.endDate as a new property on that nested object. The engine stays intact",
    "No changes to AddTaskForm itself — its existing recurrence picker continues to work. D3 will redo the picker with the full type list (Once · Daily · Weekly · Fortnightly · Monthly · Quarterly · Annual · Custom + end date) when the full-page form lands",
    "Reminders UI does not yet exist (lands in D9). Field is just stored as []",
    "Templates surface does not yet exist (lands in D4). Collection is just stored as []",
    "File size: ~5279 → ~5395 lines (+~115 lines, in line with the ~100-140 line estimate)",
    "[SAFE-MIGRATION GUARANTEES] Existing tasks load with reminders:[] and templateId:null silently filled. Old code paths that don't read these fields are unaffected. Tasks created before v9 keep all their existing data — only new fields are added",
  ]},
  {v:"2026.04.30.5",date:"2026-04-30",notes:[
    "[REBUILD PHASE C4] Sidebar tidy-up — Annual Planner is now the only planning surface",
    "Removed from sidebar: ASGx Year Goals, ASGx Quarter Goals, Monthly Goals, Monthly Execution. Their function bodies were DELETED outright (BizFuncTab, YearlyPlannerTab, MonthlyGoalsTab, MonthlyExecTab) — ~732 lines of code retired",
    "If you ever need to recover one of the deleted components, restore from v2026.04.30.4 — single-line marker comments at the original locations point you there",
    "Sidebar order now: Settings · Backup · ASGx Functions · Big Block · Annual Planner · ABG Phases · Dashboard · Hierarchy · Team Panel · My Tasks (10 tabs, down from 14)",
    "roleAccess updated: Manager and Lead lists now read [dashboard, planner, hierarchy/teamview, mytasks] — the three retired IDs (yearlyplan, goals, execution) removed",
    "titlesDefault updated: dropped functions, yearlyplan, goals, execution entries",
    "Legacy tab fallback: if activeTab somehow ends up as 'functions', 'yearlyplan', 'goals', or 'execution' (external state, bookmarks), the app gracefully redirects to AnnualPlannerTab. Mirrors the existing selftasks→mytasks fallback pattern from earlier",
    "ASGx Functions tab (activeTab='workflow', the L1-L4 master tree) is UNTOUCHED — that's a different surface. Only the four planning-grid tabs were retired",
    "No data migration needed. Goals, tasks, owners, function combos — all the underlying state is unchanged. The retired tabs were views over the same data; the Annual Planner is just a better view",
    "File size: 6005 → ~5273 lines (~12% leaner)",
  ]},
  {v:"2026.04.30.4",date:"2026-04-30",notes:[
    "[REBUILD PHASE C3] Annual Planner — Month Sheet, right column live (Weekly Schedule)",
    "Six rows stacked vertically in the right column: Unscheduled + Week 1 through Week 5",
    "Each row is a drop zone with header (count chip + total hours rollup) and collapse toggle. Default: all open",
    "Task cards show priority dot, name, function tag, owner avatar (id-in-circle, role-coloured), hours chip, status dot, expand toggle",
    "Expanded card editor: Start Date, Due Date (HTML5 date pickers), Hours (number input), Owner (Active members), Week picker (1-5 + Unscheduled). All bind via UPDATE_TASK with arbitrary updates — no new reducer cases",
    "Drag-and-drop (desktop): grab a card, drop into another week row → updates suggestedWeek. Visual feedback: target row gets blue dashed border and bg tint while dragged-over",
    "Pick-mode (mobile / fallback): expanded card has Week selector pills — tap to move. Same effect as drag, no DnD required",
    "'Unscheduled' bucket = tasks with suggestedWeek null/0/undefined. Dragging or picking 'Unscheduled' clears the field",
    "Date changes do NOT cascade to targetMonth — task stays on the month sheet you scheduled it on (consistent with Phase 0 decoupling principle)",
    "Hours total per row sums hoursRequired across cards; null/missing treated as 0",
    "Right column scrolls independently from left column on tall content. Both columns share the Month Sheet body's overflow-y-auto",
    "No new state, no new reducer cases — entire feature rides on existing UPDATE_TASK with arbitrary `updates`",
  ]},
  {v:"2026.04.30.3",date:"2026-04-30",notes:[
    "[REBUILD PHASE C2] Annual Planner — Month Sheet, left column live",
    "Left column shows 4 stacked sections for the selected month: Goals, Tasks, Activities, Parking Lot",
    "Goals section: reads from BF→SF→goals filtered by targetMonth. Each goal expandable to show its child tasks with progress bar. Quick-add (function combo + name + priority) at the section header",
    "Tasks section: all tasks with targetMonth === selected month, including orphaned tasks (no parent goal). Inline status toggle, owner chip, priority dot, and trash icon. Quick-add inline form with name + owner + priority + optional function combo",
    "Activities section: stub — empty state pointing to Phase D. Counts honored from state.activities so it lights up when D ships",
    "Parking Lot section: stub — empty state pointing to Phase E. Counts honored from state.parkingLot",
    "Quick-add forms use the FunctionComboPicker from Phase B for tagging — first integration of that picker in a creation surface",
    "Right column still placeholder — lands in C3 (weekly schedule)",
    "No new reducer cases — uses existing ADD/UPDATE/DELETE_GOAL and ADD/UPDATE/DELETE_TASK. Activities and Parking Lot get their own cases in D and E",
  ]},
  {v:"2026.04.30.2",date:"2026-04-30",notes:[
    "[REBUILD PHASE C1] Annual Planner — new tab, centerpiece of the rebuild",
    "Year overview: 12 month tiles in a 4×3 responsive grid (3×4 on iPad, 2×6 on phone). Each tile shows month name, FY position (M1-M12), quarter label, owner load preview, and 4 counts: Goals · Tasks · Activities · Parked",
    "Tiles click through to Month Sheet — currently a stub with header + ← Back + placeholder for left/right columns (left = goals/tasks/activities/parked, right = weekly schedule). Real content lands in C2 and C3",
    "Quarter labels auto-derive from your fiscal-year start (Settings → Fiscal Year). Apr-start → Q1=Apr-Jun, etc.",
    "Initialised state.activities and state.parkingLot as empty arrays so tile counts render cleanly. Phases D and E populate them",
    "Role access: Admin / Manager / Lead see this tab; Doer hidden (per spec)",
    "Existing tabs (Year Goals, Quarter Goals, Monthly Goals, Monthly Execution) untouched. They get retired from sidebar in C4 once the planner is feature-complete",
    "Tab inserted between Big Block Ideation and ABG Phases — at the top of the planning surfaces",
  ]},
  {v:"2026.04.30.1",date:"2026-04-30",notes:[
    "[REBUILD PHASE B] Function/Sub-Function flat picker — replaces cascading dropdowns with one searchable list",
    "Seeded with 48 unique Function—Sub-Function combos from your ASGx-Functions L1/L2 spreadsheet",
    "Three source corrections applied: dropped stray BF02 'BTA-RSC' row, dropped duplicate BF09 'OFC-RSC' row, normalized 'DCO— ICA' em-dash, corrected one BF09 'FRM-RSC' label to 'HRM-RSC'",
    "New top-level state: state.functionCombos (48 entries). Editable in Settings → Function Combos panel",
    "New reusable component <FunctionComboPicker> — searchable, keyboard-navigable single-pick combo box",
    "Tasks gain a new optional field: functionComboId (auto-populated on first hydrate from existing businessFunction+subFunction IDs where they map cleanly)",
    "Old businessFunction + subFunction fields preserved unchanged — task creation forms still write to them; new picker writes to all three fields for forward-compatibility",
    "ASGx Functions tab (4-level master tree) UNTOUCHED — still where you manage L3/L4 activities. The flat picker is just for tagging tasks faster.",
    "New reducer cases: ADD_FUNCTION_COMBO, UPDATE_FUNCTION_COMBO, DELETE_FUNCTION_COMBO",
  ]},
  {v:"2026.04.29.7",date:"2026-04-29",notes:[
    "[REBUILD PHASE 0] Stabilise & decouple — no UI changes, all data preserved",
    "UPDATE_GOAL: removed automatic targetMonth cascade onto linked tasks. Changing a goal's month no longer moves its tasks. Goal and Task are now scheduled independently",
    "DELETE_GOAL: linked tasks are now ORPHANED (parentGoalId cleared) instead of deleted. Existing work survives the deletion of its parent goal",
    "Behavioural change you'll notice: changing a goal's month leaves task months untouched. This is intentional — manual linking only, no automatic cascade",
    "Not touched: CLEAR_ALL_GOALS still wipes tasks — it's an explicit reset, will be revisited in a later phase",
    "Foundation locked. Next phase: Subject B (Function Tree) — adds Category & Assigned Manager fields without breaking anything",
  ]},
  {v:"2026.04.29.6",date:"2026-04-29",notes:[
    "Added 'Download Tasks CSV' button to both My Tasks and Monthly Execution tabs",
    "Exports the currently-visible (filtered) task list — respects whatever filters are active on each tab",
    "On Monthly Execution: respects month, owner, status, priority filters",
    "On My Tasks: respects active pill filter (All/Today/Self/Assigned/Open/Done/Delayed/Recurring)",
    "Role-gated: Admin/Manager/Lead see button; Doer hidden by default",
    "22 columns: ID, Title, Description, Annual Goal, Quarter, Month, Function, Sub-Function, Owner, Manager, Assigned By, Start/Due Date, Priority, Status, Frequency, Checklist Count + Done + Progress%, Created/Updated, Notes",
    "Defensive column mapping — missing fields export as blank cells, never crashes",
    "Toast feedback: success / 'No tasks available' / 'Download failed' (auto-dismiss in 3.5s)",
    "Filename: tasks-export-YYYY-MM-DD.csv (UTF-8 with BOM for Excel/Sheets compatibility)",
    "Note: Description, Created Date, Last Updated Date columns are currently blank — those fields don't exist in the task schema yet. When they're added, no code change needed (auto-populate)",
  ]},
  {v:"2026.04.29.5",date:"2026-04-29",notes:[
    "Replaced broken Word (.doc) export on ASGx Functions page — the HTML-as-doc file was failing to open in modern Word (esp. Mac/iPad)",
    "New Export dropdown with three reliable formats: CSV, Excel (.xlsx), PDF",
    "CSV: flat denormalised rows with all 4 levels, UTF-8 with BOM so Excel opens it cleanly with accents/special chars",
    "Excel: multi-sheet workbook — Summary (counts per function), All Items (flat), and one sheet per function with its sub-tree. Loads SheetJS from CDN at click-time so no build-step changes",
    "PDF: native browser print via hidden iframe — pick 'Save as PDF' in the print dialog (works on Chrome, Safari, Firefox, iPad)",
    "Dropdown closes on outside click, Escape, or selection — keyboard accessible",
    "Note: this page has no filters/date range today; export covers full hierarchy. The flatten() helper is the single place to add filtering when those land",
  ]},
  {v:"2026.04.29.4",date:"2026-04-29",notes:[
    "Replaced MemberProfileModal popup with MemberProfilePage — full-page layout that takes over the Team Panel when a profile is opened",
    "Native page scroll instead of modal max-h — fixes the scroll issue on iPad/mobile",
    "Each section now rendered as a card with white bg, rounded corners, subtle border — feels like a proper employee record",
    "Sticky header at top with ← Back to Directory button, member avatar, name, role, department, and reporting chain",
    "Inner content centered with max-w-5xl — comfortable reading width on wide screens, full width on tablet/mobile",
    "Soft keyboard handling: native scroll keeps focused input above the keyboard automatically",
    "Escape key still works to go back; no backdrop click hijacking",
    "Removed the 'Done' footer button — page-level navigation handles return flow",
  ]},
  {v:"2026.04.29.3",date:"2026-04-29",notes:[
    "Moved Team Members table from Settings → Team Panel to give it room and fix scroll issues",
    "Team Panel now has top-level toggle: Directory / Analytics — Directory is the default landing view",
    "Directory view: editable members table with inline edit, profile button, Add Member — same data, better real estate",
    "Analytics view: existing Team Focus Today + Capacity + department accordion (unchanged behavior)",
    "Settings tab is now leaner: Panel Names, Fiscal Year, Priorities, Statuses, Code Version, Reset/Sync utilities",
    "MemberProfileModal trigger and render relocated alongside the directory; member data & schema unchanged",
  ]},
  {v:"2026.04.29.2",date:"2026-04-29",notes:[
    "Added Personal Information section to Member Profile: Father's Name, Date of Birth (with auto age)",
    "Split Contact email into Personal Email + Official Email (legacy `email` field falls back into Official Email automatically)",
    "Added Identity Documents section: Aadhaar Card (auto-formatted as XXXX XXXX XXXX, 12 digits), PAN Card (auto-uppercase, 10 chars) — both masked by default with eye toggle + copy",
    "Added Bank Details section: Account Holder Name, Bank Name, Account Number (masked), IFSC Code (auto-uppercase), Branch — account number masked by default",
    "Per-section security warnings on Identity & Bank — same plaintext-storage caveat as Tools",
    "Profile button green-dot indicator now reflects all new fields (was only checking original 5 sections)",
  ]},
  {v:"2026.04.29.1",date:"2026-04-29",notes:[
    "Settings → Team Members: each row now has a profile button (UserCircle icon) opening a Member Profile modal",
    "Profile modal acts as a central database per employee — sections: Contact Details, Date of Joining (with auto-tenure), Roles & Responsibilities, Other Links, Tools & Applications",
    "Roles & Responsibilities: free-text bullets, add/edit/delete inline",
    "Other Links: label + URL pairs (LinkedIn, Portfolio, Drive folders, etc.) with open-in-new-tab and copy buttons",
    "Tools & Applications: name + email/username + password + notes, password masked by default with eye toggle, copy buttons for email & password",
    "Security note shown above the Tools section — passwords stored locally in plaintext (window.storage); use a real password manager (1Password/Bitwarden) for sensitive accounts",
    "All profile data persists into existing member objects under a new `profile` field — non-destructive, no migration needed (existing members get empty defaults on first open)",
    "Added imports: Mail, Phone, MapPin, Briefcase, Link2, ExternalLink, EyeOff, Key, Cake, UserCircle",
  ]},
  {v:"2026.04.26.4",date:"2026-04-26",notes:[
    "Added Export Word button to the ASGx Functions page header (next to Add Function)",
    "Generates a .doc file Word opens natively — plain bullets, tab-indented per level (L1=0 tabs, L2=1, L3=2, L4=3)",
    "No headings, no colours, no extra labels — just clean nested bullets per the request",
    "Filename auto-stamped with date: ASGx-Functions-YYYY-MM-DD.doc",
  ]},
  {v:"2026.04.26.3",date:"2026-04-26",notes:[
    "Goal-creation dropdowns now expose Level 3 (Activity) and Level 4 (Sub-Activity) — previously only L1+L2 were visible",
    "Both Big Block Ideation modal and Quarter Goal inline form now show all 4 levels with cascading dropdowns",
    "L3 and L4 dropdowns are optional — only appear when the parent has children, hidden when empty",
    "Goals now persist activityId and subActivityId so the full L1→L4 path is stored",
    "Updated BF_DATA per refreshed PDF: MGT consolidated to 2 SFs (Roles+9 activities, Delegation+3); R&D split into 8 distinct SFs matching PDF structure",
    "Added MFC Lead Capture sub-activities (Forms, Triggers, Webhooks)",
    "Bumped BF_DATA_VERSION 7 → 8 — auto-migration preserves goals by SF id",
  ]},
  {v:"2026.04.26.2",date:"2026-04-26",notes:[
    "Replaced BF_DATA with canonical ASGx function hierarchy (Level 1 → Level 4) per ArchScale Guild Master ASG PDF",
    "11 Business Functions: BTA, MGT, R&D, PDS, BVD, MFC, SFC, OFC, HRM, FRM, IRM",
    "MGT expanded from 3 → 6 sub-functions: added Niche Down (TAM/SAM/FAM), Dream Client Deep Discovery, Dream Client Validation",
    "SFC restructured to 4 PDF-canonical sub-functions: Sales Discovery, Sales Pitch, Conversion & Acquisition, Sales Resources",
    "HRM Talent Acquisition fully detailed (19 activities) and Talent Operation (14 activities) per PDF",
    "Bumped BF_DATA_VERSION 6 → 7 — existing user data auto-migrates with goal preservation by SF id",
    "Refactored migration: goal preservation is now universal across every BF_DATA bump (not version-gated)",
  ]},
  {v:"2026.04.26.1",date:"2026-04-26",notes:[
    "Merged My Tasks and Self Tasks into a single tab",
    "Added filter pills: All, Today, Self, Assigned, Open, Done, Delayed, Recurring",
    "Added Source column showing SELF (green) or assigner ID (amber) on every task",
    "+ Add Task button available directly inside My Tasks (replaces Self Tasks separate tab)",
    "Added Delayed column to Dashboard's User Wise Analysis table (with totals)",
    "Auto-Delayed sweep now runs every 5 minutes — flips any past-due task to Delayed status",
    "New isPastDue helper checks actual dueDate + dueTime (not just selectedToday window)",
    "Removed standalone Self Tasks tab from sidebar; legacy activeTab='selftasks' redirects to My Tasks",
    "Added CODE_VERSION constant and in-app changelog viewer in Settings",
  ]},
];

const ALL_MONTHS=["January","February","March","April","May","June","July","August","September","October","November","December"];
const genMonths=(s)=>{const i=ALL_MONTHS.indexOf(s);return[...ALL_MONTHS.slice(i),...ALL_MONTHS.slice(0,i)]};
const CURRENT_MONTH="April";

const initIdeation={
  currentFY:"2025-26",
  years:{"2025-26":{columns:[
    {id:"col-1",name:"Raw Ideas",icon:"💡",cards:[]},
    {id:"col-2",name:"Evaluating",icon:"🔍",cards:[]},
    {id:"col-3",name:"This Year",icon:"✅",cards:[]},
    {id:"col-4",name:"Next Year (2026-27)",icon:"📅",cards:[]},
    {id:"col-5",name:"Parked",icon:"🗄️",cards:[]}
  ]}}
};

const initTasks=[];

/* ===== CANONICAL ASGx FUNCTION HIERARCHY (Level 1 → Level 4) =====
   Source: ArchScale Guild Master ASG PDF dated 2026-04-26.
   This is the source of truth — only edit/add/delete deliberately when the user requests.
   Schema: BF (L1) → SF (L2) → Activity (L3) → SubActivity (L4).
   Bump BF_DATA_VERSION below whenever this changes — migration preserves user goals by SF id. */
const BF_DATA=[
  /* ── BF01 BTA ── */
  {id:"BF01",name:"BTA",fullName:"BTA",color:"#8b5cf6",subFunctions:[
    {id:"BF01-SF01",name:"Root Shoot Fruit",goals:[],activities:[
      {id:"BF01-SF01-A01",name:"Life Compass Visualisation",subActivities:[]},
      {id:"BF01-SF01-A02",name:"Affirmations & Manifestations",subActivities:[]},
      {id:"BF01-SF01-A03",name:"Awareness, Acknowledgement, Accomplishments",subActivities:[]}
    ]}
  ]},

  /* ── BF02 MGT — Business Growth Management ── */
  {id:"BF02",name:"MGT",fullName:"Business Growth Management",color:"#3b82f6",subFunctions:[
    {id:"BF02-SF01",name:"Roles Brainstorm — Whom you need & Delegations",goals:[],activities:[
      {id:"BF02-SF01-A01",name:"List GOT — Owner-Oriented Tasks (to grow your business)",subActivities:[]},
      {id:"BF02-SF01-A02",name:"List MOT — Tasks to be Monitored & Managed",subActivities:[]},
      {id:"BF02-SF01-A03",name:"List Doer-Oriented Tasks (to be done)",subActivities:[]},
      {id:"BF02-SF01-A04",name:"Goals — Direction & Destination",subActivities:[]},
      {id:"BF02-SF01-A05",name:"Goal Gaps (Annual Planning)",subActivities:[]},
      {id:"BF02-SF01-A06",name:"Obstacles & Opportunities",subActivities:[]},
      {id:"BF02-SF01-A07",name:"Align, Assign & Acquire",subActivities:[]},
      {id:"BF02-SF01-A08",name:"Learnings & Developments",subActivities:[]},
      {id:"BF02-SF01-A09",name:"Systems & Structures",subActivities:[]}
    ]},
    {id:"BF02-SF02",name:"Delegation Systems — Founder Independence",goals:[],activities:[
      {id:"BF02-SF02-A01",name:"Tasks Delegate",subActivities:[]},
      {id:"BF02-SF02-A02",name:"Responsibilities Delegate",subActivities:[]},
      {id:"BF02-SF02-A03",name:"Systems Delegate",subActivities:[]}
    ]}
  ]},

  /* ── BF03 R&D — Market Research & Developments ── */
  {id:"BF03",name:"R&D",fullName:"Market Research & Developments",color:"#9333ea",subFunctions:[
    {id:"BF03-SF01",name:"Dream Client Opportunity Hypothesis (Market Development)",goals:[],activities:[
      {id:"BF03-SF01-A01",name:"Current Market Penetration",subActivities:[]},
      {id:"BF03-SF01-A02",name:"Diversification",subActivities:[]},
      {id:"BF03-SF01-A03",name:"Expansion",subActivities:[]}
    ]},
    {id:"BF03-SF02",name:"Niche — Blue Ocean vs Red Ocean",goals:[],activities:[]},
    {id:"BF03-SF03",name:"Niche — Segment Market Industry / Sector",goals:[],activities:[
      {id:"BF03-SF03-A01",name:"TAM (Total Addressable Market)",subActivities:[]},
      {id:"BF03-SF03-A02",name:"SAM (Serviceable Addressable Market)",subActivities:[]},
      {id:"BF03-SF03-A03",name:"FAM (Focused Addressable Market)",subActivities:[]}
    ]},
    {id:"BF03-SF04",name:"Niche — Target Customer Types (Demographics) — B2C, B2B, B2Ch",goals:[],activities:[]},
    {id:"BF03-SF05",name:"Niche — Focus Buyer Persona / ICP (Demographics) — Jobs, Goals, Desires",goals:[],activities:[]},
    {id:"BF03-SF06",name:"DC Opportunity Discovery (Psychographics)",goals:[],activities:[
      {id:"BF03-SF06-A01",name:"Unmet Needs",subActivities:[]},
      {id:"BF03-SF06-A02",name:"Hassle Journey",subActivities:[]},
      {id:"BF03-SF06-A03",name:"Frustrations",subActivities:[]},
      {id:"BF03-SF06-A04",name:"False Beliefs / Myths / Misconceptions",subActivities:[]},
      {id:"BF03-SF06-A05",name:"Fears",subActivities:[]}
    ]},
    {id:"BF03-SF07",name:"DC Opportunity Discovery — Innovation or Competitive Offer Advantage",goals:[],activities:[
      {id:"BF03-SF07-A01",name:"Customer Need Developments",subActivities:[]},
      {id:"BF03-SF07-A02",name:"Competitor Developments",subActivities:[]},
      {id:"BF03-SF07-A03",name:"Cluster Development",subActivities:[]}
    ]},
    {id:"BF03-SF08",name:"DC Opportunity Validation",goals:[],activities:[
      {id:"BF03-SF08-A01",name:"1-2-1 Interviews",subActivities:[]},
      {id:"BF03-SF08-A02",name:"Ask Campaigns",subActivities:[]},
      {id:"BF03-SF08-A03",name:"Existing Customer or Prospect Pilot Tests",subActivities:[]}
    ]}
  ]},

  /* ── BF04 PDS — Product & Service Development ── */
  {id:"BF04",name:"PDS",fullName:"Product & Service Development",color:"#7c3aed",subFunctions:[
    {id:"BF04-SF01",name:"Product Stack Readiness (Product & Portfolio Design)",goals:[],activities:[
      {id:"BF04-SF01-A01",name:"Product Stack — Unbundle Services (Immediate Core Features)",subActivities:[]},
      {id:"BF04-SF01-A02",name:"Product Pack — Tiered Bundles (Add-ons / Intermediate)",subActivities:[]},
      {id:"BF04-SF01-A03",name:"Product Back — Adjacent (Secondary Offer / Ultimate)",subActivities:[]}
    ]},
    {id:"BF04-SF02",name:"Product Delivery / Project Execution Readiness",goals:[],activities:[
      {id:"BF04-SF02-A01",name:"Product Delivery Mechanism — Process Workflow Stages & Steps",subActivities:[]},
      {id:"BF04-SF02-A02",name:"Product Quality Improvement",subActivities:[]},
      {id:"BF04-SF02-A03",name:"Post-Sales Service & Support",subActivities:[]}
    ]},
    {id:"BF04-SF03",name:"Product Market Readiness",goals:[],activities:[
      {id:"BF04-SF03-A01",name:"Pricing — Value Possibilities & ROI-based Strategies",subActivities:[]},
      {id:"BF04-SF03-A02",name:"Proposal — Building an Irrefutable Offer",subActivities:[]}
    ]}
  ]},

  /* ── BF05 BVD — Brand & Value Development (Realistic · Authentic · Magnetic) ── */
  {id:"BF05",name:"BVD",fullName:"Brand & Value Development",color:"#0891b2",subFunctions:[
    {id:"BF05-SF01",name:"Position & Expression (Edge) — Consistent Communication With Clarity",goals:[],activities:[
      {id:"BF05-SF01-A01",name:"Message — Go-To-Market Statement (Proposition = Promise = Position)",subActivities:[]},
      {id:"BF05-SF01-A02",name:"Identity — Names, Logo, Designations (Consistent with Position)",subActivities:[]},
      {id:"BF05-SF01-A03",name:"Story — Founder Story, Journey, Victory & Failures",subActivities:[]}
    ]},
    {id:"BF05-SF02",name:"Interaction & Expectation (Customer Touch Points)",goals:[],activities:[
      {id:"BF05-SF02-A01",name:"Buyer Journey — Pre / Point / Post-Sale",subActivities:[]},
      {id:"BF05-SF02-A02",name:"Buyer Journey Map Assets",subActivities:[
        {id:"BF05-SF02-A02-S01",name:"Website"},
        {id:"BF05-SF02-A02-S02",name:"Portfolio (Case Study)"},
        {id:"BF05-SF02-A02-S03",name:"Social Media Handles (Consistency over Intensity)"}
      ]},
      {id:"BF05-SF02-A03",name:"Creating Valuable Assets — Across the Buyer Journey",subActivities:[]}
    ]},
    {id:"BF05-SF03",name:"Connection, Reputation & Association (Engagement) — Trust System",goals:[],activities:[
      {id:"BF05-SF03-A01",name:"Credibility",subActivities:[
        {id:"BF05-SF03-A01-S01",name:"Project & Insights — Before-and-After"},
        {id:"BF05-SF03-A01-S02",name:"Case Studies"},
        {id:"BF05-SF03-A01-S03",name:"Showcase — Positive Reviews & Testimonials"}
      ]},
      {id:"BF05-SF03-A02",name:"Influence",subActivities:[
        {id:"BF05-SF03-A02-S01",name:"Building a Community (Your Tribe Attracts Your Vibe)"},
        {id:"BF05-SF03-A02-S02",name:"Speak at Industry Panels & Networking"},
        {id:"BF05-SF03-A02-S03",name:"Spread Valuable Content"}
      ]},
      {id:"BF05-SF03-A03",name:"Authority",subActivities:[
        {id:"BF05-SF03-A03-S01",name:"Create Frameworks & Models"},
        {id:"BF05-SF03-A03-S02",name:"Author Book(s)"},
        {id:"BF05-SF03-A03-S03",name:"Publish White Papers"},
        {id:"BF05-SF03-A03-S04",name:"Strategic Partnerships"},
        {id:"BF05-SF03-A03-S05",name:"Thought Leadership"}
      ]}
    ]}
  ]},

  /* ── BF06 MFC — Market & Business Growth (Lead Funnel) ── */
  {id:"BF06",name:"MFC",fullName:"Market & Business Growth",color:"#dc2626",subFunctions:[
    {id:"BF06-SF01",name:"Lead Attention",goals:[],activities:[
      {id:"BF06-SF01-A01",name:"Channel Aggregation",subActivities:[]},
      {id:"BF06-SF01-A02",name:"Campaigns",subActivities:[]},
      {id:"BF06-SF01-A03",name:"Content (Ultimate – Core – Splinter Results)",subActivities:[]}
    ]},
    {id:"BF06-SF02",name:"Lead Generation (Traffic Sources)",goals:[],activities:[
      {id:"BF06-SF02-A01",name:"Funnel Setup",subActivities:[
        {id:"BF06-SF02-A01-S01",name:"Landing Pages, eBook, VSL"},
        {id:"BF06-SF02-A01-S02",name:"Capture Forms"},
        {id:"BF06-SF02-A01-S03",name:"Tags"}
      ]},
      {id:"BF06-SF02-A02",name:"Driving Earned Traffic",subActivities:[
        {id:"BF06-SF02-A02-S01",name:"Blogs"},
        {id:"BF06-SF02-A02-S02",name:"Industry Directories"},
        {id:"BF06-SF02-A02-S03",name:"Backlinks from other websites"},
        {id:"BF06-SF02-A02-S04",name:"Social Media"},
        {id:"BF06-SF02-A02-S05",name:"Press Features"},
        {id:"BF06-SF02-A02-S06",name:"BNI / Word-of-Mouth / Community Referrals"},
        {id:"BF06-SF02-A02-S07",name:"Existing Happy Clients"}
      ]},
      {id:"BF06-SF02-A03",name:"Driving Owned Traffic",subActivities:[
        {id:"BF06-SF02-A03-S01",name:"Websites"},
        {id:"BF06-SF02-A03-S02",name:"Cold Email Drip Sequences"},
        {id:"BF06-SF02-A03-S03",name:"Cold WhatsApp"},
        {id:"BF06-SF02-A03-S04",name:"Newsletters"},
        {id:"BF06-SF02-A03-S05",name:"SEO — Search Rankings"},
        {id:"BF06-SF02-A03-S06",name:"Organic Social Postings"},
        {id:"BF06-SF02-A03-S07",name:"FB Groups / Communities"},
        {id:"BF06-SF02-A03-S08",name:"LinkedIn Groups / Communities"}
      ]},
      {id:"BF06-SF02-A04",name:"Driving Paid Traffic",subActivities:[
        {id:"BF06-SF02-A04-S01",name:"Google Ads"},
        {id:"BF06-SF02-A04-S02",name:"Facebook / Instagram Ads"},
        {id:"BF06-SF02-A04-S03",name:"YouTube Pre-Roll"},
        {id:"BF06-SF02-A04-S04",name:"Search / Re-targeting Display Ads"}
      ]},
      {id:"BF06-SF02-A05",name:"Lead Capture",subActivities:[
        {id:"BF06-SF02-A05-S01",name:"Forms"},
        {id:"BF06-SF02-A05-S02",name:"Triggers"},
        {id:"BF06-SF02-A05-S03",name:"Webhooks"}
      ]}
    ]},
    {id:"BF06-SF03",name:"Lead Qualification",goals:[],activities:[
      {id:"BF06-SF03-A01",name:"Lead Activity Assortment — Hot, Warm & Cold",subActivities:[]},
      {id:"BF06-SF03-A02",name:"Lead Nurture Sequences & Engagements (Build Trust)",subActivities:[]},
      {id:"BF06-SF03-A03",name:"Lead Hand-Over to Sales CRM Stage",subActivities:[]}
    ]}
  ]},

  /* ── BF07 SFC — Sales & Field Services ── */
  {id:"BF07",name:"SFC",fullName:"Sales & Field Services",color:"#0d9488",subFunctions:[
    {id:"BF07-SF01",name:"Sales Discovery",goals:[],activities:[
      {id:"BF07-SF01-A01",name:"Filter — Contact, Receive & Qualify for ICP / Persona Fit",subActivities:[]},
      {id:"BF07-SF01-A02",name:"Fitment — Assess BAANT & Client Requirement, Qualify Serious Prospects",subActivities:[]}
    ]},
    {id:"BF07-SF02",name:"Sales Pitch — Irrefutable Offer",goals:[],activities:[
      {id:"BF07-SF02-A01",name:"Frame — Sales Discovery / Micro-Investment",subActivities:[]},
      {id:"BF07-SF02-A02",name:"Flow — Irresistible Pitching (Product × Process × Proof / Reduce M-E-T × De-Risk)",subActivities:[]}
    ]},
    {id:"BF07-SF03",name:"Conversion & Acquisition at Premium",goals:[],activities:[
      {id:"BF07-SF03-A01",name:"Friction Ease",subActivities:[
        {id:"BF07-SF03-A01-S01",name:"Sales Negotiation (Baits) / Set-Offs"},
        {id:"BF07-SF03-A01-S02",name:"Handle Objections"}
      ]},
      {id:"BF07-SF03-A02",name:"Follow-up",subActivities:[
        {id:"BF07-SF03-A02-S01",name:"Create a Sense of Urgency"}
      ]},
      {id:"BF07-SF03-A03",name:"Formalise (Sales Closure)",subActivities:[
        {id:"BF07-SF03-A03-S01",name:"Contract — Scope-Creep Proof, Precise & Simple"},
        {id:"BF07-SF03-A03-S02",name:"Hand-over to Order Fulfilment Team"}
      ]}
    ]},
    {id:"BF07-SF04",name:"Sales Resources",goals:[],activities:[
      {id:"BF07-SF04-A01",name:"Job Roles Defined in Intranet",subActivities:[]},
      {id:"BF07-SF04-A02",name:"Resources in Intranet",subActivities:[]},
      {id:"BF07-SF04-A03",name:"Workflow Defined",subActivities:[]},
      {id:"BF07-SF04-A04",name:"Set up Client Relationship Management (CRM)",subActivities:[]}
    ]}
  ]},

  /* ── BF08 OFC — Operations & Fulfilment ── */
  {id:"BF08",name:"OFC",fullName:"Operations & Fulfilment",color:"#16a34a",subFunctions:[
    {id:"BF08-SF01",name:"Client Success Onboarding",goals:[],activities:[]},
    {id:"BF08-SF02",name:"Product / Project Delivery Systems",goals:[],activities:[]},
    {id:"BF08-SF03",name:"Client Offboarding",goals:[],activities:[]}
  ]},

  /* ── BF09 HRM — Human Resource Management ── */
  {id:"BF09",name:"HRM",fullName:"Human Resource Management",color:"#ea580c",subFunctions:[
    {id:"BF09-SF01",name:"Talent Acquisition",goals:[],activities:[
      {id:"BF09-SF01-A01",name:"Hiring Requirement Validation",subActivities:[]},
      {id:"BF09-SF01-A02",name:"Hiring Job Role Clarity — Core & Non-Core Activities",subActivities:[]},
      {id:"BF09-SF01-A03",name:"Set up Hiring Journey Channels",subActivities:[]},
      {id:"BF09-SF01-A04",name:"Job Post — Create / Design / Fill",subActivities:[]},
      {id:"BF09-SF01-A05",name:"Qualification Criteria — Selection / Rejection",subActivities:[]},
      {id:"BF09-SF01-A06",name:"Posting Job Role on Sourcing Channels",subActivities:[]},
      {id:"BF09-SF01-A07",name:"Manage Applicant Tracking System (ATS) / Submission Page",subActivities:[]},
      {id:"BF09-SF01-A08",name:"Set up Automated Screen Assessments (if applicable)",subActivities:[]},
      {id:"BF09-SF01-A09",name:"Screening by Tasks & Job Requirements (Portfolios, Live or Pre-Assignments)",subActivities:[]},
      {id:"BF09-SF01-A10",name:"Handle Candidate Objections & Negotiation",subActivities:[]},
      {id:"BF09-SF01-A11",name:"Conduct Interviews — Round 1: Soft & Hard Skills",subActivities:[]},
      {id:"BF09-SF01-A12",name:"Conduct Interviews — Round 2: Traits & Triggers",subActivities:[]},
      {id:"BF09-SF01-A13",name:"Shortlisting Candidate",subActivities:[]},
      {id:"BF09-SF01-A14",name:"Collecting Pre-Joining Documents",subActivities:[]},
      {id:"BF09-SF01-A15",name:"Documentation — HRIS Updations",subActivities:[]},
      {id:"BF09-SF01-A16",name:"Issue Offer Letter",subActivities:[]},
      {id:"BF09-SF01-A17",name:"Receive Signed Acceptance",subActivities:[]},
      {id:"BF09-SF01-A18",name:"Background Verification Check (if applicable)",subActivities:[]},
      {id:"BF09-SF01-A19",name:"Issue Joining / Appointment Letter",subActivities:[]}
    ]},
    {id:"BF09-SF02",name:"Talent Operation",goals:[],activities:[
      {id:"BF09-SF02-A01",name:"Onboarding",subActivities:[]},
      {id:"BF09-SF02-A02",name:"Day 0 → Day 7 / 15 / 30 Hand-Holding",subActivities:[]},
      {id:"BF09-SF02-A03",name:"Set up Access — Facility, System, Email, Tools",subActivities:[]},
      {id:"BF09-SF02-A04",name:"Set up Access — Training Guide / Video Tutorial",subActivities:[]},
      {id:"BF09-SF02-A05",name:"Define Role, KRA, KPI & Reporting Structure",subActivities:[]},
      {id:"BF09-SF02-A06",name:"Set up 1 Week's Tasks in Advance",subActivities:[]},
      {id:"BF09-SF02-A07",name:"Attendance & Leave Management",subActivities:[]},
      {id:"BF09-SF02-A08",name:"Task Assignment & Reviews",subActivities:[]},
      {id:"BF09-SF02-A09",name:"Monitor & Manage Workplace Integrity & Escalations",subActivities:[]},
      {id:"BF09-SF02-A10",name:"Resolve Conflicts & Grievance Handling",subActivities:[]},
      {id:"BF09-SF02-A11",name:"Maintain Payroll & Salary Disbursement",subActivities:[]},
      {id:"BF09-SF02-A12",name:"Expense Tracking & Reimbursements",subActivities:[]},
      {id:"BF09-SF02-A13",name:"Benefits, Perks & Incentives Disbursements",subActivities:[]},
      {id:"BF09-SF02-A14",name:"Address Compliance Filings",subActivities:[]}
    ]},
    {id:"BF09-SF03",name:"Talent Management",goals:[],activities:[
      {id:"BF09-SF03-A01",name:"Manage Performance Reviews over Tracker",subActivities:[]},
      {id:"BF09-SF03-A02",name:"Performance Improvement Plan",subActivities:[]},
      {id:"BF09-SF03-A03",name:"Develop or Source Training Modules & Materials",subActivities:[]},
      {id:"BF09-SF03-A04",name:"Develop or Source Learning & Development",subActivities:[]},
      {id:"BF09-SF03-A05",name:"Manage Training Calendar — Turn-up & Impact (Quarter / Year)",subActivities:[]},
      {id:"BF09-SF03-A06",name:"Team Morale Check / Culture Activities & Engagement",subActivities:[]},
      {id:"BF09-SF03-A07",name:"Reward, Recognition & Incentives",subActivities:[]},
      {id:"BF09-SF03-A08",name:"Succession or Demotion",subActivities:[]},
      {id:"BF09-SF03-A09",name:"Attrition / Off-Boarding & Exit Initiation",subActivities:[]},
      {id:"BF09-SF03-A10",name:"Handover Transition",subActivities:[]},
      {id:"BF09-SF03-A11",name:"Exit Interview & Formalities (Inform Teams & Clients)",subActivities:[]},
      {id:"BF09-SF03-A12",name:"Employee Data Management & HRIS",subActivities:[]}
    ]}
  ]},

  /* ── BF10 FRM — Finance & Resource Management ── */
  {id:"BF10",name:"FRM",fullName:"Finance & Resource Management",color:"#ca8a04",subFunctions:[
    {id:"BF10-SF01",name:"Budgeting & Forecasting",goals:[],activities:[]},
    {id:"BF10-SF02",name:"Compliance & Reporting",goals:[],activities:[]},
    {id:"BF10-SF03",name:"Profit & Loss",goals:[],activities:[]}
  ]},

  /* ── BF11 IRM — IT & Resource Management ── */
  {id:"BF11",name:"IRM",fullName:"IT & Resource Management",color:"#2563eb",subFunctions:[
    {id:"BF11-SF01",name:"Physical",goals:[],activities:[
      {id:"BF11-SF01-A01",name:"Physical Assets",subActivities:[]}
    ]},
    {id:"BF11-SF02",name:"Digital",goals:[],activities:[
      {id:"BF11-SF02-A01",name:"Tools & Automation",subActivities:[]},
      {id:"BF11-SF02-A02",name:"Intranet",subActivities:[]}
    ]},
    {id:"BF11-SF03",name:"Intellectual",goals:[],activities:[
      {id:"BF11-SF03-A01",name:"Knowledge Base",subActivities:[]},
      {id:"BF11-SF03-A02",name:"Business Systems & Processes",subActivities:[]},
      {id:"BF11-SF03-A03",name:"Workflow Optimisation",subActivities:[]},
      {id:"BF11-SF03-A04",name:"Standard Operating Procedures (SOPs)",subActivities:[]}
    ]}
  ]}
];

// 4-level shape: BusinessFunction → SubFunction → CoreTheme → IdeaGeneration
//                SubFunction.activities = Activities
//                Activity.subActivities = SubActivities[]

const _emptyMod=(id,name)=>({id,name,why:"",outcome:"",intention:"",content:"",resources:[],tools:[],templates:[]});
const _emptyProd=(id,name,sfId,sfName)=>({id,name,desc:"",content:"",subFunctions:[{id:sfId,name:sfName,modules:[]}]});
const initProducts=[
  {id:"PH1",name:"Phase 1 — ABG",products:[
    {id:"PH1-P1",name:"Archscale Business Model",desc:"Business Model Canvas for ArchDesign firms",content:"",
     subFunctions:[{id:"PH1-P1-SF1",name:"Sub Function 1",modules:[]}]},
    {id:"PH1-P2",name:"Business Foundation System",desc:"Beyond the Blueprint — setting up the business engine",content:"",
     subFunctions:[{id:"PH1-P2-SF1",name:"Sub Function 1",modules:[
      {id:"PH1-P2-M01",name:"Entrepreneur & Goal Setting",why:"",outcome:"",intention:"",content:"",resources:[{name:"Founder",link:""}],tools:[{name:"Vision Board Template",link:""}],templates:[{name:"Goal Setting Worksheet",link:""}]},
      {id:"PH1-P2-M02",name:"Dream Customer & Market Development",why:"",outcome:"",intention:"",content:"",resources:[{name:"Marketing Lead",link:""}],tools:[{name:"Survey Tools",link:""}],templates:[{name:"Ideal Client Profile Template",link:""}]},
      {id:"PH1-P2-M03",name:"Product Suite Development",why:"",outcome:"",intention:"",content:"",resources:[{name:"Product Manager",link:""}],tools:[{name:"Pricing Calculator",link:""}],templates:[{name:"Product Offer Canvas",link:""},{name:"Choices Framework",link:""},{name:"Package Builder",link:""}]},
      {id:"PH1-P2-M04",name:"Brand Value Development",why:"",outcome:"",intention:"",content:"",resources:[{name:"Brand Strategist",link:""},{name:"Designer",link:""}],tools:[{name:"Canva",link:"https://canva.com"},{name:"Brand Kit",link:""}],templates:[{name:"Brand Guidelines Template",link:""}]},
      {id:"PH1-P2-M05",name:"Human Resources Management",why:"",outcome:"",intention:"",content:"",resources:[{name:"HR Manager",link:""}],tools:[{name:"Job Portals",link:""}],templates:[{name:"JD Templates",link:""},{name:"Org Chart Template",link:""}]},
      {id:"PH1-P2-M06",name:"Infrastructure & Resources Management",why:"",outcome:"",intention:"",content:"",resources:[{name:"Admin",link:""},{name:"IT Lead",link:""}],tools:[{name:"Asset Register",link:""}],templates:[{name:"Office Setup Checklist",link:""}]},
      {id:"PH1-P2-M07",name:"Financial Resources Management",why:"",outcome:"",intention:"",content:"",resources:[{name:"Finance Manager",link:""}],tools:[{name:"Excel",link:""},{name:"Tally",link:""}],templates:[{name:"Budget Template",link:""},{name:"Cash Flow Tracker",link:""}]},
      {id:"PH1-P2-M08",name:"Marketing Fulfilment Capabilities",why:"",outcome:"",intention:"",content:"",resources:[{name:"Marketing Manager",link:""}],tools:[{name:"Mailchimp",link:"https://mailchimp.com"},{name:"Ad Platforms",link:""}],templates:[{name:"Content Calendar",link:""},{name:"Lead Magnet Template",link:""}]},
      {id:"PH1-P2-M09",name:"Sales Fulfilment Capabilities",why:"",outcome:"",intention:"",content:"",resources:[{name:"Sales Lead",link:""}],tools:[{name:"CRM",link:""}],templates:[{name:"Proposal Template",link:""},{name:"Follow-up Sequence",link:""}]}
    ]}]},
    {id:"PH1-P3",name:"Order Fulfilment System",desc:"Complete client journey — onboarding to handover",content:"",
     subFunctions:[{id:"PH1-P3-SF1",name:"Sub Function 1",modules:[
      {id:"PH1-P3-M01",name:"Onboarding",why:"",outcome:"",intention:"",content:"",resources:[{name:"Project Manager",link:""}],tools:[{name:"Onboarding Checklist App",link:""}],templates:[{name:"Welcome Kit",link:""},{name:"Scope Document",link:""},{name:"Timeline Template",link:""}]},
      {id:"PH1-P3-M02",name:"Concept Development",why:"",outcome:"",intention:"",content:"",resources:[{name:"Lead Architect",link:""},{name:"SketchUp",link:""}],tools:[{name:"SketchUp",link:"https://sketchup.com"},{name:"Mood Board Tools",link:""}],templates:[{name:"Mood Board Template",link:""},{name:"Concept Presentation",link:""}]},
      {id:"PH1-P3-M03",name:"Schematic Design",why:"",outcome:"",intention:"",content:"",resources:[{name:"Interior Designer",link:""},{name:"AutoCAD",link:""}],tools:[{name:"AutoCAD",link:""},{name:"Floor Plan Software",link:""}],templates:[{name:"Space Planning Template",link:""},{name:"Material Selection Sheet",link:""}]},
      {id:"PH1-P3-M04",name:"Design Development",why:"",outcome:"",intention:"",content:"",resources:[{name:"Architect",link:""},{name:"Revit",link:""},{name:"Plotter",link:""}],tools:[{name:"AutoCAD",link:""},{name:"Revit",link:""},{name:"3D Renderer",link:""}],templates:[{name:"Drawing Checklist",link:""},{name:"Design Review Form",link:""}]},
      {id:"PH1-P3-M05",name:"Pre-Construction",why:"",outcome:"",intention:"",content:"",resources:[{name:"Project Manager",link:""},{name:"Procurement Head",link:""}],tools:[{name:"BOQ Software",link:""},{name:"Excel",link:""}],templates:[{name:"BOQ Template",link:""},{name:"Vendor Comparison Sheet",link:""},{name:"Cost Estimate Template",link:""}]},
      {id:"PH1-P3-M06",name:"GFC Phase 1",why:"",outcome:"",intention:"",content:"",resources:[{name:"Structural Engineer",link:""},{name:"MEP Consultant",link:""}],tools:[{name:"AutoCAD",link:""},{name:"Revit",link:""}],templates:[{name:"GFC Checklist — Structural & MEP",link:""}]},
      {id:"PH1-P3-M07",name:"GFC Phase 2",why:"",outcome:"",intention:"",content:"",resources:[{name:"Interior Designer",link:""},{name:"Architect",link:""}],tools:[{name:"AutoCAD",link:""}],templates:[{name:"GFC Checklist — Interior & Finishing",link:""}]},
      {id:"PH1-P3-M08",name:"Site Execution & Supervision",why:"",outcome:"",intention:"",content:"",resources:[{name:"Site Engineer",link:""},{name:"Safety Kit",link:""}],tools:[{name:"Checklist App",link:""},{name:"Photo App",link:""}],templates:[{name:"Daily Progress Report",link:""},{name:"QC Checklist",link:""},{name:"Weekly Report Template",link:""}]},
      {id:"PH1-P3-M09",name:"Snag List",why:"",outcome:"",intention:"",content:"",resources:[{name:"Site Engineer",link:""},{name:"QC Lead",link:""}],tools:[{name:"Snag List App",link:""}],templates:[{name:"Snag Report Template",link:""},{name:"Rectification Tracker",link:""}]},
      {id:"PH1-P3-M10",name:"Handover & Offboarding",why:"",outcome:"",intention:"",content:"",resources:[{name:"Project Manager",link:""},{name:"Client",link:""}],tools:[{name:"Documentation System",link:""}],templates:[{name:"Handover Checklist",link:""},{name:"As-Built Drawing Index",link:""},{name:"Warranty Document Pack",link:""},{name:"Maintenance Guide",link:""}]}
    ]}]}
  ]},
  {id:"PH2",name:"Phase 2 — APG",products:[
    _emptyProd("PH2-P1","Program 1","PH2-P1-SF1","Sub Function 1"),
    _emptyProd("PH2-P2","Program 2","PH2-P2-SF1","Sub Function 1"),
    _emptyProd("PH2-P3","Program 3","PH2-P3-SF1","Sub Function 1"),
  ]},
  {id:"PH3",name:"Phase 3",products:[
    _emptyProd("PH3-P1","Program 1","PH3-P1-SF1","Sub Function 1"),
    _emptyProd("PH3-P2","Program 2","PH3-P2-SF1","Sub Function 1"),
    _emptyProd("PH3-P3","Program 3","PH3-P3-SF1","Sub Function 1"),
  ]}
];

const BF_DATA_VERSION = 13; // bump this whenever BF_DATA, team, or schema fields change to force-migrate saved state. v9 (D1): adds task.reminders + task.templateId + state.taskTemplates. v10 (D2): adds task.description + task.parentPlanId. v11 (D13): adds task.loopedIn (array of watcher member IDs). v12 (D14): adds task.attachments (array of {id,name,size,mime,dataUrl,addedAt}). v13 (D15): adds task.voiceNote (null | {dataUrl,mime,size,durationMs,recordedAt})

/* ===== FUNCTION COMBOS (Phase B) =====
   Flat list of pre-defined Function—Sub-Function combos. Replaces cascading
   dropdowns in task creation. Seeded from your ASGx-Functions L1/L2 sheet
   (48 unique combos across 11 functions). Editable in Settings → Function
   Combos. Tasks reference these by `functionComboId`.

   Identity rule: a combo's id is its stable key. bfId/bfShort/bfFull/subName
   are display fields. Renaming any of those is fine; changing the id breaks
   existing task references.

   Note on BF02: bfShort is "MGT" (Business Growth Management) at the function
   level, while its sub-functions all use "FBM-" prefix. Source data inherits
   that mismatch — combos preserve it for traceability. */
const ASGX_FUNCTION_COMBOS=[
  {id:'BF01-BTA-ROT',bfId:'BF01',bfShort:'BTA',bfFull:'Be.Think.Act.',subName:'BTA - ROT'},
  {id:'BF01-BTA-SHT',bfId:'BF01',bfShort:'BTA',bfFull:'Be.Think.Act.',subName:'BTA - SHT'},
  {id:'BF01-BTA-FRT',bfId:'BF01',bfShort:'BTA',bfFull:'Be.Think.Act.',subName:'BTA - FRT'},
  {id:'BF01-BTA-RSC',bfId:'BF01',bfShort:'BTA',bfFull:'Be.Think.Act.',subName:'BTA - RSC'},
  {id:'BF02-FBM-ROL',bfId:'BF02',bfShort:'MGT',bfFull:'Business Growth Management',subName:'FBM - ROL'},
  {id:'BF02-FBM-GOL',bfId:'BF02',bfShort:'MGT',bfFull:'Business Growth Management',subName:'FBM - GOL'},
  {id:'BF02-FBM-DLG',bfId:'BF02',bfShort:'MGT',bfFull:'Business Growth Management',subName:'FBM - DLG'},
  {id:'BF02-FBM-RSC',bfId:'BF02',bfShort:'MGT',bfFull:'Business Growth Management',subName:'FBM - RSC'},
  {id:'BF03-DCO-MDV',bfId:'BF03',bfShort:'R&D',bfFull:'Market Research & Developments',subName:'DCO - MDV'},
  {id:'BF03-DCO-NCH',bfId:'BF03',bfShort:'R&D',bfFull:'Market Research & Developments',subName:'DCO - NCH'},
  {id:'BF03-DCO-DSC',bfId:'BF03',bfShort:'R&D',bfFull:'Market Research & Developments',subName:'DCO - DSC'},
  {id:'BF03-DCO-ICA',bfId:'BF03',bfShort:'R&D',bfFull:'Market Research & Developments',subName:'DCO - ICA'},
  {id:'BF03-DCO-VAL',bfId:'BF03',bfShort:'R&D',bfFull:'Market Research & Developments',subName:'DCO - VAL'},
  {id:'BF03-DCO-RSC',bfId:'BF03',bfShort:'R&D',bfFull:'Market Research & Developments',subName:'DCO - RSC'},
  {id:'BF04-PSD-PSK',bfId:'BF04',bfShort:'PDS',bfFull:'Product Suite Development',subName:'PSD - PSK'},
  {id:'BF04-PSD-PCK',bfId:'BF04',bfShort:'PDS',bfFull:'Product Suite Development',subName:'PSD - PCK'},
  {id:'BF04-PSD-BCK',bfId:'BF04',bfShort:'PDS',bfFull:'Product Suite Development',subName:'PSD - BCK'},
  {id:'BF04-PSD-PDR',bfId:'BF04',bfShort:'PDS',bfFull:'Product Suite Development',subName:'PSD - PDR'},
  {id:'BF04-PSD-PMR',bfId:'BF04',bfShort:'PDS',bfFull:'Product Suite Development',subName:'PSD - PMR'},
  {id:'BF04-PSD-RSC',bfId:'BF04',bfShort:'PDS',bfFull:'Product Suite Development',subName:'PSD - RSC'},
  {id:'BF05-BVD-PandE',bfId:'BF05',bfShort:'BVD',bfFull:'Brand Value Development',subName:'BVD - P&E'},
  {id:'BF05-BVD-IandE',bfId:'BF05',bfShort:'BVD',bfFull:'Brand Value Development',subName:'BVD - I&E'},
  {id:'BF05-BVD-CIA',bfId:'BF05',bfShort:'BVD',bfFull:'Brand Value Development',subName:'BVD - CIA'},
  {id:'BF05-BVD-RSC',bfId:'BF05',bfShort:'BVD',bfFull:'Brand Value Development',subName:'BVD - RSC'},
  {id:'BF06-MFC-LAT',bfId:'BF06',bfShort:'MFC',bfFull:'Marketing Fulfilment Capabilities',subName:'MFC - LAT'},
  {id:'BF06-MFC-LGN',bfId:'BF06',bfShort:'MFC',bfFull:'Marketing Fulfilment Capabilities',subName:'MFC - LGN'},
  {id:'BF06-MFC-LQF',bfId:'BF06',bfShort:'MFC',bfFull:'Marketing Fulfilment Capabilities',subName:'MFC - LQF'},
  {id:'BF06-MFC-RSC',bfId:'BF06',bfShort:'MFC',bfFull:'Marketing Fulfilment Capabilities',subName:'MFC - RSC'},
  {id:'BF07-SFC-DSC',bfId:'BF07',bfShort:'SFC',bfFull:'Sales Fulfilment Capabilities',subName:'SFC - DSC'},
  {id:'BF07-SFC-PCH',bfId:'BF07',bfShort:'SFC',bfFull:'Sales Fulfilment Capabilities',subName:'SFC - PCH'},
  {id:'BF07-SFC-CLO',bfId:'BF07',bfShort:'SFC',bfFull:'Sales Fulfilment Capabilities',subName:'SFC - CLO'},
  {id:'BF07-SFC-RSC',bfId:'BF07',bfShort:'SFC',bfFull:'Sales Fulfilment Capabilities',subName:'SFC - RSC'},
  {id:'BF08-OFC-ONB',bfId:'BF08',bfShort:'OFC',bfFull:'Order Fulfilment Capabilities',subName:'OFC - ONB'},
  {id:'BF08-OFC-ORP',bfId:'BF08',bfShort:'OFC',bfFull:'Order Fulfilment Capabilities',subName:'OFC - ORP'},
  {id:'BF08-OFC-OFB',bfId:'BF08',bfShort:'OFC',bfFull:'Order Fulfilment Capabilities',subName:'OFC - OFB'},
  {id:'BF08-OFC-RSC',bfId:'BF08',bfShort:'OFC',bfFull:'Order Fulfilment Capabilities',subName:'OFC - RSC'},
  {id:'BF09-HRM-TAQ',bfId:'BF09',bfShort:'HRM',bfFull:'Human Resource Management',subName:'HRM - TAQ'},
  {id:'BF09-HRM-TOP',bfId:'BF09',bfShort:'HRM',bfFull:'Human Resource Management',subName:'HRM - TOP'},
  {id:'BF09-HRM-TMG',bfId:'BF09',bfShort:'HRM',bfFull:'Human Resource Management',subName:'HRM - TMG'},
  {id:'BF09-HRM-RSC',bfId:'BF09',bfShort:'HRM',bfFull:'Human Resource Management',subName:'HRM - RSC'},
  {id:'BF10-FRM-PLN',bfId:'BF10',bfShort:'FRM',bfFull:'Finance & Resource Management',subName:'FRM - PLN'},
  {id:'BF10-FRM-OPS',bfId:'BF10',bfShort:'FRM',bfFull:'Finance & Resource Management',subName:'FRM - OPS'},
  {id:'BF10-FRM-MGT',bfId:'BF10',bfShort:'FRM',bfFull:'Finance & Resource Management',subName:'FRM - MGT'},
  {id:'BF10-FRM-RSC',bfId:'BF10',bfShort:'FRM',bfFull:'Finance & Resource Management',subName:'FRM - RSC'},
  {id:'BF11-IRM-PHY',bfId:'BF11',bfShort:'IRM',bfFull:'Infrastructure Resource Management',subName:'IRM - PHY'},
  {id:'BF11-IRM-DIG',bfId:'BF11',bfShort:'IRM',bfFull:'Infrastructure Resource Management',subName:'IRM - DIG'},
  {id:'BF11-IRM-INT',bfId:'BF11',bfShort:'IRM',bfFull:'Infrastructure Resource Management',subName:'IRM - INT'},
  {id:'BF11-IRM-RSC',bfId:'BF11',bfShort:'IRM',bfFull:'Infrastructure Resource Management',subName:'IRM - RSC'},
];

// Helper: combo → display label for picker rows. Used everywhere.
const comboLabel=(c)=>c?`${c.bfShort} — ${c.subName}`:"";

// Helper: derive a combo id from legacy task fields (businessFunction+subFunction).
// Returns null if no clean match. Used by the HYDRATE migration shim.
const deriveComboId=(bfId,sfId,combos)=>{
  if(!bfId||!sfId)return null;
  // sfId is the L2 short like "FBM - ROL" or "BTA-ROT"; combos store subName same way.
  const hit=combos.find(c=>c.bfId===bfId&&c.subName===sfId);
  return hit?hit.id:null;
};

// [Phase D9] Reminder offsets — fixed list per the Subject D roadmap.
// Each task/template can have any subset of these as reminders. Multiple allowed.
// Channel is locked to "app" until D10 (WhatsApp) is built.
const REMINDER_OFFSETS=[
  {minutes:30,label:"30 min",short:"30m"},
  {minutes:60,label:"1 hour",short:"1h"},
  {minutes:360,label:"6 hours",short:"6h"},
  {minutes:1440,label:"1 day",short:"1d"},
];
// Format reminders array to a human-readable string for tooltips/summaries.
// e.g., [{offsetMinutes:30,...},{offsetMinutes:1440,...}] → "30 min and 1 day before due"
const formatReminders=(reminders)=>{
  if(!Array.isArray(reminders)||reminders.length===0)return "";
  const labels=reminders
    .map(r=>REMINDER_OFFSETS.find(o=>o.minutes===r.offsetMinutes)?.label)
    .filter(Boolean)
    .sort((a,b)=>{
      // Sort by minutes ascending so the summary reads naturally
      const aMin=REMINDER_OFFSETS.find(o=>o.label===a)?.minutes||0;
      const bMin=REMINDER_OFFSETS.find(o=>o.label===b)?.minutes||0;
      return aMin-bMin;
    });
  if(labels.length===0)return "";
  if(labels.length===1)return `${labels[0]} before due`;
  if(labels.length===2)return `${labels[0]} and ${labels[1]} before due`;
  return `${labels.slice(0,-1).join(", ")}, and ${labels[labels.length-1]} before due`;
};

// [Phase D14] Attachments — basic prototype storage as base64 data URLs on the task itself.
// Constants below are tuned for the 5 MB window.storage per-key ceiling. See changelog for the
// honest limit story; future phase will move attachments to per-task keys or external storage.
const ATTACHMENT_MAX_BYTES = 2 * 1024 * 1024;  // 2 MB raw — base64 inflates ~33%, ~2.7 MB on disk
const ATTACHMENT_SOFT_COUNT_WARN = 3;          // show the storage-pressure notice at this count
// Allowed MIME prefixes / exact types. Best-effort; not a security boundary.
const ATTACHMENT_ALLOWED_MIMES = new Set([
  "application/pdf",
  "image/jpeg","image/png","image/gif","image/webp",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "text/plain","text/csv",
]);
// Map mime → (icon, color) for chip rendering. Falls back to FileText/slate.
const attachmentMimeMeta=(mime)=>{
  if(!mime)return{label:"file",color:"#64748b"};
  if(mime.startsWith("image/"))return{label:"image",color:"#0891b2"};
  if(mime==="application/pdf")return{label:"PDF",color:"#dc2626"};
  if(mime.includes("wordprocessingml")||mime==="application/msword")return{label:"DOC",color:"#2563eb"};
  if(mime.includes("spreadsheetml")||mime==="application/vnd.ms-excel"||mime==="text/csv")return{label:"XLS",color:"#16a34a"};
  if(mime.includes("presentationml")||mime==="application/vnd.ms-powerpoint")return{label:"PPT",color:"#ea580c"};
  if(mime==="text/plain")return{label:"TXT",color:"#64748b"};
  return{label:"file",color:"#64748b"};
};
// Human-readable byte count: 1.4 MB / 320 KB / 87 B
const formatBytes=(n)=>{
  if(typeof n!=="number"||!isFinite(n)||n<0)return "";
  if(n<1024)return `${n} B`;
  if(n<1024*1024)return `${(n/1024).toFixed(0)} KB`;
  return `${(n/(1024*1024)).toFixed(1)} MB`;
};

// [Phase D15] Voice notes — basic prototype storage as base64 audio data URLs on task.voiceNote.
// Same 5 MB window.storage ceiling shared with attachments; voice cap matches attachments at 2 MB
// raw per recording so the storage budget stays predictable. ~60 s at default Opus bitrate is ~720 KB
// (well inside cap); we apply both a duration cap (hard auto-stop) and a post-stop size check.
const VOICE_NOTE_MAX_BYTES = 2 * 1024 * 1024;       // 2 MB raw blob — base64 inflates ~33%
const VOICE_NOTE_MAX_DURATION_MS = 60 * 1000;       // 60 s hard cutoff — recorder auto-stops at this point
// MIME picker walks this list and uses the first MediaRecorder.isTypeSupported() match.
// Opus is the modern default; mp4/ogg fallbacks for older browsers. Empty-string sentinel = let the browser pick.
const VOICE_NOTE_PREFERRED_MIMES = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/mp4",
  "audio/ogg;codecs=opus",
  "audio/mp4;codecs=mp4a",
  "",
];
// mm:ss for timers, chips, and popover labels. Non-finite / negative input → "0:00".
const formatDuration=(ms)=>{
  if(typeof ms!=="number"||!isFinite(ms)||ms<0)return "0:00";
  const total=Math.floor(ms/1000);
  const m=Math.floor(total/60);
  const s=total%60;
  return `${m}:${s<10?"0":""}${s}`;
};

const initState={startMonth:"April",monthsList:genMonths("April"),
  bfDataVersion:BF_DATA_VERSION,
  functionCombos:ASGX_FUNCTION_COMBOS,
  teamMembers:[
    {id:"SD",name:"Shanker De",role:"Admin",status:"Active",department:"MGT",replacement:null,dailyCap:8,reportsTo:null},
    {id:"NP",name:"Neha Pardeshi",role:"Manager",status:"Active",department:"HRM",replacement:null,dailyCap:8,reportsTo:"SD"},
    {id:"SA",name:"Sakshi Arya",role:"Manager",status:"Active",department:"HRM",replacement:null,dailyCap:8,reportsTo:"SD"},
    {id:"RB",name:"Rupankita Bhattacharya",role:"Doer",status:"Active",department:"MFC",replacement:null,dailyCap:8,reportsTo:"SD"},
    {id:"JA",name:"Junaid Ali",role:"Doer",status:"Active",department:"MFC",replacement:null,dailyCap:8,reportsTo:"SD"},
    {id:"PP",name:"Priyanka Priya",role:"Doer",status:"Active",department:"MFC",replacement:null,dailyCap:8,reportsTo:"SD"},
    {id:"AK",name:"Akhilesh Kumar",role:"Doer",status:"Active",department:"IRM",replacement:null,dailyCap:8,reportsTo:"SD"},
    {id:"DS",name:"Devender Singh",role:"Doer",status:"Active",department:"IRM",replacement:null,dailyCap:8,reportsTo:"SD"},
    {id:"CS",name:"Chetan Sharma",role:"Doer",status:"Active",department:"FRM",replacement:null,dailyCap:8,reportsTo:"SD"},
    {id:"BL",name:"Blessy",role:"Doer",status:"Active",department:"MFC",replacement:null,dailyCap:8,reportsTo:"SD"},
    {id:"MK",name:"Manish Kumar",role:"Doer",status:"Active",department:"MFC",replacement:null,dailyCap:8,reportsTo:"SD"},
  ],
  priorities:[{level:0,label:"Critical",color:"#DC2626"},{level:1,label:"High",color:"#F97316"},{level:2,label:"Medium",color:"#EAB308"},{level:3,label:"Low",color:"#22C55E"}],
  statuses:["Yet to Schedule","Not Started","In Progress","Completed","Delayed","Cancelled","Postponed","ReWork","Pending for Review"],
  businessFunctions:BF_DATA,tasks:initTasks,ideation:initIdeation,products:initProducts,notifications:[],focusOrder:{},
  // [Phase C1] Placeholders for upcoming subjects — keep empty so tile counts render cleanly.
  activities:[],   // populated in Subject D — recurring lightweight items (weekly standups, etc.)
  parkingLot:[],   // populated in Subject E — global pool of unscheduled items, optional month/function tags
  // [Phase D1] New top-level collection — populated in D5 (Create Template) and D6 (Use Template).
  taskTemplates:[]};

function reducer(st,a){switch(a.type){
  case "SET_START_MONTH":return{...st,startMonth:a.val,monthsList:genMonths(a.val)};
  case "SET_HOURS":return st;
  case "SET_TEAM":return{...st,teamMembers:a.val};
  // [Phase B] Function combo CRUD
  case "ADD_FUNCTION_COMBO":return{...st,functionCombos:[...(st.functionCombos||[]),a.combo]};
  case "UPDATE_FUNCTION_COMBO":return{...st,functionCombos:(st.functionCombos||[]).map(c=>c.id===a.id?{...c,...a.updates}:c)};
  case "DELETE_FUNCTION_COMBO":return{...st,functionCombos:(st.functionCombos||[]).filter(c=>c.id!==a.id)};
  case "SET_PRIORITIES":return{...st,priorities:a.val};
  case "SET_STATUSES":return{...st,statuses:a.val};
  case "UPDATE_TASK":{
    const u={...a.updates};
    if('selectedToday' in u){u.selectedTodayAt=u.selectedToday?Date.now():null;}
    // Auto-rearm recurring tasks on direct completion (when no review needed)
    if(u.status==="Completed"){
      const t=st.tasks.find(x=>x.id===a.id);
      if(t&&t.recurrence?.freq&&t.recurrence.freq!=="once"&&!t.recurrence.stopped){
        const nextDue=computeNextDueDate(t.dueDate, t.recurrence.freq, t.recurrence);
        if(nextDue){
          // Re-arm: keep the same task id but advance dates and reset status
          u.dueDate=nextDue;
          u.targetMonth=monthFromDate(nextDue, st.monthsList);
          u.status="Not Started";
          u.reviewState="none";
          u.submittedAt=null;
          u.reviewedAt=null;
          u.reviewedBy=null;
          u.reviewNote=null;
          u.completedAt=null;
          u.completionTime=null;
          // Push date forward
          if(t.startDate){
            const sd=new Date(t.startDate+"T00:00:00"), dd=new Date(t.dueDate+"T00:00:00"), nd=new Date(nextDue+"T00:00:00");
            if(!isNaN(sd)&&!isNaN(dd)&&dd>sd){
              const gap=dd-sd;
              const newStart=new Date(nd-gap);
              const ny=newStart.getFullYear(),nm=String(newStart.getMonth()+1).padStart(2,"0"),nday=String(newStart.getDate()).padStart(2,"0");
              u.startDate=`${ny}-${nm}-${nday}`;
            }
          }
        }
      }
    }
    return{...st,tasks:st.tasks.map(t=>t.id===a.id?{...t,...u}:t)};
  }
  case "UPDATE_SUBTASK":return{...st,tasks:st.tasks.map(t=>t.id===a.taskId?{...t,subTasks:t.subTasks.map(s=>s.id===a.subId?{...s,...a.updates}:s)}:t)};
  case "ADD_TASK":return{...st,tasks:[...st.tasks,a.task]};
  case "DELETE_TASK":return{...st,tasks:st.tasks.filter(t=>t.id!==a.id)};
  // [Phase D4] Task template reducer cases. state.taskTemplates was introduced in D1.
  case "ADD_TEMPLATE":return{...st,taskTemplates:[...(st.taskTemplates||[]),a.template]};
  case "UPDATE_TEMPLATE":return{...st,taskTemplates:(st.taskTemplates||[]).map(tpl=>tpl.id===a.id?{...tpl,...a.updates}:tpl)};
  case "DELETE_TEMPLATE":return{...st,taskTemplates:(st.taskTemplates||[]).filter(tpl=>tpl.id!==a.id)};
  case "ADD_GOAL":return{...st,businessFunctions:st.businessFunctions.map(bf=>({...bf,subFunctions:bf.subFunctions.map(sf=>sf.id===a.sfId?{...sf,goals:[...sf.goals,a.goal]}:sf)}))};
  case "ENSURE_BF_SF_GOAL":{
    const gId=a.goal.id||("NEW-"+Date.now());
    const goal={...a.goal,id:gId};
    const existingBF=st.businessFunctions.find(bf=>bf.id===a.bfId);
    if(existingBF){
      const existsSF=existingBF.subFunctions.find(sf=>sf.name===a.sfName);
      const newSFId=existingBF.id+"-SF"+(existingBF.subFunctions.length+1).toString().padStart(2,"0");
      return{...st,businessFunctions:st.businessFunctions.map(bf=>{
        if(bf.id!==a.bfId)return bf;
        const sfs=existsSF?bf.subFunctions:[...bf.subFunctions,{id:newSFId,name:a.sfName,goals:[],activities:[]}];
        return{...bf,subFunctions:sfs.map(sf=>sf.name===a.sfName?{...sf,goals:[...sf.goals,goal]}:sf)};
      })};
    } else {
      const newBFId="BF"+(st.businessFunctions.length+1).toString().padStart(2,"0");
      const newSFId=newBFId+"-SF01";
      const newBF={id:newBFId,name:a.orgName||"New",fullName:a.orgName||"New Function",color:"#64748b",subFunctions:[{id:newSFId,name:a.sfName,goals:[goal],activities:[]}]};
      return{...st,businessFunctions:[...st.businessFunctions,newBF]};
    }
  }
  case "ENSURE_SF_GOAL":{
    return{...st,businessFunctions:st.businessFunctions.map(bf=>{
      if(bf.id!==a.bfId)return bf;
      const exists=bf.subFunctions.find(sf=>sf.name===a.sfName);
      const sfId=exists?exists.id:a.bfId+"-SF"+(bf.subFunctions.length+1).toString().padStart(2,"0");
      const newSF=exists?null:{id:sfId,name:a.sfName,goals:[]};
      const sfs=newSF?[...bf.subFunctions,newSF]:bf.subFunctions;
      return{...bf,subFunctions:sfs.map(sf=>sf.name===a.sfName?{...sf,goals:[...sf.goals,a.goal]}:sf)};
    })};
  }
  case "CLEAR_ALL_GOALS":return{...st,
    businessFunctions:st.businessFunctions.map(bf=>({...bf,subFunctions:bf.subFunctions.map(sf=>({...sf,goals:[]}))})),
    tasks:[]
  };
  // [Phase 0 decouple] UPDATE_GOAL no longer rewrites linked tasks' targetMonth.
  // Goals and tasks are now independent: changing a goal's month leaves tasks alone.
  // Manual relinking only — automatic cascade was creating brittleness.
  case "UPDATE_GOAL":return{...st,businessFunctions:st.businessFunctions.map(bf=>({...bf,subFunctions:bf.subFunctions.map(sf=>({...sf,goals:sf.goals.map(g=>g.id===a.goalId?{...g,...a.updates}:g)}))}))};
  case "REORDER_GOAL":return{...st,businessFunctions:st.businessFunctions.map(bf=>({...bf,subFunctions:bf.subFunctions.map(sf=>{const idx=sf.goals.findIndex(g=>g.id===a.goalId);if(idx===-1)return sf;const gs=[...sf.goals];const ni=a.dir==="up"?idx-1:idx+1;if(ni<0||ni>=gs.length)return sf;const tmp=gs[idx];gs[idx]=gs[ni];gs[ni]=tmp;return{...sf,goals:gs};})}))};
  case "SET_BFS":return{...st,businessFunctions:a.val};
  // [Phase 0 decouple] DELETE_GOAL now ORPHANS linked tasks (clears parentGoalId)
  // instead of deleting them. Work survives the deletion of its parent goal —
  // user can re-link the orphan to another goal, or leave it standalone.
  case "DELETE_GOAL":{
    const gId=a.goalId;
    return{...st,
      businessFunctions:st.businessFunctions.map(bf=>({...bf,
        subFunctions:bf.subFunctions.map(sf=>({...sf,
          goals:sf.goals.filter(g=>g.id!==gId)
        }))
      })),
      tasks:st.tasks.map(t=>t.parentGoalId===gId?{...t,parentGoalId:null}:t),
      ideation:{...st.ideation,years:Object.fromEntries(Object.entries(st.ideation.years).map(([fy,yr])=>[fy,{...yr,
        columns:yr.columns.map(col=>({...col,
          cards:col.cards.map(card=>card.linkedGoalId===gId?{...card,goalCreated:false,linkedGoalId:null}:card)
        }))
      }]))}
    };
  }
  case "SET_IDEATION":return {...st,ideation:a.val};

  case "SET_PRODUCTS":return {...st,products:a.val};

  // ─── REVIEW & APPROVAL WORKFLOW ───
  case "SUBMIT_FOR_REVIEW":{
    const t=st.tasks.find(x=>x.id===a.taskId);if(!t)return st;
    const reviewerId=a.reviewerId;
    // [Phase D13] CC list now unions managerId (existing single watcher) AND task.loopedIn (new multi watcher list).
    // De-duplicated; reviewer themselves is excluded so they don't get a duplicate notification.
    const ccSet=new Set();
    if(t.managerId&&t.managerId!==reviewerId)ccSet.add(t.managerId);
    if(Array.isArray(t.loopedIn))t.loopedIn.forEach(mid=>{if(mid&&mid!==reviewerId)ccSet.add(mid);});
    const loopedIn=[...ccSet];
    const note={id:"N-"+Date.now()+"-"+Math.random().toString(36).slice(2,7),type:"review_request",taskId:a.taskId,fromUserId:a.actorId,toUserId:reviewerId,createdAt:Date.now(),read:false};
    const ccNotes=loopedIn.map((mid,i)=>({id:"N-"+Date.now()+"-cc"+i+"-"+Math.random().toString(36).slice(2,5),type:"review_request",taskId:a.taskId,fromUserId:a.actorId,toUserId:mid,createdAt:Date.now(),read:false}));
    return{...st,
      tasks:st.tasks.map(x=>x.id===a.taskId?{...x,reviewState:"pending",submittedAt:Date.now(),reviewer:reviewerId,status:"Pending for Review"}:x),
      notifications:[...(st.notifications||[]),note,...ccNotes]
    };
  }
  case "APPROVE_TASK":{
    const t=st.tasks.find(x=>x.id===a.taskId);if(!t)return st;
    const note={id:"N-"+Date.now()+"-"+Math.random().toString(36).slice(2,7),type:"approved",taskId:a.taskId,fromUserId:a.actorId,toUserId:t.owner,createdAt:Date.now(),read:false};
    // Re-arm if recurring
    let rearmed={};
    if(t.recurrence?.freq&&t.recurrence.freq!=="once"&&!t.recurrence.stopped){
      const nextDue=computeNextDueDate(t.dueDate, t.recurrence.freq, t.recurrence);
      if(nextDue){
        rearmed={dueDate:nextDue,targetMonth:monthFromDate(nextDue, st.monthsList),status:"Not Started",reviewState:"none",submittedAt:null,reviewedAt:null,reviewedBy:null,reviewNote:null,completedAt:null,completionTime:null};
        if(t.startDate){
          const sd=new Date(t.startDate+"T00:00:00"), dd=new Date(t.dueDate+"T00:00:00"), nd=new Date(nextDue+"T00:00:00");
          if(!isNaN(sd)&&!isNaN(dd)&&dd>sd){
            const gap=dd-sd, newStart=new Date(nd-gap);
            const ny=newStart.getFullYear(),nm=String(newStart.getMonth()+1).padStart(2,"0"),nday=String(newStart.getDate()).padStart(2,"0");
            rearmed.startDate=`${ny}-${nm}-${nday}`;
          }
        }
      }
    }
    const finalUpdate=Object.keys(rearmed).length
      ? rearmed
      : {reviewState:"approved",reviewedAt:Date.now(),reviewedBy:a.actorId,status:"Completed"};
    return{...st,
      tasks:st.tasks.map(x=>x.id===a.taskId?{...x,...finalUpdate}:x),
      notifications:[...(st.notifications||[]),note]
    };
  }
  case "STOP_RECURRENCE":{
    return{...st,tasks:st.tasks.map(t=>t.id===a.taskId?{...t,recurrence:{...(t.recurrence||{}),stopped:true}}:t)};
  }
  case "SET_FOCUS_ORDER":{
    // a.userId, a.order = array of taskIds in custom order
    return{...st,focusOrder:{...(st.focusOrder||{}),[a.userId]:a.order}};
  }
  case "CLEAR_FOCUS_ORDER":{
    // Reset to auto-sort for this user
    const next={...(st.focusOrder||{})};delete next[a.userId];
    return{...st,focusOrder:next};
  }
  case "REJECT_TASK":{
    const t=st.tasks.find(x=>x.id===a.taskId);if(!t)return st;
    const note={id:"N-"+Date.now()+"-"+Math.random().toString(36).slice(2,7),type:"rejected",taskId:a.taskId,fromUserId:a.actorId,toUserId:t.owner,createdAt:Date.now(),read:false,extra:a.note||""};
    return{...st,
      tasks:st.tasks.map(x=>x.id===a.taskId?{...x,reviewState:"rejected",reviewedAt:Date.now(),reviewedBy:a.actorId,reviewNote:a.note||"",status:"ReWork"}:x),
      notifications:[...(st.notifications||[]),note]
    };
  }
  case "WITHDRAW_SUBMISSION":{
    return{...st,tasks:st.tasks.map(x=>x.id===a.taskId?{...x,reviewState:"none",submittedAt:null,status:"In Progress"}:x)};
  }
  case "MARK_NOTIFICATION_READ":{
    return{...st,notifications:(st.notifications||[]).map(n=>n.id===a.id?{...n,read:true}:n)};
  }
  case "MARK_ALL_NOTIFICATIONS_READ":{
    return{...st,notifications:(st.notifications||[]).map(n=>n.toUserId===a.userId?{...n,read:true}:n)};
  }
  case "CLEAR_NOTIFICATIONS":{
    return{...st,notifications:(st.notifications||[]).filter(n=>n.toUserId!==a.userId)};
  }

  // [Phase B] HYDRATE migration shim:
  //  - Ensure functionCombos exists (older saves don't have it).
  //  - Back-fill functionComboId on tasks where derivable from bf+sf.
  //  - Old fields preserved untouched.
  case "HYDRATE":{
    const incoming=a.state||{};
    const merged={...st,...incoming};
    if(!Array.isArray(merged.functionCombos)||merged.functionCombos.length===0){
      merged.functionCombos=ASGX_FUNCTION_COMBOS;
    }
    // [Phase C1] Ensure the new arrays exist on saves predating this version.
    if(!Array.isArray(merged.activities))merged.activities=[];
    if(!Array.isArray(merged.parkingLot))merged.parkingLot=[];
    // [Phase D1] Ensure taskTemplates collection exists on saves predating v9.
    if(!Array.isArray(merged.taskTemplates))merged.taskTemplates=[];
    if(Array.isArray(merged.tasks)){
      merged.tasks=merged.tasks.map(t=>{
        let next=t;
        // Phase B back-fill — derive functionComboId from legacy bf+sf fields where possible.
        if(!next.functionComboId){
          const cid=deriveComboId(next.businessFunction,next.subFunction,merged.functionCombos);
          if(cid)next={...next,functionComboId:cid};
        }
        // [Phase D1] Default new task fields on existing tasks. Empty array / null are safe defaults
        // — no existing reads depend on them being present, so this is non-destructive.
        if(!Array.isArray(next.reminders))next={...next,reminders:[]};
        if(next.templateId===undefined)next={...next,templateId:null};
        // [Phase D2] Default new task fields. description was a CSV-only ghost field since v2026.04.29.4
        // — now it's officially part of the shape, defaulted to "". parentPlanId is brand new.
        if(next.description===undefined)next={...next,description:""};
        if(next.parentPlanId===undefined)next={...next,parentPlanId:null};
        // [Phase D13] Default loopedIn:[] on existing tasks. Watchers are read-only CCs;
        // empty array is safe — no existing reads depend on the field being present.
        if(!Array.isArray(next.loopedIn))next={...next,loopedIn:[]};
        // [Phase D14] Default attachments:[] on existing tasks. Each entry shape is
        // {id, name, size, mime, dataUrl, addedAt}; empty array is safe.
        if(!Array.isArray(next.attachments))next={...next,attachments:[]};
        // [Phase D15] Default voiceNote: null on existing tasks. Shape when populated is
        // {dataUrl, mime, size, durationMs, recordedAt}. null is safe — no other code
        // reads the field as required.
        if(next.voiceNote===undefined)next={...next,voiceNote:null};
        return next;
      });
    }
    return merged;
  }
  default:return st;
}}

const RB={Admin:"#2563eb",Manager:"#7c3aed",Lead:"#0891b2",Doer:"#0d9488"};const RT={Admin:"#dbeafe",Manager:"#ede9fe",Lead:"#cffafe",Doer:"#ccfbf1"};
const STC={"Completed":"#16a34a","In Progress":"#2563eb","Delayed":"#dc2626","Cancelled":"#9ca3af","ReWork":"#d97706","Pending for Review":"#7c3aed","Not Started":"#64748b","Yet to Schedule":"#94a3b8","Postponed":"#f59e0b"};
const isOverdue=t=>!!(t.selectedToday&&t.selectedTodayAt&&Date.now()-t.selectedTodayAt>172800000&&t.status!=="Completed"&&t.status!=="Cancelled"&&t.status!=="Delayed");
// Past-due: due date+time has passed and task is still open. Independent of selectedToday.
// Used to auto-flip stragglers to "Delayed" so user analysis reflects reality.
const isPastDue=t=>{if(!t)return false;if(t.status==="Completed"||t.status==="Cancelled"||t.status==="Delayed")return false;if(!t.dueDate)return false;const due=new Date(t.dueDate+"T"+(t.dueTime||"23:59")+":00");return!isNaN(due.getTime())&&due.getTime()<Date.now();};

// Review routing: Doer.reportsTo → assignedBy → first active Admin
function resolveReviewer(task,actorId,teamMembers){
  const actor=teamMembers.find(m=>m.id===actorId);
  if(actor?.reportsTo){const r=teamMembers.find(m=>m.id===actor.reportsTo&&m.status==="Active");if(r)return r.id;}
  if(task.assignedBy){const r=teamMembers.find(m=>m.id===task.assignedBy&&m.status==="Active");if(r&&r.id!==actorId)return r.id;}
  const admin=teamMembers.find(m=>m.role==="Admin"&&m.status==="Active"&&m.id!==actorId);
  return admin?.id||null;
}
// Returns true if `userId` can approve `task` (primary reviewer, looped-in, or Admin)
function canReview(task,userId,teamMembers){
  if(!task||task.reviewState!=="pending")return false;
  if(task.reviewer===userId)return true;
  if(task.managerId===userId)return true;
  const me=teamMembers.find(m=>m.id===userId);
  return me?.role==="Admin";
}

// ─── RECURRENCE ENGINE ───
// Computes the next occurrence date given a base date and frequency.
// Returns ISO date string (YYYY-MM-DD) or null if no recurrence.
// [Phase D3] anchor.endDate (optional ISO) — if set and computed next > endDate, returns null.
function computeNextDueDate(currentDueDate, freq, anchor){
  if(!currentDueDate||freq==="once"||!freq)return null;
  const d=new Date(currentDueDate+"T00:00:00");
  if(isNaN(d))return null;
  if(freq==="daily"){d.setDate(d.getDate()+1);}
  else if(freq==="weekly"){
    // Anchor weekday from start; week starts Monday — but in practice just +7 days from current
    d.setDate(d.getDate()+7);
  }
  else if(freq==="fortnightly"){d.setDate(d.getDate()+14);}
  else if(freq==="monthly"){
    // Anchor to day-of-month; fall back to last day if shorter
    const dom=anchor?.dayOfMonth||d.getDate();
    d.setMonth(d.getMonth()+1);
    const lastDay=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();
    d.setDate(Math.min(dom,lastDay));
  }
  else if(freq==="quarterly"){
    const dom=anchor?.dayOfMonth||d.getDate();
    d.setMonth(d.getMonth()+3);
    const lastDay=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();
    d.setDate(Math.min(dom,lastDay));
  }
  else if(freq==="yearly"){
    d.setFullYear(d.getFullYear()+1);
  }
  else if(freq==="custom"){
    // Custom: anchor.weekdays = [0..6] (0=Sun, 1=Mon, ...). Find next checked weekday after current.
    const wds=anchor?.weekdays||[];
    if(!wds.length)return null;
    for(let i=1;i<=14;i++){d.setDate(d.getDate()+1);if(wds.includes(d.getDay()))break;}
  }
  else return null;
  // [Phase D3] Honor endDate — if computed next exceeds it, no more occurrences.
  if(anchor?.endDate){
    const end=new Date(anchor.endDate+"T23:59:59");
    if(!isNaN(end.getTime())&&d.getTime()>end.getTime())return null;
  }
  // Format as YYYY-MM-DD
  const y=d.getFullYear(),m=String(d.getMonth()+1).padStart(2,"0"),day=String(d.getDate()).padStart(2,"0");
  return `${y}-${m}-${day}`;
}

// [Phase D3] Thin wrapper for views/reminders that need to display the upcoming instance.
// Returns the next occurrence ISO date for `task`, treating `fromDate` as the reference
// (defaults to task.dueDate). Returns null if not recurring, stopped, no base date, or
// past the configured endDate. Same null-rules as computeNextDueDate.
function nextOccurrence(task, fromDate){
  if(!task)return null;
  const r=task.recurrence;
  if(!r||r.stopped||!r.freq||r.freq==="once")return null;
  const base=fromDate||task.dueDate;
  if(!base)return null;
  return computeNextDueDate(base, r.freq, r);
}

// [Phase D6] Build a task object from ManualTaskForm onSave data + a shared context.
// Centralises construction so MyTasksTab and TaskTemplatesTab produce identical shapes.
// ctx = {currentUser, teamMembers, functionCombos, idPrefix?, templateId?, category?}
function buildTaskFromManualData(data, ctx){
  const{currentUser,teamMembers=[],functionCombos=[],idPrefix="T-SELF-",templateId=null,category="SELF"}=ctx||{};
  const ownerMem=teamMembers.find(m=>m.id===data.owner);
  const combo=functionCombos.find(c=>c.id===data.functionComboId);
  return{
    id:idPrefix+Date.now(),
    name:data.name,
    description:data.description||"",
    parentGoalId:data.parentGoalId||null,
    parentPlanId:data.parentPlanId||null,
    businessFunction:combo?.bfId||null,
    subFunction:combo?.subName||null,
    functionComboId:data.functionComboId||null,
    category,
    priority:data.priority,
    ownerType:ownerMem?.role||"Doer",
    owner:data.owner,
    managerId:data.managerId||null,
    assignedBy:currentUser,
    targetMonth:data.month,
    suggestedWeek:data.week,
    status:"Not Started",
    hoursRequired:data.hours,
    startDate:data.sdate||null,startTime:data.stime||null,
    dueDate:data.ddate||null,dueTime:data.dtime||null,
    reviewNeeded:!!data.managerId,
    recurrence:data.recurrence||null,
    notes:data.notes||"",
    selectedToday:false,selectedTomorrow:false,
    subTasks:Array.isArray(data.subTasks)?data.subTasks:[],
    reviewState:"none",
    // [Phase D9] reminders — array of {offsetMinutes, channel}. Empty if user didn't set any.
    // Inherited from template/AI prefill via data.reminders; defaulted to [] otherwise.
    reminders:Array.isArray(data.reminders)?data.reminders:[],
    // [Phase D13] loopedIn — array of watcher member IDs (read-only CCs, no approval power).
    // Defaulted to [] if the form didn't pick any. Templates do NOT carry this field —
    // watchers are pick-at-instantiation like owner/manager/dates.
    loopedIn:Array.isArray(data.loopedIn)?data.loopedIn.filter(Boolean):[],
    // [Phase D14] attachments — array of {id,name,size,mime,dataUrl,addedAt}. Base64 inline.
    // Filter out malformed entries (missing dataUrl) defensively. Empty array if not provided.
    attachments:Array.isArray(data.attachments)
      ?data.attachments.filter(a=>a&&a.dataUrl).map(a=>({
          id:a.id||("ATT-"+Date.now()+"-"+Math.random().toString(36).slice(2,7)),
          name:a.name||"untitled",
          size:typeof a.size==="number"?a.size:0,
          mime:a.mime||"",
          dataUrl:a.dataUrl,
          addedAt:a.addedAt||Date.now(),
        }))
      :[],
    // [Phase D15] voiceNote — null OR {dataUrl, mime, size, durationMs, recordedAt}.
    // Defensive: drop the field unless dataUrl is a non-empty string (mirrors attachment validation).
    voiceNote:(data.voiceNote&&typeof data.voiceNote.dataUrl==="string"&&data.voiceNote.dataUrl)
      ?{
          dataUrl:data.voiceNote.dataUrl,
          mime:data.voiceNote.mime||"",
          size:typeof data.voiceNote.size==="number"?data.voiceNote.size:0,
          durationMs:typeof data.voiceNote.durationMs==="number"?data.voiceNote.durationMs:0,
          recordedAt:data.voiceNote.recordedAt||Date.now(),
        }
      :null,
    templateId,
  };
}


// Maps an ISO date to month name in monthsList. Returns the matching month string or first month if none match.
function monthFromDate(isoDate, monthsList){
  if(!isoDate)return monthsList[0];
  const d=new Date(isoDate+"T00:00:00");
  const monthName=d.toLocaleString("en-US",{month:"long"});
  return monthsList.find(m=>m===monthName)||monthsList[0];
}
function Bdg({children,bg,fg,sm}){return <span style={{background:bg,color:fg}} className={`${sm?"px-1 py-px text-[10px]":"px-1.5 py-0.5 text-xs"} rounded font-medium whitespace-nowrap inline-block`}>{children}</span>}
function PD({level,p}){const x=p.find(z=>z.level===level);return x?<div className="w-2.5 h-2.5 rounded-full shrink-0" style={{background:x.color}} title={x.label}/>:null}

/* [Phase D17] AttachmentChip — clickable chip + popover.
   Replaces the static <span> chip used in MyTasksTab and TaskDelegationTab task rows.
   Read-only: takes a task.attachments array, renders count + paperclip, opens a popover
   on click that lists files with click-to-download links. Click outside to close.
   Two visual variants:
     variant="inline"  — for MyTasksTab (chip is part of a · separated meta row, no border)
     variant="pill"    — for TaskDelegationTab (chip is a rounded pill with bg + border)
   Both produce the same popover content. */
function AttachmentChip({attachments, variant="pill"}){
  const[open,setOpen]=useState(false);
  const ref=useRef(null);

  // Outside-click close. Capture phase so it fires before the inner button toggles back.
  useEffect(()=>{
    if(!open)return;
    const onDoc=(e)=>{if(ref.current&&!ref.current.contains(e.target))setOpen(false);};
    document.addEventListener("mousedown",onDoc);
    return()=>document.removeEventListener("mousedown",onDoc);
  },[open]);

  if(!Array.isArray(attachments)||attachments.length===0)return null;
  const names=attachments.map(a=>a.name).filter(Boolean);

  // Trigger native browser download via a transient <a download> element.
  const downloadFile=(att)=>{
    if(!att?.dataUrl)return;
    const a=document.createElement("a");
    a.href=att.dataUrl;
    a.download=att.name||"attachment";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const trigger=variant==="inline"
    ? <button
        onClick={(e)=>{e.stopPropagation();setOpen(v=>!v);}}
        className="flex items-center gap-1 text-slate-600 hover:text-slate-900 transition-colors"
        title={`Attachments: ${names.join(", ")} — click to view`}
      >
        <Link2 size={9}/> {attachments.length}
      </button>
    : <button
        onClick={(e)=>{e.stopPropagation();setOpen(v=>!v);}}
        className="inline-flex items-center gap-0.5 text-[10px] text-slate-600 bg-slate-50 border border-slate-200 hover:border-slate-400 hover:bg-slate-100 px-1.5 py-0.5 rounded-full font-semibold shrink-0 transition-all"
        title={`Attachments: ${names.join(", ")} — click to view`}
      >
        <Link2 size={9}/> {attachments.length}
      </button>;

  return <span ref={ref} className="relative inline-block">
    {trigger}
    {open&&<div
      className="absolute z-30 top-full left-0 mt-1 w-64 bg-white rounded-lg shadow-xl border border-slate-200 overflow-hidden"
      onClick={(e)=>e.stopPropagation()}
    >
      <div className="px-2.5 py-1.5 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
          <Link2 size={9}/> Attachments · {attachments.length}
        </span>
        <button
          onClick={()=>setOpen(false)}
          className="text-slate-400 hover:text-slate-700 p-0.5"
          title="Close"
          aria-label="Close attachments popover"
        >
          <X size={10}/>
        </button>
      </div>
      <div className="max-h-64 overflow-y-auto py-1">
        {attachments.map(att=>{
          const meta=attachmentMimeMeta(att.mime);
          return <div key={att.id||att.name} className="flex items-center gap-2 px-2 py-1.5 hover:bg-slate-50">
            <div className="w-7 h-7 rounded flex items-center justify-center text-[8px] font-bold text-white shrink-0" style={{background:meta.color}}>
              {meta.label}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-[11px] font-semibold text-slate-700 truncate" title={att.name}>{att.name}</div>
              <div className="text-[9px] text-slate-400">{formatBytes(att.size)}</div>
            </div>
            <button
              onClick={()=>downloadFile(att)}
              className="shrink-0 text-[10px] text-blue-600 hover:text-blue-800 font-semibold flex items-center gap-0.5 px-1.5 py-0.5 rounded hover:bg-blue-50"
              title={`Download ${att.name}`}
            >
              <Download size={9}/> Get
            </button>
          </div>;
        })}
      </div>
    </div>}
  </span>;
}

// [Phase D15] VoiceChip — self-contained chip + click-to-play popover for task.voiceNote.
// Mirrors AttachmentChip's structure: outside-click close, two visual variants (inline/pill),
// popover anchored below the chip with stopPropagation on inner clicks. Differences from
// AttachmentChip: voice is single (not a list), so the popover is one row with native
// <audio controls> + meta line. Renders nothing if voiceNote is null/malformed.
function VoiceChip({voiceNote, variant="pill"}){
  const[open,setOpen]=useState(false);
  const ref=useRef(null);

  useEffect(()=>{
    if(!open)return;
    const onDoc=(e)=>{if(ref.current&&!ref.current.contains(e.target))setOpen(false);};
    document.addEventListener("mousedown",onDoc);
    return()=>document.removeEventListener("mousedown",onDoc);
  },[open]);

  if(!voiceNote||typeof voiceNote.dataUrl!=="string"||!voiceNote.dataUrl)return null;
  const durLabel=formatDuration(voiceNote.durationMs);
  const sizeLabel=formatBytes(voiceNote.size);
  // recordedAt is ms-since-epoch; render as locale short date for the popover meta line.
  const recordedLabel=voiceNote.recordedAt
    ?new Date(voiceNote.recordedAt).toLocaleDateString(undefined,{month:"short",day:"numeric"})
    :"";

  // Mic glyph as inline SVG (no new lucide import needed; matches the size + style of other chip glyphs).
  const MicGlyph=()=><svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/></svg>;

  const trigger=variant==="inline"
    ? <button
        onClick={(e)=>{e.stopPropagation();setOpen(v=>!v);}}
        className="flex items-center gap-1 text-violet-600 hover:text-violet-800 transition-colors"
        title={`Voice note · ${durLabel} — click to play`}
      >
        <MicGlyph/> {durLabel}
      </button>
    : <button
        onClick={(e)=>{e.stopPropagation();setOpen(v=>!v);}}
        className="inline-flex items-center gap-0.5 text-[10px] text-violet-600 bg-violet-50 border border-violet-200 hover:border-violet-400 hover:bg-violet-100 px-1.5 py-0.5 rounded-full font-semibold shrink-0 transition-all"
        title={`Voice note · ${durLabel} — click to play`}
      >
        <MicGlyph/> {durLabel}
      </button>;

  return <span ref={ref} className="relative inline-block">
    {trigger}
    {open&&<div
      className="absolute z-30 top-full left-0 mt-1 w-72 bg-white rounded-lg shadow-xl border border-slate-200 overflow-hidden"
      onClick={(e)=>e.stopPropagation()}
    >
      <div className="px-2.5 py-1.5 border-b border-slate-100 bg-violet-50 flex items-center justify-between">
        <span className="text-[10px] font-bold uppercase tracking-wider text-violet-700 flex items-center gap-1">
          <MicGlyph/> Voice note · {durLabel}
        </span>
        <button
          onClick={()=>setOpen(false)}
          className="text-slate-400 hover:text-slate-700 p-0.5"
          title="Close"
          aria-label="Close voice note popover"
        >
          <X size={10}/>
        </button>
      </div>
      <div className="px-2.5 py-2 space-y-1.5">
        {/* Native browser controls — play/pause/scrub/volume. autoPlay deliberately off; user clicks play. */}
        <audio
          controls
          src={voiceNote.dataUrl}
          className="w-full h-8"
          style={{minHeight:"32px"}}
          aria-label="Voice note playback"
        />
        <div className="flex items-center justify-between text-[9px] text-slate-400">
          <span>{sizeLabel}</span>
          {recordedLabel&&<span>recorded {recordedLabel}</span>}
        </div>
      </div>
    </div>}
  </span>;
}

/* ===== SETTINGS ===== */
function Sec({expanded,onToggle,title,ct,children}){
  return <div className="mb-3">
    <button onClick={onToggle} className="flex items-center gap-2 w-full text-left">
      <div className="w-1 h-5 rounded-full" style={{background:"#2563eb"}}/>
      {expanded?<ChevronDown size={13} className="text-gray-400"/>:<ChevronRight size={13} className="text-gray-400"/>}
      <span className="text-xs font-bold tracking-widest uppercase text-gray-600">{title}</span>
      {ct&&<span className="text-xs text-gray-400 ml-1">({ct})</span>}
    </button>
    {expanded&&<div className="mt-2 ml-3">{children}</div>}
  </div>;
}

/* ===== MEMBER PROFILE PAGE =====
   Central database per employee — contact, joining date, identity docs, bank
   details, responsibilities, links, and tools/apps. Renders as a full page
   inside the Team Panel (replaces directory/analytics views) so native scroll
   handles the long form gracefully — including soft-keyboard auto-scroll on
   iPad/mobile. */
const DEFAULT_PROFILE={
  personal:{fatherName:"",dateOfBirth:""},
  contact:{personalEmail:"",officialEmail:"",phoneWork:"",phonePersonal:"",address:"",emergencyName:"",emergencyPhone:""},
  identity:{aadhaar:"",pan:""},
  bank:{holderName:"",bankName:"",accountNumber:"",ifsc:"",branch:""},
  joinedOn:"",
  responsibilities:[],
  links:[],
  tools:[]
};
const newId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
function tenureFrom(iso){
  if(!iso)return"";
  const d=new Date(iso+"T00:00:00");if(isNaN(d))return"";
  const now=new Date();
  let years=now.getFullYear()-d.getFullYear();
  let months=now.getMonth()-d.getMonth();
  if(now.getDate()<d.getDate())months--;
  if(months<0){years--;months+=12;}
  if(years<0)return"future date";
  if(years===0&&months===0){const days=Math.floor((now-d)/86400000);return days<=0?"today":days+" day"+(days===1?"":"s");}
  const parts=[];if(years)parts.push(years+" yr"+(years===1?"":"s"));if(months)parts.push(months+" mo");
  return parts.join(", ");
}
function ageFrom(iso){
  if(!iso)return"";
  const d=new Date(iso+"T00:00:00");if(isNaN(d))return"";
  const now=new Date();
  let years=now.getFullYear()-d.getFullYear();
  const m=now.getMonth()-d.getMonth();
  if(m<0||(m===0&&now.getDate()<d.getDate()))years--;
  if(years<0)return"future date";
  return years+" yr"+(years===1?"":"s")+" old";
}
// Format helpers for Indian ID/financial fields
const fmtAadhaar=(v)=>(v||"").replace(/\D/g,"").slice(0,12).replace(/(\d{4})(?=\d)/g,"$1 ");
const fmtPAN=(v)=>(v||"").toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,10);
const fmtIFSC=(v)=>(v||"").toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,11);
const fmtAcct=(v)=>(v||"").replace(/[^0-9]/g,"").slice(0,18);

function MemberProfilePage({member,allMembers,onBack,onSave,depts}){
  const[copied,setCopied]=useState("");
  const[showPw,setShowPw]=useState({});  // {tag:bool} — passwords + sensitive identity/bank
  const profile=member.profile||DEFAULT_PROFILE;
  const personal=profile.personal||DEFAULT_PROFILE.personal;
  const contact=profile.contact||DEFAULT_PROFILE.contact;
  const identity=profile.identity||DEFAULT_PROFILE.identity;
  const bank=profile.bank||DEFAULT_PROFILE.bank;
  const responsibilities=profile.responsibilities||[];
  const links=profile.links||[];
  const tools=profile.tools||[];

  const update=(patch)=>onSave({...member,profile:{...profile,...patch}});
  const updPersonal=(patch)=>update({personal:{...personal,...patch}});
  const updContact=(patch)=>update({contact:{...contact,...patch}});
  const updIdentity=(patch)=>update({identity:{...identity,...patch}});
  const updBank=(patch)=>update({bank:{...bank,...patch}});
  const updList=(key,items)=>update({[key]:items});

  const copy=(txt,tag)=>{if(!txt)return;navigator.clipboard?.writeText(txt).catch(()=>{});setCopied(tag);setTimeout(()=>setCopied(""),1200);};

  // Escape goes back to directory
  useEffect(()=>{const h=e=>{if(e.key==="Escape")onBack();};window.addEventListener("keydown",h);return()=>window.removeEventListener("keydown",h);},[onBack]);

  const reportsTo=member.reportsTo?allMembers.find(x=>x.id===member.reportsTo):null;
  const directReports=allMembers.filter(x=>x.reportsTo===member.id&&x.status==="Active");

  // Field row helper for non-sensitive fields — uncontrolled input that commits on blur (avoids re-render thrash)
  // Optional `formatter` is applied to the value before commit (e.g. uppercase IFSC, digit-only Aadhaar)
  const Field=({icon:Icon,label,val,onCommit,type="text",placeholder,colSpan=1,formatter,maxLength})=><div className={colSpan===2?"sm:col-span-2":""}>
    <label className="text-[10px] text-gray-500 font-bold uppercase tracking-wider flex items-center gap-1 mb-1"><Icon size={10}/>{label}</label>
    <input type={type} defaultValue={val} placeholder={placeholder} maxLength={maxLength}
      onBlur={e=>{const v=formatter?formatter(e.target.value):e.target.value;if(v!==val)onCommit(v);if(formatter&&v!==e.target.value)e.target.value=v;}}
      onKeyDown={e=>{if(e.key==="Enter")e.target.blur();}}
      className="w-full text-xs bg-gray-50 border border-gray-200 rounded-md px-2.5 py-2 outline-none focus:border-blue-400 focus:bg-white"/>
  </div>;

  const initials=(member.name||"?").split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0]).join("").toUpperCase();

  return <div className="flex-1 flex flex-col overflow-hidden bg-gray-50">
    {/* Sticky header with back nav and member identity */}
    <div className="px-4 sm:px-6 py-3 border-b border-gray-200 bg-white shrink-0">
      <button onClick={onBack} className="text-[11px] text-gray-500 hover:text-blue-600 flex items-center gap-1 mb-2 px-2 py-1 -ml-2 rounded hover:bg-blue-50 font-semibold">
        <ArrowLeft size={12}/> Back to Directory
      </button>
      <div className="flex items-start gap-3 flex-wrap">
        <div className="w-14 h-14 rounded-xl flex items-center justify-center text-base font-bold shadow-sm shrink-0" style={{background:RB[member.role]||"#64748b",color:"#fff"}}>{initials}</div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">{member.name}</h2>
            <span className="font-mono text-[10px] px-1.5 py-0.5 bg-gray-100 text-gray-600 rounded">{member.id}</span>
            <Bdg bg={RB[member.role]} fg={RT[member.role]} sm>{member.role}</Bdg>
            <span className={`text-[10px] font-semibold ${member.status==="Active"?"text-emerald-600":"text-red-400"}`}>● {member.status}</span>
          </div>
          <div className="text-[11px] text-gray-500 mt-1 flex items-center gap-3 flex-wrap">
            <span className="flex items-center gap-1"><Briefcase size={10}/>{member.department||"—"}</span>
            {reportsTo&&<span className="flex items-center gap-1">↑ Reports to {reportsTo.id} ({reportsTo.name})</span>}
            {directReports.length>0&&<span className="flex items-center gap-1">↓ {directReports.length} direct report{directReports.length===1?"":"s"}</span>}
            <span className="flex items-center gap-1"><Clock size={10}/>{member.dailyCap==="TB"?"Task-based":(member.dailyCap||8)+"h/day"}</span>
          </div>
        </div>
      </div>
    </div>

    {/* Scrollable body — native page scroll, max-width inner column */}
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5">
      <div className="max-w-5xl mx-auto space-y-4">

        {/* Personal Information */}
        <section className="bg-white rounded-xl border border-gray-200 p-4 sm:p-5 shadow-sm">
          <h4 className="text-[10px] font-bold tracking-widest uppercase text-blue-600 mb-2 flex items-center gap-1.5"><User size={11}/>Personal Information</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <Field icon={User} label="Father's Name" val={personal.fatherName} placeholder="Full name" onCommit={v=>updPersonal({fatherName:v})}/>
            <div>
              <label className="text-[9px] text-gray-400 font-bold uppercase tracking-wider flex items-center gap-1 mb-0.5"><Cake size={9}/>Date of Birth</label>
              <div className="flex items-center gap-2">
                <input type="date" defaultValue={personal.dateOfBirth||""}
                  onBlur={e=>{if(e.target.value!==personal.dateOfBirth)updPersonal({dateOfBirth:e.target.value});}}
                  className="flex-1 text-xs bg-gray-50 border border-gray-200 rounded px-2 py-1.5 outline-none focus:border-blue-400 focus:bg-white"/>
                {personal.dateOfBirth&&<span className="text-[10px] text-emerald-600 font-semibold whitespace-nowrap">{ageFrom(personal.dateOfBirth)}</span>}
              </div>
            </div>
          </div>
        </section>

        {/* Contact Details */}
        <section className="bg-white rounded-xl border border-gray-200 p-4 sm:p-5 shadow-sm">
          <h4 className="text-[10px] font-bold tracking-widest uppercase text-blue-600 mb-2 flex items-center gap-1.5"><Mail size={11}/>Contact Details</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <Field icon={Mail} label="Personal Email" type="email" val={contact.personalEmail} placeholder="name@gmail.com" onCommit={v=>updContact({personalEmail:v})}/>
            <Field icon={Mail} label="Official Email" type="email" val={contact.officialEmail||contact.email||""} placeholder="name@company.com" onCommit={v=>updContact({officialEmail:v})}/>
            <Field icon={Phone} label="Work Phone" type="tel" val={contact.phoneWork} placeholder="+91 ..." onCommit={v=>updContact({phoneWork:v})}/>
            <Field icon={Phone} label="Personal Phone" type="tel" val={contact.phonePersonal} placeholder="+91 ..." onCommit={v=>updContact({phonePersonal:v})}/>
            <Field icon={MapPin} label="Address" val={contact.address} placeholder="City, State" onCommit={v=>updContact({address:v})} colSpan={2}/>
            <Field icon={User} label="Emergency Contact Name" val={contact.emergencyName} placeholder="Relative / next of kin" onCommit={v=>updContact({emergencyName:v})}/>
            <Field icon={Phone} label="Emergency Contact Phone" type="tel" val={contact.emergencyPhone} placeholder="+91 ..." onCommit={v=>updContact({emergencyPhone:v})}/>
          </div>
        </section>

        {/* Date of Joining */}
        <section className="bg-white rounded-xl border border-gray-200 p-4 sm:p-5 shadow-sm">
          <h4 className="text-[10px] font-bold tracking-widest uppercase text-blue-600 mb-2 flex items-center gap-1.5"><Calendar size={11}/>Date of Joining</h4>
          <div className="flex items-center gap-3 flex-wrap">
            <input type="date" defaultValue={profile.joinedOn||""} onBlur={e=>{if(e.target.value!==profile.joinedOn)update({joinedOn:e.target.value});}}
              className="text-xs bg-gray-50 border border-gray-200 rounded px-2 py-1.5 outline-none focus:border-blue-400 focus:bg-white"/>
            {profile.joinedOn&&<span className="text-[11px] text-gray-500">Tenure: <span className="font-semibold text-emerald-600">{tenureFrom(profile.joinedOn)||"—"}</span></span>}
          </div>
        </section>

        {/* Identity Documents — sensitive PII */}
        <section className="bg-white rounded-xl border border-gray-200 p-4 sm:p-5 shadow-sm">
          <h4 className="text-[10px] font-bold tracking-widest uppercase text-blue-600 mb-2 flex items-center gap-1.5"><Shield size={11}/>Identity Documents</h4>
          <div className="flex items-start gap-2 px-2.5 py-2 mb-2 bg-rose-50 border border-rose-200 rounded text-[10px] text-rose-800 leading-relaxed">
            <AlertTriangle size={11} className="text-rose-600 shrink-0 mt-0.5"/>
            <div><span className="font-bold">Sensitive PII:</span> Aadhaar &amp; PAN are stored locally in plain text and travel inside backups. Anyone who can export your workspace data can read these. Consider whether you actually need them here vs. a dedicated HR system.</div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {/* Aadhaar Card */}
            <div>
              <label className="text-[9px] text-gray-400 font-bold uppercase tracking-wider flex items-center gap-1 mb-0.5"><FileText size={9}/>Aadhaar Card</label>
              <div className="flex items-center gap-1">
                <input type={showPw["aadhaar"]?"text":"password"} defaultValue={identity.aadhaar||""} placeholder="XXXX XXXX XXXX" maxLength={14}
                  onBlur={e=>{const v=fmtAadhaar(e.target.value);if(v!==identity.aadhaar)updIdentity({aadhaar:v});if(v!==e.target.value)e.target.value=v;}}
                  onKeyDown={e=>{if(e.key==="Enter")e.target.blur();}}
                  className="flex-1 text-xs bg-gray-50 border border-gray-200 rounded px-2 py-1.5 outline-none focus:border-blue-400 focus:bg-white font-mono tracking-wide"/>
                <button onClick={()=>setShowPw(p=>({...p,aadhaar:!p.aadhaar}))} title={showPw.aadhaar?"Hide":"Show"} className="text-gray-300 hover:text-blue-500 p-1 shrink-0">{showPw.aadhaar?<EyeOff size={11}/>:<Eye size={11}/>}</button>
                <button onClick={()=>copy(identity.aadhaar,"aadhaar")} title={copied==="aadhaar"?"Copied!":"Copy"} className={`p-1 rounded shrink-0 ${copied==="aadhaar"?"text-emerald-600":"text-gray-300 hover:text-blue-500"}`}><Copy size={11}/></button>
              </div>
            </div>
            {/* PAN Card */}
            <div>
              <label className="text-[9px] text-gray-400 font-bold uppercase tracking-wider flex items-center gap-1 mb-0.5"><FileText size={9}/>PAN Card</label>
              <div className="flex items-center gap-1">
                <input type={showPw["pan"]?"text":"password"} defaultValue={identity.pan||""} placeholder="ABCDE1234F" maxLength={10}
                  onBlur={e=>{const v=fmtPAN(e.target.value);if(v!==identity.pan)updIdentity({pan:v});if(v!==e.target.value)e.target.value=v;}}
                  onKeyDown={e=>{if(e.key==="Enter")e.target.blur();}}
                  className="flex-1 text-xs bg-gray-50 border border-gray-200 rounded px-2 py-1.5 outline-none focus:border-blue-400 focus:bg-white font-mono tracking-wider uppercase"/>
                <button onClick={()=>setShowPw(p=>({...p,pan:!p.pan}))} title={showPw.pan?"Hide":"Show"} className="text-gray-300 hover:text-blue-500 p-1 shrink-0">{showPw.pan?<EyeOff size={11}/>:<Eye size={11}/>}</button>
                <button onClick={()=>copy(identity.pan,"pan")} title={copied==="pan"?"Copied!":"Copy"} className={`p-1 rounded shrink-0 ${copied==="pan"?"text-emerald-600":"text-gray-300 hover:text-blue-500"}`}><Copy size={11}/></button>
              </div>
            </div>
          </div>
        </section>

        {/* Bank Details — sensitive financial data */}
        <section className="bg-white rounded-xl border border-gray-200 p-4 sm:p-5 shadow-sm">
          <h4 className="text-[10px] font-bold tracking-widest uppercase text-blue-600 mb-2 flex items-center gap-1.5"><Database size={11}/>Bank Details</h4>
          <div className="flex items-start gap-2 px-2.5 py-2 mb-2 bg-rose-50 border border-rose-200 rounded text-[10px] text-rose-800 leading-relaxed">
            <AlertTriangle size={11} className="text-rose-600 shrink-0 mt-0.5"/>
            <div><span className="font-bold">Financial data:</span> account numbers stored here travel in backups in plain text. Salary disbursement systems should remain in your accounting/payroll software — keep this section for reference only.</div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <Field icon={User} label="Account Holder Name" val={bank.holderName} placeholder="As per bank records" onCommit={v=>updBank({holderName:v})}/>
            <Field icon={Database} label="Bank Name" val={bank.bankName} placeholder="HDFC Bank, ICICI, SBI…" onCommit={v=>updBank({bankName:v})}/>
            {/* Account Number — masked */}
            <div>
              <label className="text-[9px] text-gray-400 font-bold uppercase tracking-wider flex items-center gap-1 mb-0.5"><Key size={9}/>Account Number</label>
              <div className="flex items-center gap-1">
                <input type={showPw["acct"]?"text":"password"} defaultValue={bank.accountNumber||""} placeholder="9–18 digits" maxLength={18}
                  onBlur={e=>{const v=fmtAcct(e.target.value);if(v!==bank.accountNumber)updBank({accountNumber:v});if(v!==e.target.value)e.target.value=v;}}
                  onKeyDown={e=>{if(e.key==="Enter")e.target.blur();}}
                  className="flex-1 text-xs bg-gray-50 border border-gray-200 rounded px-2 py-1.5 outline-none focus:border-blue-400 focus:bg-white font-mono"/>
                <button onClick={()=>setShowPw(p=>({...p,acct:!p.acct}))} title={showPw.acct?"Hide":"Show"} className="text-gray-300 hover:text-blue-500 p-1 shrink-0">{showPw.acct?<EyeOff size={11}/>:<Eye size={11}/>}</button>
                <button onClick={()=>copy(bank.accountNumber,"acct")} title={copied==="acct"?"Copied!":"Copy"} className={`p-1 rounded shrink-0 ${copied==="acct"?"text-emerald-600":"text-gray-300 hover:text-blue-500"}`}><Copy size={11}/></button>
              </div>
            </div>
            <Field icon={Key} label="IFSC Code" val={bank.ifsc} placeholder="HDFC0001234" onCommit={v=>updBank({ifsc:v})} formatter={fmtIFSC} maxLength={11}/>
            <Field icon={MapPin} label="Branch (optional)" val={bank.branch} placeholder="City / branch name" onCommit={v=>updBank({branch:v})} colSpan={2}/>
          </div>
        </section>

        {/* Roles & Responsibilities */}
        <section className="bg-white rounded-xl border border-gray-200 p-4 sm:p-5 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-[10px] font-bold tracking-widest uppercase text-blue-600 flex items-center gap-1.5"><Target size={11}/>Roles & Responsibilities <span className="text-gray-400 font-medium normal-case tracking-normal">({responsibilities.length})</span></h4>
            <button onClick={()=>updList("responsibilities",[...responsibilities,{id:newId(),text:""}])}
              className="text-[10px] text-blue-500 hover:text-blue-700 flex items-center gap-1 px-2 py-1 rounded hover:bg-blue-50 border border-dashed border-blue-300"><Plus size={10}/> Add</button>
          </div>
          {responsibilities.length===0
            ?<div className="text-[11px] text-gray-400 italic px-2 py-3 bg-gray-50 rounded border border-dashed border-gray-200 text-center">No responsibilities mapped yet — click <span className="font-semibold text-blue-500">+ Add</span> to start.</div>
            :<ul className="space-y-1.5">{responsibilities.map((r,idx)=><li key={r.id} className="flex items-start gap-2 group">
                <span className="text-[10px] text-gray-300 font-mono pt-2 w-5 text-right shrink-0">{idx+1}.</span>
                <textarea defaultValue={r.text} placeholder="Owns weekly fulfilment metrics, escalations & team load…"
                  onBlur={e=>{if(e.target.value!==r.text)updList("responsibilities",responsibilities.map(x=>x.id===r.id?{...x,text:e.target.value}:x));}}
                  className="flex-1 text-xs bg-gray-50 border border-gray-200 rounded px-2 py-1.5 outline-none focus:border-blue-400 focus:bg-white resize-none" rows={1}
                  onInput={e=>{e.target.style.height="auto";e.target.style.height=e.target.scrollHeight+"px";}}/>
                <button onClick={()=>updList("responsibilities",responsibilities.filter(x=>x.id!==r.id))}
                  title="Delete" className="text-gray-300 hover:text-red-500 p-1 opacity-0 group-hover:opacity-100 shrink-0"><Trash2 size={11}/></button>
              </li>)}</ul>}
        </section>

        {/* Other Links */}
        <section className="bg-white rounded-xl border border-gray-200 p-4 sm:p-5 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-[10px] font-bold tracking-widest uppercase text-blue-600 flex items-center gap-1.5"><Link2 size={11}/>Other Links <span className="text-gray-400 font-medium normal-case tracking-normal">({links.length})</span></h4>
            <button onClick={()=>updList("links",[...links,{id:newId(),label:"",url:""}])}
              className="text-[10px] text-blue-500 hover:text-blue-700 flex items-center gap-1 px-2 py-1 rounded hover:bg-blue-50 border border-dashed border-blue-300"><Plus size={10}/> Add link</button>
          </div>
          {links.length===0
            ?<div className="text-[11px] text-gray-400 italic px-2 py-3 bg-gray-50 rounded border border-dashed border-gray-200 text-center">No links yet — LinkedIn, Portfolio, Drive folders, GitHub, etc.</div>
            :<ul className="space-y-1.5">{links.map(l=><li key={l.id} className="flex items-center gap-2 group">
                <input defaultValue={l.label} placeholder="Label (LinkedIn, Portfolio…)"
                  onBlur={e=>{if(e.target.value!==l.label)updList("links",links.map(x=>x.id===l.id?{...x,label:e.target.value}:x));}}
                  className="w-36 text-xs bg-gray-50 border border-gray-200 rounded px-2 py-1.5 outline-none focus:border-blue-400 focus:bg-white shrink-0"/>
                <input defaultValue={l.url} placeholder="https://…" type="url"
                  onBlur={e=>{if(e.target.value!==l.url)updList("links",links.map(x=>x.id===l.id?{...x,url:e.target.value}:x));}}
                  className="flex-1 text-xs bg-gray-50 border border-gray-200 rounded px-2 py-1.5 outline-none focus:border-blue-400 focus:bg-white font-mono"/>
                <button onClick={()=>copy(l.url,"link-"+l.id)} title={copied==="link-"+l.id?"Copied!":"Copy URL"}
                  className={`p-1 rounded shrink-0 ${copied==="link-"+l.id?"text-emerald-600":"text-gray-300 hover:text-blue-500"}`}><Copy size={11}/></button>
                {l.url&&<a href={l.url} target="_blank" rel="noopener noreferrer" title="Open in new tab"
                  className="text-gray-300 hover:text-blue-500 p-1 shrink-0"><ExternalLink size={11}/></a>}
                <button onClick={()=>updList("links",links.filter(x=>x.id!==l.id))} title="Delete"
                  className="text-gray-300 hover:text-red-500 p-1 opacity-0 group-hover:opacity-100 shrink-0"><Trash2 size={11}/></button>
              </li>)}</ul>}
        </section>

        {/* Tools & Applications */}
        <section className="bg-white rounded-xl border border-gray-200 p-4 sm:p-5 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-[10px] font-bold tracking-widest uppercase text-blue-600 flex items-center gap-1.5"><Key size={11}/>Tools & Applications Allotted <span className="text-gray-400 font-medium normal-case tracking-normal">({tools.length})</span></h4>
            <button onClick={()=>updList("tools",[...tools,{id:newId(),name:"",email:"",password:"",notes:""}])}
              className="text-[10px] text-blue-500 hover:text-blue-700 flex items-center gap-1 px-2 py-1 rounded hover:bg-blue-50 border border-dashed border-blue-300"><Plus size={10}/> Add tool</button>
          </div>
          {/* Security warning */}
          <div className="flex items-start gap-2 px-2.5 py-2 mb-2 bg-amber-50 border border-amber-200 rounded text-[10px] text-amber-800 leading-relaxed">
            <Shield size={11} className="text-amber-600 shrink-0 mt-0.5"/>
            <div><span className="font-bold">Security note:</span> credentials below are stored in this browser&apos;s local data (plain text inside backups). For production-grade secrets — payroll, banking, admin SSO — use a real password manager (1Password, Bitwarden) and only store usernames/notes here.</div>
          </div>
          {tools.length===0
            ?<div className="text-[11px] text-gray-400 italic px-2 py-3 bg-gray-50 rounded border border-dashed border-gray-200 text-center">No tools allotted yet — Slack, Gmail, Figma, Asana, etc.</div>
            :<div className="space-y-2">{tools.map(t=>{const isShown=showPw[t.id];return <div key={t.id} className="border border-gray-200 rounded-lg p-2.5 group hover:border-blue-200 hover:bg-blue-50/20">
                <div className="flex items-center gap-2 mb-1.5">
                  <Briefcase size={11} className="text-gray-400 shrink-0"/>
                  <input defaultValue={t.name} placeholder="Tool / Application name"
                    onBlur={e=>{if(e.target.value!==t.name)updList("tools",tools.map(x=>x.id===t.id?{...x,name:e.target.value}:x));}}
                    className="flex-1 text-xs font-semibold bg-transparent border-b border-gray-200 outline-none focus:border-blue-400 px-1 py-0.5"/>
                  <button onClick={()=>updList("tools",tools.filter(x=>x.id!==t.id))} title="Delete tool"
                    className="text-gray-300 hover:text-red-500 p-1 opacity-0 group-hover:opacity-100 shrink-0"><Trash2 size={11}/></button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 ml-5">
                  {/* Email / Username */}
                  <div className="flex items-center gap-1">
                    <Mail size={9} className="text-gray-300 shrink-0"/>
                    <input defaultValue={t.email} placeholder="Email or Username"
                      onBlur={e=>{if(e.target.value!==t.email)updList("tools",tools.map(x=>x.id===t.id?{...x,email:e.target.value}:x));}}
                      className="flex-1 text-[11px] bg-gray-50 border border-gray-200 rounded px-1.5 py-1 outline-none focus:border-blue-400 focus:bg-white font-mono"/>
                    <button onClick={()=>copy(t.email,"em-"+t.id)} title={copied==="em-"+t.id?"Copied!":"Copy"}
                      className={`p-0.5 rounded shrink-0 ${copied==="em-"+t.id?"text-emerald-600":"text-gray-300 hover:text-blue-500"}`}><Copy size={10}/></button>
                  </div>
                  {/* Password */}
                  <div className="flex items-center gap-1">
                    <Key size={9} className="text-gray-300 shrink-0"/>
                    <input type={isShown?"text":"password"} defaultValue={t.password} placeholder="Password"
                      onBlur={e=>{if(e.target.value!==t.password)updList("tools",tools.map(x=>x.id===t.id?{...x,password:e.target.value}:x));}}
                      className="flex-1 text-[11px] bg-gray-50 border border-gray-200 rounded px-1.5 py-1 outline-none focus:border-blue-400 focus:bg-white font-mono"/>
                    <button onClick={()=>setShowPw(p=>({...p,[t.id]:!p[t.id]}))} title={isShown?"Hide":"Show"}
                      className="text-gray-300 hover:text-blue-500 p-0.5 shrink-0">{isShown?<EyeOff size={10}/>:<Eye size={10}/>}</button>
                    <button onClick={()=>copy(t.password,"pw-"+t.id)} title={copied==="pw-"+t.id?"Copied!":"Copy"}
                      className={`p-0.5 rounded shrink-0 ${copied==="pw-"+t.id?"text-emerald-600":"text-gray-300 hover:text-blue-500"}`}><Copy size={10}/></button>
                  </div>
                  {/* Notes (full row) */}
                  <div className="sm:col-span-2 flex items-start gap-1">
                    <FileText size={9} className="text-gray-300 shrink-0 mt-1.5"/>
                    <input defaultValue={t.notes} placeholder="Notes — license tier, MFA backup, allotted on, expiry…"
                      onBlur={e=>{if(e.target.value!==t.notes)updList("tools",tools.map(x=>x.id===t.id?{...x,notes:e.target.value}:x));}}
                      className="flex-1 text-[11px] bg-gray-50 border border-gray-200 rounded px-1.5 py-1 outline-none focus:border-blue-400 focus:bg-white"/>
                  </div>
                </div>
              </div>;})}</div>}
        </section>

      </div>
    </div>
  </div>;
}

/* ===== FUNCTION COMBO PICKER (Phase B) =====
   Searchable single-pick combo box for tagging tasks with a Function—Sub-Function
   combo. Replaces 4-level cascading dropdowns in task creation forms.

   Props:
     value:    currently selected combo id (string|null)
     onChange: (newComboId) => void  — also receives the full combo object as
                second arg for callers that need bfId/subName for legacy fields
     combos:   the available combo list (usually s.functionCombos)
     placeholder: optional placeholder text
     compact:  smaller padding/text variant for dense forms
     allowClear: show an "x" to clear the selection
     disabled

   Search matches across bfShort, bfFull, subName, and bfId. Type "MGT" to find
   all BF02 combos; type "Marketing" to find BF06 (Marketing Fulfilment Capabilities)
   AND any combo whose sub-function name contains "Marketing"; type "FBM" to find
   all BF02 sub-functions. Keyboard navigation: ↑/↓ to move, Enter to select,
   Escape to close. */
function FunctionComboPicker({value,onChange,combos,placeholder="Pick a function…",compact=false,allowClear=true,disabled=false}){
  const[open,setOpen]=useState(false);
  const[query,setQuery]=useState("");
  const[hi,setHi]=useState(0);
  const rootRef=useRef(null);
  const inputRef=useRef(null);
  const listRef=useRef(null);

  const list=combos||[];
  const selected=list.find(c=>c.id===value);

  // Filtered + grouped results.
  const filtered=useMemo(()=>{
    const q=query.trim().toLowerCase();
    if(!q)return list;
    return list.filter(c=>{
      const hay=[c.bfId,c.bfShort,c.bfFull,c.subName].filter(Boolean).join(" ").toLowerCase();
      return hay.includes(q);
    });
  },[query,list]);

  // Keep highlight in range when filter changes.
  useEffect(()=>{if(hi>=filtered.length)setHi(0);},[filtered.length,hi]);

  // Close on outside click + Esc.
  useEffect(()=>{
    if(!open)return;
    const onDoc=(e)=>{if(rootRef.current&&!rootRef.current.contains(e.target))setOpen(false);};
    const onKey=(e)=>{if(e.key==="Escape")setOpen(false);};
    document.addEventListener("mousedown",onDoc);
    window.addEventListener("keydown",onKey);
    return()=>{document.removeEventListener("mousedown",onDoc);window.removeEventListener("keydown",onKey);};
  },[open]);

  // Scroll highlighted row into view.
  useEffect(()=>{
    if(!open||!listRef.current)return;
    const el=listRef.current.querySelector(`[data-idx="${hi}"]`);
    if(el)el.scrollIntoView({block:"nearest"});
  },[hi,open]);

  // Open + focus input when user clicks the trigger.
  const openPicker=()=>{
    if(disabled)return;
    setOpen(true);setQuery("");setHi(0);
    setTimeout(()=>{inputRef.current&&inputRef.current.focus();},0);
  };

  const pick=(c)=>{
    onChange&&onChange(c?c.id:null,c||null);
    setOpen(false);setQuery("");
  };

  const onInputKey=(e)=>{
    if(e.key==="ArrowDown"){e.preventDefault();setHi(p=>Math.min(p+1,filtered.length-1));}
    else if(e.key==="ArrowUp"){e.preventDefault();setHi(p=>Math.max(p-1,0));}
    else if(e.key==="Enter"){e.preventDefault();if(filtered[hi])pick(filtered[hi]);}
  };

  const sizeBtn=compact?"text-[10px] px-1.5 py-1":"text-xs px-2 py-1.5";
  const sizeRow=compact?"text-[10px] px-2 py-1":"text-xs px-2.5 py-1.5";

  return <div ref={rootRef} className="relative inline-block w-full">
    {/* Trigger */}
    <button type="button" onClick={openPicker} disabled={disabled}
      className={`w-full ${sizeBtn} text-left bg-white border border-gray-300 rounded flex items-center gap-1 hover:border-blue-400 disabled:bg-gray-50 disabled:text-gray-400 disabled:cursor-not-allowed outline-none focus:border-blue-500`}>
      <span className={`flex-1 truncate ${selected?"":"text-gray-400"}`}>{selected?comboLabel(selected):placeholder}</span>
      {allowClear&&selected&&!disabled&&<span onClick={e=>{e.stopPropagation();pick(null);}} className="text-gray-300 hover:text-red-500 px-0.5" title="Clear"><X size={10}/></span>}
      <ChevronDown size={10} className={`text-gray-400 shrink-0 transition-transform ${open?"rotate-180":""}`}/>
    </button>

    {/* Dropdown panel */}
    {open&&<div className="absolute left-0 right-0 top-full mt-1 bg-white border border-gray-200 rounded-lg shadow-xl z-40 overflow-hidden">
      {/* Search box */}
      <div className="px-2 py-1.5 border-b border-gray-100 bg-gray-50 flex items-center gap-1.5">
        <Search size={10} className="text-gray-400 shrink-0"/>
        <input ref={inputRef} value={query} onChange={e=>{setQuery(e.target.value);setHi(0);}} onKeyDown={onInputKey}
          placeholder="Type to filter (e.g. MGT, Marketing, FBM…)"
          className="flex-1 bg-transparent text-[11px] outline-none"/>
        {query&&<button onClick={()=>{setQuery("");inputRef.current?.focus();}} className="text-gray-300 hover:text-red-500"><X size={10}/></button>}
      </div>
      {/* Results */}
      <div ref={listRef} className="max-h-64 overflow-y-auto">
        {filtered.length===0
          ?<div className="text-[10px] text-gray-400 italic px-3 py-4 text-center">No matches. Edit the combo list in Settings → Function Combos.</div>
          :filtered.map((c,idx)=><button key={c.id} type="button" data-idx={idx}
              onMouseEnter={()=>setHi(idx)} onClick={()=>pick(c)}
              className={`w-full text-left ${sizeRow} flex items-center gap-2 ${idx===hi?"bg-blue-50":"hover:bg-gray-50"} ${value===c.id?"font-semibold":""}`}>
              <span className="font-mono text-[9px] text-gray-400 w-9 shrink-0">{c.bfId}</span>
              <span className="font-bold text-blue-700 shrink-0" style={{minWidth:"2.5rem"}}>{c.bfShort}</span>
              <span className="text-gray-700 shrink-0">{c.subName}</span>
              <span className="text-gray-400 truncate text-[9px] ml-auto pl-2">{c.bfFull}</span>
            </button>)
        }
      </div>
      {/* Footer */}
      <div className="px-2.5 py-1 border-t border-gray-100 bg-gray-50 text-[9px] text-gray-400 flex items-center justify-between">
        <span>{filtered.length} of {list.length}</span>
        <span>↑↓ navigate · Enter select · Esc close</span>
      </div>
    </div>}
  </div>;
}

function SettingsTab({state:s,dispatch:d,saveNow,tabLabels,onLabelChange,onClearGoals}){
  const[sec,setSec]=useState({n:true,f:true,h:true,p:true,s:true});const tg=k=>setSec(p=>({...p,[k]:!p[k]}));
  const[localLabels,setLocalLabels]=useState(tabLabels);
  useEffect(()=>setLocalLabels(tabLabels),[tabLabels]);
  return <div className="max-w-5xl space-y-1">
    <Sec expanded={sec.n} onToggle={()=>tg('n')} title="Panel & Page Names">
      <div className="grid grid-cols-2 gap-x-6 gap-y-1.5">
        {tabDefs.map(tab=><div key={tab.id} className="flex items-center gap-2">
          <span className="text-[10px] text-gray-400 w-28 shrink-0 truncate font-mono">{tab.id}</span>
          <input
            value={localLabels[tab.id]??tab.label}
            onChange={e=>setLocalLabels(p=>({...p,[tab.id]:e.target.value}))}
            onBlur={e=>{const v=e.target.value.trim()||tab.label;onLabelChange(tab.id,v);setLocalLabels(p=>({...p,[tab.id]:v}));}}
            className="flex-1 text-xs bg-gray-50 border border-gray-200 rounded px-2 py-1 outline-none focus:border-blue-400"
            placeholder={tab.label}/>
          {(localLabels[tab.id]||tabLabels[tab.id])&&(localLabels[tab.id]||tabLabels[tab.id])!==tab.label&&
            <button onClick={()=>{onLabelChange(tab.id,tab.label);setLocalLabels(p=>({...p,[tab.id]:tab.label}));}} className="text-gray-300 hover:text-red-400 shrink-0" title="Reset to default"><RotateCcw size={9}/></button>}
        </div>)}
      </div>
    </Sec>
    <Sec expanded={sec.f} onToggle={()=>tg('f')} title="Fiscal Year"><div className="flex items-center gap-3 flex-wrap"><select value={s.startMonth} onChange={e=>{d({type:"SET_START_MONTH",val:e.target.value});saveNow();}} className="text-sm bg-transparent border-b border-gray-200 focus:border-blue-500 outline-none py-1 pr-6">{ALL_MONTHS.map(m=><option key={m}>{m}</option>)}</select><div className="flex gap-1 flex-wrap">{s.monthsList.map((m,i)=><span key={m} className="text-xs px-2 py-0.5 rounded-full" style={{background:i===0?"#2563eb":"#f1f5f9",color:i===0?"#fff":"#64748b"}}>{m.slice(0,3)}</span>)}</div></div></Sec>
    {/* Team Members section moved to Team Panel — leave a breadcrumb so people don't hunt for it */}
    <div className="mb-3 flex items-start gap-2 px-3 py-2 bg-blue-50 border border-blue-200 rounded-lg">
      <UserCircle size={12} className="text-blue-600 shrink-0 mt-0.5"/>
      <div className="flex-1">
        <div className="text-[11px] font-bold text-blue-800">Team Members moved to <span className="font-mono bg-blue-100 px-1 rounded">{tabLabels.teamview||"Team Panel"}</span> → Directory</div>
        <div className="text-[10px] text-blue-700 mt-0.5">Add, edit, and open profile cards for each member. Same data, more room, no scroll headaches.</div>
      </div>
    </div>
    {/* [Phase B] Function Combos editor — flat L1—L2 list used by task-creation pickers */}
    <Sec expanded={sec.fc||false} onToggle={()=>setSec(p=>({...p,fc:!p.fc}))} title="Function Combos" ct={(s.functionCombos||[]).length+" combos"}>
      <div className="text-[10px] text-gray-500 mb-2">Flat list of Function — Sub-Function combos used when tagging tasks. Edit names freely; deleting a combo will leave existing tasks tagged to its id (you can re-tag them). The 4-level master tree on the <span className="font-semibold">ASGx Functions</span> tab is a separate structure and is not affected.</div>
      <div className="overflow-x-auto"><table className="w-full text-xs">
        <thead><tr className="border-b border-gray-100 text-[9px] text-gray-400 uppercase tracking-wider">
          <th className="text-left py-1 px-1.5 font-bold w-16">BF ID</th>
          <th className="text-left py-1 px-1.5 font-bold w-16">Short</th>
          <th className="text-left py-1 px-1.5 font-bold">Sub-Function</th>
          <th className="text-left py-1 px-1.5 font-bold">Full Name</th>
          <th className="text-left py-1 px-1.5 font-bold w-8"></th>
        </tr></thead>
        <tbody>{(s.functionCombos||[]).map((c,i)=><tr key={c.id} className={`border-b border-gray-50 group hover:bg-blue-50/30 ${i%2?"bg-gray-50/30":""}`}>
          <td className="py-1 px-1.5"><span className="font-mono font-semibold text-gray-600 text-[10px]">{c.bfId}</span></td>
          <td className="py-1 px-1.5"><StableInput defaultValue={c.bfShort} onCommit={v=>d({type:"UPDATE_FUNCTION_COMBO",id:c.id,updates:{bfShort:v}})} className="w-full bg-transparent border-b border-blue-200 outline-none text-xs font-bold text-blue-700"/></td>
          <td className="py-1 px-1.5"><StableInput defaultValue={c.subName} onCommit={v=>d({type:"UPDATE_FUNCTION_COMBO",id:c.id,updates:{subName:v}})} className="w-full bg-transparent border-b border-blue-200 outline-none text-xs"/></td>
          <td className="py-1 px-1.5"><StableInput defaultValue={c.bfFull} onCommit={v=>d({type:"UPDATE_FUNCTION_COMBO",id:c.id,updates:{bfFull:v}})} className="w-full bg-transparent border-b border-blue-200 outline-none text-[10px] text-gray-500"/></td>
          <td className="py-1 px-1.5"><button onClick={()=>{if(confirm("Delete combo '"+comboLabel(c)+"'? Tasks already tagged with it will be left tagged but show as unknown."))d({type:"DELETE_FUNCTION_COMBO",id:c.id});}} className="text-gray-300 hover:text-red-500 opacity-0 group-hover:opacity-100" title="Delete"><Trash2 size={11}/></button></td>
        </tr>)}</tbody>
      </table></div>
      <button onClick={()=>{
        const bfId=prompt("BF ID (e.g. BF12)");if(!bfId)return;
        const bfShort=prompt("Function short code (e.g. NEW)");if(!bfShort)return;
        const subName=prompt("Sub-Function name (e.g. NEW - SUB)");if(!subName)return;
        const bfFull=prompt("Function full name (optional)")||bfShort;
        const id=`${bfId}-${subName.replace(/\s+/g,"")}-${Date.now().toString(36)}`;
        d({type:"ADD_FUNCTION_COMBO",combo:{id,bfId,bfShort,bfFull,subName}});
      }} className="mt-2 flex items-center gap-1 text-[10px] text-blue-500 hover:text-blue-700 px-2 py-1 rounded hover:bg-blue-50 border border-dashed border-blue-300">
        <Plus size={10}/> Add Combo
      </button>
    </Sec>
    <Sec expanded={sec.p} onToggle={()=>tg('p')} title="Priorities"><div className="flex flex-wrap gap-2">{s.priorities.map((p,i)=><div key={i} className="flex items-center gap-2 rounded-lg px-3 py-1" style={{background:p.color+"18"}}><div className="w-3 h-3 rounded-full" style={{background:p.color}}/><span className="text-xs font-bold" style={{color:p.color}}>{p.level}</span><span className="text-xs text-gray-700">{p.label}</span></div>)}</div></Sec>
    <Sec expanded={sec.s} onToggle={()=>tg('s')} title="Statuses"><div className="flex flex-wrap gap-1.5">{s.statuses.map((st,i)=><span key={i} className="text-xs px-2 py-0.5 rounded-full" style={{background:(STC[st]||"#64748b")+"15",color:STC[st]||"#64748b"}}>{st}</span>)}</div></Sec>
    <Sec expanded={sec.cv||false} onToggle={()=>setSec(p=>({...p,cv:!p.cv}))} title="Code Version & Changelog">
      <div className="space-y-2">
        <div className="flex items-center gap-2 px-3 py-2 bg-blue-50 border border-blue-200 rounded-lg">
          <FileJson size={12} className="text-blue-600 shrink-0"/>
          <div className="flex-1 min-w-0">
            <div className="text-[9px] text-blue-500 font-bold uppercase tracking-wider">Current Code Version</div>
            <div className="flex items-baseline gap-2 flex-wrap"><span className="text-sm font-bold text-blue-800 font-mono">{CODE_VERSION}</span><span className="text-[10px] text-blue-600">{CODE_VERSION_NOTE}</span></div>
          </div>
          <button onClick={()=>{navigator.clipboard?.writeText(CODE_VERSION).catch(()=>{});}} title="Copy version" className="text-[9px] text-blue-500 hover:text-blue-700 px-2 py-0.5 rounded hover:bg-blue-100"><Copy size={10}/></button>
        </div>
        <div className="text-[10px] text-gray-500 px-1">This is the version of the .jsx code file itself. To back up code, download this file. To back up data, use the Backup &amp; Restore tab.</div>
        <div className="border border-gray-200 rounded-lg overflow-hidden">
          <div className="px-3 py-1.5 bg-gray-50 border-b border-gray-200 flex items-center gap-2"><History size={11} className="text-gray-500"/><span className="text-[10px] font-bold text-gray-600 uppercase tracking-wider">Changelog</span><span className="text-[9px] text-gray-400">{CHANGELOG.length} release{CHANGELOG.length===1?"":"s"}</span></div>
          <div className="max-h-72 overflow-y-auto divide-y divide-gray-100">
            {CHANGELOG.map(c=><div key={c.v} className="px-3 py-2">
              <div className="flex items-baseline gap-2 mb-1"><span className="text-xs font-bold text-gray-800 font-mono">{c.v}</span><span className="text-[10px] text-gray-400">{c.date}</span></div>
              <ul className="space-y-0.5">{c.notes.map((n,i)=><li key={i} className="text-[11px] text-gray-600 flex gap-1.5"><span className="text-emerald-500 shrink-0">•</span><span>{n}</span></li>)}</ul>
            </div>)}
          </div>
        </div>
      </div>
    </Sec>
    <div className="mt-4 pt-3 border-t border-gray-200 flex items-center gap-3 flex-wrap">
      <button onClick={()=>{
        alert("Mappings are now direct — no sync needed.");
      }} className="text-[10px] text-blue-500 hover:text-blue-700 flex items-center gap-1 px-2 py-1 rounded hover:bg-blue-50 border border-blue-200"><ArrowRight size={9}/> Sync BF ↔ Org Mappings</button>
      {onClearGoals._confirming
        ?<div className="flex items-center gap-2 px-2 py-1 bg-orange-50 border border-orange-200 rounded-lg">
          <span className="text-[10px] text-orange-700 font-semibold">Clear all goals & tasks?</span>
          <button onClick={()=>onClearGoals(true)} className="text-[10px] px-2 py-0.5 bg-orange-500 text-white rounded font-semibold hover:bg-orange-600">Yes, clear</button>
          <button onClick={()=>onClearGoals(false)} className="text-[10px] px-2 py-0.5 bg-gray-200 text-gray-600 rounded hover:bg-gray-300">Cancel</button>
        </div>
        :<button onClick={()=>onClearGoals()} className="text-[10px] text-orange-500 hover:text-orange-700 flex items-center gap-1 px-2 py-1 rounded hover:bg-orange-50 border border-orange-200"><Trash2 size={9}/> Clear All Goals & Tasks</button>
      }
      <button onClick={async()=>{try{await window.storage.delete(STORAGE_KEY)}catch(e){}d({type:"HYDRATE",state:initState})}} className="text-[10px] text-red-400 hover:text-red-600 flex items-center gap-1 px-2 py-1 rounded hover:bg-red-50"><RotateCcw size={9}/> Reset All Data to Defaults</button>
    </div>
    <div className="mt-3 pt-2 border-t border-gray-100 text-center text-[9px] text-gray-400 font-mono">ASGx Workspace · code <span className="font-bold text-gray-500">{CODE_VERSION}</span> · {CODE_VERSION_NOTE}</div>
  </div>;
}

// (OrgTree component removed — was dead code referencing legacy org.subs/activities/resources schema)


/* ===== BIG BLOCK IDEATION (Phase 3) ===== */
function BigBlockTab({state:s,dispatch:d}){
  const fy=s.ideation.currentFY;
  const yearData=s.ideation.years[fy]||{columns:[]};
  const[sel,setSel]=useState(null);
  const[addCol,setAddCol]=useState(false);
  const[addColName,setAddColName]=useState("");
  const[addCardCol,setAddCardCol]=useState(null);
  const[addCardTitle,setAddCardTitle]=useState("");
  const[goalModal,setGoalModal]=useState(null);
  const[goalForm,setGoalForm]=useState({fn:"",sf:"",act:"",sub:"",name:"",month:s.monthsList[0],owner:s?.teamMembers?.find(m=>m.status==="Active")?.id||"",priority:1,linkedProduct:""});
  const impC={High:"#DC2626",Medium:"#EAB308",Low:"#22C55E"};
  const allFYs=Object.keys(s.ideation.years);
  const allProducts=useMemo(()=>s.products.flatMap(ph=>ph.products.map(pr=>({id:pr.id,label:ph.name+" › "+pr.name}))),[s.products]);

  // Helper to update ideation state immutably
  const upd=(fn)=>{const ni=JSON.parse(JSON.stringify(s.ideation));fn(ni);d({type:"SET_IDEATION",val:ni})};

  // Column reorder
  const moveCol=(colIdx,dir)=>upd(ni=>{const cols=ni.years[fy].columns;if(colIdx+dir<0||colIdx+dir>=cols.length)return;[cols[colIdx],cols[colIdx+dir]]=[cols[colIdx+dir],cols[colIdx]]});
  // Card reorder within column
  const moveCard=(colIdx,cardIdx,dir)=>upd(ni=>{const cards=ni.years[fy].columns[colIdx].cards;if(cardIdx+dir<0||cardIdx+dir>=cards.length)return;[cards[cardIdx],cards[cardIdx+dir]]=[cards[cardIdx+dir],cards[cardIdx]]});
  // Move card to another column
  const moveCardToCol=(fromColIdx,cardIdx,toColId)=>upd(ni=>{const cols=ni.years[fy].columns;const card=cols[fromColIdx].cards.splice(cardIdx,1)[0];const toCol=cols.find(c=>c.id===toColId);if(toCol)toCol.cards.push(card)});
  // Add column
  const addColumn=()=>{if(!addColName.trim())return;upd(ni=>{ni.years[fy].columns.push({id:"col-"+Date.now(),name:addColName.trim(),icon:"📌",cards:[]})});setAddCol(false);setAddColName("")};
  // Delete column
  const delCol=(colIdx)=>upd(ni=>{ni.years[fy].columns.splice(colIdx,1)});
  // Add card
  const[addCardFns,setAddCardFns]=useState([]);
  const addCard=(colIdx)=>{if(!addCardTitle.trim())return;upd(ni=>{ni.years[fy].columns[colIdx].cards.push({id:"BB-"+Date.now(),title:addCardTitle.trim(),impact:"Medium",notes:"",mappedFunctions:addCardFns,goalCreated:false})});setAddCardTitle("");setAddCardFns([])};
  // Delete card
  const delCard=(colIdx,cardIdx)=>upd(ni=>{ni.years[fy].columns[colIdx].cards.splice(cardIdx,1)});
  // Update card field
  const updCard=(cardId,updates)=>upd(ni=>{for(const col of ni.years[fy].columns){const c=col.cards.find(x=>x.id===cardId);if(c){Object.assign(c,updates);break}}});
  // Switch FY
  const switchFY=(newFY)=>upd(ni=>{ni.currentFY=newFY;if(!ni.years[newFY])ni.years[newFY]={columns:[{id:"col-1",name:"Raw Ideas",icon:"💡",cards:[]},{id:"col-2",name:"Evaluating",icon:"🔍",cards:[]},{id:"col-3",name:"This Year",icon:"✅",cards:[]},{id:"col-4",name:"Next Year",icon:"📅",cards:[]},{id:"col-5",name:"Parked",icon:"🗄️",cards:[]}]}});
  // Add FY
  const addFY=()=>{const parts=fy.split("-");const y=parseInt(parts[0])+1;const nfy=y+"-"+(y+1).toString().slice(2);switchFY(nfy)};

  // Create goal from card
  const createGoal=()=>{if(!goalForm.name.trim()||!goalForm.sf)return;d({type:"ADD_GOAL",sfId:goalForm.sf,goal:{id:goalForm.sf+"-G"+Date.now(),name:goalForm.name.trim(),targetMonth:goalForm.month,priority:goalForm.priority,owner:goalForm.owner,linkedProduct:goalForm.linkedProduct||null,activityId:goalForm.act||null,subActivityId:goalForm.sub||null}});if(goalModal)updCard(goalModal,{goalCreated:true});setGoalModal(null)};

  const selCard=sel?yearData.columns.flatMap(c=>c.cards).find(c=>c.id===sel):null;
  const selColIdx=sel?yearData.columns.findIndex(c=>c.cards.some(x=>x.id===sel)):-1;

  return <div className="flex h-full overflow-hidden">
    <div className="flex-1 flex flex-col min-w-0">
      {/* Header */}
      <div className="flex items-center gap-2 px-3 py-2 bg-white border-b border-gray-100">
        <Lightbulb size={14} className="text-amber-500"/><span className="text-xs font-bold uppercase tracking-wider text-gray-600">Ideation Block</span>
        <div className="flex items-center gap-1 ml-2 bg-gray-50 rounded px-1">
          <span className="text-[10px] text-gray-400">FY:</span>
          <select value={fy} onChange={e=>switchFY(e.target.value)} className="text-xs font-bold bg-transparent outline-none py-0.5">{allFYs.map(f=><option key={f}>{f}</option>)}</select>
          <button onClick={addFY} className="text-blue-500 hover:text-blue-700" title="Add next FY"><Plus size={10}/></button>
        </div>
        <button onClick={()=>setAddCol(true)} className="ml-auto text-[10px] text-blue-500 hover:text-blue-700 flex items-center gap-1"><Plus size={10}/> Column</button>
      </div>

      {/* Kanban board */}
      <div className="flex-1 overflow-x-auto overflow-y-hidden" onClick={()=>setSel(null)}>
        <div className="flex gap-2 p-2 h-full min-w-max">
          {yearData.columns.map((col,ci)=> <div key={col.id} className="w-52 shrink-0 flex flex-col bg-gray-50 rounded-lg border border-gray-200" style={{maxHeight:"100%"}}>
            {/* Column header */}
            <div className="flex items-center gap-1 px-2 py-1.5 border-b border-gray-200">
              <button onClick={()=>moveCol(ci,-1)} className="text-gray-300 hover:text-gray-600" title="Move left"><ArrowLeft size={9}/></button>
              <span className="text-[11px]">{col.icon}</span>
              <span className="text-[10px] font-bold text-gray-700 flex-1 truncate">{col.name}</span>
              <span className="text-[9px] text-gray-400">{col.cards.length}</span>
              <button onClick={()=>moveCol(ci,1)} className="text-gray-300 hover:text-gray-600" title="Move right"><ArrowRight size={9}/></button>
              <button onClick={()=>delCol(ci)} className="text-gray-300 hover:text-red-500 ml-0.5"><X size={9}/></button>
            </div>

            {/* Cards */}
            <div className="flex-1 overflow-y-auto px-1.5 py-1 space-y-1.5">
              {col.cards.map((card,cdi)=> <div key={card.id} onClick={e=>{e.stopPropagation();setSel(card.id)}} className={`rounded-lg border p-2 cursor-pointer transition-all hover:shadow-sm group/card ${sel===card.id?"ring-2 ring-blue-400 border-blue-200 bg-blue-50":"bg-white border-gray-100"}`} style={{borderLeft:`3px solid ${impC[card.impact]||"#ccc"}`}}>
                {/* Reorder arrows */}
                <div className="flex items-center justify-between mb-1">
                  <div className="flex gap-0.5">
                    <button onClick={e=>{e.stopPropagation();moveCard(ci,cdi,-1)}} disabled={cdi===0}
                      className="opacity-0 group-hover/card:opacity-100 transition-opacity disabled:opacity-0 text-gray-300 hover:text-indigo-500" title="Move up"><ArrowUp size={10}/></button>
                    <button onClick={e=>{e.stopPropagation();moveCard(ci,cdi,1)}} disabled={cdi===col.cards.length-1}
                      className="opacity-0 group-hover/card:opacity-100 transition-opacity disabled:opacity-0 text-gray-300 hover:text-indigo-500" title="Move down"><ArrowDown size={10}/></button>
                  </div>
                  {card.goalCreated&&<span className="text-[8px] px-1 py-px rounded bg-emerald-100 text-emerald-700 font-bold">Goal ✓</span>}
                  <button onClick={e=>{e.stopPropagation();delCard(ci,cdi)}} className="text-gray-300 hover:text-red-500"><Trash2 size={9}/></button>
                </div>
                <div className="text-[11px] font-semibold text-gray-800 leading-tight mb-1">{card.title}</div>
                {card.mappedFunctions.length>0&&<div className="flex flex-wrap gap-0.5 mb-1">{card.mappedFunctions.slice(0,2).map(bfId=>{const bf=s.businessFunctions.find(b=>b.id===bfId);return bf?(<span key={bfId} className="text-[8px] px-1 py-0.5 rounded bg-blue-50 text-blue-600">{bf.name}</span>):null})}{card.mappedFunctions.length>2&&<span className="text-[8px] text-gray-400">+{card.mappedFunctions.length-2}</span>}</div>}
                <div className="flex items-center justify-between">
                  <span className="text-[9px] px-1 py-0.5 rounded-full font-medium" style={{background:(impC[card.impact]||"#999")+"18",color:impC[card.impact]}}>{card.impact}</span>
                  {/* Move to column dropdown */}
                  <select value="" onChange={e=>{e.stopPropagation();if(e.target.value)moveCardToCol(ci,cdi,e.target.value);e.target.value=""}} onClick={e=>e.stopPropagation()} className="text-[8px] bg-transparent border border-gray-200 rounded px-0.5 py-0.5 outline-none w-14 text-gray-400">
                    <option value="">Move→</option>{yearData.columns.filter(c=>c.id!==col.id).map(c=><option key={c.id} value={c.id}>{c.name.slice(0,10)}</option>)}
                  </select>
                </div>
                {/* Create Goal button (only in "This Year" column or col index 2) */}
                {col.name.includes("This Year")&&!card.goalCreated&&<button onClick={e=>{e.stopPropagation();setGoalModal(card.id);setGoalForm({fn:"",sf:"",name:card.title,month:s.monthsList[0],owner:s?.teamMembers?.find(m=>m.status==="Active")?.id||"",priority:1,linkedProduct:""})}} className="mt-1.5 w-full text-[9px] py-1 bg-blue-600 text-white rounded hover:bg-blue-700 font-medium flex items-center justify-center gap-1"><Target size={8}/> Create Goal</button>}
              </div>)}
            </div>

            {/* Add card */}
            <div className="px-1.5 py-1 border-t border-gray-200">
              {addCardCol===ci
                ?<div className="space-y-1.5">
                  <div className="flex items-center gap-1">
                    <input value={addCardTitle} onChange={e=>setAddCardTitle(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();addCard(ci)}if(e.key==="Escape"){setAddCardCol(null);setAddCardTitle("");}}} autoFocus placeholder="Idea title…" className="text-[10px] bg-white border border-blue-300 rounded px-1.5 py-0.5 outline-none flex-1 focus:ring-1 focus:ring-blue-200"/>
                    <button onClick={()=>addCard(ci)} className="text-emerald-600"><Check size={10}/></button>
                    <button onClick={()=>{setAddCardCol(null);setAddCardTitle("");setAddCardFns([])}} className="text-red-400"><X size={10}/></button>
                  </div>
                  <div className="bg-white border border-gray-200 rounded px-1.5 py-1 max-h-24 overflow-y-auto space-y-0.5">
                    <div className="text-[8px] text-gray-400 uppercase tracking-wider mb-0.5">Map to Functions</div>
                    {s.businessFunctions.map(bf=>{const on=addCardFns.includes(bf.id);return (<label key={bf.id} className="flex items-center gap-1.5 cursor-pointer hover:bg-gray-50 rounded px-0.5 py-px"><input type="checkbox" checked={on} onChange={()=>setAddCardFns(p=>on?p.filter(x=>x!==bf.id):[...p,bf.id])} style={{width:10,height:10}}/><span className={`text-[9px] truncate ${on?"text-blue-700 font-semibold":"text-gray-500"}`}>{bf.name}</span></label>);})}
                  </div>
                </div>
                :<button onClick={()=>{setAddCardCol(ci);setAddCardTitle("");setAddCardFns([])}} className="w-full text-[10px] text-gray-400 hover:text-blue-600 py-0.5 rounded hover:bg-blue-50 flex items-center justify-center gap-1"><Plus size={9}/> Add Idea</button>}
            </div>
          </div>)}

          {/* Add column inline */}
          {addCol&&<div className="w-48 shrink-0 bg-gray-50 rounded-lg border border-dashed border-blue-300 p-2 flex flex-col gap-1">
            <input value={addColName} onChange={e=>setAddColName(e.target.value)} onKeyDown={e=>e.key==="Enter"&&addColumn()} autoFocus placeholder="Column name..." className="text-xs bg-white border border-blue-300 rounded px-2 py-1 outline-none"/>
            <div className="flex gap-1"><button onClick={addColumn} className="text-[10px] px-2 py-0.5 bg-blue-600 text-white rounded">Add</button><button onClick={()=>{setAddCol(false);setAddColName("")}} className="text-[10px] px-2 py-0.5 bg-gray-200 text-gray-600 rounded">Cancel</button></div>
          </div>}
        </div>
      </div>
    </div>

    {/* Detail panel */}
    {selCard&&<div className="w-64 shrink-0 border-l border-gray-200 bg-white overflow-y-auto p-3 space-y-3">
      <div className="flex items-center justify-between"><span className="text-[10px] font-mono text-gray-400">{selCard.id}</span><span className="text-[9px] text-gray-400">Col: {yearData.columns[selColIdx]?.name}</span></div>
      <div><label className="text-[10px] text-gray-400 uppercase tracking-wider">Idea</label><textarea value={selCard.title} onChange={e=>updCard(selCard.id,{title:e.target.value})} rows={2} className="w-full text-sm font-semibold bg-transparent border-b border-gray-200 focus:border-blue-400 outline-none py-1 resize-none"/></div>
      <div><label className="text-[10px] text-gray-400 uppercase tracking-wider">Impact</label><select value={selCard.impact} onChange={e=>updCard(selCard.id,{impact:e.target.value})} className="w-full text-xs bg-gray-50 border border-gray-200 rounded px-2 py-1 outline-none">{["High","Medium","Low"].map(l=><option key={l}>{l}</option>)}</select></div>
      <div><label className="text-[10px] text-gray-400 uppercase tracking-wider">Mapped Functions</label>
        <div className="space-y-0.5 mt-1">{s.businessFunctions.map(bf=>{const isMapped=selCard.mappedFunctions.includes(bf.id);return (<label key={bf.id} className="flex items-center gap-2 text-[11px] cursor-pointer hover:bg-gray-50 rounded px-1 py-0.5"><input type="checkbox" checked={isMapped} onChange={()=>{const nf=isMapped?selCard.mappedFunctions.filter(x=>x!==bf.id):[...selCard.mappedFunctions,bf.id];updCard(selCard.id,{mappedFunctions:nf})}} className="rounded" style={{width:12,height:12}}/><span className={isMapped?"text-gray-800 font-medium":"text-gray-500"}>{bf.name}</span></label>);})}</div>
      </div>
      <div><label className="text-[10px] text-gray-400 uppercase tracking-wider">Notes</label><textarea value={selCard.notes} onChange={e=>updCard(selCard.id,{notes:e.target.value})} rows={3} className="w-full text-xs bg-gray-50 border border-gray-200 rounded px-2 py-1 outline-none resize-none"/></div>
      {selCard.goalCreated&&<div className="text-[10px] text-emerald-600 flex items-center gap-1"><CheckCircle2 size={10}/> Goal created from this idea</div>}
    </div>}

    {/* Create Goal Modal */}
    {goalModal&&<div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50" onClick={()=>setGoalModal(null)}>
      <div className="bg-white rounded-xl shadow-xl p-4 w-80 space-y-2" onClick={e=>e.stopPropagation()}>
        <div className="text-xs font-bold text-gray-800 flex items-center gap-2"><Target size={12} className="text-amber-500"/> Create Goal from Ideation</div>
        <div className="text-[10px] text-gray-500 bg-gray-50 rounded px-2 py-1">{yearData.columns.flatMap(c=>c.cards).find(c=>c.id===goalModal)?.title}</div>
        <div><label className="text-[10px] text-gray-400">Function (L1)</label><select value={goalForm.fn} onChange={e=>{setGoalForm(p=>({...p,fn:e.target.value,sf:"",act:"",sub:""}))}} className="w-full text-xs bg-gray-50 border border-gray-200 rounded px-2 py-1 outline-none"><option value="">Select...</option>{s.businessFunctions.map(bf=>(<option key={bf.id} value={bf.id}>{bf.id} · {bf.name}</option>))}</select></div>
        {goalForm.fn&&<div><label className="text-[10px] text-gray-400">Sub-Function (L2)</label><select value={goalForm.sf} onChange={e=>setGoalForm(p=>({...p,sf:e.target.value,act:"",sub:""}))} className="w-full text-xs bg-gray-50 border border-gray-200 rounded px-2 py-1 outline-none"><option value="">Select...</option>{s.businessFunctions.find(b=>b.id===goalForm.fn)?.subFunctions.map(sf=><option key={sf.id} value={sf.id}>{sf.name}</option>)}</select></div>}
        {goalForm.sf&&(()=>{const sfObj=s.businessFunctions.find(b=>b.id===goalForm.fn)?.subFunctions.find(x=>x.id===goalForm.sf);const acts=sfObj?.activities||[];return acts.length>0&&<div><label className="text-[10px] text-gray-400">Activity (L3) <span className="text-gray-300 font-normal">— optional</span></label><select value={goalForm.act} onChange={e=>setGoalForm(p=>({...p,act:e.target.value,sub:""}))} className="w-full text-xs bg-gray-50 border border-gray-200 rounded px-2 py-1 outline-none"><option value="">— None —</option>{acts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></div>;})()}
        {goalForm.act&&(()=>{const sfObj=s.businessFunctions.find(b=>b.id===goalForm.fn)?.subFunctions.find(x=>x.id===goalForm.sf);const actObj=sfObj?.activities?.find(a=>a.id===goalForm.act);const subs=actObj?.subActivities||[];return subs.length>0&&<div><label className="text-[10px] text-gray-400">Sub-Activity (L4) <span className="text-gray-300 font-normal">— optional</span></label><select value={goalForm.sub} onChange={e=>setGoalForm(p=>({...p,sub:e.target.value}))} className="w-full text-xs bg-gray-50 border border-gray-200 rounded px-2 py-1 outline-none"><option value="">— None —</option>{subs.map(sa=><option key={sa.id} value={sa.id}>{sa.name}</option>)}</select></div>;})()}
        <div><label className="text-[10px] text-gray-400">Goal Name</label><input value={goalForm.name} onChange={e=>setGoalForm(p=>({...p,name:e.target.value}))} className="w-full text-xs bg-gray-50 border border-gray-200 rounded px-2 py-1 outline-none"/></div>
        <div className="grid grid-cols-2 gap-2">
          <div><label className="text-[10px] text-gray-400">Month</label><select value={goalForm.month} onChange={e=>setGoalForm(p=>({...p,month:e.target.value}))} className="w-full text-xs bg-gray-50 border border-gray-200 rounded px-2 py-1 outline-none">{s.monthsList.map(m=><option key={m}>{m}</option>)}</select></div>
          <div><label className="text-[10px] text-gray-400">Owner</label><select value={goalForm.owner} onChange={e=>setGoalForm(p=>({...p,owner:e.target.value}))} className="w-full text-xs bg-gray-50 border border-gray-200 rounded px-2 py-1 outline-none">{s.teamMembers.filter(m=>m.status==="Active").map(m=><option key={m.id} value={m.id}>{m.id}</option>)}</select></div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div><label className="text-[10px] text-gray-400">Priority</label><select value={goalForm.priority} onChange={e=>setGoalForm(p=>({...p,priority:+e.target.value}))} className="w-full text-xs bg-gray-50 border border-gray-200 rounded px-2 py-1 outline-none">{s.priorities.map(p=><option key={p.level} value={p.level}>{p.label}</option>)}</select></div>
          <div><label className="text-[10px] text-gray-400">Product</label><select value={goalForm.linkedProduct} onChange={e=>setGoalForm(p=>({...p,linkedProduct:e.target.value}))} className="w-full text-xs bg-gray-50 border border-gray-200 rounded px-2 py-1 outline-none"><option value="">None</option>{allProducts.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select></div>
        </div>
        <div className="flex gap-2 pt-1"><button onClick={createGoal} disabled={!goalForm.sf||!goalForm.name.trim()} className="flex-1 text-xs py-1.5 bg-blue-600 text-white rounded hover:bg-blue-700 font-medium disabled:opacity-40">Create Goal</button><button onClick={()=>setGoalModal(null)} className="flex-1 text-xs py-1.5 bg-gray-200 text-gray-600 rounded hover:bg-gray-300">Cancel</button></div>
      </div>
    </div>}
  </div>;
}

/* ===== MONTHLY GOALS (Phase 4) ===== */
// [RETIRED IN C4 — v2026.04.30.5] MonthlyGoalsTab — was the "Monthly Goals" tab. Superseded by Annual Planner. Function body deleted; restore from v2026.04.30.4 if ever needed.

/* ===== TASKS CSV EXPORT =====
   Single utility used by Monthly Execution and My Tasks tabs. Takes the
   already-filtered list visible in the UI plus full state for lookups.
   Defensive: missing fields → blank cells, never throws. New task fields
   added later will simply remain blank without breaking the export. */

const TASK_CSV_HEADERS=[
  "Task ID","Task Title","Task Description","Annual Goal","Quarter","Month",
  "Function / Category","Sub-Function","Assigned Team Member","Assigned Manager",
  "Assigned By","Start Date","Due Date","Priority","Status","Frequency",
  "Checklist Count","Completed Checklist Count","Progress %",
  "Created Date","Last Updated Date","Notes",
];

// Build a goal-id → goal lookup map (goals live nested inside BF→SF→goals).
const buildGoalIndex=(businessFunctions)=>{
  const idx={};
  (businessFunctions||[]).forEach(bf=>{
    (bf.subFunctions||[]).forEach(sf=>{
      (sf.goals||[]).forEach(g=>{idx[g.id]={...g,bfId:bf.id,sfId:sf.id};});
    });
  });
  return idx;
};

// Quarter from month name (1-3 = Q1, etc.) using state.monthsList ordering.
const quarterFromMonth=(monthName,monthsList)=>{
  const i=(monthsList||[]).indexOf(monthName);
  if(i<0)return"";
  return"Q"+(Math.floor(i/3)+1);
};

const memberLabel=(id,members)=>{
  if(!id)return"";
  const m=(members||[]).find(x=>x.id===id);
  return m?(m.id+" — "+m.name):id;
};

const priorityLabel=(level,priorities)=>{
  if(level==null||level==="")return"";
  const p=(priorities||[]).find(x=>x.level===level);
  return p?(p.level+" — "+p.label):String(level);
};

const frequencyLabel=(recurrence)=>{
  if(!recurrence)return"Once";
  if(recurrence.stopped)return"Stopped";
  if(!recurrence.freq||recurrence.freq==="once")return"Once";
  return recurrence.freq.charAt(0).toUpperCase()+recurrence.freq.slice(1);
};

const taskProgress=(t)=>{
  const subs=t.subTasks||[];
  if(subs.length>0){
    const done=subs.filter(s=>s.status==="Completed").length;
    return Math.round((done/subs.length)*100);
  }
  if(t.status==="Completed")return 100;
  if(t.status==="In Progress")return 50;
  return 0;
};

// CSV-escape a single cell. Returns "" for null/undefined.
const csvCell=(v)=>{
  if(v==null)return"";
  const s=String(v);
  return /[",\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;
};

// Map a single task → 22 cell values in declared order. Wrapped in try/catch
// per spec: "If any field is missing, keep the CSV cell blank instead of crashing."
const taskToCSVRow=(task,ctx)=>{
  try{
    const t=task||{};
    const goal=t.parentGoalId?ctx.goalIdx[t.parentGoalId]:null;
    const ownerMember=(ctx.members||[]).find(m=>m.id===t.owner);
    // Manager: explicit managerId field first, fallback to owner.reportsTo
    const managerId=t.managerId||ownerMember?.reportsTo||"";
    const bfId=t.businessFunction||goal?.bfId||"";
    const sfId=t.subFunction||goal?.sfId||"";
    const bf=(ctx.businessFunctions||[]).find(b=>b.id===bfId);
    const sf=bf?(bf.subFunctions||[]).find(x=>x.id===sfId):null;
    const subs=t.subTasks||[];
    return[
      t.id||"",                                                    // 1  Task ID
      t.name||"",                                                  // 2  Task Title
      t.description||"",                                           // 3  Task Description (blank today; field doesn't exist yet)
      goal?goal.name:"",                                           // 4  Annual Goal
      quarterFromMonth(t.targetMonth,ctx.monthsList),              // 5  Quarter
      t.targetMonth||"",                                           // 6  Month
      bf?bf.name:"",                                               // 7  Function / Category
      sf?sf.name:"",                                               // 8  Sub-Function
      memberLabel(t.owner,ctx.members),                            // 9  Assigned Team Member
      memberLabel(managerId,ctx.members),                          // 10 Assigned Manager
      memberLabel(t.assignedBy,ctx.members),                       // 11 Assigned By
      t.startDate||"",                                             // 12 Start Date
      t.dueDate||"",                                               // 13 Due Date
      priorityLabel(t.priority,ctx.priorities),                    // 14 Priority
      t.status||"",                                                // 15 Status
      frequencyLabel(t.recurrence),                                // 16 Frequency
      subs.length,                                                 // 17 Checklist Count
      subs.filter(s=>s.status==="Completed").length,               // 18 Completed Checklist Count
      taskProgress(t)+"%",                                         // 19 Progress %
      t.createdAt?String(t.createdAt).slice(0,10):"",              // 20 Created Date (blank today; will populate when field added)
      t.updatedAt?String(t.updatedAt).slice(0,10):"",              // 21 Last Updated Date (same)
      t.notes||"",                                                 // 22 Notes
    ];
  }catch(e){
    // Per spec: never crash. Return ID + blanks so the row still appears in the file.
    console.warn("taskToCSVRow: defaulted on error for task",task?.id,e);
    return[task?.id||"",task?.name||"",...Array(20).fill("")];
  }
};

// Main export. Returns a result object so the caller can show appropriate toast.
const exportTasksToCSV=(tasks,state)=>{
  try{
    if(!tasks||tasks.length===0)return{ok:false,count:0,reason:"empty"};
    const ctx={
      goalIdx:buildGoalIndex(state.businessFunctions),
      members:state.teamMembers||[],
      businessFunctions:state.businessFunctions||[],
      monthsList:state.monthsList||[],
      priorities:state.priorities||[],
    };
    const headerLine=TASK_CSV_HEADERS.map(csvCell).join(",");
    const dataLines=tasks.map(t=>taskToCSVRow(t,ctx).map(csvCell).join(","));
    const csv="\uFEFF"+[headerLine,...dataLines].join("\r\n");
    const blob=new Blob([csv],{type:"text/csv;charset=utf-8"});
    const url=URL.createObjectURL(blob);
    const a=document.createElement("a");
    a.href=url;
    a.download="tasks-export-"+new Date().toISOString().slice(0,10)+".csv";
    document.body.appendChild(a);a.click();document.body.removeChild(a);
    setTimeout(()=>URL.revokeObjectURL(url),1500);
    return{ok:true,count:tasks.length};
  }catch(e){
    console.error("Tasks CSV export failed:",e);
    return{ok:false,count:0,reason:"error",error:e.message};
  }
};

// Reusable button component — role-gated, with inline toast feedback.
function DownloadTasksCSVButton({visibleTasks,state,currentUser}){
  const[toast,setToast]=useState(null); // {kind:"success"|"empty"|"error",text}
  const me=(state.teamMembers||[]).find(m=>m.id===currentUser);
  const role=me?.role;
  // Per spec: Doer hidden by default. Admin/Manager/Lead see it.
  if(role==="Doer")return null;

  const onClick=()=>{
    const result=exportTasksToCSV(visibleTasks||[],state);
    if(result.ok)setToast({kind:"success",text:"Tasks CSV downloaded successfully. ("+result.count+" task"+(result.count===1?"":"s")+")"});
    else if(result.reason==="empty")setToast({kind:"empty",text:"No tasks available to download."});
    else setToast({kind:"error",text:"Download failed. Please try again."});
    setTimeout(()=>setToast(null),3500);
  };

  return <div className="relative">
    <button onClick={onClick} title="Download the visible task list as CSV"
      className="flex items-center gap-1 text-[10px] text-emerald-700 hover:text-emerald-900 px-2 py-0.5 rounded hover:bg-emerald-50 border border-dashed border-emerald-300">
      <Download size={10}/> Download Tasks CSV
    </button>
    {toast&&<div className={`absolute right-0 top-full mt-1 z-30 text-[10px] px-2.5 py-1.5 rounded-md shadow-lg whitespace-nowrap font-medium ${toast.kind==="success"?"bg-emerald-600 text-white":toast.kind==="empty"?"bg-amber-500 text-white":"bg-red-600 text-white"}`}>
      {toast.text}
    </div>}
  </div>;
}

/* =====================================================================
   ANNUAL PLANNER (Phase C1) — centerpiece of the rebuild
   =====================================================================
   One tab. Three zoom levels:
     • Year view (this file)        — 12-month grid, counts per month
     • Month Sheet (this file/stub) — left col + right col, drilldown
     • Quarter view (Phase C4)      — auto-derived read-only roll-up

   Single source of truth: an item belongs to a month. Quarter and year
   are just lenses over months.

   Counts on each tile read from:
     - Goals: any goal across BF→SF whose targetMonth matches
     - Tasks: any task whose targetMonth matches
     - Activities: state.activities filtered by month (Phase D fills this)
     - Parked: state.parkingLot filtered by month tag (Phase E fills this)
*/

// Quarter label from a month name + fiscal months list. Idx 0,1,2 → Q1; 3,4,5 → Q2; etc.
const monthQuarter=(monthName,monthsList)=>{
  const i=(monthsList||[]).indexOf(monthName);
  return i<0?"":"Q"+(Math.floor(i/3)+1);
};

/* =====================================================================
   MONTH SHEET — LEFT COLUMN (Phase C2)
   =====================================================================
   Four stacked sections: Goals · Tasks · Activities · Parking Lot.
   Each section is collapsible, has a count chip, and (for live ones) a
   quick-add row.

   Reads existing nested goals (BF→SF→goals) and flat tasks. Activities
   and Parking Lot are stubs awaiting Phases D and E.
*/
function MonthSheetLeftColumn({state:s,dispatch:d,selMonth,currentUser}){
  // Collapse state per section. Default everything open so the user sees content.
  const[open,setOpen]=useState({goals:true,tasks:true,activities:true,parked:true});
  const tg=(k)=>setOpen(p=>({...p,[k]:!p[k]}));

  // Flatten goals across all BF→SF, keep parent ids so we can dispatch correctly.
  const monthGoals=useMemo(()=>{
    const out=[];
    (s.businessFunctions||[]).forEach(bf=>{
      (bf.subFunctions||[]).forEach(sf=>{
        (sf.goals||[]).forEach(g=>{
          if(g.targetMonth===selMonth)out.push({...g,bfId:bf.id,bfName:bf.name,sfId:sf.id,sfName:sf.name,bfColor:bf.color});
        });
      });
    });
    return out;
  },[s.businessFunctions,selMonth]);

  // All tasks for this month (goal-linked + orphans).
  const monthTasks=useMemo(()=>(s.tasks||[]).filter(t=>t.targetMonth===selMonth),[s.tasks,selMonth]);

  // Group tasks by parent goal for the goal-expand view.
  const tasksByGoal=useMemo(()=>{
    const m={};monthTasks.forEach(t=>{const k=t.parentGoalId||"__orphan__";(m[k]=m[k]||[]).push(t);});return m;
  },[monthTasks]);

  const monthActivities=(s.activities||[]).filter(a=>a.month===selMonth);
  const monthParked=(s.parkingLot||[]).filter(p=>p.month===selMonth);

  // Helper: priority dot
  const priDot=(level)=>{const p=(s.priorities||[]).find(x=>x.level===level);if(!p)return null;return <span title={p.label} className="inline-block w-2 h-2 rounded-full shrink-0" style={{background:p.color}}/>;};

  return <>
    <GoalsSection
      open={open.goals} onToggle={()=>tg("goals")}
      goals={monthGoals} tasksByGoal={tasksByGoal}
      state={s} dispatch={d} selMonth={selMonth} priDot={priDot}/>
    <TasksSection
      open={open.tasks} onToggle={()=>tg("tasks")}
      tasks={monthTasks} state={s} dispatch={d} selMonth={selMonth}
      priDot={priDot} currentUser={currentUser}/>
    <ActivitiesSection
      open={open.activities} onToggle={()=>tg("activities")}
      activities={monthActivities} selMonth={selMonth}/>
    <ParkingLotSection
      open={open.parked} onToggle={()=>tg("parked")}
      items={monthParked} selMonth={selMonth}/>
  </>;
}

// ── Reusable section shell — header bar + collapse + count + slot for actions
function SectionShell({title,icon:Icon,iconColor,count,open,onToggle,actions,children}){
  return <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
    <div className="flex items-center gap-2 px-3 py-2 border-b border-gray-100 bg-gradient-to-r from-gray-50 to-white">
      <button onClick={onToggle} className="flex items-center gap-1.5 flex-1 text-left">
        <ChevronRight size={11} className={`text-gray-400 transition-transform ${open?"rotate-90":""}`}/>
        <Icon size={12} style={{color:iconColor}}/>
        <span className="text-[11px] font-bold text-gray-700 uppercase tracking-wider">{title}</span>
        <span className="text-[10px] text-gray-400 font-semibold">({count})</span>
      </button>
      {actions}
    </div>
    {open&&<div className="p-2 space-y-1.5">{children}</div>}
  </div>;
}

// ── Goals section ─────────────────────────────────────────────────────
function GoalsSection({open,onToggle,goals,tasksByGoal,state:s,dispatch:d,selMonth,priDot}){
  const[adding,setAdding]=useState(false);
  const[expGoal,setExpGoal]=useState({});
  const tgExp=(id)=>setExpGoal(p=>({...p,[id]:!p[id]}));
  const[draft,setDraft]=useState({name:"",bfId:"",sfId:"",priority:1,owner:""});

  // Build BF/SF dropdown source.
  const bfList=s.businessFunctions||[];
  const sfList=draft.bfId?(bfList.find(b=>b.id===draft.bfId)?.subFunctions||[]):[];

  const resetDraft=()=>setDraft({name:"",bfId:"",sfId:"",priority:1,owner:""});
  const submit=()=>{
    if(!draft.name.trim()||!draft.bfId||!draft.sfId)return;
    const goal={
      id:`${draft.sfId}-G${Date.now()}`,
      name:draft.name.trim(),
      targetMonth:selMonth,
      priority:draft.priority,
      owner:draft.owner||null,
      linkedProduct:null,activityId:null,subActivityId:null,
    };
    d({type:"ADD_GOAL",sfId:draft.sfId,goal});
    resetDraft();setAdding(false);
  };

  return <SectionShell
    title="Goals" icon={Target} iconColor="#16a34a" count={goals.length}
    open={open} onToggle={onToggle}
    actions={!adding&&<button onClick={()=>setAdding(true)} className="text-[10px] text-emerald-600 hover:text-emerald-800 px-2 py-0.5 rounded hover:bg-emerald-50 flex items-center gap-1 font-semibold"><Plus size={9}/> Add Goal</button>}>
    {/* Quick-add row */}
    {adding&&<div className="bg-emerald-50 border border-emerald-200 rounded-lg p-2 space-y-1.5">
      <input autoFocus placeholder="Goal name…" value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})}
        onKeyDown={e=>{if(e.key==="Enter")submit();if(e.key==="Escape"){resetDraft();setAdding(false);}}}
        className="w-full text-xs bg-white border border-gray-200 rounded px-2 py-1.5 outline-none focus:border-emerald-400"/>
      <div className="flex gap-1.5 flex-wrap">
        <select value={draft.bfId} onChange={e=>setDraft({...draft,bfId:e.target.value,sfId:""})} className="text-[10px] bg-white border border-gray-200 rounded px-1.5 py-1 outline-none">
          <option value="">— Function —</option>
          {bfList.map(bf=><option key={bf.id} value={bf.id}>{bf.id} {bf.name}</option>)}
        </select>
        <select value={draft.sfId} onChange={e=>setDraft({...draft,sfId:e.target.value})} disabled={!draft.bfId} className="text-[10px] bg-white border border-gray-200 rounded px-1.5 py-1 outline-none disabled:bg-gray-50 disabled:text-gray-400">
          <option value="">— Sub-Function —</option>
          {sfList.map(sf=><option key={sf.id} value={sf.id}>{sf.name}</option>)}
        </select>
        <select value={draft.priority} onChange={e=>setDraft({...draft,priority:+e.target.value})} className="text-[10px] bg-white border border-gray-200 rounded px-1.5 py-1 outline-none">
          {(s.priorities||[]).map(p=><option key={p.level} value={p.level}>{p.label}</option>)}
        </select>
        <select value={draft.owner} onChange={e=>setDraft({...draft,owner:e.target.value})} className="text-[10px] bg-white border border-gray-200 rounded px-1.5 py-1 outline-none">
          <option value="">— Owner —</option>
          {(s.teamMembers||[]).filter(m=>m.status==="Active").map(m=><option key={m.id} value={m.id}>{m.id} {m.name}</option>)}
        </select>
        <button onClick={submit} disabled={!draft.name.trim()||!draft.bfId||!draft.sfId} className="ml-auto text-[10px] text-white bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-300 px-2 py-1 rounded font-semibold flex items-center gap-1"><Check size={9}/> Save</button>
        <button onClick={()=>{resetDraft();setAdding(false);}} className="text-[10px] text-gray-400 hover:text-red-500 px-2 py-1 rounded"><X size={10}/></button>
      </div>
    </div>}

    {/* Empty state */}
    {goals.length===0&&!adding&&<div className="text-[10px] text-gray-400 italic px-2 py-3 text-center">No goals targeted to {selMonth}. Click <span className="font-semibold text-emerald-600">+ Add Goal</span> to schedule one.</div>}

    {/* Goal rows */}
    {goals.map(g=>{
      const childTasks=tasksByGoal[g.id]||[];
      const done=childTasks.filter(t=>t.status==="Completed").length;
      const pct=childTasks.length>0?Math.round(done/childTasks.length*100):0;
      const owner=(s.teamMembers||[]).find(m=>m.id===g.owner);
      const isExp=expGoal[g.id];
      return <div key={g.id} className="border border-gray-200 rounded-lg overflow-hidden hover:border-emerald-300 group">
        <div className="flex items-center gap-2 px-2.5 py-1.5 bg-white">
          <button onClick={()=>tgExp(g.id)} className="shrink-0">
            <ChevronRight size={10} className={`text-gray-400 transition-transform ${isExp?"rotate-90":""}`}/>
          </button>
          {priDot(g.priority)}
          <span className="font-mono text-[8px] text-gray-400 shrink-0" style={{background:(g.bfColor||"#94a3b8")+"22",color:g.bfColor||"#475569",padding:"1px 4px",borderRadius:"3px"}}>{g.bfId}/{g.sfName}</span>
          <span className="text-xs text-gray-700 flex-1 truncate font-medium">{g.name}</span>
          {childTasks.length>0&&<div className="flex items-center gap-1 shrink-0">
            <div className="w-12 h-1 bg-gray-100 rounded-full overflow-hidden"><div className="h-full bg-emerald-500" style={{width:pct+"%"}}/></div>
            <span className="text-[9px] text-gray-500 font-semibold">{done}/{childTasks.length}</span>
          </div>}
          {owner&&<span className="text-[9px] text-gray-500 shrink-0" title={owner.name}>{owner.id}</span>}
          <button onClick={()=>{if(confirm(`Delete goal "${g.name}"? Linked tasks will be orphaned (not deleted).`))d({type:"DELETE_GOAL",goalId:g.id});}} className="text-gray-300 hover:text-red-500 opacity-0 group-hover:opacity-100 shrink-0" title="Delete goal"><Trash2 size={10}/></button>
        </div>
        {isExp&&<div className="px-2.5 pb-2 pt-1 bg-gray-50 border-t border-gray-100 space-y-1">
          {childTasks.length===0
            ?<div className="text-[10px] text-gray-400 italic px-1">No tasks under this goal yet.</div>
            :childTasks.map(t=><div key={t.id} className="flex items-center gap-1.5 text-[10px]">
              <button onClick={()=>d({type:"UPDATE_TASK",id:t.id,updates:{status:t.status==="Completed"?"In Progress":"Completed"}})}>
                {t.status==="Completed"?<CheckCircle2 size={11} className="text-emerald-500"/>:<Circle size={11} className="text-gray-300"/>}
              </button>
              <span className={`flex-1 truncate ${t.status==="Completed"?"line-through text-gray-400":"text-gray-700"}`}>{t.name}</span>
              <span className="text-[8px] text-gray-400">{t.owner||"—"}</span>
            </div>)}
        </div>}
      </div>;
    })}
  </SectionShell>;
}

// ── Tasks section ─────────────────────────────────────────────────────
function TasksSection({open,onToggle,tasks,state:s,dispatch:d,selMonth,priDot,currentUser}){
  const[adding,setAdding]=useState(false);
  const[draft,setDraft]=useState({name:"",owner:"",priority:1,functionComboId:null});

  const reset=()=>setDraft({name:"",owner:"",priority:1,functionComboId:null});
  const submit=()=>{
    if(!draft.name.trim())return;
    const ownerMem=(s.teamMembers||[]).find(m=>m.id===draft.owner);
    const combo=(s.functionCombos||[]).find(c=>c.id===draft.functionComboId);
    const task={
      id:"T-MS-"+Date.now(),
      name:draft.name.trim(),
      parentGoalId:null,           // orphan — created from Month Sheet
      businessFunction:combo?.bfId||"",
      subFunction:combo?.subName||"",
      functionComboId:draft.functionComboId||null,
      category:"GNV",
      priority:draft.priority,
      ownerType:ownerMem?.role||"Doer",
      owner:draft.owner||"",
      managerId:ownerMem?.reportsTo||null,
      assignedBy:currentUser||null,
      targetMonth:selMonth,
      suggestedWeek:1,
      status:"Not Started",
      hoursRequired:2,
      notes:"",
      selectedToday:false,
      selectedTomorrow:false,
      subTasks:[],
      reviewState:"none",
      // [Phase D1] New fields — empty/null defaults until D6 (templates) and D9 (reminders) populate them.
      reminders:[],
      templateId:null,
      // [Phase D2] New fields — description/parentPlanId surfaced via ManualTaskForm. Inline draft
      // doesn't expose them yet, but defaults are required so the task shape is consistent everywhere.
      description:"",
      parentPlanId:null,
      // [Phase D13] loopedIn — watchers list. Inline path doesn't expose the picker; default empty.
      loopedIn:[],
      // [Phase D14] attachments — file list. Inline path doesn't expose the picker; default empty.
      attachments:[],
      // [Phase D15] voiceNote — single optional voice recording. Inline path doesn't expose
      // the recorder (single-line fast path stays single-line); default null.
      voiceNote:null,
    };
    d({type:"ADD_TASK",task});
    reset();setAdding(false);
  };

  return <SectionShell
    title="Tasks" icon={CheckCircle2} iconColor="#2563eb" count={tasks.length}
    open={open} onToggle={onToggle}
    actions={!adding&&<button onClick={()=>setAdding(true)} className="text-[10px] text-blue-600 hover:text-blue-800 px-2 py-0.5 rounded hover:bg-blue-50 flex items-center gap-1 font-semibold"><Plus size={9}/> Add Task</button>}>
    {adding&&<div className="bg-blue-50 border border-blue-200 rounded-lg p-2 space-y-1.5">
      <input autoFocus placeholder="Task name…" value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})}
        onKeyDown={e=>{if(e.key==="Enter")submit();if(e.key==="Escape"){reset();setAdding(false);}}}
        className="w-full text-xs bg-white border border-gray-200 rounded px-2 py-1.5 outline-none focus:border-blue-400"/>
      <div className="flex gap-1.5 flex-wrap items-center">
        <select value={draft.owner} onChange={e=>setDraft({...draft,owner:e.target.value})} className="text-[10px] bg-white border border-gray-200 rounded px-1.5 py-1 outline-none">
          <option value="">— Owner —</option>
          {(s.teamMembers||[]).filter(m=>m.status==="Active").map(m=><option key={m.id} value={m.id}>{m.id} {m.name}</option>)}
        </select>
        <select value={draft.priority} onChange={e=>setDraft({...draft,priority:+e.target.value})} className="text-[10px] bg-white border border-gray-200 rounded px-1.5 py-1 outline-none">
          {(s.priorities||[]).map(p=><option key={p.level} value={p.level}>{p.label}</option>)}
        </select>
        <div className="flex-1 min-w-[180px]">
          <FunctionComboPicker
            value={draft.functionComboId}
            onChange={(id)=>setDraft({...draft,functionComboId:id})}
            combos={s.functionCombos||[]}
            placeholder="Function (optional)…" compact={true}/>
        </div>
        <button onClick={submit} disabled={!draft.name.trim()} className="text-[10px] text-white bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 px-2 py-1 rounded font-semibold flex items-center gap-1"><Check size={9}/> Save</button>
        <button onClick={()=>{reset();setAdding(false);}} className="text-[10px] text-gray-400 hover:text-red-500 px-2 py-1 rounded"><X size={10}/></button>
      </div>
    </div>}

    {tasks.length===0&&!adding&&<div className="text-[10px] text-gray-400 italic px-2 py-3 text-center">No tasks targeted to {selMonth}. Click <span className="font-semibold text-blue-600">+ Add Task</span> to add one.</div>}

    {tasks.map(t=>{
      const owner=(s.teamMembers||[]).find(m=>m.id===t.owner);
      const isOrphan=!t.parentGoalId;
      return <div key={t.id} className="flex items-center gap-2 px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg hover:border-blue-300 group">
        <button onClick={()=>d({type:"UPDATE_TASK",id:t.id,updates:{status:t.status==="Completed"?"In Progress":"Completed"}})} className="shrink-0">
          {t.status==="Completed"?<CheckCircle2 size={12} className="text-emerald-500"/>:<Circle size={12} className="text-gray-300 hover:text-blue-400"/>}
        </button>
        {priDot(t.priority)}
        <span className={`text-xs flex-1 truncate ${t.status==="Completed"?"line-through text-gray-400":"text-gray-700"}`}>{t.name}</span>
        {!isOrphan&&<span className="text-[8px] text-gray-400 shrink-0" title="Linked to a goal">↳</span>}
        {(()=>{const c=(s.functionCombos||[]).find(x=>x.id===t.functionComboId);return c?<span className="text-[8px] text-blue-600 bg-blue-50 px-1 py-0.5 rounded shrink-0 font-semibold">{c.bfShort}</span>:null;})()}
        <span className="text-[9px] px-1.5 py-0.5 rounded shrink-0" style={{background:(STC[t.status]||"#999")+"18",color:STC[t.status]||"#666"}}>{t.status==="Completed"?"Done":t.status==="In Progress"?"IP":t.status==="Not Started"?"NS":t.status}</span>
        {owner&&<span className="text-[9px] text-gray-500 shrink-0" title={owner.name}>{owner.id}</span>}
        <button onClick={()=>{if(confirm(`Delete task "${t.name}"?`))d({type:"DELETE_TASK",id:t.id});}} className="text-gray-300 hover:text-red-500 opacity-0 group-hover:opacity-100 shrink-0" title="Delete"><Trash2 size={10}/></button>
      </div>;
    })}
  </SectionShell>;
}

// ── Activities section (stub for Phase D) ─────────────────────────────
function ActivitiesSection({open,onToggle,activities,selMonth}){
  return <SectionShell
    title="Activities" icon={RotateCcw} iconColor="#7c3aed" count={activities.length}
    open={open} onToggle={onToggle}>
    {activities.length===0
      ?<div className="text-[10px] text-gray-400 italic px-2 py-3 text-center bg-purple-50/40 border border-dashed border-purple-200 rounded-lg">
        Lightweight recurring items (weekly standup, fortnightly review) — <span className="font-semibold text-purple-600">lands in Phase D</span>.
        <div className="mt-1 text-gray-400 not-italic font-mono text-[9px]">Activities scheduled to {selMonth} will appear here.</div>
      </div>
      :activities.map(a=><div key={a.id} className="text-[11px] text-gray-700 px-2 py-1">{a.title||a.name}</div>)}
  </SectionShell>;
}

// ── Parking Lot section (stub for Phase E) ─────────────────────────────
function ParkingLotSection({open,onToggle,items,selMonth}){
  return <SectionShell
    title="Parking Lot" icon={Lightbulb} iconColor="#d97706" count={items.length}
    open={open} onToggle={onToggle}>
    {items.length===0
      ?<div className="text-[10px] text-gray-400 italic px-2 py-3 text-center bg-amber-50/40 border border-dashed border-amber-200 rounded-lg">
        Quick-capture pool of unscheduled ideas — <span className="font-semibold text-amber-600">lands in Phase E</span>.
        <div className="mt-1 text-gray-400 not-italic font-mono text-[9px]">Parked items tagged to {selMonth} will appear here.</div>
      </div>
      :items.map(p=><div key={p.id} className="text-[11px] text-gray-700 px-2 py-1">{p.text||p.title}</div>)}
  </SectionShell>;
}

/* =====================================================================
   MONTH SHEET — RIGHT COLUMN (Phase C3) — Weekly Schedule
   =====================================================================
   Six stacked rows: Unscheduled + Week 1..5. Each row is a drop target.
   Each task card is draggable (desktop) and has a "Move to..." picker
   (mobile / fallback). All edits dispatch UPDATE_TASK — no new reducer.

   Buckets are derived from monthTasks via task.suggestedWeek:
     • null / 0 / undefined → "Unscheduled" bucket
     • 1..5                  → matching Week N bucket
*/

// Single task card inside a week row. Collapsible inline editor.
function WeekTaskCard({t,state:s,dispatch:d,onDragStart,onDragEnd,priDot}){
  const[exp,setExp]=useState(false);
  const owner=(s.teamMembers||[]).find(m=>m.id===t.owner);
  const combo=(s.functionCombos||[]).find(x=>x.id===t.functionComboId);
  const sc=STC[t.status]||"#94a3b8";
  const wk=t.suggestedWeek||0;

  // Update helper — keeps this component terse.
  const upd=(updates)=>d({type:"UPDATE_TASK",id:t.id,updates});

  return <div
    draggable
    onDragStart={(e)=>{e.dataTransfer.setData("text/taskid",t.id);e.dataTransfer.effectAllowed="move";onDragStart?.(t.id);}}
    onDragEnd={()=>onDragEnd?.()}
    className="bg-white border border-gray-200 rounded-lg hover:border-blue-300 hover:shadow-sm transition-all cursor-grab active:cursor-grabbing">
    {/* Compact row */}
    <div className="flex items-center gap-1.5 px-2 py-1.5">
      {priDot(t.priority)}
      <span className={`text-[11px] flex-1 truncate ${t.status==="Completed"?"line-through text-gray-400":"text-gray-700"}`}>{t.name}</span>
      {combo&&<span className="text-[8px] text-blue-600 bg-blue-50 px-1 py-0.5 rounded shrink-0 font-semibold" title={`${combo.bfId} — ${combo.subName}`}>{combo.bfShort}</span>}
      {owner&&<div className="w-4 h-4 rounded-full flex items-center justify-center text-[7px] font-bold text-white shrink-0" style={{background:RB[owner.role]||"#999"}} title={owner.name}>{owner.id}</div>}
      <span className="text-[9px] text-gray-500 font-mono shrink-0 tabular-nums">{(t.hoursRequired||0)}h</span>
      <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{background:sc}} title={t.status}/>
      <button onClick={(e)=>{e.stopPropagation();setExp(p=>!p);}} className="shrink-0 text-gray-300 hover:text-blue-600" title={exp?"Collapse":"Edit"}>
        {exp?<ChevronUp size={11}/>:<ChevronDown size={11}/>}
      </button>
    </div>
    {/* Expanded editor */}
    {exp&&<div className="px-2 pb-2 pt-1 border-t border-gray-100 bg-gray-50/50 space-y-1.5">
      <div className="grid grid-cols-2 gap-1.5">
        <div>
          <label className="text-[9px] font-bold text-gray-400 uppercase tracking-wider block mb-0.5">Start Date</label>
          <input type="date" value={t.startDate||""} onChange={e=>upd({startDate:e.target.value||null})}
            className="w-full text-[10px] bg-white border border-gray-200 rounded px-1.5 py-1 outline-none focus:border-blue-400"/>
        </div>
        <div>
          <label className="text-[9px] font-bold text-gray-400 uppercase tracking-wider block mb-0.5">Due Date</label>
          <input type="date" value={t.dueDate||""} onChange={e=>upd({dueDate:e.target.value||null})}
            className="w-full text-[10px] bg-white border border-gray-200 rounded px-1.5 py-1 outline-none focus:border-blue-400"/>
        </div>
      </div>
      <div className="flex gap-1.5 flex-wrap items-center">
        <div className="flex items-center gap-1">
          <label className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">Hrs</label>
          <input type="number" min="0" step="0.5" value={t.hoursRequired||0} onChange={e=>upd({hoursRequired:+e.target.value||0})}
            className="w-14 text-[10px] bg-white border border-gray-200 rounded px-1.5 py-1 outline-none focus:border-blue-400 tabular-nums"/>
        </div>
        <div className="flex items-center gap-1 flex-1 min-w-[140px]">
          <label className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">Owner</label>
          <select value={t.owner||""} onChange={e=>upd({owner:e.target.value})}
            className="flex-1 text-[10px] bg-white border border-gray-200 rounded px-1.5 py-1 outline-none focus:border-blue-400">
            <option value="">— None —</option>
            {(s.teamMembers||[]).filter(m=>m.status==="Active").map(m=><option key={m.id} value={m.id}>{m.id} {m.name}</option>)}
          </select>
        </div>
      </div>
      {/* Week picker pills (pick-mode for touch / DnD-less environments) */}
      <div className="flex items-center gap-1 flex-wrap">
        <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wider mr-0.5">Week</span>
        {[0,1,2,3,4,5].map(n=>{
          const active=(wk||0)===n;
          return <button key={n} onClick={()=>upd({suggestedWeek:n||null})}
            className={`text-[9px] px-1.5 py-0.5 rounded font-bold transition-all ${active?"bg-blue-600 text-white":"bg-white border border-gray-200 text-gray-500 hover:border-blue-300 hover:text-blue-600"}`}>
            {n===0?"—":"W"+n}
          </button>;
        })}
      </div>
    </div>}
  </div>;
}

// One row = one bucket. Header + drop-zone + cards.
function WeekRow({label,subLabel,weekNum,tasks,state:s,dispatch:d,priDot,accentColor,
                  isOpen,onToggleOpen,isDragOver,onDragEnter,onDragOver,onDragLeave,onDrop,
                  draggingId,setDraggingId}){
  const totalHours=tasks.reduce((a,t)=>a+(t.hoursRequired||0),0);
  return <div
    onDragEnter={onDragEnter}
    onDragOver={onDragOver}
    onDragLeave={onDragLeave}
    onDrop={onDrop}
    className={`rounded-xl border overflow-hidden transition-all ${isDragOver?"border-blue-500 border-dashed bg-blue-50/40":"border-gray-200 bg-white"}`}>
    {/* Header */}
    <button onClick={onToggleOpen} className="w-full flex items-center gap-2 px-3 py-2 bg-gradient-to-r from-gray-50 to-white hover:from-gray-100 text-left">
      <ChevronRight size={11} className={`text-gray-400 transition-transform ${isOpen?"rotate-90":""}`}/>
      <span className="w-1.5 h-4 rounded-full shrink-0" style={{background:accentColor}}/>
      <span className="text-[11px] font-bold text-gray-700 uppercase tracking-wider">{label}</span>
      {subLabel&&<span className="text-[9px] text-gray-400 font-medium">{subLabel}</span>}
      <span className="text-[10px] text-gray-400 font-semibold ml-auto">({tasks.length})</span>
      {totalHours>0&&<span className="text-[10px] font-mono text-gray-500 tabular-nums">{totalHours}h</span>}
    </button>
    {/* Body */}
    {isOpen&&<div className="p-2 space-y-1.5 min-h-[44px]">
      {tasks.length===0
        ?<div className={`text-[10px] italic px-2 py-2 text-center rounded border border-dashed ${isDragOver?"border-blue-400 text-blue-600 bg-blue-50":"border-gray-200 text-gray-400"}`}>
          {isDragOver?"Drop here to schedule":"Drop a task here or use the Week picker on a card"}
        </div>
        :tasks.map(t=><WeekTaskCard key={t.id} t={t} state={s} dispatch={d}
          priDot={priDot}
          onDragStart={(id)=>setDraggingId?.(id)}
          onDragEnd={()=>setDraggingId?.(null)}/>)}
    </div>}
  </div>;
}

function MonthSheetRightColumn({state:s,dispatch:d,selMonth}){
  const[open,setOpen]=useState({0:true,1:true,2:true,3:true,4:true,5:true});
  const tg=(k)=>setOpen(p=>({...p,[k]:!p[k]}));
  const[draggingId,setDraggingId]=useState(null);
  const[dragOverWeek,setDragOverWeek]=useState(null); // null | 0..5

  // All tasks for this month — same selector as left column.
  const monthTasks=useMemo(()=>(s.tasks||[]).filter(t=>t.targetMonth===selMonth),[s.tasks,selMonth]);

  // Bucket by suggestedWeek. Coerce missing/0 → 0 (Unscheduled).
  const buckets=useMemo(()=>{
    const b={0:[],1:[],2:[],3:[],4:[],5:[]};
    monthTasks.forEach(t=>{const w=t.suggestedWeek;const k=(w&&w>=1&&w<=5)?w:0;b[k].push(t);});
    return b;
  },[monthTasks]);

  // Totals
  const totalScheduled=monthTasks.filter(t=>t.suggestedWeek&&t.suggestedWeek>=1&&t.suggestedWeek<=5).length;
  const totalHours=monthTasks.reduce((a,t)=>a+(t.hoursRequired||0),0);

  // Priority dot helper (mirrors left column)
  const priDot=(level)=>{const p=(s.priorities||[]).find(x=>x.level===level);if(!p)return null;return <span title={p.label} className="inline-block w-2 h-2 rounded-full shrink-0" style={{background:p.color}}/>;};

  // Drop handler — moves task into the target week (0 = unscheduled).
  const handleDrop=(e,weekNum)=>{
    e.preventDefault();
    const id=e.dataTransfer.getData("text/taskid")||draggingId;
    setDragOverWeek(null);
    setDraggingId(null);
    if(!id)return;
    const cur=monthTasks.find(t=>t.id===id);
    if(!cur)return;
    const newWeek=weekNum===0?null:weekNum;
    if((cur.suggestedWeek||0)===(newWeek||0))return; // no-op
    d({type:"UPDATE_TASK",id,updates:{suggestedWeek:newWeek}});
  };

  // Row config — accent colors per bucket
  const rows=[
    {n:0,label:"Unscheduled",subLabel:"no week assigned",accent:"#94a3b8"},
    {n:1,label:"Week 1",subLabel:null,accent:"#2563eb"},
    {n:2,label:"Week 2",subLabel:null,accent:"#0891b2"},
    {n:3,label:"Week 3",subLabel:null,accent:"#7c3aed"},
    {n:4,label:"Week 4",subLabel:null,accent:"#db2777"},
    {n:5,label:"Week 5",subLabel:null,accent:"#d97706"},
  ];

  return <div className="space-y-3">
    {/* Right column header — sits above the rows */}
    <div className="bg-white rounded-xl border border-gray-200 px-3 py-2.5">
      <div className="flex items-center gap-2 flex-wrap">
        <Calendar size={12} className="text-blue-600"/>
        <span className="text-[11px] font-bold text-gray-700 uppercase tracking-wider">Weekly Schedule</span>
        <span className="text-[10px] text-gray-400 ml-auto">{totalScheduled} of {monthTasks.length} scheduled · <span className="font-mono tabular-nums text-gray-600 font-semibold">{totalHours}h</span> total</span>
      </div>
      <div className="text-[9px] text-gray-400 mt-1 leading-relaxed">Drag a card into a week, or expand a card and use the <span className="font-semibold text-blue-600">W1–W5</span> picker. Dates and hours edit inline.</div>
    </div>

    {/* Six rows */}
    {rows.map(r=><WeekRow key={r.n}
      label={r.label} subLabel={r.subLabel} weekNum={r.n}
      tasks={buckets[r.n]} state={s} dispatch={d} priDot={priDot}
      accentColor={r.accent}
      isOpen={!!open[r.n]} onToggleOpen={()=>tg(r.n)}
      isDragOver={dragOverWeek===r.n}
      onDragEnter={(e)=>{e.preventDefault();setDragOverWeek(r.n);}}
      onDragOver={(e)=>{e.preventDefault();e.dataTransfer.dropEffect="move";}}
      onDragLeave={(e)=>{
        // Only clear if leaving the row entirely (not just hovering a child).
        if(!e.currentTarget.contains(e.relatedTarget))setDragOverWeek(c=>c===r.n?null:c);
      }}
      onDrop={(e)=>handleDrop(e,r.n)}
      draggingId={draggingId} setDraggingId={setDraggingId}/>)}

    {/* Empty-month nudge */}
    {monthTasks.length===0&&<div className="text-[10px] text-gray-400 italic px-2 py-3 text-center bg-white rounded-xl border border-dashed border-gray-200">
      No tasks targeted to {selMonth} yet. Add tasks in the left column, then drag them into a week.
    </div>}
  </div>;
}

function AnnualPlannerTab({state:s,dispatch:d,currentUser:cu}){
  // selMonth: null = year overview, else a month name → drills into Month Sheet.
  const[selMonth,setSelMonth]=useState(null);

  // ── Compute per-month rollups once for the whole year ────────────────
  const monthRollups=useMemo(()=>{
    // Flatten goals across BF → SF.
    const allGoals=[];
    (s.businessFunctions||[]).forEach(bf=>{
      (bf.subFunctions||[]).forEach(sf=>{
        (sf.goals||[]).forEach(g=>{allGoals.push({...g,bfId:bf.id,sfId:sf.id});});
      });
    });
    return (s.monthsList||[]).map((m,i)=>{
      const goals=allGoals.filter(g=>g.targetMonth===m);
      const tasks=(s.tasks||[]).filter(t=>t.targetMonth===m);
      const activities=(s.activities||[]).filter(x=>x.month===m);
      const parked=(s.parkingLot||[]).filter(x=>x.month===m);
      // Owner load preview: count tasks per owner for the heatmap-style chip strip.
      const ownerCounts={};
      tasks.forEach(t=>{if(t.owner)ownerCounts[t.owner]=(ownerCounts[t.owner]||0)+1;});
      return{
        month:m,fyIndex:i+1,
        quarter:"Q"+(Math.floor(i/3)+1),
        counts:{goals:goals.length,tasks:tasks.length,activities:activities.length,parked:parked.length},
        ownerCounts,
      };
    });
  },[s.monthsList,s.businessFunctions,s.tasks,s.activities,s.parkingLot]);

  // ──────────────────────────────────────────────────────────────────────
  // MONTH SHEET (stub) — opens when a tile is clicked.
  // C2 fills the left column (goals/tasks/activities/parked sections).
  // C3 fills the right column (Week 1-5 schedule).
  // ──────────────────────────────────────────────────────────────────────
  if(selMonth){
    const r=monthRollups.find(x=>x.month===selMonth);
    return <div className="h-full flex flex-col overflow-hidden bg-gray-50">
      {/* Sticky header */}
      <div className="px-4 sm:px-6 py-3 border-b border-gray-200 bg-white shrink-0">
        <button onClick={()=>setSelMonth(null)} className="text-[11px] text-gray-500 hover:text-blue-600 flex items-center gap-1 mb-2 px-2 py-1 -ml-2 rounded hover:bg-blue-50 font-semibold">
          <ArrowLeft size={12}/> Back to Year View
        </button>
        <div className="flex items-baseline gap-3 flex-wrap">
          <h2 className="text-lg sm:text-xl font-bold text-slate-900">{selMonth}</h2>
          <span className="font-mono text-[10px] px-1.5 py-0.5 bg-gray-100 text-gray-600 rounded">M{r?.fyIndex}</span>
          <span className="font-mono text-[10px] px-1.5 py-0.5 bg-blue-50 text-blue-700 rounded font-bold">{r?.quarter}</span>
          <span className="text-[11px] text-gray-500">{r?.counts.goals} goals · {r?.counts.tasks} tasks · {r?.counts.activities} activities · {r?.counts.parked} parked</span>
        </div>
      </div>
      {/* Body — left column live (C2), right column live (C3) */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-5 gap-4">
          <div className="lg:col-span-3 space-y-3">
            <MonthSheetLeftColumn state={s} dispatch={d} selMonth={selMonth} currentUser={cu}/>
          </div>
          <div className="lg:col-span-2">
            <MonthSheetRightColumn state={s} dispatch={d} selMonth={selMonth}/>
          </div>
        </div>
      </div>
    </div>;
  }

  // ──────────────────────────────────────────────────────────────────────
  // YEAR OVERVIEW — 12 month tiles
  // ──────────────────────────────────────────────────────────────────────
  const tileCount=(label,n,color,Icon)=><div className="flex items-center gap-1 text-[10px]" title={label}>
    <Icon size={9} style={{color}}/>
    <span className="font-bold" style={{color:n>0?color:"#cbd5e1"}}>{n}</span>
    <span className="text-gray-400 hidden sm:inline">{label}</span>
  </div>;

  // Color palette per quarter — subtle, just enough to group visually.
  const qColor=(q)=>({Q1:"#2563eb",Q2:"#0891b2",Q3:"#7c3aed",Q4:"#db2777"}[q]||"#64748b");

  return <div className="h-full flex flex-col overflow-hidden bg-gray-50">
    {/* Header strip */}
    <div className="px-4 sm:px-6 py-3 border-b border-gray-200 bg-white shrink-0">
      <div className="flex items-baseline gap-3 flex-wrap">
        <h2 className="text-base sm:text-lg font-bold text-slate-900">Annual Planner</h2>
        <span className="text-[11px] text-gray-500">FY starts <span className="font-semibold text-gray-700">{s.startMonth}</span> · {s.monthsList?.length||0} months · click any month to drill in</span>
      </div>
      {/* Year-level summary */}
      <div className="flex items-center gap-4 mt-1.5 text-[10px] flex-wrap">
        <span className="text-gray-400 font-semibold uppercase tracking-wider">Year totals:</span>
        <span><span className="font-bold text-emerald-600">{monthRollups.reduce((a,r)=>a+r.counts.goals,0)}</span> <span className="text-gray-500">goals</span></span>
        <span><span className="font-bold text-blue-600">{monthRollups.reduce((a,r)=>a+r.counts.tasks,0)}</span> <span className="text-gray-500">tasks</span></span>
        <span><span className="font-bold text-purple-600">{monthRollups.reduce((a,r)=>a+r.counts.activities,0)}</span> <span className="text-gray-500">activities</span></span>
        <span><span className="font-bold text-amber-600">{monthRollups.reduce((a,r)=>a+r.counts.parked,0)}</span> <span className="text-gray-500">parked</span></span>
      </div>
    </div>

    {/* 12-month grid */}
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 max-w-7xl mx-auto">
        {monthRollups.map((r,idx)=>{
          const total=r.counts.goals+r.counts.tasks+r.counts.activities+r.counts.parked;
          const isEmpty=total===0;
          const accentColor=qColor(r.quarter);
          // Group tiles per quarter — subtle border-left tint.
          return <button key={r.month} onClick={()=>setSelMonth(r.month)}
            className="group bg-white rounded-xl border border-gray-200 hover:border-blue-300 hover:shadow-md transition-all overflow-hidden text-left flex flex-col"
            style={{borderLeftWidth:"4px",borderLeftColor:accentColor}}>
            {/* Tile header — month + Q + FY index */}
            <div className="flex items-baseline justify-between gap-2 px-3 pt-2.5 pb-1">
              <div className="flex items-baseline gap-1.5">
                <span className="text-[14px] font-bold text-slate-900 group-hover:text-blue-700">{r.month}</span>
                <span className="font-mono text-[8px] text-gray-400">M{r.fyIndex}</span>
              </div>
              <span className="text-[8px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded" style={{background:accentColor+"15",color:accentColor}}>{r.quarter}</span>
            </div>
            {/* Counts row */}
            <div className="px-3 py-2 flex items-center gap-3 flex-wrap">
              {tileCount("goals",r.counts.goals,"#16a34a",Target)}
              {tileCount("tasks",r.counts.tasks,"#2563eb",CheckCircle2)}
              {tileCount("activities",r.counts.activities,"#7c3aed",RotateCcw)}
              {tileCount("parked",r.counts.parked,"#d97706",Lightbulb)}
            </div>
            {/* Owner load preview — small dots, max 6 */}
            {Object.keys(r.ownerCounts).length>0&&<div className="px-3 pb-2.5 flex items-center gap-1 flex-wrap">
              {Object.entries(r.ownerCounts).slice(0,6).map(([oid,n])=>{
                const m=(s.teamMembers||[]).find(x=>x.id===oid);
                return <span key={oid} className="inline-flex items-center gap-0.5 text-[8px] font-bold px-1 py-0.5 rounded" style={{background:(RB[m?.role]||"#94a3b8")+"22",color:RB[m?.role]||"#475569"}} title={(m?.name||oid)+" · "+n+" task"+(n===1?"":"s")}>
                  {oid}<span className="opacity-60">·{n}</span>
                </span>;
              })}
              {Object.keys(r.ownerCounts).length>6&&<span className="text-[8px] text-gray-400 font-semibold">+{Object.keys(r.ownerCounts).length-6}</span>}
            </div>}
            {/* Empty state */}
            {isEmpty&&<div className="px-3 pb-2.5 text-[9px] text-gray-300 italic">No items yet · click to plan</div>}
          </button>;
        })}
      </div>
      {/* Quarter legend */}
      <div className="max-w-7xl mx-auto mt-4 flex items-center gap-3 text-[10px] text-gray-400 flex-wrap">
        <span className="font-bold uppercase tracking-wider">Quarters:</span>
        {["Q1","Q2","Q3","Q4"].map(q=>{
          const months=monthRollups.filter(r=>r.quarter===q).map(r=>r.month.slice(0,3)).join(", ");
          return <span key={q} className="flex items-center gap-1"><span className="w-2 h-2 rounded-full" style={{background:qColor(q)}}/><span className="font-semibold" style={{color:qColor(q)}}>{q}</span><span>{months}</span></span>;
        })}
      </div>
    </div>
  </div>;
}

/* ===== MONTHLY EXECUTION (Phase 5) ===== */
// [RETIRED IN C4 — v2026.04.30.5] MonthlyExecTab — was the "Monthly Execution" tab. Superseded by Annual Planner. Function body deleted; restore from v2026.04.30.4 if ever needed.

function WeekBlock({label,tasks,state:s,dispatch:d,collapsed,toggle,warn,week,selMonth}){
  const done=tasks.filter(t=>t.status==="Completed").length;const pct=tasks.length?((done/tasks.length)*100).toFixed(0):0;
  return <div className="mb-1">
    <button onClick={toggle} className={`flex items-center gap-2 w-full text-left px-2 py-1.5 rounded-md ${warn?"bg-amber-50":"bg-gray-50"} hover:bg-gray-100`}>
      {collapsed?<ChevronRight size={12} className="text-gray-400"/>:<ChevronDown size={12} className="text-gray-400"/>}
      {warn&&<AlertTriangle size={11} className="text-amber-500"/>}
      <span className="text-xs font-bold text-gray-700">{label}</span>
      <span className="text-[10px] text-gray-400 ml-auto">{done}/{tasks.length} tasks</span>
      <div className="w-12 h-1.5 bg-gray-200 rounded-full overflow-hidden"><div className="h-full rounded-full" style={{width:`${pct}%`,background:"#16a34a"}}/></div>
      <span className="text-[10px] font-bold" style={{color:+pct>50?"#16a34a":+pct>0?"#2563eb":"#94a3b8"}}>{pct}%</span>
    </button>
    {!collapsed&&<div className="mt-0.5">
      {tasks.length===0?<div className="text-xs text-gray-300 px-4 py-2 italic">No tasks</div>
      :<table className="w-full text-xs"><thead><tr className="border-b border-gray-100">{["Task","Function","Pri","Owner","Status","Hrs","Wk"].map((h,i)=><th key={i} className="text-left py-1 px-1.5 text-gray-400 font-medium">{h}</th>)}</tr></thead>
        <tbody>{tasks.map((t,i)=>{const mem=s.teamMembers.find(m=>m.id===t.owner);return <tr key={t.id} className={`border-b border-gray-50 ${i%2?"bg-gray-50/30":""} hover:bg-blue-50/30`}>
          <td className="py-1 px-1.5 max-w-[200px]"><div className="flex items-center gap-1">{t.status==="Completed"?<CheckCircle2 size={10} className="text-emerald-500 shrink-0"/>:<Circle size={10} className="text-gray-300 shrink-0"/>}<span className={`truncate ${t.status==="Completed"?"line-through text-gray-400":"text-gray-700"}`}>{t.name}</span></div></td>
          <td className="py-1 px-1.5"><Bdg bg="#f1f5f9" fg="#64748b" sm>{s.businessFunctions.find(b=>b.id===t.businessFunction)?.name?.slice(0,10)}</Bdg></td>
          <td className="py-1 px-1.5"><PD level={t.priority} p={s.priorities}/></td>
          <td className="py-1 px-1.5">{mem&&<div className="w-5 h-5 rounded-full flex items-center justify-center text-[8px] font-bold" style={{background:RB[mem.role],color:RT[mem.role]}}>{t.owner}</div>}</td>
          <td className="py-1 px-1.5"><select value={t.status} onChange={e=>d({type:"UPDATE_TASK",id:t.id,updates:{status:e.target.value}})} className="text-[10px] bg-transparent border border-gray-200 rounded px-1 py-0.5 outline-none">{s.statuses.map(st=><option key={st}>{st}</option>)}</select></td>
          <td className="py-1 px-1.5 text-gray-500">{t.hoursRequired}h</td>
          <td className="py-1 px-1.5"><select value={t.suggestedWeek||""} onChange={e=>d({type:"UPDATE_TASK",id:t.id,updates:{suggestedWeek:+e.target.value}})} className="text-[10px] bg-transparent border border-gray-200 rounded px-1 py-0.5 outline-none w-10">{[1,2,3,4,5].map(w=><option key={w} value={w}>{w}</option>)}</select></td>
        </tr>})}</tbody></table>}
    </div>}
  </div>;
}

/* ===== BUSINESS YEAR GOALS (reads skeleton from Org Structure) ===== */
// [RETIRED IN C4 — v2026.04.30.5] BizFuncTab — was the "ASGx Year Goals" tab. Superseded by Annual Planner. Function body deleted; restore from v2026.04.30.4 if ever needed.

/* ===== DASHBOARD ===== */
function DashboardTab({state:s}){
  const[fU,setFU]=useState(null);const[fB,setFB]=useState(null);
  const tasks=useMemo(()=>{let t=s.tasks;if(fU)t=t.filter(x=>x.owner===fU);if(fB)t=t.filter(x=>x.businessFunction===fB);return t},[s.tasks,fU,fB]);
  const total=tasks.length;const comp=tasks.filter(t=>t.status==="Completed").length;const ip=tasks.filter(t=>t.status==="In Progress").length;const del=tasks.filter(t=>t.status==="Delayed").length;const pr=tasks.filter(t=>t.status==="Pending for Review").length;const pct=total?((comp/total)*100).toFixed(1):0;
  const userData=useMemo(()=>s.teamMembers.filter(m=>m.status==="Active").map(m=>{let ts=s.tasks.filter(t=>t.owner===m.id);if(fB)ts=ts.filter(t=>t.businessFunction===fB);const tot=ts.length;return{id:m.id,name:m.name,role:m.role,total:tot,ns:ts.filter(t=>t.status==="Not Started").length,ip:ts.filter(t=>t.status==="In Progress").length,done:ts.filter(t=>t.status==="Completed").length,delayed:ts.filter(t=>t.status==="Delayed").length,pct:tot?(ts.filter(t=>t.status==="Completed").length/tot*100):0}}).sort((a,b)=>b.total-a.total),[s.tasks,s.teamMembers,fB]);
  const bfData=useMemo(()=>s.businessFunctions.map(bf=>{let ts=s.tasks.filter(t=>t.businessFunction===bf.id);if(fU)ts=ts.filter(t=>t.owner===fU);return{name:bf.name.length>16?bf.name.slice(0,16)+"…":bf.name,id:bf.id,total:ts.length,done:ts.filter(t=>t.status==="Completed").length}}).filter(x=>x.total>0),[s.tasks,s.businessFunctions,fU]);
  const priData=useMemo(()=>s.priorities.map(p=>({name:p.label,value:tasks.filter(t=>t.priority===p.level).length,color:p.color})).filter(x=>x.value>0),[tasks,s.priorities]);
  const monthData=useMemo(()=>s.monthsList.map(m=>{let ts=s.tasks.filter(t=>t.targetMonth===m);if(fU)ts=ts.filter(t=>t.owner===fU);if(fB)ts=ts.filter(t=>t.businessFunction===fB);return{name:m.slice(0,3),planned:ts.length,done:ts.filter(t=>t.status==="Completed").length}}),[s.tasks,s.monthsList,fU,fB]);
  // Current focus: highest priority incomplete task
  const focusTask=useMemo(()=>{const incomplete=tasks.filter(t=>t.status!=="Completed"&&t.status!=="Cancelled");incomplete.sort((a,b)=>a.priority-b.priority||(s.monthsList.indexOf(a.targetMonth)-s.monthsList.indexOf(b.targetMonth)));return incomplete[0]||null},[tasks,s.monthsList]);
  const pctC=v=>v>50?"#dcfce7":v>25?"#fef9c3":"#fee2e2";const pctT=v=>v>50?"#16a34a":v>25?"#a16207":"#dc2626";
  return <div className="h-full overflow-y-auto p-4 space-y-3">
    {(fU||fB)&&<div className="flex items-center gap-2 px-3 py-1.5 bg-blue-50 rounded-lg text-xs text-blue-700"><span>Filtered:</span>{fU&&<Bdg bg="#2563eb" fg="#fff">{fU}</Bdg>}{fB&&<Bdg bg="#7c3aed" fg="#fff">{s.businessFunctions.find(b=>b.id===fB)?.name}</Bdg>}<button onClick={()=>{setFU(null);setFB(null)}} className="ml-auto text-red-500"><RotateCcw size={10}/></button></div>}
    {/* Current Focus Banner */}
    {focusTask&&<div className="bg-amber-50 rounded-xl p-3 border border-amber-200 flex items-center gap-3">
      <div className="w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center shrink-0"><Target size={14} className="text-amber-600"/></div>
      <div className="flex-1 min-w-0"><div className="text-[9px] text-amber-600 uppercase font-bold tracking-wider">Current Focus</div><div className="text-xs font-semibold text-gray-800 truncate">{focusTask.name}</div><div className="text-[10px] text-gray-500">{focusTask.targetMonth} · W{focusTask.suggestedWeek} · {s.teamMembers.find(m=>m.id===focusTask.owner)?.name||focusTask.owner}</div></div>
      <PD level={focusTask.priority} p={s.priorities}/><Bdg bg={(STC[focusTask.status]||"#999")+"18"} fg={STC[focusTask.status]||"#999"}>{focusTask.status}</Bdg>
    </div>}
    <div className="grid grid-cols-5 gap-2">{[["Total",total,"#1e293b","#f8fafc"],["Done",pct+"%","#16a34a","#f0fdf4"],["In Progress",ip,"#2563eb","#eff6ff"],["Delayed",del,"#dc2626","#fef2f2"],["Review",pr,"#7c3aed","#faf5ff"]].map(([l,v,c,bg],i)=><div key={i} className="rounded-xl p-2.5 text-center" style={{background:bg}}><div className="text-xl font-bold" style={{color:c}}>{v}</div><div className="text-[9px] text-gray-500">{l}</div></div>)}</div>
    <div className="grid grid-cols-3 gap-2">
      <div className="col-span-2 bg-white rounded-xl p-2.5 border border-gray-100"><div className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">By Function</div><ResponsiveContainer width="100%" height={160}><BarChart data={bfData} layout="vertical" margin={{left:0,right:8}}><XAxis type="number" tick={{fontSize:9}} axisLine={false} tickLine={false}/><YAxis dataKey="name" type="category" width={110} tick={{fontSize:8}} axisLine={false} tickLine={false}/><Tooltip contentStyle={{fontSize:10}}/><Bar dataKey="done" fill="#16a34a" name="Done" cursor="pointer" onClick={(_,i)=>setFB(bfData[i]?.id)}/><Bar dataKey="total" fill="#e2e8f0" name="Total" cursor="pointer" onClick={(_,i)=>setFB(bfData[i]?.id)}/></BarChart></ResponsiveContainer></div>
      <div className="bg-white rounded-xl p-2.5 border border-gray-100"><div className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">By Priority</div><ResponsiveContainer width="100%" height={130}><PieChart><Pie data={priData} cx="50%" cy="50%" innerRadius={25} outerRadius={45} dataKey="value" paddingAngle={3}>{priData.map((e,i)=><Cell key={i} fill={e.color}/>)}</Pie><Tooltip contentStyle={{fontSize:10}}/></PieChart></ResponsiveContainer><div className="flex flex-wrap justify-center gap-1.5 mt-1">{priData.map((p,i)=><div key={i} className="flex items-center gap-1"><div className="w-2 h-2 rounded-full" style={{background:p.color}}/><span className="text-[9px] text-gray-500">{p.name}({p.value})</span></div>)}</div></div>
    </div>
    <div className="bg-white rounded-xl border border-gray-100 overflow-hidden"><div className="px-3 py-1.5 border-b border-gray-100 flex items-center justify-between"><span className="text-[10px] font-bold text-gray-600 uppercase tracking-wider">User Wise Analysis</span><span className="text-[9px] text-gray-400">Click row to filter</span></div>
      <table className="w-full text-xs"><thead><tr style={{background:"#1e293b"}}><th className="text-left py-1.5 px-3 text-white font-semibold">User</th><th className="text-center py-1.5 px-2 text-white font-semibold">Total</th><th className="text-center py-1.5 px-2 font-semibold" style={{background:"#fca5a5",color:"#991b1b"}}>Not Started</th><th className="text-center py-1.5 px-2 font-semibold" style={{background:"#fde68a",color:"#92400e"}}>In Progress</th><th className="text-center py-1.5 px-2 font-semibold" style={{background:"#86efac",color:"#166534"}}>Completed</th><th className="text-center py-1.5 px-2 font-semibold" style={{background:"#fecaca",color:"#7f1d1d"}}>Delayed</th><th className="text-center py-1.5 px-2 font-semibold" style={{background:"#fecaca",color:"#991b1b"}}>%</th></tr></thead>
      <tbody>{userData.map((u,i)=><tr key={u.id} className={`border-b border-gray-50 cursor-pointer hover:bg-blue-50/40 ${fU===u.id?"bg-blue-50":i%2?"bg-gray-50/30":""}`} onClick={()=>setFU(fU===u.id?null:u.id)}><td className="py-1 px-3"><span className="font-bold">{u.id}</span> <span className="text-gray-500 font-normal">— {u.name}</span> <span className="text-[9px] text-gray-400 ml-1">({u.role})</span></td><td className="text-center py-1 px-2 font-semibold">{u.total}</td><td className="text-center py-1 px-2">{u.ns}</td><td className="text-center py-1 px-2">{u.ip}</td><td className="text-center py-1 px-2">{u.done}</td><td className="text-center py-1 px-2 font-semibold" style={{color:u.delayed>0?"#dc2626":"#9ca3af"}}>{u.delayed}</td><td className="text-center py-1 px-2 font-bold" style={{background:pctC(u.pct),color:pctT(u.pct)}}>{u.pct.toFixed(2)}%</td></tr>)}
      <tr className="bg-gray-100 font-bold border-t border-gray-200"><td className="py-1 px-3">All</td><td className="text-center py-1 px-2">{userData.reduce((a,u)=>a+u.total,0)}</td><td className="text-center py-1 px-2">{userData.reduce((a,u)=>a+u.ns,0)}</td><td className="text-center py-1 px-2">{userData.reduce((a,u)=>a+u.ip,0)}</td><td className="text-center py-1 px-2">{userData.reduce((a,u)=>a+u.done,0)}</td><td className="text-center py-1 px-2" style={{color:userData.reduce((a,u)=>a+u.delayed,0)>0?"#dc2626":"#9ca3af"}}>{userData.reduce((a,u)=>a+u.delayed,0)}</td><td className="text-center py-1 px-2" style={{background:pctC(+pct),color:pctT(+pct)}}>{pct}%</td></tr>
      </tbody></table>
    </div>
    <div className="bg-white rounded-xl p-2.5 border border-gray-100"><div className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">Monthly Trend — Planned vs Completed</div><ResponsiveContainer width="100%" height={100}><BarChart data={monthData}><XAxis dataKey="name" tick={{fontSize:8}} axisLine={false} tickLine={false}/><YAxis hide/><Tooltip contentStyle={{fontSize:10}}/><Bar dataKey="planned" fill="#e2e8f0" name="Planned" radius={[3,3,0,0]}/><Bar dataKey="done" fill="#16a34a" name="Completed" radius={[3,3,0,0]}/></BarChart></ResponsiveContainer><div className="flex items-center justify-center gap-4 mt-1"><div className="flex items-center gap-1"><div className="w-2.5 h-2.5 rounded bg-gray-200"/><span className="text-[9px] text-gray-500">Planned</span></div><div className="flex items-center gap-1"><div className="w-2.5 h-2.5 rounded bg-emerald-500"/><span className="text-[9px] text-gray-500">Completed</span></div></div></div>
    {/* Program Build Progress */}
    <div className="bg-white rounded-xl p-2.5 border border-gray-100">
      <div className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-2"><Layers size={10} className="inline mr-1"/>Program Build Progress</div>
      <div className="space-y-2.5">{s.products.flatMap(ph=>ph.products).map(pr=>{
        const linkedGoals=s.businessFunctions.flatMap(bf=>bf.subFunctions.flatMap(sf=>sf.goals)).filter(g=>g.linkedProduct===pr.id);
        const linkedTasks=linkedGoals.flatMap(g=>s.tasks.filter(t=>t.parentGoalId===g.id));
        const done=linkedTasks.filter(t=>t.status==="Completed").length;
        const pv=linkedTasks.length?(done/linkedTasks.length*100):0;
        const focusT=linkedTasks.filter(t=>t.status!=="Completed"&&t.status!=="Cancelled").sort((a,b)=>a.priority-b.priority)[0];
        return <div key={pr.id}>
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-gray-700 w-32 truncate font-medium">{pr.name}</span>
            <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden"><div className="h-full rounded-full transition-all" style={{width:`${pv}%`,background:pv>50?"#16a34a":pv>0?"#2563eb":"#e2e8f0"}}/></div>
            <span className="text-[9px] w-8 text-right font-bold" style={{color:pv>50?"#16a34a":pv>0?"#2563eb":"#94a3b8"}}>{pv.toFixed(0)}%</span>
            <span className="text-[9px] text-gray-400">{done}/{linkedTasks.length}</span>
          </div>
          {focusT&&<div className="flex items-center gap-1.5 ml-2 mt-0.5 pl-2 border-l-2 border-amber-300"><Target size={8} className="text-amber-500 shrink-0"/><span className="text-[9px] text-gray-500 truncate">Focus: {focusT.name}</span><PD level={focusT.priority} p={s.priorities}/></div>}
        </div>})}</div>
    </div>
  </div>;
}

/* ===== MY TASKS — merged Self + Delegated with filter pills, source column, + Add Task ===== */
/* ===== [Phase D5] TEMPLATE FORM =====
   Focused modal for creating or editing a task template. Used from D4's
   TaskTemplatesTab via Add New (create mode) and Edit (edit mode) buttons.

   Pre-fills from `editing` prop when given. Returns saved object via onSave —
   caller dispatches ADD_TEMPLATE or UPDATE_TEMPLATE.

   Sections: Core · Function+Priority · Recurrence · Checklist · Notes.
   Owner/dates/hours/manager etc. live on tasks, not templates — picked at
   instantiation time in D6. */
function TemplateForm({open, onClose, onSave, editing, prefillFromAI=null, functionCombos, priorities, currentUser}){
  const isEdit=!!editing;
  // [Phase D8] AI-prefill mode = not editing, but a prefill source is provided.
  // Treated as a brand-new template (header / button text), but the same fields prefill.
  const isAIPrefill=!isEdit&&!!prefillFromAI;

  const[name,setName]=useState("");
  const[description,setDescription]=useState("");
  const[functionComboId,setFunctionComboId]=useState(null);
  const[priority,setPriority]=useState(1);
  const[freq,setFreq]=useState("once");
  const[customWeekdays,setCustomWeekdays]=useState([]);
  const[endDate,setEndDate]=useState("");
  const[checklist,setChecklist]=useState([]);
  const[checklistDraft,setChecklistDraft]=useState("");
  const[notes,setNotes]=useState("");
  // [Phase D9] Reminders state — array of {offsetMinutes, channel}.
  const[reminders,setReminders]=useState([]);

  // Reset / prefill on open
  useEffect(()=>{
    if(!open)return;
    if(editing){
      setName(editing.name||"");
      setDescription(editing.description||"");
      setFunctionComboId(editing.functionComboId||null);
      setPriority(editing.priority??1);
      const r=editing.recurrence;
      setFreq(r?.freq||"once");
      setCustomWeekdays(Array.isArray(r?.weekdays)?r.weekdays:[]);
      setEndDate(r?.endDate||"");
      setChecklist(Array.isArray(editing.subTasks)?editing.subTasks.map(s=>({...s})):[]);
      setNotes(editing.notes||"");
      // [Phase D9] Prefill reminders from editing template.
      setReminders(Array.isArray(editing.reminders)?editing.reminders.map(r=>({...r})):[]);
    }else if(prefillFromAI){
      // [Phase D8] AI prefill — same fields as edit, but treated as a new template
      // (no id, no createdAt — those are stamped on save). Fresh checklist ids generated.
      setName(prefillFromAI.name||"");
      setDescription(prefillFromAI.description||"");
      setFunctionComboId(prefillFromAI.functionComboId||null);
      setPriority(prefillFromAI.priority??1);
      const r=prefillFromAI.recurrence;
      setFreq(r?.freq||"once");
      setCustomWeekdays(Array.isArray(r?.weekdays)?r.weekdays:[]);
      setEndDate(r?.endDate||"");
      setChecklist(Array.isArray(prefillFromAI.subTasks)
        ?prefillFromAI.subTasks.map((s,i)=>({id:"sub-tpl-"+Date.now()+"-"+i,name:s.name||"",status:"Not Started"}))
        :[]);
      setNotes(prefillFromAI.notes||"");
      // [Phase D9] Prefill reminders from AI form-state-snapshot.
      setReminders(Array.isArray(prefillFromAI.reminders)?prefillFromAI.reminders.map(r=>({...r})):[]);
    }else{
      setName("");setDescription("");
      setFunctionComboId(null);
      setPriority(1);
      setFreq("once");setCustomWeekdays([]);setEndDate("");
      setChecklist([]);setChecklistDraft("");
      setNotes("");
      setReminders([]);
    }
  },[open,editing,prefillFromAI]);

  if(!open)return null;

  const canSave=name.trim().length>0 && !!functionComboId;

  const buildRecurrence=()=>{
    if(freq==="once")return null;
    return{
      freq,
      ...(freq==="custom"?{weekdays:customWeekdays}:{}),
      ...(endDate?{endDate}:{}),
      stopped:false,
    };
  };

  const addChecklistItem=()=>{
    const t=checklistDraft.trim();
    if(!t)return;
    setChecklist(p=>[...p,{id:"sub-"+Date.now()+"-"+p.length,name:t,status:"Not Started"}]);
    setChecklistDraft("");
  };
  const removeChecklistItem=id=>setChecklist(p=>p.filter(x=>x.id!==id));
  const moveChecklistItem=(id,dir)=>setChecklist(p=>{
    const i=p.findIndex(x=>x.id===id);if(i<0)return p;
    const j=i+dir;if(j<0||j>=p.length)return p;
    const arr=[...p];[arr[i],arr[j]]=[arr[j],arr[i]];return arr;
  });

  const save=()=>{
    if(!canSave)return;
    const combo=(functionCombos||[]).find(c=>c.id===functionComboId);
    const now=new Date().toISOString();
    const tpl={
      id: editing?.id || "TPL-"+Date.now(),
      name: name.trim(),
      description: description.trim(),
      businessFunction: combo?.bfId || null,
      subFunction: null,  // see D5 changelog: combo.subName ≠ SF ids; not storing
      functionComboId: functionComboId || null,
      recurrence: buildRecurrence(),
      priority,
      subTasks: checklist,
      notes: notes.trim(),
      // [Phase D9] Reminders are inherited by tasks instantiated from this template (D6 path).
      reminders: reminders.slice(),
      createdBy: editing?.createdBy || currentUser,
      createdAt: editing?.createdAt || now,
      updatedAt: now,
    };
    onSave(tpl, isEdit);
  };

  const SectionHeader=({n,title,icon:Icon,color})=>(
    <div className="flex items-center gap-2 mb-2">
      <div className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold" style={{background:color+"22",color}}>{n}</div>
      <Icon size={12} style={{color}}/>
      <div className="text-[10px] font-bold uppercase tracking-widest" style={{color}}>{title}</div>
      <div className="flex-1 h-px" style={{background:color+"22"}}/>
    </div>
  );

  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-3 sm:p-6" onClick={onClose}>
    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden" onClick={e=>e.stopPropagation()}>
      <div className="px-5 py-3 bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white flex items-center justify-between shrink-0">
        <div className="min-w-0">
          <div className="text-[9px] font-bold uppercase tracking-widest opacity-80">{isEdit?"Edit":"New"} · Template{isAIPrefill?" · From AI Draft":""}</div>
          <div className="text-sm font-bold">{isEdit?`Edit "${editing.name||"template"}"`:isAIPrefill?"Review & save as a template":"Create a reusable task template"}</div>
          {/* [Phase D8] AI-prefill badge — visible only when prefillFromAI is set and not editing */}
          {isAIPrefill&&<div className="mt-1 inline-flex items-center gap-1 text-[9px] font-semibold bg-cyan-400/30 px-2 py-0.5 rounded-full">
            <Zap size={9}/> AI-drafted — review & save
          </div>}
        </div>
        <button onClick={onClose} className="text-white/80 hover:text-white shrink-0 ml-2" aria-label="Close"><X size={18}/></button>
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5 bg-slate-50">

        {/* 1. Core */}
        <div className="bg-white rounded-xl border border-slate-200 p-3">
          <SectionHeader n="1" title="Core" icon={FileText} color="#7c3aed"/>
          <input autoFocus value={name} onChange={e=>setName(e.target.value)}
            placeholder="Template title (required)"
            className="w-full text-sm font-semibold bg-white border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-purple-400 mb-2"/>
          <textarea value={description} onChange={e=>setDescription(e.target.value)}
            placeholder="Description — when should someone use this template? (optional)"
            rows={3}
            className="w-full text-xs bg-white border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-purple-400 resize-y"/>
        </div>

        {/* 2. Function + Priority */}
        <div className="bg-white rounded-xl border border-slate-200 p-3">
          <SectionHeader n="2" title="Function & Priority" icon={GitBranch} color="#16a34a"/>
          <div className="mb-3">
            <div className="text-[9px] text-slate-400 mb-0.5 uppercase tracking-wider">Function / Sub-function (required)</div>
            <FunctionComboPicker
              value={functionComboId}
              onChange={setFunctionComboId}
              combos={functionCombos||[]}
              placeholder="Pick a function combo…" compact={false}/>
          </div>
          <div>
            <div className="text-[9px] text-slate-400 mb-1 uppercase tracking-wider">Priority</div>
            <div className="flex flex-wrap gap-1.5">
              {(priorities||[]).map(p=>{
                const on=priority===p.level;
                return <button key={p.level} onClick={()=>setPriority(p.level)}
                  className="text-[10px] px-3 py-1 rounded-lg border-2 font-semibold flex items-center gap-1.5 transition-all"
                  style={{background:on?p.color:"white",color:on?"white":p.color,borderColor:p.color}}>
                  <span className="w-2 h-2 rounded-full" style={{background:on?"white":p.color}}/>
                  {p.label}
                </button>;
              })}
            </div>
          </div>
        </div>

        {/* 3. Recurrence */}
        <div className="bg-white rounded-xl border border-slate-200 p-3">
          <SectionHeader n="3" title="Recurrence" icon={RotateCcw} color="#0d9488"/>
          <div className="mb-2">
            <div className="text-[9px] text-slate-400 mb-1 uppercase tracking-wider">How often does this task repeat?</div>
            <div className="flex flex-wrap gap-1">
              {[
                {id:"once",label:"Once"},
                {id:"daily",label:"Daily"},
                {id:"weekly",label:"Weekly"},
                {id:"fortnightly",label:"Fortnightly"},
                {id:"monthly",label:"Monthly"},
                {id:"quarterly",label:"Quarterly"},
                {id:"yearly",label:"Annual"},
                {id:"custom",label:"Custom"},
              ].map(t=>{
                const on=freq===t.id;
                return <button key={t.id} onClick={()=>setFreq(t.id)}
                  className="text-[10px] px-2.5 py-1 rounded-lg border-2 font-semibold transition-all"
                  style={{background:on?"#0d9488":"white",color:on?"white":"#0d9488",borderColor:"#0d9488"}}>{t.label}</button>;
              })}
            </div>
          </div>
          {freq==="custom"&&<div className="mb-2">
            <div className="text-[9px] text-slate-400 mb-1 uppercase tracking-wider">On these days</div>
            <div className="flex gap-1">
              {[
                {n:1,letter:"M"},{n:2,letter:"T"},{n:3,letter:"W"},{n:4,letter:"T"},
                {n:5,letter:"F"},{n:6,letter:"S"},{n:0,letter:"S"},
              ].map((d,i)=>{
                const on=customWeekdays.includes(d.n);
                return <button key={i} onClick={()=>setCustomWeekdays(p=>on?p.filter(x=>x!==d.n):[...p,d.n])}
                  className="w-7 h-7 rounded-full text-[10px] font-bold border-2 transition-all"
                  style={{background:on?"#0d9488":"white",color:on?"white":"#64748b",borderColor:on?"#0d9488":"#cbd5e1"}}>{d.letter}</button>;
              })}
            </div>
          </div>}
          {freq!=="once"&&<div>
            <div className="text-[9px] text-slate-400 mb-0.5 uppercase tracking-wider">End date (optional)</div>
            <div className="flex items-center gap-2">
              <input type="date" value={endDate} onChange={e=>setEndDate(e.target.value)}
                className="flex-1 text-xs bg-white border border-slate-200 rounded-lg px-2 py-1.5 outline-none focus:border-teal-400"/>
              {endDate&&<button onClick={()=>setEndDate("")} className="text-[10px] text-slate-400 hover:text-red-500 px-2 py-1">Clear</button>}
            </div>
            {!endDate&&<div className="text-[10px] text-slate-400 italic mt-0.5">No end date — repeats indefinitely once instantiated.</div>}
          </div>}
          {freq==="once"&&<div className="text-[10px] text-slate-400 italic">One-time task. Tasks created from this template won't recur.</div>}
        </div>

        {/* 4. Reminders — [Phase D9] */}
        <div className="bg-white rounded-xl border border-slate-200 p-3">
          <SectionHeader n="4" title={`Reminders${reminders.length?` · ${reminders.length}`:""}`} icon={Bell} color="#f59e0b"/>
          <div className="space-y-2">
            <div className="text-[10px] text-slate-400 italic">
              Pick which alerts to inherit when this template is instantiated. The due date is set at instantiation time.
            </div>
            <div className="flex flex-wrap gap-1">
              {REMINDER_OFFSETS.map(opt=>{
                const on=reminders.some(r=>r.offsetMinutes===opt.minutes);
                return <button
                  key={opt.minutes}
                  type="button"
                  onClick={()=>{
                    setReminders(p=>on
                      ?p.filter(r=>r.offsetMinutes!==opt.minutes)
                      :[...p,{offsetMinutes:opt.minutes,channel:"app"}]);
                  }}
                  className="text-[10px] px-2.5 py-1 rounded-lg border-2 font-semibold transition-all flex items-center gap-1"
                  style={{
                    background:on?"#f59e0b":"white",
                    color:on?"white":"#92400e",
                    borderColor:"#f59e0b",
                  }}>
                  {on&&<Check size={10}/>}
                  {opt.label}
                </button>;
              })}
            </div>
            {reminders.length>0&&<div className="text-[10px] flex items-center gap-1 pt-1 text-amber-700">
              <Bell size={10}/>
              <span>Inherits: <span className="font-semibold">{formatReminders(reminders)}</span> · channel: <span className="font-semibold">app</span></span>
            </div>}
          </div>
        </div>

        {/* 5. Checklist */}
        <div className="bg-white rounded-xl border border-slate-200 p-3">
          <SectionHeader n="5" title={`Checklist${checklist.length?` · ${checklist.length} item${checklist.length===1?"":"s"}`:""}`} icon={CheckCircle2} color="#d97706"/>
          <div className="flex gap-1 mb-2">
            <input value={checklistDraft} onChange={e=>setChecklistDraft(e.target.value)}
              onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();addChecklistItem();}}}
              placeholder="Add a checklist item and press Enter…"
              className="flex-1 text-xs bg-white border border-slate-200 rounded-lg px-2 py-1.5 outline-none focus:border-amber-400"/>
            <button onClick={addChecklistItem} disabled={!checklistDraft.trim()}
              className="text-[10px] px-3 py-1.5 bg-amber-500 text-white rounded-lg font-semibold hover:bg-amber-600 disabled:bg-slate-200 disabled:text-slate-400 flex items-center gap-1"><Plus size={10}/> Add</button>
          </div>
          {checklist.length===0
            ?<div className="text-[10px] text-slate-400 italic text-center py-3">No items. The checklist gets copied onto every task created from this template.</div>
            :<div className="space-y-1">
              {checklist.map((it,i)=>(
                <div key={it.id} className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1">
                  <span className="text-[10px] text-slate-400 w-5 shrink-0">{i+1}.</span>
                  <Circle size={11} className="text-slate-300 shrink-0"/>
                  <span className="text-xs text-slate-700 flex-1 truncate">{it.name}</span>
                  <button onClick={()=>moveChecklistItem(it.id,-1)} disabled={i===0} className="text-slate-400 hover:text-slate-700 disabled:opacity-30"><ArrowUp size={10}/></button>
                  <button onClick={()=>moveChecklistItem(it.id,1)} disabled={i===checklist.length-1} className="text-slate-400 hover:text-slate-700 disabled:opacity-30"><ArrowDown size={10}/></button>
                  <button onClick={()=>removeChecklistItem(it.id)} className="text-slate-300 hover:text-red-500"><Trash2 size={10}/></button>
                </div>
              ))}
            </div>}
        </div>

        {/* 6. Notes */}
        <div className="bg-white rounded-xl border border-slate-200 p-3">
          <SectionHeader n="6" title="Notes" icon={Edit3} color="#64748b"/>
          <textarea value={notes} onChange={e=>setNotes(e.target.value)}
            placeholder="Free-form notes — context, links, anything that helps the doer when this template is used…"
            rows={3}
            className="w-full text-xs bg-white border border-slate-200 rounded-lg px-2 py-2 outline-none focus:border-slate-400 resize-y"/>
        </div>

      </div>

      <div className="px-5 py-3 bg-white border-t border-slate-200 flex items-center justify-between shrink-0">
        <div className="text-[10px] text-slate-500 italic">
          {!canSave?<span className="text-amber-600">Title and function are required</span>:isEdit?"Updating existing template":"Will save as a new template"}
        </div>
        <div className="flex items-center gap-2">
          <button onClick={onClose} className="text-[11px] px-3 py-1.5 bg-white border border-slate-200 text-slate-600 rounded-lg hover:bg-slate-100 font-semibold">Cancel</button>
          <button onClick={save} disabled={!canSave}
            className="text-[11px] px-4 py-1.5 bg-purple-600 text-white rounded-lg font-semibold hover:bg-purple-700 disabled:bg-slate-200 disabled:text-slate-400 flex items-center gap-1">
            <Check size={11}/> {isEdit?"Update Template":"Save Template"}
          </button>
        </div>
      </div>
    </div>
  </div>;
}

/* ===== [Phase D4] TASK TEMPLATES TAB =====
   Two-pane layout for managing reusable task templates. Left panel: function tree
   (BFs → SFs) with template counts per node. Right panel: search bar + function
   filter + add-new + template cards.

   D4 ships the SURFACE only. Create / Edit flows land in D5. Use Template flow
   lands in D6. Delete works (simple reducer call).

   Data: state.taskTemplates (array of template objects, introduced in D1).
   Template shape (target — D5 will populate fields properly):
     {id, name, description, businessFunction, subFunction, functionComboId,
      frequency, priority, subTasks, createdBy, createdAt, ...task fields except dueDate/owner}
   D4 reads from this shape but doesn't enforce it — defensive optional chaining
   throughout.

   Access: Admin and Manager only (see roleAccess in tabDefs region). */
function TaskTemplatesTab({state:s,dispatch:d,currentUser:cu}){
  const[query,setQuery]=useState("");
  const[bfFilter,setBfFilter]=useState("all");  // "all" | BF id
  const[sfFilter,setSfFilter]=useState("all");  // "all" | SF id
  const[stubMessage,setStubMessage]=useState(null);  // {kind:"use", text:string}
  // [Phase D5] Template form state — open + which template (null for create mode).
  const[formOpen,setFormOpen]=useState(false);
  const[editingTemplate,setEditingTemplate]=useState(null);
  // [Phase D6] Use-template state — when set, opens ManualTaskForm pre-filled.
  const[useTemplate,setUseTemplate]=useState(null);
  const[successToast,setSuccessToast]=useState("");

  const templates=s.taskTemplates||[];
  const bfs=s.businessFunctions||[];
  const priorities=s.priorities||[];

  // ── Compute counts per BF and per SF ──
  const counts=useMemo(()=>{
    const byBF={};const bySF={};let total=0;
    templates.forEach(t=>{
      total++;
      const bfId=t.businessFunction||t.bfId;
      const sfId=t.subFunction||t.sfId;
      if(bfId)byBF[bfId]=(byBF[bfId]||0)+1;
      if(sfId)bySF[sfId]=(bySF[sfId]||0)+1;
    });
    return{byBF,bySF,total};
  },[templates]);

  // ── Filter pipeline: bfFilter → sfFilter → query ──
  const filtered=useMemo(()=>{
    return templates.filter(t=>{
      const bfId=t.businessFunction||t.bfId;
      const sfId=t.subFunction||t.sfId;
      if(bfFilter!=="all"&&bfId!==bfFilter)return false;
      if(sfFilter!=="all"&&sfId!==sfFilter)return false;
      if(query.trim()){
        const q=query.trim().toLowerCase();
        const hay=`${t.name||""} ${t.description||""}`.toLowerCase();
        if(!hay.includes(q))return false;
      }
      return true;
    });
  },[templates,bfFilter,sfFilter,query]);

  // ── Helpers ──
  const findBF=id=>bfs.find(b=>b.id===id);
  const findSF=(bfId,sfId)=>findBF(bfId)?.subFunctions?.find(x=>x.id===sfId);
  const memberInitials=id=>{
    const m=s.teamMembers?.find(x=>x.id===id);
    if(!m?.name)return"??";
    return m.name.split(/\s+/).map(p=>p[0]).join("").toUpperCase().slice(0,2);
  };
  const memberName=id=>s.teamMembers?.find(x=>x.id===id)?.name||"—";
  const priorityFor=lvl=>priorities.find(p=>p.level===lvl);
  const freqLabel=f=>{
    if(!f||f==="once")return"Once";
    if(f==="yearly")return"Annual";
    return f.charAt(0).toUpperCase()+f.slice(1);
  };

  // ── Stub action handlers ──
  // [Phase D5] handleAddNew + handleEdit open TemplateForm.
  // [Phase D6] handleUse opens ManualTaskForm prefilled. No more stub toast.
  const handleAddNew=()=>{setEditingTemplate(null);setFormOpen(true);};
  const handleEdit=tpl=>{setEditingTemplate(tpl);setFormOpen(true);};
  const handleUse=tpl=>setUseTemplate(tpl);
  const handleDelete=tpl=>{
    if(!confirm(`Delete template "${tpl.name||"untitled"}"? This can't be undone.`))return;
    d({type:"DELETE_TEMPLATE",id:tpl.id});
  };
  // [Phase D5] Form save — dispatches ADD_TEMPLATE or UPDATE_TEMPLATE based on mode.
  const handleFormSave=(tpl,isEdit)=>{
    if(isEdit){
      const{id,createdBy,createdAt,...updates}=tpl;
      d({type:"UPDATE_TEMPLATE",id,updates});
    }else{
      d({type:"ADD_TEMPLATE",template:tpl});
    }
    setFormOpen(false);
    setEditingTemplate(null);
  };
  // [Phase D6] Task-from-template save — builds a task using the shared helper, stamps templateId, dispatches ADD_TASK.
  const handleTaskFromTemplateSave=data=>{
    const task=buildTaskFromManualData(data,{
      currentUser:cu,
      teamMembers:s.teamMembers,
      functionCombos:s.functionCombos||[],
      idPrefix:"T-TPL-",
      category:"SELF",
      templateId:useTemplate?.id||null,
    });
    d({type:"ADD_TASK",task});
    const tplName=useTemplate?.name||"template";
    setUseTemplate(null);
    setSuccessToast(`Task created from "${tplName}" — view it in My Tasks.`);
    setTimeout(()=>setSuccessToast(""),4000);
  };

  // ── Active filter chip (for clearing) ──
  const activeBF=bfFilter!=="all"?findBF(bfFilter):null;
  const activeSF=sfFilter!=="all"&&activeBF?findSF(bfFilter,sfFilter):null;
  const clearFilters=()=>{setBfFilter("all");setSfFilter("all");setQuery("");};
  const hasFilter=bfFilter!=="all"||sfFilter!=="all"||query.trim();

  return <div className="h-full flex flex-col bg-slate-50">
    {/* Header strip */}
    <div className="px-4 py-2.5 bg-white border-b border-slate-200 flex items-center gap-3 shrink-0">
      <Copy size={14} className="text-purple-600 shrink-0"/>
      <div>
        <div className="text-sm font-bold text-slate-800">Task Templates</div>
        <div className="text-[10px] text-slate-500">Reusable task definitions — pick a template when assigning instead of starting from scratch</div>
      </div>
      <div className="ml-auto text-[10px] text-slate-500">
        <span className="font-bold text-slate-800">{counts.total}</span> {counts.total===1?"template":"templates"} total
      </div>
    </div>

    {/* Two-pane body */}
    <div className="flex-1 flex overflow-hidden">

      {/* ── LEFT PANEL — function tree ── */}
      <aside className="w-60 shrink-0 bg-white border-r border-slate-200 overflow-y-auto">
        <div className="px-3 py-2 border-b border-slate-100 text-[9px] font-bold uppercase tracking-widest text-slate-400">Filter by function</div>
        {/* All Templates entry */}
        <button onClick={()=>{setBfFilter("all");setSfFilter("all");}}
          className="w-full text-left px-3 py-2 flex items-center justify-between text-xs font-semibold border-b border-slate-100 hover:bg-slate-50"
          style={{background:bfFilter==="all"?"#f5f3ff":"white",color:bfFilter==="all"?"#7c3aed":"#475569"}}>
          <span className="flex items-center gap-1.5"><Layers size={11}/> All Templates</span>
          <span className="text-[9px] px-1.5 py-0.5 rounded-full" style={{background:bfFilter==="all"?"#7c3aed":"#e2e8f0",color:bfFilter==="all"?"white":"#64748b"}}>{counts.total}</span>
        </button>
        {/* BF tree */}
        {bfs.map(bf=>{
          const bfCount=counts.byBF[bf.id]||0;
          const bfActive=bfFilter===bf.id;
          const expanded=bfActive;  // expand when selected
          return <div key={bf.id} className="border-b border-slate-100">
            <button onClick={()=>{setBfFilter(bfActive?"all":bf.id);setSfFilter("all");}}
              className="w-full text-left px-3 py-1.5 flex items-center justify-between text-[11px] font-semibold hover:bg-slate-50"
              style={{background:bfActive?bf.color+"11":"white"}}>
              <span className="flex items-center gap-1.5 min-w-0">
                <span className="w-2 h-2 rounded-full shrink-0" style={{background:bf.color}}/>
                <span className="truncate" style={{color:bfActive?bf.color:"#475569"}}>{bf.name}</span>
              </span>
              <span className="text-[9px] px-1.5 py-0.5 rounded-full shrink-0" style={{background:bfCount?bf.color+"22":"#f1f5f9",color:bfCount?bf.color:"#94a3b8"}}>{bfCount}</span>
            </button>
            {expanded&&(bf.subFunctions||[]).map(sf=>{
              const sfCount=counts.bySF[sf.id]||0;
              const sfActive=sfFilter===sf.id;
              return <button key={sf.id} onClick={()=>setSfFilter(sfActive?"all":sf.id)}
                className="w-full text-left pl-7 pr-3 py-1 flex items-center justify-between text-[10px] hover:bg-slate-50"
                style={{background:sfActive?bf.color+"22":"white",color:sfActive?bf.color:"#64748b",fontWeight:sfActive?700:500}}>
                <span className="truncate">{sf.name}</span>
                <span className="text-[9px] shrink-0 ml-1">{sfCount||""}</span>
              </button>;
            })}
          </div>;
        })}
      </aside>

      {/* ── RIGHT PANEL — list ── */}
      <main className="flex-1 overflow-y-auto p-4">
        {/* Toolbar */}
        <div className="flex items-center gap-2 mb-3 flex-wrap">
          <div className="relative flex-1 min-w-[220px]">
            <Search size={11} className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"/>
            <input value={query} onChange={e=>setQuery(e.target.value)}
              placeholder="Search title or description…"
              className="w-full text-xs bg-white border border-slate-200 rounded-lg pl-7 pr-2 py-1.5 outline-none focus:border-purple-400"/>
          </div>
          <select value={bfFilter} onChange={e=>{setBfFilter(e.target.value);setSfFilter("all");}}
            className="text-xs bg-white border border-slate-200 rounded-lg px-2 py-1.5 outline-none focus:border-purple-400">
            <option value="all">All functions</option>
            {bfs.map(bf=><option key={bf.id} value={bf.id}>{bf.name}</option>)}
          </select>
          {hasFilter&&<button onClick={clearFilters} className="text-[10px] px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg flex items-center gap-1 font-semibold"><X size={10}/> Clear</button>}
          <button onClick={handleAddNew} className="ml-auto text-[11px] px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-semibold flex items-center gap-1"><Plus size={11}/> Add New</button>
        </div>

        {/* Active filter chips */}
        {(activeBF||activeSF||query.trim())&&<div className="flex items-center gap-1 mb-3 flex-wrap">
          <span className="text-[9px] uppercase tracking-wider text-slate-400 font-semibold">Filtering:</span>
          {activeBF&&<span className="text-[10px] px-2 py-0.5 rounded-full font-semibold" style={{background:activeBF.color+"22",color:activeBF.color}}>{activeBF.name}</span>}
          {activeSF&&<span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-slate-100 text-slate-600">→ {activeSF.name}</span>}
          {query.trim()&&<span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-blue-50 text-blue-700">"{query.trim()}"</span>}
        </div>}

        {/* Stub action toast */}
        {stubMessage&&<div className="mb-3 p-3 rounded-xl border-2 border-dashed border-purple-200 bg-purple-50 flex items-start gap-2">
          <Clock size={14} className="text-purple-600 shrink-0 mt-0.5"/>
          <div className="flex-1">
            <div className="text-[11px] font-bold text-purple-800 mb-0.5">Coming soon</div>
            <div className="text-[10px] text-purple-700 leading-snug">{stubMessage.text}</div>
          </div>
          <button onClick={()=>setStubMessage(null)} className="text-purple-400 hover:text-purple-600 shrink-0"><X size={12}/></button>
        </div>}

        {/* Cards / empty states */}
        {filtered.length===0
          ?<div className="border-2 border-dashed border-slate-200 rounded-xl bg-white p-8 text-center">
            <Copy size={32} className="mx-auto text-slate-300 mb-3"/>
            {templates.length===0
              ?<>
                <div className="text-sm font-bold text-slate-700 mb-1">No templates yet</div>
                <div className="text-[11px] text-slate-500 mb-3">D5 will land the create-template form. Until then, this surface is read-only.</div>
                <button onClick={handleAddNew} className="text-[11px] px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-semibold inline-flex items-center gap-1"><Plus size={11}/> Add Template</button>
              </>
              :<>
                <div className="text-sm font-bold text-slate-700 mb-1">No templates match this filter</div>
                <div className="text-[11px] text-slate-500 mb-3">
                  {query.trim()?<>Nothing matches <span className="font-semibold">"{query.trim()}"</span></>:
                   activeBF?<>No templates under <span className="font-semibold">{activeBF.name}</span> yet</>:
                   "Try a different filter."}
                </div>
                <button onClick={clearFilters} className="text-[11px] px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold inline-flex items-center gap-1"><X size={11}/> Clear filters</button>
              </>
            }
          </div>
          :<div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {filtered.map(tpl=>{
              const bfId=tpl.businessFunction||tpl.bfId;
              const sfId=tpl.subFunction||tpl.sfId;
              const bf=findBF(bfId);
              const sf=findSF(bfId,sfId);
              const pri=priorityFor(tpl.priority??1);
              const freq=tpl.frequency||tpl.recurrence?.freq||"once";
              const subCount=Array.isArray(tpl.subTasks)?tpl.subTasks.length:0;
              return <div key={tpl.id} className="bg-white rounded-xl border border-slate-200 p-3 hover:shadow-md transition-shadow flex flex-col">
                {/* Title row */}
                <div className="flex items-start gap-2 mb-1.5">
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-bold text-slate-800 truncate">{tpl.name||"Untitled template"}</div>
                    {tpl.description&&<div className="text-[10px] text-slate-500 mt-0.5 line-clamp-2 leading-snug">{tpl.description}</div>}
                  </div>
                  {pri&&<span className="text-[9px] px-1.5 py-0.5 rounded-full font-semibold shrink-0 flex items-center gap-1" style={{background:pri.color+"22",color:pri.color}}>
                    <span className="w-1.5 h-1.5 rounded-full" style={{background:pri.color}}/>
                    {pri.label}
                  </span>}
                </div>
                {/* Badges row */}
                <div className="flex items-center gap-1 flex-wrap mb-2">
                  {bf&&<span className="text-[9px] px-1.5 py-0.5 rounded font-semibold" style={{background:bf.color+"15",color:bf.color}}>{bf.name}</span>}
                  {sf&&<span className="text-[9px] px-1.5 py-0.5 rounded font-medium bg-slate-100 text-slate-600 truncate max-w-[120px]" title={sf.name}>{sf.name}</span>}
                  <span className="text-[9px] px-1.5 py-0.5 rounded font-semibold bg-teal-50 text-teal-700 inline-flex items-center gap-0.5"><RotateCcw size={8}/>{freqLabel(freq)}</span>
                  {subCount>0&&<span className="text-[9px] px-1.5 py-0.5 rounded font-medium bg-amber-50 text-amber-700 inline-flex items-center gap-0.5"><CheckCircle2 size={8}/>{subCount}</span>}
                </div>
                {/* Footer row */}
                <div className="mt-auto pt-2 border-t border-slate-100 flex items-center gap-1.5">
                  {tpl.createdBy&&<span className="text-[9px] text-slate-400 flex items-center gap-1" title={`Created by ${memberName(tpl.createdBy)}`}>
                    <span className="w-4 h-4 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center text-[8px] font-bold">{memberInitials(tpl.createdBy)}</span>
                  </span>}
                  <div className="ml-auto flex items-center gap-1">
                    <button onClick={()=>handleEdit(tpl)} className="text-[9px] px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 font-semibold inline-flex items-center gap-0.5" title="Edit (D5)">
                      <Edit3 size={9}/> Edit
                    </button>
                    <button onClick={()=>handleDelete(tpl)} className="text-[9px] px-2 py-1 rounded bg-red-50 hover:bg-red-100 text-red-600 font-semibold inline-flex items-center gap-0.5" title="Delete">
                      <Trash2 size={9}/>
                    </button>
                    <button onClick={()=>handleUse(tpl)} className="text-[9px] px-2 py-1 rounded bg-purple-600 hover:bg-purple-700 text-white font-semibold inline-flex items-center gap-0.5" title="Use template (D6)">
                      <ArrowRight size={9}/> Use
                    </button>
                  </div>
                </div>
              </div>;
            })}
          </div>
        }
      </main>
    </div>

    {/* [Phase D5] Template form modal — fired by Add New / Edit. */}
    <TemplateForm
      open={formOpen}
      onClose={()=>{setFormOpen(false);setEditingTemplate(null);}}
      onSave={handleFormSave}
      editing={editingTemplate}
      functionCombos={s.functionCombos||[]}
      priorities={priorities}
      currentUser={cu}/>

    {/* [Phase D6] ManualTaskForm fired by [Use →]. Pre-filled from the chosen template;
        owner/dates/etc. left at form defaults for the user to fill in. */}
    <ManualTaskForm
      open={!!useTemplate}
      onClose={()=>setUseTemplate(null)}
      defaultMonth={s.monthsList?.[0]}
      defaultOwner={cu}
      defaultPriority={1}
      monthsList={s.monthsList||[]}
      teamMembers={s.teamMembers||[]}
      priorities={priorities}
      functionCombos={s.functionCombos||[]}
      businessFunctions={s.businessFunctions||[]}
      ideation={s.ideation||{}}
      currentUser={cu}
      selfMode={true}
      template={useTemplate}
      onSave={handleTaskFromTemplateSave}/>

    {/* [Phase D6] Success toast after task created from template */}
    {successToast&&<div className="fixed top-4 right-4 z-[60] bg-emerald-600 text-white px-4 py-2.5 rounded-xl shadow-lg flex items-center gap-2 animate-in">
      <Check size={14}/>
      <span className="text-xs font-semibold">{successToast}</span>
      <button onClick={()=>setSuccessToast("")} className="ml-2 text-white/80 hover:text-white"><X size={12}/></button>
    </div>}
  </div>;
}

function MyTasksTab({state:s,dispatch:d,currentUser:cu}){
  const[view,setView]=useState("tasks");
  const[filter,setFilter]=useState("all");
  const[adding,setAdding]=useState(false);
  // [Phase D1] Stage-1 modal — three-button delegation entry picker.
  // adding === true means the AddTaskForm is mounted (post-pick or via direct manual route).
  // entryModal === true means the picker overlay is showing.
  const[entryModal,setEntryModal]=useState(false);
  // [Phase D7] AI flow state.
  // aiOpen === true means AIGenerateModal is mounted (the prompt entry surface).
  // aiDraft holds the parsed AI output (template-shape) when handing off to ManualTaskForm; null otherwise.
  // When aiDraft is set AND adding is true, the form renders prefilled from the AI draft and saves with T-AI- prefix.
  const[aiOpen,setAiOpen]=useState(false);
  const[aiDraft,setAiDraft]=useState(null);
  // [Phase D8] AI → Template handoff state.
  // aiTemplatePrefill holds the form-state-snapshot captured by ManualTaskForm's "Save as Template"
  // button. When non-null, TemplateForm is mounted in AI-prefill mode. Cleared on form close or save.
  // templateToast is a transient success message shown after a template is saved from the AI flow.
  const[aiTemplatePrefill,setAiTemplatePrefill]=useState(null);
  const[templateToast,setTemplateToast]=useState("");
  const mem=s.teamMembers.find(m=>m.id===cu);

  // All tasks owned by current user
  const my=useMemo(()=>s.tasks.filter(t=>t.owner===cu),[s.tasks,cu]);
  // Source classifier — self-scheduled if I assigned to myself or no assigner stamped
  const isSelf=t=>!t.assignedBy||t.assignedBy===cu;
  // Recurring detector — active recurrence (not stopped, not "once")
  const isActiveRecurring=t=>!!(t.recurrence?.freq&&t.recurrence.freq!=="once"&&!t.recurrence.stopped);

  // Filter pill counts (unfiltered base)
  const counts=useMemo(()=>({
    all:my.length,
    today:my.filter(t=>t.selectedToday).length,
    self:my.filter(isSelf).length,
    assigned:my.filter(t=>!isSelf(t)).length,
    open:my.filter(t=>t.status!=="Completed"&&t.status!=="Cancelled").length,
    done:my.filter(t=>t.status==="Completed").length,
    delayed:my.filter(t=>t.status==="Delayed").length,
    recurring:my.filter(isActiveRecurring).length,
  }),[my,cu]);

  // Apply active filter
  const filtered=useMemo(()=>{
    let list=my;
    if(filter==="today")list=list.filter(t=>t.selectedToday);
    else if(filter==="self")list=list.filter(isSelf);
    else if(filter==="assigned")list=list.filter(t=>!isSelf(t));
    else if(filter==="open")list=list.filter(t=>t.status!=="Completed"&&t.status!=="Cancelled");
    else if(filter==="done")list=list.filter(t=>t.status==="Completed");
    else if(filter==="delayed")list=list.filter(t=>t.status==="Delayed");
    else if(filter==="recurring")list=list.filter(isActiveRecurring);
    // Sort: today-flagged first, then priority asc, then by month, then by name
    return[...list].sort((a,b)=>(b.selectedToday?1:0)-(a.selectedToday?1:0)||a.priority-b.priority||(s.monthsList.indexOf(a.targetMonth)-s.monthsList.indexOf(b.targetMonth))||a.name.localeCompare(b.name));
  },[my,filter,cu,s.monthsList]);

  const curM=my.filter(t=>t.targetMonth===CURRENT_MONTH);
  const todayT=my.filter(t=>t.selectedToday);
  const totalPl=todayT.reduce((a,t)=>a+t.hoursRequired,0);
  const cap=mem?.dailyCap==="TB"?null:(mem?.dailyCap||8);
  const rem=cap!=null?cap-totalPl:null;

  // Highest priority open task — surfaced when nothing is in today's focus
  const focusTask=useMemo(()=>{
    const incomplete=my.filter(t=>t.status!=="Completed"&&t.status!=="Cancelled");
    incomplete.sort((a,b)=>a.priority-b.priority||(s.monthsList.indexOf(a.targetMonth)-s.monthsList.indexOf(b.targetMonth)));
    return incomplete[0]||null;
  },[my,s.monthsList]);

  const awaitingMyReview=useMemo(()=>s.tasks.filter(t=>canReview(t,cu,s.teamMembers)),[s.tasks,cu,s.teamMembers]);
  const myPending=useMemo(()=>my.filter(t=>t.reviewState==="pending"),[my]);
  const myRejected=useMemo(()=>my.filter(t=>t.reviewState==="rejected"),[my]);

  const fmtDate=iso=>{if(!iso)return"—";const dt=new Date(iso+"T00:00:00");return dt.toLocaleDateString("en-GB",{day:"numeric",month:"short"});};
  const freqLabel=r=>{if(!r||!r.freq||r.freq==="once")return null;if(r.stopped)return"Recurrence stopped";return r.freq.charAt(0).toUpperCase()+r.freq.slice(1);};

  // Pill config — [id, label, icon?, accentColor?]
  const pillDefs=[
    ["all","All",null,"#1e293b"],
    ["today","Today",Sun,"#f59e0b"],
    ["self","Self",User,"#16a34a"],
    ["assigned","Assigned",ArrowRight,"#d97706"],
    ["open","Open",Circle,"#2563eb"],
    ["done","Done",CheckCircle2,"#16a34a"],
    ["delayed","Delayed",AlertTriangle,"#dc2626"],
    ["recurring","Recurring",RotateCcw,"#7c3aed"],
  ];

  return <div className="h-full flex flex-col">
    {/* Awaiting My Review banner */}
    {awaitingMyReview.length>0&&<div className="mx-4 mt-2 rounded-xl border border-purple-200 overflow-hidden bg-purple-50">
      <div className="flex items-center gap-2 px-3 py-1.5 border-b border-purple-100">
        <Clock size={11} className="text-purple-600 shrink-0"/>
        <span className="text-[9px] font-bold text-purple-700 uppercase tracking-wider">Awaiting Your Review</span>
        <span className="text-[9px] text-purple-500">{awaitingMyReview.length} task{awaitingMyReview.length===1?"":"s"}</span>
      </div>
      <div className="divide-y divide-purple-100 max-h-52 overflow-y-auto">
        {awaitingMyReview.map(t=>{const owner=s.teamMembers.find(m=>m.id===t.owner);const subAt=t.submittedAt?new Date(t.submittedAt).toLocaleString("en-IN",{day:"numeric",month:"short",hour:"numeric",minute:"2-digit"}):"";return <div key={t.id} className="px-3 py-2 hover:bg-purple-100/40">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-medium text-gray-800 flex-1 truncate">{t.name}</span>
            <span className="text-[9px] text-gray-500 shrink-0">{owner?.name||t.owner}</span>
            <span className="text-[8px] text-purple-400 shrink-0">{subAt}</span>
          </div>
          <ReviewControls task={t} cu={cu} state={s} dispatch={d} compact/>
        </div>;})}
      </div>
    </div>}

    {myPending.length>0&&<div className="mx-4 mt-2 rounded-xl border border-blue-200 bg-blue-50/40 px-3 py-1.5">
      <div className="flex items-center gap-2"><Clock size={10} className="text-blue-500 shrink-0"/><span className="text-[10px] text-blue-700"><strong>{myPending.length}</strong> of your task{myPending.length===1?"":"s"} awaiting review</span></div>
    </div>}
    {myRejected.length>0&&<div className="mx-4 mt-2 rounded-xl border border-red-200 bg-red-50/40 px-3 py-1.5">
      <div className="flex items-center gap-2"><AlertTriangle size={10} className="text-red-500 shrink-0"/><span className="text-[10px] text-red-700"><strong>{myRejected.length}</strong> task{myRejected.length===1?"":"s"} sent back for rework — see list below</span></div>
    </div>}

    {/* Today's Focus banner — same as before */}
    {todayT.length>0
      ?<div className="mx-4 mt-2 rounded-xl border border-amber-200 overflow-hidden" style={{background:"#fffbeb"}}>
        <div className="flex items-center gap-2 px-3 py-1.5 border-b border-amber-100">
          <Sun size={11} className="text-amber-500 shrink-0"/>
          <span className="text-[9px] font-bold text-amber-700 uppercase tracking-wider">Today's Focus</span>
          <span className="text-[9px] text-amber-500">{todayT.filter(t=>t.status==="Completed").length}/{todayT.length} done · {totalPl}h</span>
          <div className="flex-1 mx-2 h-1.5 bg-amber-100 rounded-full overflow-hidden">
            <div className="h-full rounded-full transition-all" style={{width:`${Math.min(100,todayT.length?todayT.filter(t=>t.status==="Completed").length/todayT.length*100:0)}%`,background:"#16a34a"}}/>
          </div>
          <span className={`text-[9px] font-bold ${rem!=null&&rem<0?"text-red-600":"text-amber-600"}`}>{rem==null?"TB":rem>=0?`${rem}h free`:`${Math.abs(rem)}h over`}</span>
        </div>
        <div className="divide-y divide-amber-50 max-h-44 overflow-y-auto">
          {todayT.map(t=>{const od=isOverdue(t)||isPastDue(t);return <div key={t.id} className={`flex items-center gap-2 px-3 py-1.5 ${od?"bg-red-50":t.status==="Completed"?"opacity-50":""}`}>
            <button onClick={()=>d({type:"UPDATE_TASK",id:t.id,updates:{status:t.status==="Completed"?"In Progress":"Completed"}})} className="shrink-0">{t.status==="Completed"?<CheckCircle2 size={13} className="text-emerald-500"/>:<Circle size={13} className={od?"text-red-300 hover:text-red-500":"text-gray-300 hover:text-emerald-400"}/>}</button>
            <span className={`text-xs flex-1 truncate font-medium ${t.status==="Completed"?"line-through text-gray-400":od?"text-red-700":"text-gray-800"}`}>{t.name}</span>
            {od&&<span className="text-[8px] font-bold text-red-500 px-1 py-px rounded bg-red-100 shrink-0">Overdue</span>}
            <span className={`text-[9px] shrink-0 ${od?"text-red-400":"text-amber-500"}`}>{t.targetMonth?.slice(0,3)} · {t.hoursRequired}h</span>
            <select value={t.status} onChange={e=>d({type:"UPDATE_TASK",id:t.id,updates:{status:e.target.value}})} className={`text-[8px] bg-white border rounded px-1 py-0.5 outline-none ${od?"border-red-300":"border-amber-200"}`}>{s.statuses.map(st=><option key={st}>{st}</option>)}</select>
            <button onClick={()=>d({type:"UPDATE_TASK",id:t.id,updates:{selectedToday:false}})} title="Remove from today" className={`shrink-0 ${od?"text-red-300 hover:text-red-500":"text-amber-200 hover:text-red-400"}`}><X size={9}/></button>
          </div>;})}
        </div>
      </div>
      :focusTask&&<div className="mx-4 mt-2 bg-amber-50 rounded-lg p-2.5 border border-amber-200 flex items-center gap-2.5">
        <div className="w-7 h-7 rounded-md bg-amber-100 flex items-center justify-center shrink-0"><Target size={12} className="text-amber-600"/></div>
        <div className="flex-1 min-w-0"><div className="text-[8px] text-amber-600 uppercase font-bold tracking-wider">Complete This First</div><div className="text-xs font-semibold text-gray-800 truncate">{focusTask.name}</div></div>
        <PD level={focusTask.priority} p={s.priorities}/>
        <select value={focusTask.status} onChange={e=>d({type:"UPDATE_TASK",id:focusTask.id,updates:{status:e.target.value}})} className="text-[10px] bg-white border border-gray-200 rounded px-1 py-0.5 outline-none">{s.statuses.map(st=><option key={st}>{st}</option>)}</select>
      </div>
    }

    {/* View toggle */}
    <div className="flex items-center gap-0 px-4 pt-2 pb-0">
      <button onClick={()=>setView("tasks")} className={`px-3 py-1 text-xs font-semibold rounded-t-lg border border-b-0 ${view==="tasks"?"bg-white text-gray-800 border-gray-200":"bg-gray-100 text-gray-500 border-transparent"}`}>All Tasks</button>
      <button onClick={()=>setView("planner")} className={`px-3 py-1 text-xs font-semibold rounded-t-lg border border-b-0 ${view==="planner"?"bg-white text-gray-800 border-gray-200":"bg-gray-100 text-gray-500 border-transparent"}`}><Sun size={11} className="inline mr-1"/>Daily Planner</button>
    </div>

    {view==="tasks"
      ?<><div className="flex items-center gap-1.5 px-4 py-2 bg-white border-t border-gray-200 flex-wrap shrink-0">
          {pillDefs.map(([id,lbl,Icon,clr])=>{
            const n=counts[id]||0;
            const active=filter===id;
            return <button key={id} onClick={()=>setFilter(id)} className="text-[10px] px-2 py-0.5 rounded-full border flex items-center gap-1 transition-all" style={{background:active?clr:"white",color:active?"white":"#475569",borderColor:active?clr:"#e2e8f0",fontWeight:active?700:500}}>
              {Icon&&<Icon size={9}/>}
              <span>{lbl}</span>
              {n>0&&<span className="opacity-80">({n})</span>}
            </button>;
          })}
          <div className="ml-auto flex items-center gap-2 shrink-0">
            <DownloadTasksCSVButton visibleTasks={filtered} state={s} currentUser={cu}/>
            <button onClick={()=>setEntryModal(true)} className="flex items-center gap-1 text-[10px] text-white bg-blue-600 hover:bg-blue-700 px-2.5 py-1 rounded font-semibold"><Plus size={10}/> Add Task</button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto bg-gray-50 p-3 space-y-2">
          {/* [Phase D2] ManualTaskForm — full-screen modal that replaces the old AddTaskForm.
              Opens when DelegationEntryModal's onPickManual fires (i.e. user picks 'Assign New
              Task Manually' from the three-button picker). Save handler stamps id + category +
              ownerType + assignedBy on top of what the form returns.
              [Phase D7] Also reused for the AI flow: when aiDraft is set, the form receives it
              as `template` and prefillSource="ai", and the save uses T-AI- as the ID prefix. */}
          <ManualTaskForm
            open={adding}
            onClose={()=>{setAdding(false);setAiDraft(null);}}
            defaultMonth={s.monthsList[0]}
            defaultOwner={cu}
            defaultPriority={1}
            monthsList={s.monthsList}
            teamMembers={s.teamMembers}
            priorities={s.priorities}
            functionCombos={s.functionCombos||[]}
            businessFunctions={s.businessFunctions||[]}
            ideation={s.ideation||{}}
            currentUser={cu}
            selfMode={true}
            template={aiDraft}
            prefillSource={aiDraft?"ai":"template"}
            onSave={data=>{
              // [Phase D6] Use shared helper instead of inline construction.
              // [Phase D7] Pick prefix based on whether this is an AI-generated draft.
              const fromAI=!!aiDraft;
              const task=buildTaskFromManualData(data,{
                currentUser:cu,
                teamMembers:s.teamMembers,
                functionCombos:s.functionCombos||[],
                idPrefix:fromAI?"T-AI-":"T-SELF-",
                category:"SELF",
                templateId:null,  // AI tasks aren't from a template; manual self-tasks aren't either
              });
              d({type:"ADD_TASK",task});
              setAdding(false);
              setAiDraft(null);
            }}
            // [Phase D8] Save-as-template handoff — only invoked when prefillSource==="ai".
            // Captures the form's current values, closes ManualTaskForm, opens TemplateForm prefilled.
            onSaveAsTemplate={tplData=>{
              setAiTemplatePrefill(tplData);
              setAdding(false);
              setAiDraft(null);
            }}
          />

          {/* [Phase D1] Three-button delegation entry picker. Opens when user clicks "+ Add Task".
              [Phase D7] All three buttons live now: Manual → ManualTaskForm directly,
              Template → directs to Templates tab, AI → AIGenerateModal. */}
          <DelegationEntryModal
            open={entryModal}
            onClose={()=>setEntryModal(false)}
            onPickManual={()=>setAdding(true)}
            onPickAI={()=>setAiOpen(true)}
            selfMode={true}
          />

          {/* [Phase D7] AI prompt → claude-sonnet-4 → draft handoff to ManualTaskForm.
              On success, the modal closes itself and we open ManualTaskForm with the draft prefilled.
              On error, the modal stays open with an inline error banner. */}
          <AIGenerateModal
            open={aiOpen}
            onClose={()=>setAiOpen(false)}
            functionCombos={s.functionCombos||[]}
            priorities={s.priorities}
            teamMembers={s.teamMembers}
            defaultPriority={1}
            selfMode={true}
            onGenerated={draft=>{
              setAiDraft(draft);
              setAiOpen(false);
              setAdding(true);
            }}
          />

          {/* [Phase D8] AI → Template handoff: TemplateForm rendered inline here so the user
              can save the AI-drafted task as a reusable template without leaving My Tasks.
              Mounts only when aiTemplatePrefill is set. Save dispatches ADD_TEMPLATE and shows
              a transient success toast pointing the user to the Templates tab. */}
          <TemplateForm
            open={!!aiTemplatePrefill}
            onClose={()=>setAiTemplatePrefill(null)}
            functionCombos={s.functionCombos||[]}
            priorities={s.priorities}
            currentUser={cu}
            editing={null}
            prefillFromAI={aiTemplatePrefill}
            onSave={(tpl,_isEdit)=>{
              d({type:"ADD_TEMPLATE",template:tpl});
              setAiTemplatePrefill(null);
              setTemplateToast(`Template "${tpl.name||"untitled"}" saved — view it on the Task Templates tab.`);
              setTimeout(()=>setTemplateToast(""),4000);
            }}
          />

          {/* [Phase D8] Success toast — shown after a template is saved from the AI flow.
              Reuses the emerald style from TaskTemplatesTab's post-save toast for consistency. */}
          {templateToast&&<div className="fixed top-4 right-4 z-[60] bg-emerald-600 text-white text-xs font-semibold px-4 py-2.5 rounded-lg shadow-lg flex items-center gap-2 max-w-sm">
            <CheckCircle2 size={14}/>
            <span className="leading-snug">{templateToast}</span>
          </div>}

          {filtered.length===0&&!adding&&<div className="text-center py-12 text-gray-400 text-xs">
            {my.length===0
              ?<>No tasks for {mem?.name}. Click <span className="text-blue-500 font-semibold">+ Add Task</span> to create one.</>
              :<>No tasks match this filter.</>
            }
          </div>}

          {filtered.map(t=>{
            const self=isSelf(t);
            const assigner=self?null:s.teamMembers.find(m=>m.id===t.assignedBy);
            const looper=t.managerId?s.teamMembers.find(m=>m.id===t.managerId):null;
            const recur=freqLabel(t.recurrence);
            const isRecurring=isActiveRecurring(t);
            const stopped=t.recurrence?.stopped;
            const od=isOverdue(t)||isPastDue(t);
            const canDelete=self;
            const canEditName=self;

            return <div key={t.id} className={`bg-white rounded-xl border p-3 space-y-2 shadow-sm ${od?"border-red-300":t.selectedToday?"border-amber-300":"border-gray-200"}`}>
              <div className="flex items-start gap-2">
                {/* Today toggle (sun icon) */}
                <button onClick={()=>d({type:"UPDATE_TASK",id:t.id,updates:{selectedToday:!t.selectedToday}})} title={t.selectedToday?"Remove from today's focus":"Add to today's focus"} className="shrink-0 mt-0.5">
                  <Sun size={13} className={t.selectedToday?"text-amber-400":"text-gray-200 hover:text-amber-300"}/>
                </button>

                <PD level={t.priority} p={s.priorities}/>

                {/* Source badge — Self vs From X */}
                {self
                  ?<span className="text-[8px] font-bold px-1.5 py-0.5 rounded shrink-0 flex items-center gap-0.5" style={{background:"#dcfce7",color:"#166534"}} title="Self-scheduled by you"><User size={8}/> SELF</span>
                  :<span className="text-[8px] font-bold px-1.5 py-0.5 rounded shrink-0 flex items-center gap-0.5" style={{background:"#fef3c7",color:"#92400e"}} title={`Assigned by ${assigner?.name||t.assignedBy}`}><ArrowRight size={8}/> {t.assignedBy}</span>
                }

                <div className="flex-1 min-w-0">
                  {canEditName
                    ?<input value={t.name} onChange={e=>d({type:"UPDATE_TASK",id:t.id,updates:{name:e.target.value}})} className="w-full text-sm font-semibold bg-transparent border-b border-transparent hover:border-gray-200 focus:border-blue-400 outline-none"/>
                    :<div className="text-sm font-semibold text-gray-800 truncate">{t.name}</div>
                  }
                  <div className="flex items-center gap-2 mt-1 flex-wrap text-[10px] text-gray-500">
                    {t.startDate||t.dueDate
                      ?<span className="flex items-center gap-1"><Calendar size={9}/> {fmtDate(t.startDate)} → {fmtDate(t.dueDate)}{t.dueTime?` ${t.dueTime}`:""}</span>
                      :<span className="flex items-center gap-1"><Calendar size={9}/> {t.targetMonth?.slice(0,3)}{t.suggestedWeek?` · W${t.suggestedWeek}`:""}</span>
                    }
                    <span>·</span><span>{t.hoursRequired}h</span>
                    {/* [Phase D13] Renamed from "Looped" to "Reviewer" — managerId is the reviewer (single, has approval power). */}
                    {looper&&<><span>·</span><span className="flex items-center gap-1 text-amber-600"><Eye size={9}/> Reviewer: {looper.name}</span></>}
                    {/* [Phase D13] New "In Loop" watcher chip — multi member CCs. Tooltip lists names. */}
                    {Array.isArray(t.loopedIn)&&t.loopedIn.length>0&&(()=>{
                      const names=t.loopedIn.map(wid=>s.teamMembers.find(m=>m.id===wid)?.name).filter(Boolean);
                      return <><span>·</span><span className="flex items-center gap-1 text-violet-600" title={`In Loop: ${names.join(", ")}`}><Eye size={9}/> {t.loopedIn.length}</span></>;
                    })()}
                    {recur&&<><span>·</span><span className="flex items-center gap-1" style={{color:stopped?"#94a3b8":"#7c3aed"}}><RotateCcw size={9}/> {recur}</span></>}
                    {Array.isArray(t.reminders)&&t.reminders.length>0&&<><span>·</span><span className="flex items-center gap-1 text-amber-600" title={`Reminders: ${formatReminders(t.reminders)}`}><Bell size={9}/> {t.reminders.length}</span></>}
                    {/* [Phase D14, D17] Attachment chip — clickable, opens download popover. */}
                    {Array.isArray(t.attachments)&&t.attachments.length>0&&<><span>·</span><AttachmentChip attachments={t.attachments} variant="inline"/></>}
                    {/* [Phase D15] Voice-note chip — clickable, opens click-to-play popover with native <audio controls>. */}
                    {t.voiceNote&&t.voiceNote.dataUrl&&<><span>·</span><VoiceChip voiceNote={t.voiceNote} variant="inline"/></>}
                    {od&&t.status!=="Delayed"&&<><span>·</span><span className="font-bold text-red-600 flex items-center gap-0.5"><AlertTriangle size={9}/> Past due</span></>}
                  </div>
                </div>

                <select value={t.status} onChange={e=>d({type:"UPDATE_TASK",id:t.id,updates:{status:e.target.value}})} className="text-[10px] border border-gray-200 rounded px-1 py-0.5 outline-none shrink-0" style={{background:(STC[t.status]||"#999")+"15",color:STC[t.status]||"#999",fontWeight:600}}>
                  {s.statuses.map(st=><option key={st}>{st}</option>)}
                </select>

                {canDelete&&<button onClick={()=>{if(confirm(`Delete "${t.name}"?`))d({type:"DELETE_TASK",id:t.id});}} className="text-gray-300 hover:text-red-500 p-1 shrink-0"><Trash2 size={11}/></button>}
              </div>

              {/* Review controls when looper is set (delegated tasks may also have reviewers) */}
              {(looper||t.reviewState==="pending"||t.reviewState==="rejected")&&<ReviewControls task={t} cu={cu} state={s} dispatch={d} compact/>}

              {/* Stop Recurrence — only for active recurring self-tasks */}
              {isRecurring&&self&&<div className="flex items-center justify-between bg-purple-50/40 rounded border border-purple-100 px-2 py-1">
                <span className="text-[10px] text-purple-700"><RotateCcw size={9} className="inline mr-1"/>Auto-replots on completion ({recur.toLowerCase()})</span>
                <button onClick={()=>{if(confirm("Stop recurrence? Future occurrences won't be created. Past instances stay."))d({type:"STOP_RECURRENCE",taskId:t.id});}} className="text-[9px] text-red-500 hover:text-red-700 font-semibold">Stop Recurrence</button>
              </div>}
              {stopped&&<div className="text-[9px] text-gray-400 italic">Recurrence stopped — no more occurrences.</div>}
            </div>;
          })}
        </div>
      </>
      :<div className="flex-1 overflow-y-auto bg-white border-t border-gray-200 p-4">
        <div className="mb-4">
          <div className="flex items-center gap-2 mb-2"><Sun size={14} className="text-amber-500"/><span className="text-sm font-bold text-gray-800">Today</span><span className="text-xs text-gray-400">{new Date().toLocaleDateString("en-IN",{weekday:"short",day:"numeric",month:"short"})}</span></div>
          <div className="mb-3"><div className="flex items-center justify-between text-[10px] text-gray-500 mb-1"><span>Planned: {totalPl}h / {cap}h</span><span className={rem<0?"text-red-600 font-bold":""}>{rem>=0?`${rem}h free`:`${Math.abs(rem)}h over!`}</span></div><div className="h-3 bg-gray-100 rounded-full overflow-hidden"><div className="h-full rounded-l-full" style={{width:`${Math.min(100,(totalPl/cap)*100)}%`,background:rem<0?"#dc2626":"#16a34a"}}/></div></div>
          <div className="space-y-1">{curM.map(t=><div key={t.id} className={`flex items-center gap-2 px-2 py-1.5 rounded-lg border ${t.selectedToday?"bg-emerald-50/50 border-emerald-200":"bg-gray-50 border-gray-100"}`}>
            <button onClick={()=>d({type:"UPDATE_TASK",id:t.id,updates:{selectedToday:!t.selectedToday}})} className="shrink-0">{t.selectedToday?<CheckCircle2 size={14} className="text-emerald-500"/>:<Circle size={14} className="text-gray-300"/>}</button>
            <span className={`text-xs flex-1 truncate ${t.status==="Completed"?"line-through text-gray-400":"text-gray-700"}`}>{t.name}</span><span className="text-[10px] text-gray-400 shrink-0">{t.hoursRequired}h</span>
            <select value={t.status} onChange={e=>d({type:"UPDATE_TASK",id:t.id,updates:{status:e.target.value}})} className="text-[10px] bg-transparent border border-gray-200 rounded px-1 py-0.5 outline-none">{s.statuses.map(st=><option key={st}>{st}</option>)}</select>
            {t.selectedToday&&<button onClick={()=>d({type:"UPDATE_TASK",id:t.id,updates:{selectedToday:false,selectedTomorrow:true}})} title="→ Tomorrow" className="text-gray-400 hover:text-blue-600"><ArrowRight size={12}/></button>}
          </div>)}</div>
        </div>
        <div className="border-t border-gray-100 pt-3"><div className="flex items-center gap-2 mb-2"><Moon size={14} className="text-indigo-400"/><span className="text-sm font-bold text-gray-800">Tomorrow</span></div>
          <div className="space-y-1">{curM.filter(t=>t.selectedTomorrow).map(t=><div key={t.id} className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-indigo-50/50 border border-indigo-100"><span className="text-xs flex-1 truncate">{t.name}</span><span className="text-[10px] text-gray-400">{t.hoursRequired}h</span><button onClick={()=>d({type:"UPDATE_TASK",id:t.id,updates:{selectedToday:true,selectedTomorrow:false}})} className="text-gray-400 hover:text-emerald-600"><ArrowLeft size={12}/></button></div>)}
            {curM.filter(t=>t.selectedTomorrow).length===0&&<div className="text-xs text-gray-400 italic px-2">Nothing queued</div>}
          </div>
        </div>
      </div>
    }
  </div>;
}

/* ===== HIERARCHY ===== */
function HierarchyTab({state:s}){const[vm,setVm]=useState("tree");const[exp,setExp]=useState({});const tog=k=>setExp(p=>({...p,[k]:!p[k]}));
  const sc=ts=>{if(!ts.length)return"#94a3b8";const d=ts.filter(t=>t.status==="Completed").length;const dl=ts.filter(t=>t.status==="Delayed").length;if(d===ts.length)return"#16a34a";if(dl)return"#dc2626";if(ts.some(t=>t.status==="In Progress"))return"#2563eb";return"#eab308"};
  return <div className="h-full overflow-y-auto p-4"><div className="flex items-center gap-2 mb-3"><GitBranch size={14} className="text-blue-600"/><span className="text-xs font-bold uppercase tracking-wider text-gray-600">Execution Hierarchy</span><div className="ml-auto flex gap-1"><button onClick={()=>setVm("tree")} className={`text-xs px-2 py-0.5 rounded ${vm==="tree"?"bg-blue-600 text-white":"bg-gray-100"}`}>Tree</button><button onClick={()=>setVm("list")} className={`text-xs px-2 py-0.5 rounded ${vm==="list"?"bg-blue-600 text-white":"bg-gray-100"}`}>Stack</button></div></div>
    <div className="flex gap-2 mb-3">{[["#16a34a","Done"],["#2563eb","In Progress"],["#eab308","Pending"],["#dc2626","Delayed"]].map(([c,l])=><div key={l} className="flex items-center gap-1"><div className="w-2.5 h-2.5 rounded-full" style={{background:c}}/><span className="text-[10px] text-gray-500">{l}</span></div>)}</div>
    {vm==="tree"?<div className="space-y-2">{s.businessFunctions.map(bf=>{const ts=s.tasks.filter(t=>t.businessFunction===bf.id);const d=ts.filter(t=>t.status==="Completed").length;
      return <div key={bf.id} className="border border-gray-100 rounded-lg overflow-hidden"><button onClick={()=>tog(bf.id)} className="flex items-center gap-2 w-full px-3 py-2 bg-gray-50 hover:bg-gray-100 text-left">{exp[bf.id]?<ChevronDown size={12}/>:<ChevronRight size={12}/>}<div className="w-3 h-3 rounded-full" style={{background:sc(ts)}}/><span className="text-xs font-bold text-gray-800 flex-1">{bf.name}</span><span className="text-[10px] text-gray-500">{d}/{ts.length}</span><div className="w-16 h-1.5 bg-gray-200 rounded-full overflow-hidden"><div className="h-full rounded-full" style={{width:`${ts.length?(d/ts.length*100):0}%`,background:"#16a34a"}}/></div></button>
        {exp[bf.id]&&<div className="px-3 pb-2 pt-1">{bf.subFunctions.map(sf=>{const sft=s.tasks.filter(t=>t.subFunction===sf.id);return <div key={sf.id} className="ml-4"><button onClick={()=>tog(sf.id)} className="flex items-center gap-2 w-full text-left py-1 hover:bg-gray-50 rounded px-1">{exp[sf.id]?<ChevronDown size={10}/>:<ChevronRight size={10}/>}<div className="w-2.5 h-2.5 rounded-full" style={{background:sc(sft)}}/><span className="text-xs font-semibold text-gray-600 flex-1">{sf.name}</span></button>
          {exp[sf.id]&&<div className="ml-6">{sf.goals.map(g=>{const gt=s.tasks.filter(t=>t.parentGoalId===g.id);return <div key={g.id} className="flex items-center gap-2 py-0.5 px-1 border-l-2" style={{borderColor:sc(gt)}}><Target size={9} className="text-amber-500"/><span className="text-[11px] text-gray-700 flex-1 truncate">{g.name}</span><span className="text-[10px] text-gray-400">{gt.filter(t=>t.status==="Completed").length}/{gt.length}</span><div className="w-4 h-4 rounded-full flex items-center justify-center text-[8px] font-bold" style={{background:RB[s.teamMembers.find(m=>m.id===g.owner)?.role]||"#999",color:"#fff"}}>{g.owner}</div></div>})}</div>}
        </div>})}</div>}
      </div>})}</div>
    :<div className="space-y-2">{s.businessFunctions.map(bf=>{const ts=s.tasks.filter(t=>t.businessFunction===bf.id);const d=ts.filter(t=>t.status==="Completed").length;const pv=ts.length?(d/ts.length*100):0;
      return <div key={bf.id} className="bg-white rounded-lg border border-gray-100 p-3"><div className="flex items-center gap-2 mb-1"><div className="w-3 h-3 rounded-full" style={{background:sc(ts)}}/><span className="text-xs font-bold text-gray-800 flex-1">{bf.name}</span><span className="text-xs font-bold" style={{color:pv>50?"#16a34a":"#eab308"}}>{pv.toFixed(0)}%</span></div><div className="h-2 bg-gray-100 rounded-full mb-2"><div className="h-full rounded-full" style={{width:`${pv}%`,background:"#16a34a"}}/></div>
        {bf.subFunctions.map(sf=>sf.goals.map(g=>{const gt=s.tasks.filter(t=>t.parentGoalId===g.id);return <div key={g.id} className="flex items-center gap-2 pl-2 py-0.5 border-l-2" style={{borderColor:sc(gt)}}><span className="text-[11px] text-gray-600 flex-1 truncate">{g.name}</span><span className="text-[10px] text-gray-400">{gt.filter(t=>t.status==="Completed").length}/{gt.length}</span></div>}))}</div>})}</div>}
  </div>;
}

/* ===== SHARED PRODUCT COMPONENTS (outside to prevent cursor loss) ===== */
function ContentField({label,value,onChange,rows,placeholder}){
  return <div className="mb-3">
    <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block mb-0.5">{label}</label>
    <textarea value={value||""} onChange={e=>onChange(e.target.value)} rows={rows||4} placeholder={placeholder||"Write here..."} className="w-full text-xs text-gray-700 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-100 resize-y leading-relaxed" style={{minHeight:rows>6?160:80}}/>
    <div className="text-[9px] text-gray-400 text-right mt-0.5">{(value||"").split(/\s+/).filter(Boolean).length} words</div>
  </div>;
}

function AssetItem({item,idx,field,modId,onDel,onUpdLink}){
  const[editing,setEditing]=useState(false);
  const[linkVal,setLinkVal]=useState("");
  return <div className="flex items-center gap-1.5 group bg-gray-50 rounded px-2 py-1">
    <span className="text-[11px] text-gray-700 font-medium select-text">{item.name}</span>
    {editing?<div className="flex items-center gap-1" onClick={e=>e.stopPropagation()}>
      <input value={linkVal} onChange={e=>setLinkVal(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();onUpdLink(modId,field,idx,linkVal);setEditing(false)}}} autoFocus placeholder="https://..." className="text-[9px] bg-white border border-blue-300 rounded px-1.5 py-0.5 outline-none w-32"/>
      <button onClick={()=>{onUpdLink(modId,field,idx,linkVal);setEditing(false)}} className="text-emerald-600"><Check size={8}/></button>
      <button onClick={()=>setEditing(false)} className="text-red-400"><X size={8}/></button>
    </div>
    :item.link?<a href={item.link} target="_blank" rel="noreferrer" className="text-[9px] text-blue-500 hover:text-blue-700 truncate max-w-[120px]">{item.link.replace(/^https?:\/\//,"").slice(0,25)}</a>
    :<button onClick={()=>{setLinkVal("");setEditing(true)}} className="text-[9px] text-gray-400 hover:text-blue-500 italic">+ add link</button>}
    <button onClick={()=>onDel(modId,field,idx)} className="ml-auto text-gray-300 text-gray-300 hover:text-red-500 shrink-0"><X size={9}/></button>
  </div>;
}

function AssetSection({items,field,modId,label,color,icon,onAdd,onDel,onUpdLink}){
  const[adding,setAdding]=useState(false);const[name,setName]=useState("");const[link,setLink]=useState("");
  const save=()=>{if(!name.trim())return;onAdd(modId,field,name.trim(),link.trim());setName("");setLink("")};
  return <div className="mb-3">
    <div className="text-[9px] font-bold uppercase tracking-wider mb-1 flex items-center gap-1" style={{color}}>{icon} {label} ({items.length})</div>
    <div className="space-y-1">{items.map((it,i)=><AssetItem key={it.name+i} item={it} idx={i} field={field} modId={modId} onDel={onDel} onUpdLink={onUpdLink}/>)}</div>
    {adding?<div className="flex items-center gap-1 mt-1 flex-wrap">
      <input value={name} onChange={e=>setName(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();save()}}} autoFocus placeholder="Name..." className="text-[10px] bg-white border border-blue-300 rounded px-1.5 py-0.5 outline-none w-28 focus:ring-1 focus:ring-blue-200"/>
      <input value={link} onChange={e=>setLink(e.target.value)} placeholder="Link (optional)" className="text-[10px] bg-white border border-gray-200 rounded px-1.5 py-0.5 outline-none w-36"/>
      <button onClick={save} className="text-emerald-600"><Check size={10}/></button>
      <button onClick={()=>{setAdding(false);setName("");setLink("")}} className="text-red-400"><X size={10}/></button>
    </div>
    :<button onClick={()=>setAdding(true)} className="text-[9px] text-blue-500 hover:text-blue-700 mt-1 px-1 py-0.5 rounded hover:bg-blue-50"><Plus size={8} className="inline"/> Add</button>}
  </div>;
}

/* ===== PRODUCTS TAB — Standalone, editable, Phase→Program→SubFn→Module ===== */
function ProductsTab({state:s,dispatch:d}){
  const[selPhase,setSelPhase]=useState(s.products[0]?.id||"");
  const[selProd,setSelProd]=useState(null);
  const[selSf,setSelSf]=useState(null);
  const[selMod,setSelMod]=useState(null);
  const[addAt,setAddAt]=useState(null);
  const[addVal,setAddVal]=useState("");
  const[editKey,setEditKey]=useState(null);
  const[editVal,setEditVal]=useState("");
  const[modTab,setModTab]=useState("content");
  const[moveModal,setMoveModal]=useState(null);
  const seq=useRef(Date.now());const nid=(p)=>`${p}-${++seq.current}`;

  const phase=s.products.find(p=>p.id===selPhase);
  const prod=selProd?phase?.products?.find(p=>p.id===selProd):null;
  const sf=selSf&&prod?(prod.subFunctions||[]).find(f=>f.id===selSf):null;
  const mod=selMod&&sf?(sf.modules||[]).find(m=>m.id===selMod):null;

  const upd=(fn)=>{const np=JSON.parse(JSON.stringify(s.products));fn(np);d({type:"SET_PRODUCTS",val:np})};

  const addProd=()=>{if(!addVal.trim())return;upd(np=>{const ph=np.find(p=>p.id===selPhase);if(ph){const id=nid(ph.id+"-P");ph.products.push({id,name:addVal.trim(),desc:"",content:"",subFunctions:[{id:nid(id+"-SF"),name:"Sub Function 1",modules:[]}]})}});setAddVal("")};
  const delProd=(id)=>{upd(np=>{const ph=np.find(p=>p.id===selPhase);if(ph)ph.products=ph.products.filter(p=>p.id!==id)});if(selProd===id){setSelProd(null);setSelSf(null);setSelMod(null)}};
  const renameProd=(id,name)=>{if(!name.trim())return;upd(np=>{for(const ph of np){const pr=ph.products?.find(p=>p.id===id);if(pr){pr.name=name.trim();break}}});setEditKey(null)};

  const addSf=(prodId)=>{if(!addVal.trim())return;upd(np=>{for(const ph of np){const pr=ph.products?.find(p=>p.id===prodId);if(pr){if(!pr.subFunctions)pr.subFunctions=[];pr.subFunctions.push({id:nid(prodId+"-SF"),name:addVal.trim(),modules:[]});break}}});setAddVal("")};
  const delSf=(prodId,sfId)=>{upd(np=>{for(const ph of np){const pr=ph.products?.find(p=>p.id===prodId);if(pr){pr.subFunctions=(pr.subFunctions||[]).filter(f=>f.id!==sfId);break}}});if(selSf===sfId){setSelSf(null);setSelMod(null)}};
  const renameSf=(id,name)=>{if(!name.trim())return;upd(np=>{for(const ph of np)for(const pr of(ph.products||[])){const f=(pr.subFunctions||[]).find(x=>x.id===id);if(f){f.name=name.trim();break}}});setEditKey(null)};

  const addMod=(sfId)=>{if(!addVal.trim())return;upd(np=>{for(const ph of np)for(const pr of(ph.products||[])){const f=(pr.subFunctions||[]).find(x=>x.id===sfId);if(f){f.modules.push({id:nid(sfId+"-M"),name:addVal.trim(),why:"",outcome:"",intention:"",content:"",resources:[],tools:[],templates:[]});break}}});setAddVal("")};
  const delMod=(sfId,modId)=>{upd(np=>{for(const ph of np)for(const pr of(ph.products||[])){const f=(pr.subFunctions||[]).find(x=>x.id===sfId);if(f){f.modules=f.modules.filter(m=>m.id!==modId);break}}});if(selMod===modId)setSelMod(null)};
  const renameMod=(id,name)=>{if(!name.trim())return;upd(np=>{for(const ph of np)for(const pr of(ph.products||[]))for(const f of(pr.subFunctions||[])){const m=f.modules.find(x=>x.id===id);if(m){m.name=name.trim();break}}});setEditKey(null)};

  const updProdField=(id,field,val)=>{upd(np=>{for(const ph of np){const pr=ph.products?.find(p=>p.id===id);if(pr){pr[field]=val;break}}})};
  const updModField=(id,field,val)=>{upd(np=>{for(const ph of np)for(const pr of(ph.products||[]))for(const f of(pr.subFunctions||[])){const m=f.modules.find(x=>x.id===id);if(m){m[field]=val;break}}})};
  const addAsset=(modId,field,name,link)=>{upd(np=>{for(const ph of np)for(const pr of(ph.products||[]))for(const f of(pr.subFunctions||[])){const m=f.modules.find(x=>x.id===modId);if(m){m[field].push({name,link:link||""});break}}})};
  const delAsset=(modId,field,idx)=>{upd(np=>{for(const ph of np)for(const pr of(ph.products||[]))for(const f of(pr.subFunctions||[])){const m=f.modules.find(x=>x.id===modId);if(m){m[field].splice(idx,1);break}}})};
  const updAssetLink=(modId,field,idx,link)=>{upd(np=>{for(const ph of np)for(const pr of(ph.products||[]))for(const f of(pr.subFunctions||[])){const m=f.modules.find(x=>x.id===modId);if(m&&m[field][idx]){m[field][idx].link=link;break}}})};

  const execMove=(toPhaseId)=>{upd(np=>{const fromPh=np.find(p=>p.id===moveModal.fromPhaseId);if(!fromPh)return;const idx=fromPh.products.findIndex(p=>p.id===moveModal.prodId);if(idx<0)return;const[prog]=fromPh.products.splice(idx,1);const toPh=np.find(p=>p.id===toPhaseId);if(toPh)toPh.products.push(prog)});setSelPhase(toPhaseId);setSelProd(moveModal.prodId);setSelSf(null);setSelMod(null);setMoveModal(null)};

  return <div className="flex h-full overflow-hidden">
    <div className="w-60 shrink-0 border-r border-gray-200 bg-white flex flex-col overflow-hidden">
      <div className="flex items-center gap-1 px-2 py-1.5 border-b border-gray-100 flex-wrap">
        {s.products.map(ph=><button key={ph.id} onClick={()=>{setSelPhase(ph.id);setSelProd(null);setSelSf(null);setSelMod(null)}} className={`text-xs px-2 py-0.5 rounded ${selPhase===ph.id?"bg-blue-600 text-white":"bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>{ph.name}</button>)}
      </div>
      <div className="flex-1 overflow-y-auto px-2 py-1">
        {(phase?.products||[]).map(pr=><div key={pr.id} className="mb-1">
          <div className="flex items-center gap-1 group">
            <button onClick={()=>{setSelProd(selProd===pr.id&&!selSf?null:pr.id);setSelSf(null);setSelMod(null)}} className={`flex items-center gap-1.5 flex-1 text-left px-2 py-1 rounded text-xs ${selProd===pr.id&&!selSf&&!selMod?"bg-blue-50 text-blue-700 font-semibold":"hover:bg-gray-50 text-gray-700"}`}>
              <Layers size={11} className={selProd===pr.id?"text-blue-500":"text-gray-400"}/>
              {editKey==="prod|"+pr.id?<div className="flex items-center gap-1 flex-1" onClick={e=>e.stopPropagation()}><input value={editVal} onChange={e=>setEditVal(e.target.value)} onKeyDown={e=>e.key==="Enter"&&renameProd(pr.id,editVal)} autoFocus onFocus={e=>e.target.select()} className="text-xs bg-white border border-blue-300 rounded px-1 py-0.5 outline-none flex-1"/><button onClick={()=>renameProd(pr.id,editVal)} className="text-emerald-600"><Check size={9}/></button></div>:<span className="flex-1 truncate">{pr.name}</span>}
            </button>
            <button title="Move to phase" onClick={e=>{e.stopPropagation();setMoveModal({prodId:pr.id,fromPhaseId:selPhase})}} className="text-gray-300 text-gray-300 hover:text-indigo-500 shrink-0" style={{fontSize:11}}>⇄</button>
            <button onClick={e=>{e.stopPropagation();setEditKey("prod|"+pr.id);setEditVal(pr.name)}} className="text-gray-300 text-gray-300 hover:text-blue-500 shrink-0"><Edit3 size={9}/></button>
            <button onClick={()=>delProd(pr.id)} className="text-gray-300 text-gray-300 hover:text-red-500 shrink-0"><Trash2 size={9}/></button>
          </div>
          {selProd===pr.id&&<div className="ml-3 mt-0.5 border-l border-gray-100 pl-1.5">
            {(pr.subFunctions||[]).map(f=><div key={f.id} className="mb-0.5">
              <div className="flex items-center gap-1 group">
                <button onClick={()=>{setSelSf(selSf===f.id?null:f.id);setSelMod(null)}} className={`flex items-center gap-1.5 flex-1 text-left px-1.5 py-0.5 rounded text-[11px] ${selSf===f.id&&!selMod?"bg-indigo-50 text-indigo-700 font-medium":"text-gray-600 hover:bg-gray-50"}`}>
                  <span className="text-[8px] font-bold px-1 py-px rounded shrink-0" style={{background:"#e0e7ff",color:"#4338ca"}}>SF</span>
                  {editKey==="sf|"+f.id?<div className="flex items-center gap-1 flex-1" onClick={e=>e.stopPropagation()}><input value={editVal} onChange={e=>setEditVal(e.target.value)} onKeyDown={e=>e.key==="Enter"&&renameSf(f.id,editVal)} autoFocus onFocus={e=>e.target.select()} className="text-[10px] bg-white border border-blue-300 rounded px-1 py-0.5 outline-none flex-1"/><button onClick={()=>renameSf(f.id,editVal)} className="text-emerald-600"><Check size={8}/></button></div>:<span className="flex-1 truncate">{f.name}</span>}
                </button>
                <button onClick={e=>{e.stopPropagation();setEditKey("sf|"+f.id);setEditVal(f.name)}} className="text-gray-300 text-gray-300 hover:text-blue-500 shrink-0"><Edit3 size={8}/></button>
                <button onClick={()=>delSf(pr.id,f.id)} className="text-gray-300 text-gray-300 hover:text-red-500 shrink-0"><Trash2 size={8}/></button>
              </div>
              {selSf===f.id&&<div className="ml-3 mt-0.5 border-l border-gray-50 pl-1">
                {f.modules.map(m=><div key={m.id} className="flex items-center gap-1 group">
                  <button onClick={()=>setSelMod(m.id)} className={`flex-1 text-left px-1.5 py-0.5 rounded text-[11px] truncate ${selMod===m.id?"bg-blue-100 text-blue-700 font-medium":"text-gray-600 hover:bg-gray-50"}`}>{m.name}</button>
                  <button onClick={e=>{e.stopPropagation();setEditKey("mod|"+m.id);setEditVal(m.name)}} className="text-gray-300 text-gray-300 hover:text-blue-500 shrink-0"><Edit3 size={8}/></button>
                  <button onClick={()=>delMod(f.id,m.id)} className="text-gray-300 text-gray-300 hover:text-red-500 shrink-0"><Trash2 size={8}/></button>
                </div>)}
                {addAt==="mod|"+f.id?<div className="flex items-center gap-1 mt-0.5"><input value={addVal} onChange={e=>setAddVal(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();addMod(f.id)}}} autoFocus placeholder="Module name..." className="text-[10px] bg-white border border-blue-300 rounded px-1.5 py-0.5 outline-none flex-1"/><button onClick={()=>addMod(f.id)} className="text-emerald-600"><Check size={8}/></button><button onClick={()=>{setAddAt(null);setAddVal("")}} className="text-red-400"><X size={8}/></button></div>
                :<button onClick={()=>{setAddAt("mod|"+f.id);setAddVal("")}} className="text-[9px] text-blue-500 hover:text-blue-700 mt-0.5 px-1 py-0.5 rounded hover:bg-blue-50 w-full text-left"><Plus size={7} className="inline"/> Add Module</button>}
              </div>}
            </div>)}
            {addAt==="sf|"+pr.id?<div className="flex items-center gap-1 mt-0.5"><input value={addVal} onChange={e=>setAddVal(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();addSf(pr.id)}}} autoFocus placeholder="Sub-function name..." className="text-[10px] bg-white border border-blue-300 rounded px-1.5 py-0.5 outline-none flex-1"/><button onClick={()=>addSf(pr.id)} className="text-emerald-600"><Check size={8}/></button><button onClick={()=>{setAddAt(null);setAddVal("")}} className="text-red-400"><X size={8}/></button></div>
            :<button onClick={()=>{setAddAt("sf|"+pr.id);setAddVal("")}} className="text-[9px] text-indigo-500 hover:text-indigo-700 mt-0.5 px-1 py-0.5 rounded hover:bg-indigo-50 w-full text-left"><Plus size={7} className="inline"/> Add Sub-function</button>}
          </div>}
        </div>)}
        {addAt==="product"?<div className="flex items-center gap-1 mt-1"><input value={addVal} onChange={e=>setAddVal(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();addProd()}}} autoFocus placeholder="Program name..." className="text-xs bg-white border border-blue-300 rounded px-1.5 py-0.5 outline-none flex-1"/><button onClick={addProd} className="text-emerald-600"><Check size={10}/></button><button onClick={()=>{setAddAt(null);setAddVal("")}} className="text-red-400"><X size={10}/></button></div>
        :<button onClick={()=>{setAddAt("product");setAddVal("")}} className="text-[10px] text-blue-500 hover:text-blue-700 mt-1 px-1 py-0.5 rounded hover:bg-blue-50"><Plus size={9} className="inline"/> Add Program</button>}
      </div>
    </div>

    <div className="flex-1 overflow-y-auto p-4">
      {mod&&sf&&prod?<div className="max-w-2xl">
        <div className="text-[10px] text-gray-400 mb-1">{phase?.name} › {prod.name} › {sf.name}</div>
        {editKey==="mod|"+mod.id?<div className="flex items-center gap-2 mb-2"><input value={editVal} onChange={e=>setEditVal(e.target.value)} onKeyDown={e=>e.key==="Enter"&&renameMod(mod.id,editVal)} autoFocus onFocus={e=>e.target.select()} className="text-sm font-bold bg-white border border-blue-300 rounded px-2 py-1 outline-none flex-1"/><button onClick={()=>renameMod(mod.id,editVal)} className="text-emerald-600"><Check size={12}/></button><button onClick={()=>setEditKey(null)} className="text-red-400"><X size={12}/></button></div>
        :<div className="flex items-center gap-2 mb-2"><h2 className="text-sm font-bold text-gray-900">{mod.name}</h2><button onClick={()=>{setEditKey("mod|"+mod.id);setEditVal(mod.name)}} className="text-gray-300 hover:text-blue-500"><Edit3 size={11}/></button></div>}
        <div className="flex items-center gap-0 mb-3 border-b border-gray-200">
          {[["content","Content & Strategy"],["assets","Resources & Assets"]].map(([k,label])=><button key={k} onClick={()=>setModTab(k)} className={`px-3 py-1.5 text-[10px] font-semibold border-b-2 ${modTab===k?"text-blue-600 border-blue-600":"text-gray-500 border-transparent hover:text-gray-700"}`}>{label}</button>)}
        </div>
        {modTab==="content"?<div>
          <ContentField label="Why This Module?" value={mod.why} onChange={v=>updModField(mod.id,"why",v)} rows={3} placeholder="What problem does this module solve?"/>
          <ContentField label="Intended Outcome" value={mod.outcome} onChange={v=>updModField(mod.id,"outcome",v)} rows={3} placeholder="What will the client achieve?"/>
          <ContentField label="Intention & Purpose" value={mod.intention} onChange={v=>updModField(mod.id,"intention",v)} rows={3} placeholder="The deeper purpose..."/>
          <ContentField label="Module Content (Full Write-up)" value={mod.content} onChange={v=>updModField(mod.id,"content",v)} rows={12} placeholder="Write the full module content here — frameworks, processes, step-by-step guides... (3,000–5,000 words)"/>
        </div>:<div>
          <AssetSection items={mod.resources} field="resources" modId={mod.id} label="Resources" color="#0d9488" icon="👤" onAdd={addAsset} onDel={delAsset} onUpdLink={updAssetLink}/>
          <AssetSection items={mod.tools} field="tools" modId={mod.id} label="Tools" color="#2563eb" icon="🔧" onAdd={addAsset} onDel={delAsset} onUpdLink={updAssetLink}/>
          <AssetSection items={mod.templates} field="templates" modId={mod.id} label="Templates" color="#7c3aed" icon="📄" onAdd={addAsset} onDel={delAsset} onUpdLink={updAssetLink}/>
        </div>}
      </div>
      :sf&&prod?<div className="max-w-2xl">
        <div className="text-[10px] text-gray-400 mb-1">{phase?.name} › {prod.name}</div>
        <h2 className="text-sm font-bold text-gray-900 mb-1">{sf.name}</h2>
        <p className="text-xs text-gray-500 mb-3">{sf.modules.length} module{sf.modules.length!==1?"s":""} · Select a module to edit its content</p>
        <div className="p-3 bg-gray-50 rounded-lg border border-gray-200 flex flex-wrap gap-1.5">
          {sf.modules.map(m=><span key={m.id} onClick={()=>setSelMod(m.id)} className="text-[10px] px-2 py-0.5 bg-white border border-gray-200 rounded cursor-pointer hover:border-blue-300 hover:bg-blue-50 text-gray-600">{m.name}</span>)}
          {!sf.modules.length&&<span className="text-[10px] text-gray-400 italic">No modules yet — add one from the left panel</span>}
        </div>
      </div>
      :prod?<div className="max-w-2xl">
        <div className="text-[10px] text-gray-400 mb-1">{phase?.name}</div>
        <h2 className="text-sm font-bold text-gray-900 mb-3">{prod.name}</h2>
        <ContentField label="Program Description" value={prod.desc} onChange={v=>updProdField(prod.id,"desc",v)} rows={3} placeholder="Short description — what this program is and who it's for..."/>
        <ContentField label="Program Overview & Content" value={prod.content} onChange={v=>updProdField(prod.id,"content",v)} rows={12} placeholder="Write the full program overview here... (3,000–5,000 words)"/>
        <div className="mt-3 p-3 bg-gray-50 rounded-lg border border-gray-200">
          <div className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">Sub-functions ({(prod.subFunctions||[]).length})</div>
          <div className="flex flex-wrap gap-1.5 mt-1">{(prod.subFunctions||[]).map(f=><span key={f.id} onClick={()=>setSelSf(f.id)} className="text-[10px] px-2 py-0.5 bg-white border border-gray-200 rounded cursor-pointer hover:border-indigo-300 hover:bg-indigo-50 text-gray-600">{f.name} ({f.modules.length} mod)</span>)}</div>
        </div>
      </div>
      :<div className="flex flex-col items-center justify-center h-48 text-gray-400">
        <Layers size={28} className="text-gray-200 mb-2"/>
        <div className="text-xs">Select a program from {phase?.name||"the left panel"}</div>
      </div>}
    </div>

    {moveModal&&<div className="absolute inset-0 bg-black/20 flex items-start justify-center pt-20 z-50" onClick={()=>setMoveModal(null)}>
      <div className="bg-white rounded-xl shadow-xl border border-gray-200 w-72 overflow-hidden" onClick={e=>e.stopPropagation()}>
        <div className="px-4 py-3 border-b border-gray-100 text-xs font-bold text-gray-700">Move Program to Phase</div>
        <div className="px-3 py-2">{s.products.filter(ph=>ph.id!==moveModal.fromPhaseId).map(ph=><button key={ph.id} onClick={()=>execMove(ph.id)} className="w-full text-left px-3 py-2 text-xs rounded-lg mb-1 hover:bg-blue-50 hover:text-blue-700 border border-transparent hover:border-blue-200">{ph.name}</button>)}</div>
        <div className="px-4 py-2 border-t border-gray-100 flex justify-end"><button onClick={()=>setMoveModal(null)} className="text-xs text-gray-400 hover:text-gray-600">Cancel</button></div>
      </div>
    </div>}
  </div>;
}


/* ===== MAIN ===== */
/* ===== ASGx WORKFLOW TAB — 4-level: Function → Sub Function → Core Theme → Idea Generation ===== */
function WorkflowTab({state:s,dispatch:d}){
  const[exp,setExp]=useState({});
  const tog=id=>setExp(p=>({...p,[id]:!p[id]}));
  const[editing,setEditing]=useState(null);
  const[adding,setAdding]=useState(null);            // {kind, parent}
  const[addVal,setAddVal]=useState("");
  const[addVal2,setAddVal2]=useState("");
  const[confirmDel,setConfirmDel]=useState(null);
  const seq=useRef(Date.now());
  const nid=p=>`${p}-${++seq.current}`;

  const upd=fn=>{
    const bfs=JSON.parse(JSON.stringify(s.businessFunctions));
    fn(bfs);
    d({type:"SET_BFS",val:bfs});
  };

  const startAdd=(kind,parent)=>{setAdding({kind,parent});setAddVal("");setAddVal2("");};
  const cancelAdd=()=>{setAdding(null);setAddVal("");setAddVal2("");};

  const commitAdd=()=>{
    if(!adding) return;
    const v=addVal.trim();
    if(!v){cancelAdd();return;}
    const {kind,parent}=adding;
    if(kind==="bf"){
      const full=addVal2.trim()||v;
      const newId="BF"+String(s.businessFunctions.length+1).padStart(2,"0");
      upd(bfs=>{bfs.push({id:newId,name:v,fullName:full,color:"#64748b",subFunctions:[]});});
    } else if(kind==="sf"){
      const bfIdx=parent;
      upd(bfs=>{const bf=bfs[bfIdx];bf.subFunctions.push({id:bf.id+"-SF"+(bf.subFunctions.length+1).toString().padStart(2,"0"),name:v,goals:[],activities:[]});});
    } else if(kind==="act"){
      const [bfIdx,sfIdx]=parent;
      upd(bfs=>{const sf=bfs[bfIdx].subFunctions[sfIdx];if(!sf.activities)sf.activities=[];sf.activities.push({id:nid(sf.id+"-A"),name:v,subActivities:[]});});
    } else if(kind==="sub"){
      const [bfIdx,sfIdx,actIdx]=parent;
      upd(bfs=>{const act=bfs[bfIdx].subFunctions[sfIdx].activities[actIdx];if(!act.subActivities)act.subActivities=[];act.subActivities.push({id:nid(act.id+"-S"),name:v});});
    }
    setAddVal("");setAddVal2("");
  };

  const del=(loc)=>upd(bfs=>{
    const {kind,bfIdx,sfIdx,actIdx,subIdx}=loc;
    if(kind==="bf")bfs.splice(bfIdx,1);
    else if(kind==="sf")bfs[bfIdx].subFunctions.splice(sfIdx,1);
    else if(kind==="act")bfs[bfIdx].subFunctions[sfIdx].activities.splice(actIdx,1);
    else if(kind==="sub")bfs[bfIdx].subFunctions[sfIdx].activities[actIdx].subActivities.splice(subIdx,1);
  });

  const rename=(loc,val)=>upd(bfs=>{
    const {kind,bfIdx,sfIdx,actIdx,subIdx}=loc;
    if(kind==="bf")bfs[bfIdx].name=val;
    else if(kind==="sf")bfs[bfIdx].subFunctions[sfIdx].name=val;
    else if(kind==="act")bfs[bfIdx].subFunctions[sfIdx].activities[actIdx].name=val;
    else if(kind==="sub")bfs[bfIdx].subFunctions[sfIdx].activities[actIdx].subActivities[subIdx].name=val;
  });

  const AddInline=({kind,parent,placeholder,placeholder2,indent})=>{
    const isOpen=adding&&adding.kind===kind&&JSON.stringify(adding.parent)===JSON.stringify(parent);
    if(!isOpen) return null;
    return <div className="flex items-center gap-1 py-1" style={{paddingLeft:indent}}>
      <Plus size={10} className="text-blue-500 shrink-0"/>
      <input autoFocus value={addVal} onChange={e=>setAddVal(e.target.value)}
        onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();commitAdd();}if(e.key==="Escape"){cancelAdd();}}}
        placeholder={placeholder}
        className="text-xs bg-white border border-blue-300 rounded px-1.5 py-0.5 outline-none flex-1 min-w-0 focus:ring-1 focus:ring-blue-200"/>
      {kind==="bf"&&<input value={addVal2} onChange={e=>setAddVal2(e.target.value)}
        onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();commitAdd();}if(e.key==="Escape"){cancelAdd();}}}
        placeholder={placeholder2}
        className="text-xs bg-white border border-blue-200 rounded px-1.5 py-0.5 outline-none flex-1 min-w-0 focus:ring-1 focus:ring-blue-200"/>}
      <button onClick={commitAdd} className="text-emerald-600 hover:text-emerald-800 shrink-0" title="Save"><Check size={11}/></button>
      <button onClick={cancelAdd} className="text-red-400 hover:text-red-600 shrink-0" title="Cancel"><X size={11}/></button>
    </div>;
  };

  const Row=({label,id,indent,onAdd,addLabel,onDel,onRename,badge,color,bold,collapsible=true})=>{
    const isE=editing===id;
    const isConfirming=confirmDel===id;
    return <div className="flex items-center gap-1 py-0.5 hover:bg-gray-50 rounded" style={{paddingLeft:indent}}>
      {collapsible
        ? <button onClick={()=>tog(id)} className="text-gray-400 hover:text-gray-600 shrink-0">{exp[id]?<ChevronDown size={10}/>:<ChevronRight size={10}/>}</button>
        : <span className="w-[10px] shrink-0"/>
      }
      {isE
        ? <>
            <input autoFocus defaultValue={label}
              onBlur={e=>{onRename(e.target.value.trim()||label);setEditing(null);}}
              onKeyDown={e=>{if(e.key==="Enter"){onRename(e.target.value.trim()||label);setEditing(null);}if(e.key==="Escape")setEditing(null);}}
              className="text-xs bg-white border border-blue-300 rounded px-1.5 py-px outline-none flex-1 min-w-0 focus:ring-1 focus:ring-blue-200"/>
            <button onMouseDown={e=>{e.preventDefault();setEditing(null);}} className="text-red-400 shrink-0"><X size={10}/></button>
          </>
        : <>
            <span className={`text-xs flex-1 truncate ${bold?"font-semibold text-gray-800":"text-gray-700"}`}>{label}</span>
            {badge&&<span className="text-[8px] px-1 py-px rounded font-medium shrink-0" style={{background:(color||"#64748b")+"15",color:color||"#64748b"}}>{badge}</span>}
            {isConfirming
              ? <span className="flex items-center gap-1 shrink-0">
                  <span className="text-[9px] text-red-600 font-semibold">Delete?</span>
                  <button onClick={()=>{onDel();setConfirmDel(null);}} className="text-[9px] px-1.5 py-px bg-red-500 text-white rounded hover:bg-red-600 font-semibold">Yes</button>
                  <button onClick={()=>setConfirmDel(null)} className="text-[9px] px-1.5 py-px bg-gray-200 text-gray-600 rounded hover:bg-gray-300">No</button>
                </span>
              : <>
                  <button onClick={()=>setEditing(id)} className="text-gray-300 hover:text-blue-500 shrink-0 p-0.5" title="Rename"><Edit3 size={10}/></button>
                  {onAdd&&<button onClick={onAdd} className="text-gray-300 hover:text-emerald-500 shrink-0 p-0.5" title={addLabel}><Plus size={10}/></button>}
                  {onDel&&<button onClick={()=>setConfirmDel(id)} className="text-gray-300 hover:text-red-500 shrink-0 p-0.5" title="Delete"><Trash2 size={10}/></button>}
                </>
            }
          </>
      }
    </div>;
  };

  /* ===== EXPORT (CSV / Excel / PDF) =====
     The previous Word (.doc) export — HTML wrapped with Office XML namespaces —
     fails to open in modern Word, especially on Mac/iPad. Replaced with three
     well-defined formats. SheetJS for Excel is loaded from a CDN at click-time
     so this works without build-step changes. */

  // --- Dropdown UI state ---
  const[exportOpen,setExportOpen]=useState(false);
  const[exportBusy,setExportBusy]=useState(""); // "", "csv", "xlsx", "pdf"
  const exportRef=useRef(null);
  useEffect(()=>{
    if(!exportOpen)return;
    const onDoc=(e)=>{if(exportRef.current&&!exportRef.current.contains(e.target))setExportOpen(false);};
    const onKey=(e)=>{if(e.key==="Escape")setExportOpen(false);};
    document.addEventListener("mousedown",onDoc);
    window.addEventListener("keydown",onKey);
    return()=>{document.removeEventListener("mousedown",onDoc);window.removeEventListener("keydown",onKey);};
  },[exportOpen]);

  // --- Single source of truth for export rows.
  // Returns flat denormalised rows covering all 4 levels. When filters/date
  // range get added to this page later, apply them here and every format
  // benefits at once. ---
  const flattenForExport=()=>{
    const rows=[];
    s.businessFunctions.forEach(bf=>{
      const subs=bf.subFunctions||[];
      if(subs.length===0){rows.push({l1Id:bf.id,l1:bf.name,l1Full:bf.fullName||bf.name,l2:"",l3:"",l4:""});return;}
      subs.forEach(sf=>{
        const acts=sf.activities||[];
        if(acts.length===0){rows.push({l1Id:bf.id,l1:bf.name,l1Full:bf.fullName||bf.name,l2:sf.name,l3:"",l4:""});return;}
        acts.forEach(act=>{
          const subActs=act.subActivities||[];
          if(subActs.length===0){rows.push({l1Id:bf.id,l1:bf.name,l1Full:bf.fullName||bf.name,l2:sf.name,l3:act.name,l4:""});return;}
          subActs.forEach(sa=>{rows.push({l1Id:bf.id,l1:bf.name,l1Full:bf.fullName||bf.name,l2:sf.name,l3:act.name,l4:sa.name});});
        });
      });
    });
    return rows;
  };

  // --- File download helper ---
  const downloadBlob=(blob,filename)=>{
    const url=URL.createObjectURL(blob);
    const a=document.createElement("a");
    a.href=url;a.download=filename;
    document.body.appendChild(a);a.click();
    document.body.removeChild(a);
    setTimeout(()=>URL.revokeObjectURL(url),1500);
  };

  const stamp=()=>new Date().toISOString().slice(0,10);

  // --- A: CSV ---
  // RFC 4180 quoting + UTF-8 BOM so Excel opens accented chars correctly.
  const exportToCSV=()=>{
    setExportBusy("csv");setExportOpen(false);
    try{
      const headers=["Level 1 ID","Level 1 (Function)","Level 1 Full Name","Level 2 (Sub-Function)","Level 3 (Activity)","Level 4 (Sub-Activity)"];
      const rows=flattenForExport();
      const esc=(c)=>{const v=String(c==null?"":c);return /[",\n\r]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;};
      const csv="\uFEFF"+[headers,...rows.map(r=>[r.l1Id,r.l1,r.l1Full,r.l2,r.l3,r.l4])].map(r=>r.map(esc).join(",")).join("\r\n");
      const blob=new Blob([csv],{type:"text/csv;charset=utf-8"});
      downloadBlob(blob,"ASGx-Functions-"+stamp()+".csv");
    }catch(err){console.error("CSV export failed:",err);alert("CSV export failed: "+err.message);}
    finally{setExportBusy("");}
  };

  // --- B: Excel (.xlsx) ---
  // Multi-sheet: Summary (counts) + All Items (flat) + one sheet per function.
  // SheetJS loaded from CDN so this works without npm install.
  const ensureXLSX=()=>new Promise((resolve,reject)=>{
    if(typeof window!=="undefined"&&window.XLSX)return resolve(window.XLSX);
    const existing=document.querySelector('script[data-asgx-xlsx="1"]');
    if(existing){existing.addEventListener("load",()=>resolve(window.XLSX));existing.addEventListener("error",()=>reject(new Error("Failed to load SheetJS")));return;}
    const script=document.createElement("script");
    script.src="https://cdn.sheetjs.com/xlsx-0.20.2/package/dist/xlsx.full.min.js";
    script.dataset.asgxXlsx="1";
    script.onload=()=>resolve(window.XLSX);
    script.onerror=()=>reject(new Error("Failed to load SheetJS from CDN — check your internet connection or try CSV/PDF instead."));
    document.head.appendChild(script);
  });

  const safeSheetName=(name)=>{
    // Excel: 31 char max, no : \ / ? * [ ]
    return String(name||"Sheet").replace(/[:\\/?*\[\]]/g,"").slice(0,31).trim()||"Sheet";
  };

  const exportToXLSX=async()=>{
    setExportBusy("xlsx");setExportOpen(false);
    try{
      const XLSX=await ensureXLSX();
      const wb=XLSX.utils.book_new();

      // 1) Summary sheet — counts per function
      const summaryRows=[["Level 1 ID","Function","Full Name","Sub-Functions","Activities","Sub-Activities"]];
      let totalSF=0,totalA=0,totalSA=0;
      s.businessFunctions.forEach(bf=>{
        const subs=bf.subFunctions||[];let sfCount=subs.length,actCount=0,saCount=0;
        subs.forEach(sf=>{const acts=sf.activities||[];actCount+=acts.length;acts.forEach(a=>{saCount+=(a.subActivities||[]).length;});});
        totalSF+=sfCount;totalA+=actCount;totalSA+=saCount;
        summaryRows.push([bf.id,bf.name,bf.fullName||bf.name,sfCount,actCount,saCount]);
      });
      summaryRows.push(["","TOTAL","",totalSF,totalA,totalSA]);
      const wsSummary=XLSX.utils.aoa_to_sheet(summaryRows);
      wsSummary["!cols"]=[{wch:10},{wch:24},{wch:32},{wch:14},{wch:12},{wch:14}];
      XLSX.utils.book_append_sheet(wb,wsSummary,"Summary");

      // 2) All Items sheet — flat denormalised rows
      const flatHeaders=["Level 1 ID","Level 1 (Function)","Level 1 Full Name","Level 2 (Sub-Function)","Level 3 (Activity)","Level 4 (Sub-Activity)"];
      const flatRows=flattenForExport().map(r=>[r.l1Id,r.l1,r.l1Full,r.l2,r.l3,r.l4]);
      const wsAll=XLSX.utils.aoa_to_sheet([flatHeaders,...flatRows]);
      wsAll["!cols"]=[{wch:10},{wch:22},{wch:32},{wch:30},{wch:30},{wch:30}];
      XLSX.utils.book_append_sheet(wb,wsAll,"All Items");

      // 3) One sheet per function — readable tree layout
      const usedNames=new Set(["Summary","All Items"]);
      s.businessFunctions.forEach(bf=>{
        let name=safeSheetName(bf.id+" "+bf.name);
        // Excel can't have duplicate sheet names; suffix if needed
        let suffix=2;const orig=name;
        while(usedNames.has(name.toLowerCase())){name=safeSheetName(orig+" "+suffix);suffix++;}
        usedNames.add(name.toLowerCase());

        const rows=[
          [bf.id+" — "+(bf.fullName||bf.name)],
          [],
          ["Sub-Function","Activity","Sub-Activity"],
        ];
        const subs=bf.subFunctions||[];
        if(subs.length===0){rows.push(["(no sub-functions)","",""]);}
        else{
          subs.forEach(sf=>{
            const acts=sf.activities||[];
            if(acts.length===0){rows.push([sf.name,"",""]);return;}
            acts.forEach(act=>{
              const subActs=act.subActivities||[];
              if(subActs.length===0){rows.push([sf.name,act.name,""]);return;}
              subActs.forEach(sa=>{rows.push([sf.name,act.name,sa.name]);});
            });
          });
        }
        const ws=XLSX.utils.aoa_to_sheet(rows);
        ws["!cols"]=[{wch:30},{wch:32},{wch:32}];
        // Merge title row across 3 cols
        ws["!merges"]=[{s:{r:0,c:0},e:{r:0,c:2}}];
        XLSX.utils.book_append_sheet(wb,ws,name);
      });

      XLSX.writeFile(wb,"ASGx-Functions-"+stamp()+".xlsx");
    }catch(err){console.error("Excel export failed:",err);alert("Excel export failed: "+err.message);}
    finally{setExportBusy("");}
  };

  // --- C: PDF (via browser print → "Save as PDF") ---
  // Hidden iframe → window.print() avoids popup blockers and works on iPad Safari.
  const exportToPDF=()=>{
    setExportBusy("pdf");setExportOpen(false);
    try{
      const escapeHtml=(v)=>String(v==null?"":v).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
      const dateStr=new Date().toLocaleDateString("en-IN",{year:"numeric",month:"long",day:"numeric"});
      let body="";
      s.businessFunctions.forEach(bf=>{
        const label=bf.fullName&&bf.fullName!==bf.name?escapeHtml(bf.name)+" — <span class=\"sub\">"+escapeHtml(bf.fullName)+"</span>":escapeHtml(bf.name);
        body+=`<div class="bf"><div class="bf-h"><span class="id">${escapeHtml(bf.id)}</span> ${label}</div>`;
        const subs=bf.subFunctions||[];
        if(subs.length===0){body+='<div class="empty">No sub-functions</div>';}
        else{
          subs.forEach(sf=>{
            body+=`<div class="sf"><div class="sf-h">${escapeHtml(sf.name)}</div>`;
            const acts=sf.activities||[];
            if(acts.length>0){
              body+='<ul class="act-list">';
              acts.forEach(act=>{
                body+=`<li><span class="act">${escapeHtml(act.name)}</span>`;
                const subActs=act.subActivities||[];
                if(subActs.length>0){body+='<ul class="sub-list">';subActs.forEach(sa=>{body+=`<li>${escapeHtml(sa.name)}</li>`;});body+='</ul>';}
                body+='</li>';
              });
              body+='</ul>';
            }
            body+='</div>';
          });
        }
        body+='</div>';
      });

      const html=`<!doctype html><html><head><meta charset="utf-8"/><title>ASGx Functions — ${dateStr}</title>
<style>
*{box-sizing:border-box}
body{font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#0f172a;margin:0;padding:24px;font-size:11pt;line-height:1.4}
.title{font-size:18pt;font-weight:700;margin:0 0 4px;color:#1e3a8a}
.subtitle{color:#64748b;font-size:9pt;margin-bottom:18px}
.bf{margin:0 0 16px;page-break-inside:avoid;border-left:3px solid #2563eb;padding:6px 0 6px 12px}
.bf-h{font-size:13pt;font-weight:700;color:#1e3a8a;margin:0 0 4px}
.id{display:inline-block;background:#dbeafe;color:#1e40af;font-size:8pt;font-weight:700;padding:1px 6px;border-radius:3px;margin-right:6px;font-family:Menlo,Consolas,monospace}
.sub{font-weight:400;color:#475569;font-size:11pt}
.sf{margin:6px 0 6px 12px}
.sf-h{font-weight:600;color:#0d9488;font-size:11pt;margin:4px 0}
.act-list{margin:2px 0 6px 16px;padding:0;list-style:disc;color:#334155}
.act-list>li{margin:1px 0}
.act{font-weight:500}
.sub-list{margin:1px 0 4px 14px;padding:0;list-style:circle;color:#64748b;font-size:10pt}
.sub-list>li{margin:0}
.empty{color:#94a3b8;font-style:italic;font-size:10pt;margin:4px 0 4px 12px}
@media print {body{padding:12mm}.bf{break-inside:avoid}}
@page{size:A4;margin:14mm}
</style></head>
<body>
<div class="title">ASGx Functions</div>
<div class="subtitle">Generated ${escapeHtml(dateStr)} · ${s.businessFunctions.length} function${s.businessFunctions.length===1?"":"s"}</div>
${body}
</body></html>`;

      // Hidden iframe approach — no popup, no blocker, works on iPad.
      const iframe=document.createElement("iframe");
      iframe.style.cssText="position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
      document.body.appendChild(iframe);
      const doc=iframe.contentDocument||iframe.contentWindow.document;
      doc.open();doc.write(html);doc.close();
      // Wait one tick for layout, then print.
      setTimeout(()=>{
        try{
          iframe.contentWindow.focus();
          iframe.contentWindow.print();
        }catch(e){console.error("Print failed:",e);alert("Print dialog could not open. Try CSV or Excel instead.");}
        // Remove iframe after print dialog closes (best-effort).
        setTimeout(()=>{try{document.body.removeChild(iframe);}catch(e){}},2000);
      },200);
    }catch(err){console.error("PDF export failed:",err);alert("PDF export failed: "+err.message);}
    finally{setExportBusy("");}
  };

  return <div className="h-full flex flex-col overflow-hidden">
    <div className="flex items-center gap-2 px-4 py-2 bg-white border-b border-gray-100 shrink-0">
      <Network size={12} className="text-blue-600"/>
      <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">ASGx Functions</span>
      <span className="text-[10px] text-gray-400">Function → Sub-Function → Activity → Sub-Activity</span>
      <span className="ml-auto text-[9px] text-gray-400">{s.businessFunctions.length} function{s.businessFunctions.length===1?"":"s"}</span>
      <div ref={exportRef} className="relative">
        <button onClick={()=>setExportOpen(o=>!o)} disabled={!!exportBusy}
          title="Export the function hierarchy"
          className="flex items-center gap-1 text-[10px] text-emerald-700 hover:text-emerald-900 px-2 py-0.5 rounded hover:bg-emerald-50 border border-dashed border-emerald-300 disabled:opacity-50 disabled:cursor-not-allowed">
          <Download size={10}/> {exportBusy?(exportBusy.toUpperCase()+"…"):"Export"} <ChevronDown size={9} className={`transition-transform ${exportOpen?"rotate-180":""}`}/>
        </button>
        {exportOpen&&<div className="absolute right-0 top-full mt-1 w-48 bg-white border border-gray-200 rounded-lg shadow-lg overflow-hidden z-30">
          <button onClick={exportToCSV} className="w-full flex items-start gap-2 px-2.5 py-1.5 text-left hover:bg-gray-50 border-b border-gray-100">
            <FileText size={12} className="text-gray-500 mt-0.5 shrink-0"/>
            <div><div className="text-[11px] font-semibold text-gray-700">CSV</div><div className="text-[9px] text-gray-400">Flat list, opens in Excel/Sheets</div></div>
          </button>
          <button onClick={exportToXLSX} className="w-full flex items-start gap-2 px-2.5 py-1.5 text-left hover:bg-gray-50 border-b border-gray-100">
            <FileSpreadsheet size={12} className="text-emerald-600 mt-0.5 shrink-0"/>
            <div><div className="text-[11px] font-semibold text-gray-700">Excel (.xlsx)</div><div className="text-[9px] text-gray-400">Multi-sheet: summary + per-function</div></div>
          </button>
          <button onClick={exportToPDF} className="w-full flex items-start gap-2 px-2.5 py-1.5 text-left hover:bg-gray-50">
            <FileText size={12} className="text-rose-500 mt-0.5 shrink-0"/>
            <div><div className="text-[11px] font-semibold text-gray-700">PDF</div><div className="text-[9px] text-gray-400">Print dialog → Save as PDF</div></div>
          </button>
        </div>}
      </div>
      {!(adding&&adding.kind==="bf")&&<button onClick={()=>startAdd("bf",null)} className="flex items-center gap-1 text-[10px] text-blue-500 hover:text-blue-700 px-2 py-0.5 rounded hover:bg-blue-50 border border-dashed border-blue-300"><Plus size={10}/> Add Function</button>}
    </div>
    <div className="flex-1 overflow-y-auto px-2 py-2">
      <AddInline kind="bf" parent={null} placeholder="Short name (e.g. R&D)" placeholder2="Full name (optional)" indent={8}/>

      {s.businessFunctions.length===0&&!adding&&(
        <div className="text-center text-[11px] text-gray-400 py-8">
          No functions yet. Click <span className="text-blue-500 font-semibold">Add Function</span> to begin.
        </div>
      )}

      {s.businessFunctions.map((bf,bfIdx)=><div key={bf.id} className="mb-1 bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
        {/* L1 Function */}
        <Row
          label={bf.fullName&&bf.fullName!==bf.name?`${bf.name} — ${bf.fullName}`:bf.name}
          id={bf.id} indent={8} color={bf.color} bold
          onAdd={()=>startAdd("sf",bfIdx)} addLabel="Add Sub-Function"
          onDel={()=>del({kind:"bf",bfIdx})}
          onRename={v=>rename({kind:"bf",bfIdx},v)}/>

        {exp[bf.id]&&<div className="border-t border-gray-100">
          {bf.subFunctions.map((sf,sfIdx)=><div key={sf.id} className="border-b border-gray-50 last:border-b-0">
            {/* L2 Sub-Function */}
            <Row
              label={sf.name} id={sf.id} indent={24}
              badge="SF" color="#64748b"
              onAdd={()=>startAdd("act",[bfIdx,sfIdx])} addLabel="Add Activity"
              onDel={()=>del({kind:"sf",bfIdx,sfIdx})}
              onRename={v=>rename({kind:"sf",bfIdx,sfIdx},v)}/>

            {exp[sf.id]&&<div className="pb-1">
              {(sf.activities||[]).map((act,actIdx)=><div key={act.id}>
                {/* L3 Activity */}
                <Row
                  label={act.name} id={act.id} indent={40}
                  badge="A" color="#0891b2"
                  onAdd={()=>startAdd("sub",[bfIdx,sfIdx,actIdx])} addLabel="Add Sub-Activity"
                  onDel={()=>del({kind:"act",bfIdx,sfIdx,actIdx})}
                  onRename={v=>rename({kind:"act",bfIdx,sfIdx,actIdx},v)}/>

                {exp[act.id]&&<>
                  {(act.subActivities||[]).map((sub,subIdx)=>
                    /* L4 Sub-Activity (leaf — no chevron) */
                    <Row key={sub.id}
                      label={sub.name} id={sub.id} indent={56}
                      badge="•" color="#d97706"
                      onDel={()=>del({kind:"sub",bfIdx,sfIdx,actIdx,subIdx})}
                      onRename={v=>rename({kind:"sub",bfIdx,sfIdx,actIdx,subIdx},v)}
                      collapsible={false}/>
                  )}
                  <AddInline kind="sub" parent={[bfIdx,sfIdx,actIdx]} placeholder="Sub-Activity name" indent={56}/>
                  {!(adding&&adding.kind==="sub"&&adding.parent[0]===bfIdx&&adding.parent[1]===sfIdx&&adding.parent[2]===actIdx)&&
                    <button onClick={()=>startAdd("sub",[bfIdx,sfIdx,actIdx])} className="flex items-center gap-1 text-[9px] text-amber-500 hover:text-amber-700 ml-14 mt-0.5 px-1.5 py-0.5 rounded hover:bg-amber-50">
                      <Plus size={9}/> Add Sub-Activity
                    </button>
                  }
                </>}
              </div>)}

              <AddInline kind="act" parent={[bfIdx,sfIdx]} placeholder="Activity name" indent={40}/>
              {!(adding&&adding.kind==="act"&&adding.parent[0]===bfIdx&&adding.parent[1]===sfIdx)&&
                <button onClick={()=>startAdd("act",[bfIdx,sfIdx])} className="flex items-center gap-1 text-[10px] text-cyan-600 hover:text-cyan-800 ml-10 mt-0.5 px-1.5 py-0.5 rounded hover:bg-cyan-50">
                  <Plus size={10}/> Add Activity
                </button>
              }
            </div>}
          </div>)}

          <AddInline kind="sf" parent={bfIdx} placeholder="Sub-Function name" indent={24}/>
          {!(adding&&adding.kind==="sf"&&adding.parent===bfIdx)&&
            <button onClick={()=>startAdd("sf",bfIdx)} className="flex items-center gap-1 text-[10px] text-gray-400 hover:text-blue-500 px-6 py-1.5 hover:bg-blue-50 w-full"><Plus size={9}/> Add Sub-Function</button>
          }
        </div>}
      </div>)}
    </div>
  </div>;
}

function StableInput({defaultValue="",onCommit,onEscape,className="",placeholder="",autoFocus=false,style}){
  const ref=React.useRef();
  React.useEffect(()=>{
    if(autoFocus&&ref.current){
      ref.current.focus();
      const len=ref.current.value.length;
      ref.current.setSelectionRange(len,len);
    }
  // eslint-disable-next-line
  },[]);
  return <input ref={ref} defaultValue={defaultValue}
    onBlur={e=>{onCommit&&onCommit(e.target.value);}}
    onKeyDown={e=>{
      if(e.key==="Enter"){e.preventDefault();onCommit&&onCommit(e.target.value);}
      if(e.key==="Escape"){e.preventDefault();onEscape&&onEscape();}
    }}
    className={className} placeholder={placeholder} style={style}/>;
}

/* ===== [Phase D11] TASK DELEGATION TAB =====
   Dedicated left-panel surface for delegating tasks to others. Replaces the
   "+ Add Task → DelegationEntryModal popup" pattern with a full-page surface
   where the three delegation methods (Manual / Template / AI) live as the
   PRIMARY ENTRY POINT — three big inline cards instead of a modal popup.

   Layout (top → bottom):
     1. Sticky header — title, month dropdown, search box
     2. HERO — three large delegation-method cards (the main feature)
     3. Status filter pills (OverDue / Pending / In Progress / Completed)
     4. List of tasks the current user has delegated to others

   Reuses ManualTaskForm (selfMode=false), AIGenerateModal (selfMode=false),
   TemplateForm (for the AI→Template handoff), and buildTaskFromManualData.
   The Template card switches to the Templates tab via setActiveTab — no new
   template-picker UI needed; the existing [Use →] flow on each template card
   already does the right thing.

   Annual Planner inline TasksSection quick-add stays untouched per the user's
   directive. This tab is additive — no existing entry point is replaced. */
function TaskDelegationTab({state:s, dispatch:d, currentUser:cu, setActiveTab}){
  const[adding,setAdding]=useState(false);
  const[aiOpen,setAiOpen]=useState(false);
  const[aiDraft,setAiDraft]=useState(null);
  const[aiTemplatePrefill,setAiTemplatePrefill]=useState(null);
  const[templateToast,setTemplateToast]=useState("");
  const[statusFilter,setStatusFilter]=useState("pending");
  const[selectedMonth,setSelectedMonth]=useState(()=>s.monthsList?.[0]||CURRENT_MONTH);
  const[search,setSearch]=useState("");
  // [Phase D16] List polish — per-owner filter and configurable sort order.
  // ownerFilter null = show all owners; setting it scopes the list to one person (Image 2 pattern).
  // sortBy controls the final sort callback applied to the visible subset.
  const[ownerFilter,setOwnerFilter]=useState(null);
  const[sortBy,setSortBy]=useState("due-asc");

  // Tasks I've delegated to others (assigned by me, but owned by someone else)
  const delegated=useMemo(()=>s.tasks.filter(t=>t.assignedBy===cu && t.owner!==cu),[s.tasks,cu]);

  // Filter by month (or all)
  const monthFiltered=useMemo(()=>{
    if(selectedMonth==="ALL")return delegated;
    return delegated.filter(t=>t.targetMonth===selectedMonth);
  },[delegated,selectedMonth]);

  // [Phase D16] Apply ownerFilter on top of monthFiltered. counts useMemo reads from this so
  // status pill numbers reflect what's actually visible when you scope to one owner.
  const ownerScoped=useMemo(()=>{
    if(!ownerFilter)return monthFiltered;
    return monthFiltered.filter(t=>t.owner===ownerFilter);
  },[monthFiltered,ownerFilter]);

  // [Phase D16] Owners who currently own delegated tasks — drives the "Assigned To" dropdown.
  // Computed from delegated[] (not monthFiltered) so the dropdown stays stable when month changes.
  const ownersWithTasks=useMemo(()=>{
    const ids=[...new Set(delegated.map(t=>t.owner).filter(Boolean))];
    return ids.map(id=>({id,name:s.teamMembers.find(m=>m.id===id)?.name||id})).sort((a,b)=>a.name.localeCompare(b.name));
  },[delegated,s.teamMembers]);

  // Status counts (computed from ownerScoped so pill counts respect month + owner filters)
  const counts=useMemo(()=>{
    const today=new Date();today.setHours(0,0,0,0);
    const isOverdue=t=>t.status==="Delayed" || (t.dueDate && new Date(t.dueDate+"T00:00:00")<today && t.status!=="Completed" && t.status!=="Cancelled");
    return{
      overdue:ownerScoped.filter(isOverdue).length,
      pending:ownerScoped.filter(t=>t.status==="Not Started").length,
      progress:ownerScoped.filter(t=>t.status==="In Progress").length,
      completed:ownerScoped.filter(t=>t.status==="Completed").length,
    };
  },[ownerScoped]);

  // Apply status filter + search + sort
  const filtered=useMemo(()=>{
    const today=new Date();today.setHours(0,0,0,0);
    const isOverdue=t=>t.status==="Delayed" || (t.dueDate && new Date(t.dueDate+"T00:00:00")<today && t.status!=="Completed" && t.status!=="Cancelled");
    let list=ownerScoped;
    if(statusFilter==="overdue")list=list.filter(isOverdue);
    else if(statusFilter==="pending")list=list.filter(t=>t.status==="Not Started");
    else if(statusFilter==="progress")list=list.filter(t=>t.status==="In Progress");
    else if(statusFilter==="completed")list=list.filter(t=>t.status==="Completed");
    if(search.trim()){
      const q=search.toLowerCase();
      list=list.filter(t=>t.name.toLowerCase().includes(q)||t.id.toLowerCase().includes(q));
    }
    // [Phase D16] Sort applies AFTER all filters so you always sort the visible subset.
    // Each sort mode falls back to task name as a tiebreaker for deterministic ordering.
    const memNameCmp=(a,b)=>{
      const an=s.teamMembers.find(m=>m.id===a.owner)?.name||a.owner||"";
      const bn=s.teamMembers.find(m=>m.id===b.owner)?.name||b.owner||"";
      return an.localeCompare(bn);
    };
    const tsFromId=t=>{const m=(t.id||"").match(/(\d{10,})/);return m?parseInt(m[1],10):0;};
    return[...list].sort((a,b)=>{
      if(sortBy==="due-desc"){
        const ad=a.dueDate?new Date(a.dueDate).getTime():-Infinity;
        const bd=b.dueDate?new Date(b.dueDate).getTime():-Infinity;
        return bd-ad || a.name.localeCompare(b.name);
      }
      if(sortBy==="priority"){
        return (a.priority??99)-(b.priority??99) || a.name.localeCompare(b.name);
      }
      if(sortBy==="owner"){
        return memNameCmp(a,b) || a.name.localeCompare(b.name);
      }
      if(sortBy==="created"){
        return tsFromId(b)-tsFromId(a) || a.name.localeCompare(b.name);
      }
      // default: due-asc — nearest due first, then by name
      const ad=a.dueDate?new Date(a.dueDate).getTime():Infinity;
      const bd=b.dueDate?new Date(b.dueDate).getTime():Infinity;
      return ad-bd || a.name.localeCompare(b.name);
    });
  },[ownerScoped,statusFilter,search,sortBy,s.teamMembers]);

  // Helpers — owner display
  const memName=id=>s.teamMembers.find(m=>m.id===id)?.name||id;
  const memInit=id=>{const m=s.teamMembers.find(x=>x.id===id);if(!m)return"?";return m.name.split(" ").map(p=>p[0]).filter(Boolean).slice(0,2).join("").toUpperCase();};
  const ownerColors=["#6366f1","#10b981","#f59e0b","#ec4899","#0891b2","#7c3aed","#0ea5e9","#a855f7"];
  const ownerColor=id=>ownerColors[((id||"").charCodeAt(0)||0)%ownerColors.length];

  // Relative time for due date — "9 hours from now" / "3 days overdue"
  const relTime=t=>{
    if(!t.dueDate)return"";
    const due=new Date(t.dueDate+(t.dueTime?("T"+t.dueTime+":00"):"T23:59:00"));
    const diffMs=due.getTime()-Date.now();
    const absHr=Math.abs(diffMs)/3600000;
    const round=n=>Math.max(1,Math.round(n));
    if(diffMs<0){
      if(absHr<24)return`${round(absHr)} hour${round(absHr)===1?"":"s"} overdue`;
      return`${round(absHr/24)} day${round(absHr/24)===1?"":"s"} overdue`;
    }else{
      if(absHr<1)return`${Math.max(1,Math.round(absHr*60))} min from now`;
      if(absHr<24)return`${round(absHr)} hour${round(absHr)===1?"":"s"} from now`;
      return`${round(absHr/24)} day${round(absHr/24)===1?"":"s"} from now`;
    }
  };

  // Status pills config
  const statusPills=[
    {id:"overdue",label:"OverDue",color:"#dc2626"},
    {id:"pending",label:"Pending",color:"#f59e0b"},
    {id:"progress",label:"In Progress",color:"#d97706"},
    {id:"completed",label:"Completed",color:"#16a34a"},
  ];

  // Three delegation-method choices (the HERO)
  const choices=[
    {
      id:"manual",
      title:"Assign New Task Manually",
      desc:"Open the full task form. Pick the owner, set the due date, priority, recurrence, reminders.",
      icon:Edit3,
      color:"#2563eb",
      bg:"#eff6ff",
      onClick:()=>setAdding(true)
    },
    {
      id:"template",
      title:"Use Task Template",
      desc:"Pick a saved template from the Templates tab and assign it. Faster for repeat work.",
      icon:Copy,
      color:"#7c3aed",
      bg:"#f5f3ff",
      onClick:()=>{if(setActiveTab)setActiveTab("templates");}
    },
    {
      id:"ai",
      title:"Generate with AI Prompt",
      desc:"Describe the task in natural language. AI drafts title, checklist, function, priority — you edit and assign.",
      icon:Zap,
      color:"#0891b2",
      bg:"#ecfeff",
      onClick:()=>setAiOpen(true)
    },
  ];

  return <div className="h-full overflow-y-auto bg-slate-50">
    {/* Sticky header */}
    <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-4 py-2.5 flex items-center gap-3 flex-wrap">
      <div className="flex items-center gap-2">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white shrink-0"><Send size={14}/></div>
        <div>
          <div className="text-[9px] font-bold uppercase tracking-widest text-slate-400">Workspace</div>
          <div className="text-sm font-bold text-slate-800 leading-none mt-0.5">Task Delegation</div>
        </div>
      </div>
      <div className="ml-auto flex items-center gap-2 flex-wrap">
        <label className="text-[10px] text-slate-500 font-semibold flex items-center gap-1">
          <Calendar size={10}/> Month
        </label>
        <select
          value={selectedMonth}
          onChange={e=>setSelectedMonth(e.target.value)}
          className="text-[11px] bg-white border border-slate-200 rounded px-2 py-1 outline-none font-semibold text-slate-700 focus:border-blue-400"
        >
          <option value="ALL">All months</option>
          {(s.monthsList||[]).map(m=><option key={m} value={m}>{m}</option>)}
        </select>

        {/* [Phase D16] Owner filter dropdown — alternative to clicking an avatar.
            Only lists owners who actually have delegated tasks (computed from delegated[]). */}
        <label className="text-[10px] text-slate-500 font-semibold flex items-center gap-1">
          <User size={10}/> Owner
        </label>
        <select
          value={ownerFilter||""}
          onChange={e=>setOwnerFilter(e.target.value||null)}
          className="text-[11px] bg-white border border-slate-200 rounded px-2 py-1 outline-none font-semibold text-slate-700 focus:border-blue-400 max-w-[140px]"
        >
          <option value="">All owners</option>
          {ownersWithTasks.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}
        </select>

        {/* [Phase D16] Sort By dropdown — applied to the visible subset after all filters. */}
        <label className="text-[10px] text-slate-500 font-semibold flex items-center gap-1">
          <ArrowDown size={10}/> Sort
        </label>
        <select
          value={sortBy}
          onChange={e=>setSortBy(e.target.value)}
          className="text-[11px] bg-white border border-slate-200 rounded px-2 py-1 outline-none font-semibold text-slate-700 focus:border-blue-400"
        >
          <option value="due-asc">Due ↑ (nearest)</option>
          <option value="due-desc">Due ↓ (furthest)</option>
          <option value="priority">Priority</option>
          <option value="owner">Owner name</option>
          <option value="created">Created (newest)</option>
        </select>

        <div className="relative">
          <Search size={11} className="absolute left-2 top-1.5 text-slate-400"/>
          <input
            value={search} onChange={e=>setSearch(e.target.value)}
            placeholder="Search delegated tasks…"
            className="text-[11px] bg-white border border-slate-200 rounded pl-6 pr-2 py-1 outline-none w-44 focus:border-blue-400"
          />
        </div>

        {/* [Phase D16] Export CSV — reuses the existing component. Exports the visible filtered subset. */}
        <DownloadTasksCSVButton visibleTasks={filtered} state={s} currentUser={cu}/>
      </div>
    </div>

    {/* [Phase D16] Assigned-To pill — appears under the header row when an owner filter is active.
        Mirrors Image 2's "Assigned To: <name> ✕" pattern. Click ✕ to clear. */}
    {ownerFilter&&<div className="bg-emerald-50 border-b border-emerald-100 px-4 py-1.5 flex items-center justify-center gap-2">
      <span className="text-[11px] text-slate-600 font-semibold">Assigned To:</span>
      <span className="inline-flex items-center gap-1.5 text-[11px] text-emerald-700 font-bold">
        {memName(ownerFilter)}
        <button onClick={()=>setOwnerFilter(null)} className="ml-1 w-4 h-4 rounded-full bg-white border border-emerald-300 text-emerald-600 hover:bg-emerald-100 flex items-center justify-center" title="Clear owner filter">
          <X size={9}/>
        </button>
      </span>
    </div>}

    {/* HERO — three big delegation buttons */}
    <div className="px-4 py-6 bg-gradient-to-b from-white to-slate-50 border-b border-slate-100">
      <div className="max-w-5xl mx-auto">
        <div className="text-center mb-4">
          <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Select an option to assign a new task</div>
          <div className="text-base font-bold text-slate-800 mt-0.5">How would you like to delegate?</div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {choices.map(c=>{
            const Icon=c.icon;
            return <button
              key={c.id}
              onClick={c.onClick}
              className="group text-left rounded-2xl border-2 bg-white p-4 transition-all hover:shadow-lg hover:-translate-y-0.5"
              style={{borderColor:"#e2e8f0"}}
              onMouseEnter={e=>{e.currentTarget.style.borderColor=c.color;}}
              onMouseLeave={e=>{e.currentTarget.style.borderColor="#e2e8f0";}}
            >
              <div className="w-12 h-12 rounded-xl flex items-center justify-center mb-3 transition-transform group-hover:scale-110" style={{background:c.bg,color:c.color}}>
                <Icon size={22}/>
              </div>
              <div className="text-sm font-bold text-slate-800">{c.title}</div>
              <div className="text-[11px] text-slate-500 mt-1 leading-snug">{c.desc}</div>
              <div className="mt-3 inline-flex items-center gap-1 text-[10px] font-bold" style={{color:c.color}}>
                Choose <ArrowRight size={10}/>
              </div>
            </button>;
          })}
        </div>
      </div>
    </div>

    {/* Status filter pills */}
    <div className="px-4 pt-3 pb-2 bg-white border-b border-slate-100 flex items-center gap-3 flex-wrap">
      <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Delegated Tasks</div>
      <div className="flex items-center gap-1.5 flex-wrap">
        {statusPills.map(p=>{
          const n=counts[p.id];
          const active=statusFilter===p.id;
          return <button
            key={p.id}
            onClick={()=>setStatusFilter(p.id)}
            className="flex items-center gap-1.5 text-[10px] px-2.5 py-1 rounded-full font-semibold transition-all border"
            style={{
              background:active?p.color:"white",
              color:active?"white":p.color,
              borderColor:active?p.color:p.color+"55",
            }}
          >
            <span className="w-1.5 h-1.5 rounded-full" style={{background:active?"white":p.color}}/>
            {p.label} - {n}
          </button>;
        })}
      </div>
    </div>

    {/* Task list */}
    <div className="px-4 py-3 space-y-2">
      {filtered.length===0?<div className="text-center py-12 text-slate-400 text-xs">
        {delegated.length===0
          ?<>You haven't delegated any tasks yet. Pick one of the three options above to get started.</>
          :<>No tasks match this filter. Try a different status pill or month.</>
        }
      </div>:filtered.map(t=>{
        const init=memInit(t.owner);
        const ac=ownerColor(t.owner);
        const rel=relTime(t);
        const isOverdue=rel.includes("overdue");
        const tShort=t.id.replace(/^T-(SELF|AI|TPL|DEL)-/,"T-").slice(0,10);
        return <div key={t.id} className="bg-white rounded-xl border border-slate-200 px-3 py-2.5 flex items-center gap-3 hover:shadow-sm transition-all">
          {/* [Phase D16] Clickable avatar — sets ownerFilter to this owner. Hover ring telegraphs clickability. */}
          <button
            onClick={()=>setOwnerFilter(t.owner)}
            className="w-8 h-8 rounded-full flex items-center justify-center text-white text-[10px] font-bold shrink-0 hover:ring-2 hover:ring-violet-300 transition-shadow"
            style={{background:ac}}
            title={`Filter to ${memName(t.owner)}'s tasks`}
          >
            {init}
          </button>
          {/* [Phase D16] Clickable name — same drill-down as avatar. */}
          <button
            onClick={()=>setOwnerFilter(t.owner)}
            className="text-[11px] font-semibold text-slate-700 shrink-0 w-28 truncate text-left hover:text-violet-700 transition-colors"
            title={`Filter to ${memName(t.owner)}'s tasks`}
          >
            {memName(t.owner)}
          </button>
          <div className="text-[10px] text-slate-400 font-mono shrink-0" title={t.id}>{tShort}</div>
          <div className="text-xs text-slate-800 font-medium flex-1 min-w-0 truncate" title={t.name}>{t.name}</div>
          {/* [Phase D13] In Loop watcher chip — small violet eye icon + count, hover tooltip lists names. */}
          {Array.isArray(t.loopedIn)&&t.loopedIn.length>0&&(()=>{
            const names=t.loopedIn.map(wid=>s.teamMembers.find(m=>m.id===wid)?.name).filter(Boolean);
            return <span className="inline-flex items-center gap-0.5 text-[10px] text-violet-600 bg-violet-50 border border-violet-200 px-1.5 py-0.5 rounded-full font-semibold shrink-0" title={`In Loop: ${names.join(", ")}`}>
              <Eye size={9}/> {t.loopedIn.length}
            </span>;
          })()}
          {/* [Phase D14, D17] Attachment chip — clickable, opens download popover. */}
          {Array.isArray(t.attachments)&&t.attachments.length>0&&<AttachmentChip attachments={t.attachments} variant="pill"/>}
          {/* [Phase D15] Voice-note chip — clickable, opens click-to-play popover with native <audio controls>. */}
          {t.voiceNote&&t.voiceNote.dataUrl&&<VoiceChip voiceNote={t.voiceNote} variant="pill"/>}
          {rel&&<div className={`text-[10px] font-semibold shrink-0 ${isOverdue?"text-red-500":"text-emerald-600"}`}>
            {rel}
          </div>}
        </div>;
      })}
    </div>

    {/* ManualTaskForm — opened by the Manual card AND the AI handoff */}
    <ManualTaskForm
      open={adding}
      onClose={()=>{setAdding(false);setAiDraft(null);}}
      defaultMonth={selectedMonth==="ALL"?(s.monthsList?.[0]||CURRENT_MONTH):selectedMonth}
      defaultOwner={cu}
      defaultPriority={1}
      monthsList={s.monthsList}
      teamMembers={s.teamMembers}
      priorities={s.priorities}
      functionCombos={s.functionCombos||[]}
      businessFunctions={s.businessFunctions||[]}
      ideation={s.ideation||{}}
      currentUser={cu}
      selfMode={false}
      template={aiDraft}
      prefillSource={aiDraft?"ai":"template"}
      onSave={data=>{
        const fromAI=!!aiDraft;
        const task=buildTaskFromManualData(data,{
          currentUser:cu,
          teamMembers:s.teamMembers,
          functionCombos:s.functionCombos||[],
          idPrefix:fromAI?"T-AI-":"T-DEL-",
          category:"DELEGATED",
          templateId:null,
        });
        d({type:"ADD_TASK",task});
        setAdding(false);
        setAiDraft(null);
      }}
      onSaveAsTemplate={tplData=>{
        setAiTemplatePrefill(tplData);
        setAdding(false);
        setAiDraft(null);
      }}
    />

    {/* AIGenerateModal — opened by the AI card */}
    <AIGenerateModal
      open={aiOpen}
      onClose={()=>setAiOpen(false)}
      functionCombos={s.functionCombos||[]}
      priorities={s.priorities}
      teamMembers={s.teamMembers}
      defaultPriority={1}
      selfMode={false}
      onGenerated={draft=>{
        setAiDraft(draft);
        setAiOpen(false);
        setAdding(true);
      }}
    />

    {/* TemplateForm — only mounts after "Save as Template" from the AI flow */}
    <TemplateForm
      open={!!aiTemplatePrefill}
      onClose={()=>setAiTemplatePrefill(null)}
      functionCombos={s.functionCombos||[]}
      priorities={s.priorities}
      currentUser={cu}
      editing={null}
      prefillFromAI={aiTemplatePrefill}
      onSave={(tpl)=>{
        d({type:"ADD_TEMPLATE",template:tpl});
        setAiTemplatePrefill(null);
        setTemplateToast(`Template "${tpl.name||"untitled"}" saved — view it on the Task Templates tab.`);
        setTimeout(()=>setTemplateToast(""),4000);
      }}
    />

    {templateToast&&<div className="fixed top-4 right-4 z-[60] bg-emerald-600 text-white text-xs font-semibold px-4 py-2.5 rounded-lg shadow-lg flex items-center gap-2 max-w-sm">
      <CheckCircle2 size={14}/>
      <span className="leading-snug">{templateToast}</span>
    </div>}
  </div>;
}


/* ===== [Phase D1] DELEGATION ENTRY MODAL =====
   Three-button picker that fronts the rich task-creation flow. Replaces the
   direct path from "+ Add Task" → AddTaskForm with a stage-1 choice:

     · Assign New Task Manually  → ManualTaskForm                       [LIVE since D2]
     · Use Task Template          → directs to Task Templates tab        [LIVE since D6]
     · Generate with AI Prompt    → AIGenerateModal → ManualTaskForm     [LIVE since D7]

   Template choice still opens an inline notice (no dead-end click) — it directs
   the user to the Task Templates tab where the full library + [Use →] flow lives.
   AI choice closes this modal and opens AIGenerateModal directly.

   Wired into MyTasksTab. Annual Planner inline TasksSection quick-add stays
   as the fast path and does NOT route through this modal. */
function DelegationEntryModal({open, onClose, onPickManual, onPickAI, selfMode=false}){
  const[stub,setStub]=useState(null);  // null | "template" — only template stays a stub now
  // Reset stub whenever the modal closes/opens
  useEffect(()=>{if(!open)setStub(null);},[open]);
  if(!open)return null;

  const choices=[
    {
      id:"manual",
      title:selfMode?"Add New Task Manually":"Assign New Task Manually",
      desc:"Open the full task form. Fill in everything yourself — title, owner, dates, priority, recurrence.",
      icon:Edit3,
      color:"#2563eb",
      bg:"#eff6ff",
      onClick:()=>{onPickManual();onClose();}
    },
    {
      id:"template",
      title:"Use Task Template",
      desc:"Pick a saved template, edit the details, and assign. Faster than starting from scratch for repeat work.",
      icon:Copy,
      color:"#7c3aed",
      bg:"#f5f3ff",
      onClick:()=>setStub("template"),
      stubLabel:"Pick from the Task Templates tab — [Use →] on any card opens the prefilled form"
    },
    {
      id:"ai",
      title:"Generate with AI Prompt",
      desc:"Describe the task in natural language. AI drafts the title, checklist, function, priority — you edit and assign.",
      icon:Zap,
      color:"#0891b2",
      bg:"#ecfeff",
      onClick:()=>{if(onPickAI){onPickAI();onClose();}}
    },
  ];

  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4" onClick={onClose}>
    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden" onClick={e=>e.stopPropagation()}>
      <div className="px-5 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white flex items-center justify-between">
        <div>
          <div className="text-[9px] font-bold uppercase tracking-widest opacity-80">{selfMode?"Add Task":"Assign Task"}</div>
          <div className="text-sm font-bold">How would you like to create this task?</div>
        </div>
        <button onClick={onClose} className="text-white/80 hover:text-white shrink-0" aria-label="Close"><X size={18}/></button>
      </div>
      <div className="p-4 space-y-2">
        {choices.map(c=>{
          const Icon=c.icon;
          const isStub=stub===c.id;
          return <button
            key={c.id}
            onClick={c.onClick}
            className="w-full text-left rounded-xl border-2 p-3 transition-all hover:shadow-md"
            style={{
              background:isStub?c.bg:"white",
              borderColor:isStub?c.color:"#e2e8f0",
            }}
          >
            <div className="flex items-start gap-3">
              <div className="shrink-0 w-9 h-9 rounded-lg flex items-center justify-center" style={{background:c.bg,color:c.color}}>
                <Icon size={18}/>
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-bold text-slate-800">{c.title}</div>
                <div className="text-[10px] text-slate-500 mt-0.5 leading-snug">{c.desc}</div>
                {isStub&&<div className="mt-2 inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full" style={{background:c.color+"22",color:c.color}}>
                  <Clock size={9}/>
                  {c.stubLabel}
                </div>}
              </div>
            </div>
          </button>;
        })}
        {stub==="template"&&<div className="text-[10px] text-slate-500 text-center pt-1">
          Templates have their own tab — head to <span className="font-semibold text-purple-600">Task Templates</span> in the sidebar to browse and apply them.
        </div>}
      </div>
      <div className="px-4 py-3 bg-slate-50 border-t border-slate-100 flex justify-end">
        <button onClick={onClose} className="text-[11px] px-3 py-1.5 bg-white border border-slate-200 text-slate-600 rounded-lg hover:bg-slate-100 font-semibold">Cancel</button>
      </div>
    </div>
  </div>;
}

/* ===== [Phase D7] AI GENERATE MODAL =====
   Single-stage prompt → API → handoff modal. User describes a task in natural
   language, hits Generate, the artifact calls claude-sonnet-4-20250514 with a
   carefully scoped system prompt that includes ALL function combos, priorities,
   and frequencies. The model returns strict JSON which is normalised client-side
   into a template-shape object and handed back to the caller via onGenerated().

   The caller (MyTasksTab) takes that draft, opens ManualTaskForm with template={draft}
   and prefillSource="ai", so the user gets the full editing surface with everything
   prefilled. Save flow is otherwise identical to the manual / template paths.

   The model does NOT pick the owner — owner is always picked manually in the form.
   @-mentions in the prompt are a visual aid only, not passed to the model. This is
   intentional: AI hallucinating user IDs would cause silent assignment bugs.

   The modal stays open on any error so the user can retry without losing the prompt. */

// Build the system prompt — describes the JSON contract and lists all combos/priorities/freqs.
function buildAISystemPrompt(functionCombos, priorities){
  const comboLines = (functionCombos||[]).map(c =>
    `  - ${c.id}: ${c.bfShort} — ${c.subName} (${c.bfFull})`
  ).join("\n");
  const priLines = (priorities||[]).map(p =>
    `  - ${p.level} = ${p.label}`
  ).join("\n");
  return `You are a task drafting assistant for ASGx Workspace, an organisational planning tool. Convert the user's natural-language description into a single structured task.

AVAILABLE FUNCTION COMBOS (pick exactly one ID — semantic match to the task's domain):
${comboLines}

PRIORITY LEVELS:
${priLines}

RECURRENCE FREQUENCIES (pick one):
  - once       (one-off task — default if user doesn't say otherwise)
  - daily
  - weekly
  - fortnightly
  - monthly
  - quarterly
  - yearly

OUTPUT FORMAT — strict JSON, no markdown fences, no commentary, no preamble. Exact shape:
{
  "title": "string, max 80 chars, action-oriented (start with a verb)",
  "description": "string, 1-3 sentences explaining the why and what",
  "checklist": ["string", "string", ...],
  "functionComboId": "string, must exactly match one of the IDs above",
  "priority": 0,
  "frequency": "once"
}

CHECKLIST RULES:
  - 3-7 concrete sub-steps, each a clear actionable phrase
  - No numbering prefixes (no "1.", "Step 1:", etc.) — just the phrase
  - Order them in logical execution sequence

DEFAULTS WHEN UNCLEAR:
  - priority: 2 (Medium) unless the user signals urgency or low-importance
  - frequency: "once" unless the user mentions repeating cadence
  - functionComboId: pick the closest semantic match — never invent an ID

Respond ONLY with the JSON object. No other text.`;
}

// Normalise the model's JSON to the template-shape ManualTaskForm expects.
// Returns {name, description, functionComboId, priority, subTasks, recurrence, notes} or null if invalid.
function normaliseAIDraft(parsed, functionCombos, priorities, defaultPriority){
  if(!parsed||typeof parsed!=="object")return null;
  // Title and description are mandatory.
  const title=(parsed.title||"").toString().trim().slice(0,200);
  if(!title)return null;
  const description=(parsed.description||"").toString().trim();
  // Checklist — coerce to [{id, name, status}] shape (matching subTasks on tasks/templates).
  let subTasks=[];
  if(Array.isArray(parsed.checklist)){
    subTasks=parsed.checklist
      .filter(item=>typeof item==="string"&&item.trim())
      .slice(0,12)  // hard cap to avoid runaway lists
      .map((name,i)=>({id:"sub-ai-"+Date.now()+"-"+i,name:name.trim().slice(0,200),status:"Not Started"}));
  }
  // Function combo — only accept if it matches an ID we know about.
  const validCombo=(functionCombos||[]).find(c=>c.id===parsed.functionComboId);
  const functionComboId=validCombo?validCombo.id:null;
  // Priority — clamp to valid level set, fall back to default.
  const validLevels=(priorities||[]).map(p=>p.level);
  const priority=validLevels.includes(parsed.priority)?parsed.priority:(defaultPriority??2);
  // Recurrence — only build a recurrence object for non-"once" frequencies the engine accepts.
  const validFreqs=["daily","weekly","fortnightly","monthly","quarterly","yearly"];
  let recurrence=null;
  if(typeof parsed.frequency==="string"&&validFreqs.includes(parsed.frequency)){
    recurrence={freq:parsed.frequency,weekdays:[],stopped:false};
  }
  return{
    name:title,
    description,
    functionComboId,
    priority,
    subTasks,
    recurrence,
    notes:"",
  };
}

function AIGenerateModal({open, onClose, onGenerated, functionCombos, priorities, teamMembers, defaultPriority, selfMode=false}){
  const[prompt,setPrompt]=useState("");
  const[generating,setGenerating]=useState(false);
  const[error,setError]=useState("");
  const taRef=useRef(null);

  // Reset when modal opens. Don't reset on close — preserve last prompt in case user reopens immediately.
  useEffect(()=>{
    if(open){
      setError("");
      setGenerating(false);
      // Auto-focus textarea on open after a tick so the modal is mounted
      setTimeout(()=>taRef.current?.focus(),50);
    }
  },[open]);

  // [Phase D7] @-mention preview — purely visual. Match @word against teamMember names.
  // Not passed to the AI; the AI does not pick owner.
  const mentionMatches=useMemo(()=>{
    if(!prompt)return [];
    const re=/@(\w+)/g;
    const seen=new Set();
    const out=[];
    let m;
    while((m=re.exec(prompt))!==null){
      const tok=m[1].toLowerCase();
      (teamMembers||[]).forEach(mem=>{
        if(seen.has(mem.id))return;
        const nm=(mem.name||"").toLowerCase();
        const em=(mem.email||"").toLowerCase();
        if(nm.includes(tok)||em.startsWith(tok)){
          seen.add(mem.id);
          out.push(mem);
        }
      });
    }
    return out;
  },[prompt,teamMembers]);

  const handleGenerate=async()=>{
    const trimmed=prompt.trim();
    if(!trimmed){setError("Type a description first.");return;}
    setError("");
    setGenerating(true);
    try{
      const sys=buildAISystemPrompt(functionCombos,priorities);
      const res=await fetch("https://api.anthropic.com/v1/messages",{
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({
          model:"claude-sonnet-4-20250514",
          max_tokens:1000,
          system:sys,
          messages:[{role:"user",content:trimmed}],
        }),
      });
      if(!res.ok){
        setGenerating(false);
        setError(`AI service responded with an error (${res.status}).`);
        return;
      }
      const data=await res.json();
      // Find the first text block in the response content array.
      const textBlock=(data?.content||[]).find(b=>b.type==="text");
      const raw=textBlock?.text||"";
      // Strip any accidental markdown fences just in case.
      const cleaned=raw.trim().replace(/^```(?:json)?\s*/i,"").replace(/\s*```$/,"").trim();
      let parsed=null;
      try{parsed=JSON.parse(cleaned);}
      catch(e){
        setGenerating(false);
        setError("Couldn't parse AI response — try rephrasing your prompt.");
        return;
      }
      const draft=normaliseAIDraft(parsed,functionCombos,priorities,defaultPriority);
      if(!draft){
        setGenerating(false);
        setError("AI response was missing required fields — try rephrasing.");
        return;
      }
      // Stash the original prompt on the draft so the caller can reference it (e.g., for D8 template save).
      draft._aiPrompt=trimmed;
      setGenerating(false);
      onGenerated(draft);
    }catch(err){
      setGenerating(false);
      setError("Network error — please try again.");
    }
  };

  if(!open)return null;
  const charCount=prompt.length;
  const canSubmit=prompt.trim().length>0&&!generating;

  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4" onClick={generating?undefined:onClose}>
    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl overflow-hidden flex flex-col" onClick={e=>e.stopPropagation()}>
      {/* Header — cyan to match the "Generate with AI" button colour in DelegationEntryModal */}
      <div className="px-5 py-3 bg-gradient-to-r from-cyan-600 to-sky-600 text-white flex items-center justify-between">
        <div>
          <div className="text-[9px] font-bold uppercase tracking-widest opacity-80">{selfMode?"Add Task":"Assign Task"} · AI</div>
          <div className="text-sm font-bold flex items-center gap-1.5"><Zap size={13}/> Generate with AI prompt</div>
        </div>
        <button onClick={onClose} disabled={generating} className="text-white/80 hover:text-white shrink-0 disabled:opacity-40 disabled:cursor-not-allowed" aria-label="Close"><X size={18}/></button>
      </div>

      {/* Body */}
      <div className="px-5 py-4 space-y-3 bg-slate-50 flex-1 overflow-y-auto">
        <div>
          <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Describe the task</label>
          <textarea
            ref={taRef}
            value={prompt}
            onChange={e=>setPrompt(e.target.value)}
            disabled={generating}
            placeholder={'e.g. "Draft a Q3 sales review for the India team — pipeline movements, top 5 wins, key lessons. Need a 2-page memo by next Friday. Loop in @aarav."'}
            rows={6}
            maxLength={2000}
            className="mt-1 w-full text-xs bg-white border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-100 resize-none leading-relaxed disabled:bg-slate-100 disabled:text-slate-400"
            onKeyDown={e=>{
              // Cmd/Ctrl + Enter triggers generate
              if((e.metaKey||e.ctrlKey)&&e.key==="Enter"&&canSubmit){e.preventDefault();handleGenerate();}
            }}
          />
          <div className="mt-1 flex items-center justify-between">
            <div className="text-[9px] text-slate-400">
              Tip: be specific about deliverable, who's involved, and timing. The AI suggests title, checklist, function & priority — you edit before saving.
            </div>
            <div className={`text-[9px] tabular-nums ${charCount>1800?"text-amber-600 font-semibold":"text-slate-400"}`}>{charCount}/2000</div>
          </div>
        </div>

        {/* @-mention preview — visual only */}
        {mentionMatches.length>0&&<div className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5">
          <div className="text-[9px] font-semibold uppercase tracking-wider text-slate-500 mb-1">Mentioned (visual only — owner is picked in the form)</div>
          <div className="flex flex-wrap gap-1">
            {mentionMatches.slice(0,6).map(m=>{
              const initials=(m.name||"?").split(/\s+/).map(p=>p[0]).filter(Boolean).slice(0,2).join("").toUpperCase();
              return <span key={m.id} className="inline-flex items-center gap-1 text-[10px] bg-cyan-50 text-cyan-700 border border-cyan-200 px-1.5 py-0.5 rounded-full font-medium">
                <span className="w-3.5 h-3.5 rounded-full bg-cyan-200 text-cyan-800 text-[8px] font-bold flex items-center justify-center">{initials}</span>
                {m.name}
              </span>;
            })}
            {mentionMatches.length>6&&<span className="inline-flex items-center text-[10px] text-slate-500 px-1.5 py-0.5 font-medium">+{mentionMatches.length-6} more</span>}
          </div>
        </div>}

        {/* Error banner */}
        {error&&<div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 flex items-start gap-2">
          <AlertTriangle size={12} className="text-red-500 shrink-0 mt-0.5"/>
          <div className="text-[11px] text-red-700 leading-snug">{error}</div>
        </div>}

        {/* Loading state — informative, not just a spinner */}
        {generating&&<div className="rounded-lg border border-cyan-200 bg-cyan-50 px-3 py-2.5 flex items-center gap-2.5">
          <div className="w-3.5 h-3.5 rounded-full border-2 border-cyan-300 border-t-cyan-600 animate-spin shrink-0"/>
          <div className="text-[11px] text-cyan-800 font-medium">Drafting your task… (usually 3–6 seconds)</div>
        </div>}
      </div>

      {/* Footer */}
      <div className="px-4 py-3 bg-white border-t border-slate-100 flex items-center justify-between gap-2">
        <div className="text-[9px] text-slate-400 font-mono">⌘/Ctrl + ↵ to generate</div>
        <div className="flex items-center gap-2">
          <button onClick={onClose} disabled={generating} className="text-[11px] px-3 py-1.5 bg-white border border-slate-200 text-slate-600 rounded-lg hover:bg-slate-100 font-semibold disabled:opacity-40 disabled:cursor-not-allowed">Cancel</button>
          <button
            onClick={handleGenerate}
            disabled={!canSubmit}
            className="text-[11px] px-3 py-1.5 bg-cyan-600 hover:bg-cyan-700 text-white rounded-lg font-semibold flex items-center gap-1.5 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors"
          >
            {generating?<><div className="w-3 h-3 rounded-full border-2 border-white/40 border-t-white animate-spin"/>Drafting…</>:<><Zap size={11}/>Generate draft</>}
          </button>
        </div>
      </div>
    </div>
  </div>;
}

/* ===== [Phase D12 — Stage 1] RECURRENCE PICKER (extracted) =====
   Standalone, presentational component carved out of ManualTaskForm without
   any behaviour change. The recurrence STATE still lives in the parent — this
   component is a controlled UI surface that takes flat value+setter pairs and
   renders the same teal-themed card the user already knows from the manual
   form.

   Why flat props instead of a single value object: the parent already manages
   four independent useState hooks (repeatOn, repeatType, customWeekdays,
   recurrenceEndDate). Passing them through verbatim avoids any reshape on the
   way in or out, which means save logic, prefill logic, and the existing
   buildRecurrence() helper in ManualTaskForm stay untouched.

   Visual contract: identical to the inlined version it replaces — same teal
   accent (#0d9488), same SectionHeader treatment (markup inlined here so the
   component has no external helper dependency), same card chrome, same chip
   layout, same Mon-Sun weekday order, same live cadence preview.

   Reuse target: <QuickDelegateForm> in Stage 2 of this phase. TemplateForm
   keeps its own private recurrence section in this stage — that's a separate
   refactor we'll do once QuickDelegateForm has shaken out the API. */
function RecurrencePicker({
  repeatOn, setRepeatOn,
  repeatType, setRepeatType,
  customWeekdays, setCustomWeekdays,
  recurrenceEndDate, setRecurrenceEndDate,
  dueDate,
  sectionNumber="4",
  color="#0d9488",
  title="Recurrence",
}){
  // Inlined SectionHeader markup — kept identical to the helper used inside
  // ManualTaskForm so the visual is byte-for-byte the same.
  const Header=(
    <div className="flex items-center gap-2 mb-2">
      <div className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold" style={{background:color+"22",color}}>{sectionNumber}</div>
      <RotateCcw size={12} style={{color}}/>
      <div className="text-[10px] font-bold uppercase tracking-widest" style={{color}}>{title}</div>
      <div className="flex-1 h-px" style={{background:color+"22"}}/>
    </div>
  );

  return <div className="bg-white rounded-xl border border-slate-200 p-3">
    <div className="flex items-center justify-between mb-2">
      {Header}
      <button onClick={()=>setRepeatOn(v=>!v)} className="shrink-0 text-[10px] font-semibold flex items-center gap-1 px-2 py-0.5 rounded-full border" style={{
        background:repeatOn?color:"white",
        color:repeatOn?"white":"#64748b",
        borderColor:repeatOn?color:"#cbd5e1",
      }}>
        <span className="w-2 h-2 rounded-full" style={{background:repeatOn?"white":"#cbd5e1"}}/>
        {repeatOn?"Repeats":"One-time"}
      </button>
    </div>

    {!repeatOn
      ?<div className="text-[10px] text-slate-400 italic">Toggle on to set up a recurring schedule. Default is a one-time task.</div>
      :<div className="space-y-2">
          {/* Type chips */}
          <div>
            <div className="text-[9px] text-slate-400 mb-1 uppercase tracking-wider">Repeat type</div>
            <div className="flex flex-wrap gap-1">
              {[
                {id:"daily",label:"Daily"},
                {id:"weekly",label:"Weekly"},
                {id:"fortnightly",label:"Fortnightly"},
                {id:"monthly",label:"Monthly"},
                {id:"quarterly",label:"Quarterly"},
                {id:"yearly",label:"Annual"},
                {id:"custom",label:"Custom"},
              ].map(t=>{
                const on=repeatType===t.id;
                return <button key={t.id} onClick={()=>setRepeatType(t.id)}
                  className="text-[10px] px-2.5 py-1 rounded-lg border-2 font-semibold transition-all"
                  style={{
                    background:on?color:"white",
                    color:on?"white":color,
                    borderColor:color,
                  }}>{t.label}</button>;
              })}
            </div>
          </div>

          {/* Custom weekday picker — only shown when type is custom */}
          {repeatType==="custom"&&<div>
            <div className="text-[9px] text-slate-400 mb-1 uppercase tracking-wider">On these days</div>
            <div className="flex gap-1">
              {/* Display order Mon-Sun (1,2,3,4,5,6,0) but store JS weekday ints */}
              {[
                {n:1,letter:"M"},
                {n:2,letter:"T"},
                {n:3,letter:"W"},
                {n:4,letter:"T"},
                {n:5,letter:"F"},
                {n:6,letter:"S"},
                {n:0,letter:"S"},
              ].map((d,i)=>{
                const on=customWeekdays.includes(d.n);
                return <button key={i} onClick={()=>setCustomWeekdays(p=>on?p.filter(x=>x!==d.n):[...p,d.n])}
                  className="w-7 h-7 rounded-full text-[10px] font-bold border-2 transition-all"
                  style={{
                    background:on?color:"white",
                    color:on?"white":"#64748b",
                    borderColor:on?color:"#cbd5e1",
                  }}>{d.letter}</button>;
              })}
            </div>
          </div>}

          {/* End date */}
          <div>
            <div className="text-[9px] text-slate-400 mb-0.5 uppercase tracking-wider">End date (optional)</div>
            <div className="flex items-center gap-2">
              <input type="date" value={recurrenceEndDate} min={dueDate||undefined}
                onChange={e=>setRecurrenceEndDate(e.target.value)}
                className="flex-1 text-xs bg-white border border-slate-200 rounded-lg px-2 py-1.5 outline-none focus:border-teal-400"/>
              {recurrenceEndDate&&<button onClick={()=>setRecurrenceEndDate("")}
                className="text-[10px] text-slate-400 hover:text-red-500 px-2 py-1">Clear</button>}
            </div>
            {!recurrenceEndDate&&<div className="text-[10px] text-slate-400 italic mt-0.5">No end date — repeats indefinitely.</div>}
          </div>

          {/* Live cadence preview */}
          {(()=>{
            const dayNames=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
            const shortNames=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
            let preview="";
            if(repeatType==="daily")preview="Repeats every day";
            else if(repeatType==="weekly"){
              const wd=dueDate?new Date(dueDate+"T00:00:00").getDay():null;
              preview=wd===null?"Repeats every week":`Repeats every ${dayNames[wd]}`;
            }
            else if(repeatType==="fortnightly")preview="Repeats every 2 weeks";
            else if(repeatType==="monthly"){
              const dom=dueDate?new Date(dueDate+"T00:00:00").getDate():null;
              preview=dom?`Repeats on day ${dom} of each month`:"Repeats every month";
            }
            else if(repeatType==="quarterly")preview="Repeats every 3 months";
            else if(repeatType==="yearly")preview="Repeats every year";
            else if(repeatType==="custom"){
              if(!customWeekdays.length)preview="Pick at least one weekday";
              else{
                const labels=[1,2,3,4,5,6,0].filter(n=>customWeekdays.includes(n)).map(n=>shortNames[n]);
                preview=`Repeats on ${labels.join(", ")}`;
              }
            }
            if(recurrenceEndDate)preview+=` · until ${recurrenceEndDate}`;
            const isWarn=repeatType==="custom"&&!customWeekdays.length;
            return <div className="text-[10px] italic flex items-center gap-1 pt-1" style={{color:isWarn?"#d97706":color}}>
              {isWarn?<AlertTriangle size={10}/>:<RotateCcw size={10}/>}
              {preview}
            </div>;
          })()}
        </div>
    }
  </div>;
}


/* ===== [Phase D2] MANUAL TASK FORM =====
   Full-screen modal for creating a task manually. Replaces the older AddTaskForm
   as the entry point reached via DelegationEntryModal → "Assign New Task Manually".

   Sections:
     1. Core           — Title (required), Description
     2. Assignment     — Owner (locked in selfMode), Manager loop-in, Priority chips
     3. Schedule       — Due Date+time, Start Date+time, Hours, Month, Week
     4. Categorization — Function combo, Linked Goal, Linked Plan
     5. Checklist      — add/remove/reorder subtasks
     6. Attachments    — stub (greyed out, "coming soon")
     7. Notes          — plain textarea

   Recurrence is intentionally NOT here — D3 will add it. A small footer badge
   announces this so users know it's coming.

   Auto-derivations:
     · Month auto-fills from Due Date when Due Date changes and user hasn't
       manually overridden Month.
     · Linked Goal list filters to the picked function combo's BF/SF when set;
       otherwise shows all goals across all SFs.

   Save shape: returns ALL fields needed by the ADD_TASK call site, in a single
   object passed to onSave. Caller is responsible for stamping id/category/etc. */
function ManualTaskForm({open, onClose, onSave, onSaveAsTemplate, defaultMonth, defaultOwner, defaultPriority,
                          monthsList, teamMembers, priorities, functionCombos, businessFunctions,
                          ideation, currentUser, selfMode=false, template=null, prefillSource="template"}){
  // ── Form state ──
  const[title,setTitle]=useState("");
  const[description,setDescription]=useState("");
  const[owner,setOwner]=useState(defaultOwner||"");
  const[manager,setManager]=useState("");
  const[priority,setPriority]=useState(defaultPriority??1);
  const[ddate,setDdate]=useState("");
  const[dtime,setDtime]=useState("");
  const[sdate,setSdate]=useState("");
  const[stime,setStime]=useState("");
  const[hours,setHours]=useState(2);
  const[month,setMonth]=useState(defaultMonth||"");
  const[monthAuto,setMonthAuto]=useState(true);  // tracks whether month is auto-derived from due date
  const[week,setWeek]=useState(1);
  const[functionComboId,setFunctionComboId]=useState(null);
  const[parentGoalId,setParentGoalId]=useState("");
  const[parentPlanId,setParentPlanId]=useState("");
  const[checklist,setChecklist]=useState([]);   // [{id, name}]
  const[checklistDraft,setChecklistDraft]=useState("");
  const[notes,setNotes]=useState("");
  // [Phase D3] Recurrence state. Toggle gates the picker. Type maps directly to engine freq.
  // 'yearly' is shown in UI as 'Annual' per roadmap labelling.
  const[repeatOn,setRepeatOn]=useState(false);
  const[repeatType,setRepeatType]=useState("daily");
  const[customWeekdays,setCustomWeekdays]=useState([]);  // [0..6]; 0=Sun, 1=Mon, ...
  const[recurrenceEndDate,setRecurrenceEndDate]=useState("");
  // [Phase D9] Reminders state — array of {offsetMinutes, channel}.
  // Channel always "app" until D10 (WhatsApp). Set via toggle chips in section 5.
  const[reminders,setReminders]=useState([]);
  // [Phase D13] Watchers state — array of member IDs (loopedIn on the saved task).
  // Read-only CCs, no approval power. Excluded automatically: owner + reviewer.
  const[loopedIn,setLoopedIn]=useState([]);
  // [Phase D13] Watcher picker popover open state (anchored to the "+ Add Watcher" button).
  const[watcherPickerOpen,setWatcherPickerOpen]=useState(false);
  const[watcherSearch,setWatcherSearch]=useState("");
  // [Phase D14] Attachments state — array of {id,name,size,mime,dataUrl,addedAt}.
  // attachmentError is a transient message shown below the picker when validation fails.
  const[attachments,setAttachments]=useState([]);
  const[attachmentError,setAttachmentError]=useState("");
  // [Phase D15] Voice note state.
  // voiceNote: null OR {dataUrl, mime, size, durationMs, recordedAt} — what eventually saves on the task.
  // voiceRecState: 'idle' | 'requesting' | 'recording' | 'denied' | 'error'.
  // voiceElapsedMs: live-ticking duration during recording (updates every 250 ms via interval ref).
  // voiceError: transient inline error string; auto-clears after 5 s.
  // The MediaRecorder + MediaStream + interval handles live in refs (not state) so the
  // recording loop doesn't trigger React re-renders on every event-listener registration.
  const[voiceNote,setVoiceNote]=useState(null);
  const[voiceRecState,setVoiceRecState]=useState("idle");
  const[voiceElapsedMs,setVoiceElapsedMs]=useState(0);
  const[voiceError,setVoiceError]=useState("");
  const voiceRecorderRef=useRef(null);   // MediaRecorder instance
  const voiceStreamRef=useRef(null);     // MediaStream from getUserMedia (for explicit track.stop)
  const voiceChunksRef=useRef([]);       // Blob chunks accumulated via ondataavailable
  const voiceStartRef=useRef(0);         // performance.now() at record start, for accurate duration
  const voiceTickRef=useRef(null);       // setInterval handle for the elapsed-ms ticker

  // Reset on open/close so each invocation starts clean.
  useEffect(()=>{
    if(open){
      setTitle("");setDescription("");
      setOwner(defaultOwner||"");
      setManager("");
      setPriority(defaultPriority??1);
      setDdate("");setDtime("");setSdate("");setStime("");
      setHours(2);
      setMonth(defaultMonth||"");setMonthAuto(true);
      setWeek(1);
      setFunctionComboId(null);
      setParentGoalId("");setParentPlanId("");
      setChecklist([]);setChecklistDraft("");
      setNotes("");
      // [Phase D3] Reset recurrence to defaults on each open.
      setRepeatOn(false);
      setRepeatType("daily");
      setCustomWeekdays([]);
      setRecurrenceEndDate("");
      // [Phase D9] Reset reminders on each open.
      setReminders([]);
      // [Phase D13] Reset watchers on each open. Templates do not prefill watchers.
      setLoopedIn([]);
      setWatcherPickerOpen(false);
      setWatcherSearch("");
      // [Phase D14] Reset attachments on each open. Templates do not prefill attachments.
      setAttachments([]);
      setAttachmentError("");
      // [Phase D15] Reset voice note on each open. Templates do not prefill voice notes.
      setVoiceNote(null);
      setVoiceRecState("idle");
      setVoiceElapsedMs(0);
      setVoiceError("");
      // [Phase D6] If opened with a template, override the relevant defaults.
      // Only fields that make sense to inherit — owner / dates / hours / manager
      // stay at form defaults because those are pick-at-instantiation values.
      if(template){
        setTitle(template.name||"");
        setDescription(template.description||"");
        setFunctionComboId(template.functionComboId||null);
        setPriority(template.priority??(defaultPriority??1));
        setNotes(template.notes||"");
        // Generate fresh checklist ids so multiple instantiations don't collide
        if(Array.isArray(template.subTasks)&&template.subTasks.length){
          setChecklist(template.subTasks.map((s,i)=>({
            id:"sub-"+Date.now()+"-"+i,
            name:s.name||"",
            status:"Not Started",
          })));
        }
        // Recurrence prefill — invert the buildRecurrence logic from D3/D5
        const r=template.recurrence;
        if(r&&r.freq&&r.freq!=="once"){
          setRepeatOn(true);
          setRepeatType(r.freq);
          setCustomWeekdays(Array.isArray(r.weekdays)?r.weekdays:[]);
          setRecurrenceEndDate(r.endDate||"");
        }
        // [Phase D9] Reminders prefill — copy template/AI reminders into form state.
        // Each entry is normalised to {offsetMinutes, channel:"app"} just in case the source data
        // is malformed. Invalid offsets are silently dropped.
        if(Array.isArray(template.reminders)&&template.reminders.length){
          const validMins=REMINDER_OFFSETS.map(o=>o.minutes);
          setReminders(template.reminders
            .filter(r=>r&&validMins.includes(r.offsetMinutes))
            .map(r=>({offsetMinutes:r.offsetMinutes,channel:r.channel||"app"})));
        }
      }
    }
  },[open,defaultMonth,defaultOwner,defaultPriority,template]);

  // Auto-derive month from due date when user hasn't manually overridden it.
  useEffect(()=>{
    if(!ddate||!monthAuto)return;
    const m=monthFromDate(ddate, monthsList||[]);
    if(m&&m!==month)setMonth(m);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[ddate]);

  // [Phase D13] Defensive cleanup: if Owner or Reviewer changes to someone who is currently
  // a watcher, remove them from the watchers list automatically. The picker also filters
  // them out, but state can drift if you add a watcher then later promote them to owner/reviewer.
  useEffect(()=>{
    const ownerId=selfMode?currentUser:owner;
    setLoopedIn(p=>p.filter(id=>id&&id!==ownerId&&id!==manager));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[owner,manager,selfMode,currentUser]);

  // [Phase D14] Attachment handler — validates size + mime, reads as data URL, appends to state.
  // Async errors surface via setAttachmentError (cleared after 5 s). Multiple files can be selected
  // at once; each is validated independently and successful ones are added in order.
  const handleAttachmentPick=(e)=>{
    const files=Array.from(e.target.files||[]);
    e.target.value="";  // allow re-picking the same file later
    if(!files.length)return;
    setAttachmentError("");
    files.forEach(file=>{
      if(file.size>ATTACHMENT_MAX_BYTES){
        setAttachmentError(`"${file.name}" is ${formatBytes(file.size)} — over the ${formatBytes(ATTACHMENT_MAX_BYTES)} limit.`);
        return;
      }
      if(file.type&&!ATTACHMENT_ALLOWED_MIMES.has(file.type)){
        setAttachmentError(`"${file.name}" — file type not allowed (${file.type||"unknown"}). Try PDF, image, Office doc, or text.`);
        return;
      }
      const reader=new FileReader();
      reader.onload=(ev)=>{
        const dataUrl=ev.target?.result;
        if(typeof dataUrl!=="string"){
          setAttachmentError(`Failed to read "${file.name}".`);
          return;
        }
        setAttachments(p=>[...p,{
          id:"ATT-"+Date.now()+"-"+Math.random().toString(36).slice(2,7),
          name:file.name,
          size:file.size,
          mime:file.type||"",
          dataUrl,
          addedAt:Date.now(),
        }]);
      };
      reader.onerror=()=>{setAttachmentError(`Failed to read "${file.name}".`);};
      reader.readAsDataURL(file);
    });
  };
  // Auto-clear the error message after a short delay so it doesn't linger.
  useEffect(()=>{
    if(!attachmentError)return;
    const t=setTimeout(()=>setAttachmentError(""),5000);
    return()=>clearTimeout(t);
  },[attachmentError]);

  // [Phase D15] Voice note — recorder lifecycle.
  // Hard rule: every exit path must stop the MediaStream's tracks so the browser mic indicator
  // turns off. We centralise that in stopStream() and call it everywhere.
  const stopVoiceStream=()=>{
    try{
      if(voiceStreamRef.current){
        voiceStreamRef.current.getTracks().forEach(t=>{try{t.stop();}catch{}});
        voiceStreamRef.current=null;
      }
    }catch{}
    if(voiceTickRef.current){clearInterval(voiceTickRef.current);voiceTickRef.current=null;}
  };

  // Auto-clear the voice error message after 5 s, same pattern as attachmentError.
  useEffect(()=>{
    if(!voiceError)return;
    const t=setTimeout(()=>setVoiceError(""),5000);
    return()=>clearTimeout(t);
  },[voiceError]);

  // Component unmount / form close cleanup. If the user closes the modal mid-recording,
  // we must release the mic. The !open guard below will unmount the form body but the
  // ManualTaskForm function itself stays mounted; we run cleanup on every change of `open`.
  useEffect(()=>{
    if(!open){
      // Form just closed — abort any in-flight recording and release the mic.
      if(voiceRecorderRef.current&&voiceRecorderRef.current.state!=="inactive"){
        try{voiceRecorderRef.current.stop();}catch{}
      }
      voiceRecorderRef.current=null;
      voiceChunksRef.current=[];
      stopVoiceStream();
    }
    return()=>{
      // True unmount — same cleanup.
      if(voiceRecorderRef.current&&voiceRecorderRef.current.state!=="inactive"){
        try{voiceRecorderRef.current.stop();}catch{}
      }
      voiceRecorderRef.current=null;
      voiceChunksRef.current=[];
      stopVoiceStream();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[open]);

  // Pick the first MediaRecorder-supported MIME from our preferred list. "" sentinel = let browser default.
  const pickVoiceMime=()=>{
    if(typeof window==="undefined"||typeof window.MediaRecorder==="undefined")return "";
    for(const m of VOICE_NOTE_PREFERRED_MIMES){
      if(!m)return ""; // empty sentinel — caller should construct MediaRecorder without mimeType option
      try{if(window.MediaRecorder.isTypeSupported(m))return m;}catch{}
    }
    return "";
  };

  const startVoiceRecording=async()=>{
    if(voiceRecState==="recording"||voiceRecState==="requesting")return;
    if(typeof navigator==="undefined"||!navigator.mediaDevices?.getUserMedia){
      setVoiceRecState("error");
      setVoiceError("Recording not supported in this browser.");
      return;
    }
    if(typeof window.MediaRecorder==="undefined"){
      setVoiceRecState("error");
      setVoiceError("MediaRecorder API not supported in this browser.");
      return;
    }
    setVoiceRecState("requesting");
    setVoiceError("");
    let stream;
    try{
      stream=await navigator.mediaDevices.getUserMedia({audio:true});
    }catch(err){
      // Most common: NotAllowedError (denied) / NotFoundError (no device).
      const name=err&&err.name||"";
      if(name==="NotAllowedError"||name==="SecurityError"){
        setVoiceRecState("denied");
      }else{
        setVoiceRecState("error");
        setVoiceError(name==="NotFoundError"?"No microphone found.":"Microphone unavailable. Try again.");
      }
      return;
    }
    voiceStreamRef.current=stream;
    voiceChunksRef.current=[];
    const mime=pickVoiceMime();
    let rec;
    try{
      rec=mime?new window.MediaRecorder(stream,{mimeType:mime}):new window.MediaRecorder(stream);
    }catch{
      // Edge case — constructor threw. Release stream + report.
      stopVoiceStream();
      setVoiceRecState("error");
      setVoiceError("Couldn't start recorder. Try a different browser.");
      return;
    }
    voiceRecorderRef.current=rec;
    rec.ondataavailable=(ev)=>{if(ev.data&&ev.data.size>0)voiceChunksRef.current.push(ev.data);};
    rec.onerror=()=>{
      setVoiceRecState("error");
      setVoiceError("Recording error. Try again.");
      stopVoiceStream();
    };
    rec.onstop=()=>{
      // Build blob from accumulated chunks. Compute final duration from start timestamp
      // (more accurate than the ticker, which only updates every 250 ms).
      const finalMs=Math.max(0,Math.round(performance.now()-voiceStartRef.current));
      const chunks=voiceChunksRef.current.slice();
      voiceChunksRef.current=[];
      const blobMime=mime||(chunks[0]&&chunks[0].type)||"audio/webm";
      const blob=new Blob(chunks,{type:blobMime});
      stopVoiceStream();
      // Size guard — if we somehow exceed the cap, reject and revert to idle.
      if(blob.size>VOICE_NOTE_MAX_BYTES){
        setVoiceRecState("idle");
        setVoiceElapsedMs(0);
        setVoiceError(`Recording too large (${formatBytes(blob.size)} > ${formatBytes(VOICE_NOTE_MAX_BYTES)}). Try a shorter note.`);
        return;
      }
      // Empty / instant-stop guard — drop the recording silently and revert to idle.
      if(blob.size===0||finalMs<300){
        setVoiceRecState("idle");
        setVoiceElapsedMs(0);
        return;
      }
      // Convert to base64 data URL for inline storage on the task.
      const reader=new FileReader();
      reader.onload=(ev)=>{
        const dataUrl=ev.target?.result;
        if(typeof dataUrl!=="string"){
          setVoiceRecState("error");
          setVoiceError("Failed to encode recording.");
          return;
        }
        setVoiceNote({
          dataUrl,
          mime:blobMime,
          size:blob.size,
          durationMs:finalMs,
          recordedAt:Date.now(),
        });
        setVoiceRecState("idle");
        setVoiceElapsedMs(0);
      };
      reader.onerror=()=>{
        setVoiceRecState("error");
        setVoiceError("Failed to read recording.");
      };
      reader.readAsDataURL(blob);
    };
    // Start recording. Timeslice 1000 ms so chunks land regularly — useful if the user kills the tab.
    voiceStartRef.current=performance.now();
    setVoiceElapsedMs(0);
    voiceTickRef.current=setInterval(()=>{
      const elapsed=performance.now()-voiceStartRef.current;
      setVoiceElapsedMs(elapsed);
      // Hard duration cutoff — auto-stop the recorder. The onstop handler then handles the rest.
      if(elapsed>=VOICE_NOTE_MAX_DURATION_MS){
        try{rec.stop();}catch{}
      }
    },250);
    try{
      rec.start(1000);
    }catch{
      stopVoiceStream();
      voiceRecorderRef.current=null;
      setVoiceRecState("error");
      setVoiceError("Couldn't start recorder. Try again.");
      return;
    }
    setVoiceRecState("recording");
  };

  const stopVoiceRecording=()=>{
    const rec=voiceRecorderRef.current;
    if(!rec)return;
    if(rec.state==="inactive")return;
    try{rec.stop();}catch{}
    // onstop handler does the rest (including stopVoiceStream + state transitions).
  };

  const deleteVoiceNote=()=>{
    setVoiceNote(null);
    setVoiceElapsedMs(0);
    setVoiceError("");
  };

  // Re-record while a voice note already exists: discard the saved note then start a new recording.
  const reRecordVoiceNote=()=>{
    setVoiceNote(null);
    setVoiceElapsedMs(0);
    startVoiceRecording();
  };

  // Retry path from the "denied" state — re-prompts permission. Useful if user fixed browser settings.
  const retryVoiceRecording=()=>{
    setVoiceRecState("idle");
    setVoiceError("");
  };

  // ── Derived data ──
  // [Phase D15 fix] These three derivations + the two useMemo hooks below MUST live above
  // the `if(!open)return null;` line. They used to sit just below it, which meant the
  // useMemo hooks only fired when the form was open — making the hook count differ between
  // renders (closed=N hooks, open=N+2). That violates the Rules of Hooks and triggers
  // React error #310 ("Rendered more hooks than during the previous render") the moment the
  // form first opens. The bug existed since D2 but was masked by render timing until D15
  // added enough adjacent hooks (4 useState + 5 useRef + 2 useEffect) to surface it consistently.
  const combo=(functionCombos||[]).find(c=>c.id===functionComboId);
  // Goals flat list — filtered by combo's BF/SF when a combo is picked.
  const goalOptions=useMemo(()=>{
    const out=[];
    (businessFunctions||[]).forEach(bf=>{
      (bf.subFunctions||[]).forEach(sf=>{
        (sf.goals||[]).forEach(g=>{
          if(combo){
            // Filter: same BF; SF name match if combo's subName aligns with SF name (best-effort).
            if(bf.id!==combo.bfId)return;
          }
          out.push({id:g.id, name:g.name, bfShort:bf.name, sfName:sf.name});
        });
      });
    });
    return out;
  },[businessFunctions,combo]);
  // Plans = Big Block cards across all columns of the current FY.
  const planOptions=useMemo(()=>{
    const fy=ideation?.currentFY;
    if(!fy)return[];
    const cols=ideation?.years?.[fy]?.columns||[];
    const out=[];
    cols.forEach(col=>{
      (col.cards||[]).forEach(card=>{
        out.push({id:card.id, title:card.title, colName:col.name});
      });
    });
    return out;
  },[ideation]);

  if(!open)return null;

  // ── Checklist handlers ──
  const addChecklistItem=()=>{
    const t=checklistDraft.trim();
    if(!t)return;
    setChecklist(p=>[...p,{id:"sub-"+Date.now()+"-"+p.length,name:t,status:"Not Started"}]);
    setChecklistDraft("");
  };
  const removeChecklistItem=id=>setChecklist(p=>p.filter(x=>x.id!==id));
  const moveChecklistItem=(id,dir)=>setChecklist(p=>{
    const i=p.findIndex(x=>x.id===id);
    if(i<0)return p;
    const j=i+dir;
    if(j<0||j>=p.length)return p;
    const arr=[...p];[arr[i],arr[j]]=[arr[j],arr[i]];return arr;
  });

  // ── Save ──
  const canSave=title.trim().length>0 && (selfMode || owner);
  const save=()=>{
    if(!canSave)return;
    // [Phase D3] Build recurrence from form state. Toggle off OR type 'once' → null.
    const buildRecurrence=()=>{
      if(!repeatOn||repeatType==="once")return null;
      const dom=ddate?new Date(ddate+"T00:00:00").getDate():null;
      return{
        freq:repeatType,
        ...(repeatType==="custom"?{weekdays:customWeekdays}:{}),
        ...((repeatType==="monthly"||repeatType==="quarterly")&&dom?{dayOfMonth:dom}:{}),
        ...(recurrenceEndDate?{endDate:recurrenceEndDate}:{}),
        stopped:false,
      };
    };
    onSave({
      name:title.trim(),
      description:description.trim(),
      owner: selfMode ? currentUser : owner,
      managerId: manager||null,
      priority,
      ddate:ddate||null, dtime:dtime||null,
      sdate:sdate||null, stime:stime||null,
      hours,
      month: month || (monthsList||[])[0] || "",
      week,
      functionComboId: functionComboId||null,
      parentGoalId: parentGoalId||null,
      parentPlanId: parentPlanId||null,
      subTasks: checklist,
      notes:notes.trim(),
      recurrence: buildRecurrence(),
      // [Phase D9] Reminders array — passed through to buildTaskFromManualData.
      reminders:reminders.slice(),
      // [Phase D13] Watchers array — passed through to buildTaskFromManualData.
      // Filter to only keep IDs that aren't the owner or reviewer (defensive — UI already prevents this).
      loopedIn:loopedIn.filter(id=>id&&id!==(selfMode?currentUser:owner)&&id!==manager),
      // [Phase D14] Attachments array — passed through to buildTaskFromManualData.
      attachments:attachments.slice(),
      // [Phase D15] Voice note — single object or null. buildTaskFromManualData filters
      // malformed entries, so passing null is the same as not passing it.
      voiceNote,
    });
  };

  // [Phase D8] Save the current form state as a template (only used in AI flow).
  // Builds a template-shape object — drops owner/dates/hours/manager since templates don't carry those.
  // Recurrence is reused as-is. Caller (MyTasksTab) opens TemplateForm with prefillFromAI = this object.
  const saveAsTemplate=()=>{
    if(!title.trim()||!functionComboId){return;}  // Same guards as the regular save
    const buildRecurrence=()=>{
      if(!repeatOn||repeatType==="once")return null;
      const dom=ddate?new Date(ddate+"T00:00:00").getDate():null;
      return{
        freq:repeatType,
        ...(repeatType==="custom"?{weekdays:customWeekdays}:{}),
        ...((repeatType==="monthly"||repeatType==="quarterly")&&dom?{dayOfMonth:dom}:{}),
        ...(recurrenceEndDate?{endDate:recurrenceEndDate}:{}),
        stopped:false,
      };
    };
    onSaveAsTemplate({
      name:title.trim(),
      description:description.trim(),
      functionComboId: functionComboId||null,
      priority,
      subTasks: checklist,
      notes:notes.trim(),
      recurrence: buildRecurrence(),
      reminders: reminders.slice(),
    });
  };

  // ── Render helpers ──
  const SectionHeader=({n,title:t,icon:Icon,color})=>(
    <div className="flex items-center gap-2 mb-2">
      <div className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold" style={{background:color+"22",color}}>{n}</div>
      <Icon size={12} style={{color}}/>
      <div className="text-[10px] font-bold uppercase tracking-widest" style={{color}}>{t}</div>
      <div className="flex-1 h-px" style={{background:color+"22"}}/>
    </div>
  );

  const ownerMember=teamMembers.find(m=>m.id===(selfMode?currentUser:owner));

  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-3 sm:p-6" onClick={onClose}>
    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden" onClick={e=>e.stopPropagation()}>
      {/* Sticky header */}
      <div className="px-5 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white flex items-center justify-between shrink-0">
        <div className="min-w-0">
          <div className="text-[9px] font-bold uppercase tracking-widest opacity-80">{selfMode?"New Self Task":"New Task"} · {prefillSource==="ai"?"AI Draft":"Manual"}</div>
          <div className="text-sm font-bold">{template?(prefillSource==="ai"?"Review the AI draft":"Edit then assign"):"Fill in the details"}</div>
          {/* [Phase D6/D7] Prefill indicator — varies on prefillSource */}
          {template&&prefillSource==="template"&&<div className="mt-1 inline-flex items-center gap-1 text-[9px] font-semibold bg-white/20 px-2 py-0.5 rounded-full">
            <Copy size={9}/> From template: {template.name||"untitled"}
          </div>}
          {template&&prefillSource==="ai"&&<div className="mt-1 inline-flex items-center gap-1 text-[9px] font-semibold bg-cyan-400/30 px-2 py-0.5 rounded-full">
            <Zap size={9}/> AI-drafted — review & edit before saving
          </div>}
        </div>
        <button onClick={onClose} className="text-white/80 hover:text-white shrink-0 ml-2" aria-label="Close"><X size={18}/></button>
      </div>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5 bg-slate-50">

        {/* 1. Core */}
        <div className="bg-white rounded-xl border border-slate-200 p-3">
          <SectionHeader n="1" title="Core" icon={FileText} color="#2563eb"/>
          <input autoFocus value={title} onChange={e=>setTitle(e.target.value)}
            placeholder="Task title (required)"
            className="w-full text-sm font-semibold bg-white border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-blue-400 mb-2"/>
          <textarea value={description} onChange={e=>setDescription(e.target.value)}
            placeholder="Description — what does &quot;done&quot; look like? (optional)"
            rows={3}
            className="w-full text-xs bg-white border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-blue-400 resize-y"/>
        </div>

        {/* 2. Assignment & Priority */}
        <div className="bg-white rounded-xl border border-slate-200 p-3">
          <SectionHeader n="2" title="Assignment" icon={User} color="#7c3aed"/>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-2">
            <div>
              <div className="text-[9px] text-slate-400 mb-0.5 uppercase tracking-wider">Owner{selfMode&&<span className="text-blue-500"> (locked to you)</span>}</div>
              {selfMode
                ?<div className="w-full text-xs bg-slate-100 border border-slate-200 rounded-lg px-2 py-1.5 text-slate-700">{ownerMember?.name||currentUser}</div>
                :<select value={owner} onChange={e=>setOwner(e.target.value)} className="w-full text-xs bg-white border border-slate-200 rounded-lg px-2 py-1.5 outline-none focus:border-blue-400">
                    <option value="">— Pick owner —</option>
                    {teamMembers.filter(m=>m.status==="Active").map(m=><option key={m.id} value={m.id}>{m.id} — {m.name}</option>)}
                  </select>
              }
            </div>
            <div>
              {/* [Phase D13] Renamed from "Loop in (optional)" to "Reviewer (optional)" so its semantics
                  (single, has approval power, triggers review workflow) are unambiguous now that we have
                  a separate multi-pick "In Loop / Watchers" field below. */}
              <div className="text-[9px] text-slate-400 mb-0.5 uppercase tracking-wider">Reviewer (optional)</div>
              <select value={manager} onChange={e=>setManager(e.target.value)} className="w-full text-xs bg-white border border-slate-200 rounded-lg px-2 py-1.5 outline-none focus:border-blue-400">
                <option value="">— None (no review) —</option>
                {teamMembers.filter(m=>m.status==="Active"&&(m.role==="Admin"||m.role==="Manager")&&m.id!==(selfMode?currentUser:owner)).map(m=><option key={m.id} value={m.id}>{m.id} — {m.name} ({m.role})</option>)}
              </select>
            </div>
          </div>

          {/* [Phase D13] In Loop · Watchers — multi-pick, read-only stakeholders.
              Excluded from picker: owner + reviewer (already covered by their own roles).
              Selected watchers appear as removable chips below the Add button. */}
          <div className="mb-2">
            <div className="text-[9px] text-slate-400 mb-1 uppercase tracking-wider flex items-center gap-1">
              <Eye size={9}/> In Loop · Watchers (optional)
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {/* Selected watcher chips */}
              {loopedIn.map(wid=>{
                const wm=teamMembers.find(m=>m.id===wid);
                if(!wm)return null;
                return <span key={wid} className="inline-flex items-center gap-1 text-[10px] bg-violet-50 text-violet-700 border border-violet-200 px-2 py-0.5 rounded-full font-semibold">
                  {wm.name}
                  <button onClick={()=>setLoopedIn(p=>p.filter(x=>x!==wid))} className="text-violet-400 hover:text-violet-700" aria-label={`Remove ${wm.name} from watchers`}>
                    <X size={10}/>
                  </button>
                </span>;
              })}
              {/* Add Watcher button */}
              <div className="relative">
                <button onClick={()=>setWatcherPickerOpen(v=>!v)} className="inline-flex items-center gap-1 text-[10px] border border-dashed border-violet-300 text-violet-600 hover:bg-violet-50 px-2 py-0.5 rounded-full font-semibold">
                  <Plus size={10}/> {loopedIn.length===0?"Add Watcher":"Add another"}
                </button>
                {watcherPickerOpen&&<div className="absolute z-20 top-full left-0 mt-1 w-60 bg-white rounded-lg shadow-xl border border-slate-200 max-h-56 overflow-hidden flex flex-col">
                  <div className="p-1.5 border-b border-slate-100">
                    <input
                      autoFocus
                      value={watcherSearch}
                      onChange={e=>setWatcherSearch(e.target.value)}
                      placeholder="Search team…"
                      className="w-full text-[10px] bg-slate-50 border border-slate-200 rounded px-2 py-1 outline-none focus:border-violet-400"
                    />
                  </div>
                  <div className="overflow-y-auto flex-1 py-1">
                    {(()=>{
                      const ownerId=selfMode?currentUser:owner;
                      const candidates=teamMembers.filter(m=>
                        m.status==="Active"
                        && m.id!==ownerId
                        && m.id!==manager
                        && (!watcherSearch||m.name.toLowerCase().includes(watcherSearch.toLowerCase())||m.id.toLowerCase().includes(watcherSearch.toLowerCase()))
                      );
                      if(!candidates.length)return <div className="text-[10px] text-slate-400 italic px-2 py-1.5">No matches.</div>;
                      return candidates.map(m=>{
                        const on=loopedIn.includes(m.id);
                        return <button
                          key={m.id}
                          onClick={()=>{
                            setLoopedIn(p=>on?p.filter(x=>x!==m.id):[...p,m.id]);
                          }}
                          className={`w-full text-left px-2 py-1 text-[10px] hover:bg-violet-50 flex items-center gap-1.5 ${on?"bg-violet-50":""}`}
                        >
                          <span className="w-3 h-3 rounded border flex items-center justify-center shrink-0" style={{background:on?"#7c3aed":"white",borderColor:on?"#7c3aed":"#cbd5e1"}}>
                            {on&&<Check size={8} className="text-white"/>}
                          </span>
                          <span className="font-semibold text-slate-700">{m.name}</span>
                          <span className="text-slate-400">· {m.role}</span>
                        </button>;
                      });
                    })()}
                  </div>
                  <div className="p-1 border-t border-slate-100 bg-slate-50 flex justify-end">
                    <button onClick={()=>{setWatcherPickerOpen(false);setWatcherSearch("");}} className="text-[10px] text-slate-500 hover:text-slate-700 px-2 py-0.5 font-semibold">Done</button>
                  </div>
                </div>}
              </div>
              {loopedIn.length===0&&!watcherPickerOpen&&<span className="text-[10px] text-slate-400 italic">No watchers — task visible only to owner and reviewer.</span>}
            </div>
          </div>

          <div>
            <div className="text-[9px] text-slate-400 mb-1 uppercase tracking-wider">Priority</div>
            <div className="flex flex-wrap gap-1.5">
              {(priorities||[]).map(p=>{
                const on=priority===p.level;
                return <button key={p.level} onClick={()=>setPriority(p.level)}
                  className="text-[10px] px-3 py-1 rounded-lg border-2 font-semibold flex items-center gap-1.5 transition-all"
                  style={{background:on?p.color:"white", color:on?"white":p.color, borderColor:p.color}}>
                  <span className="w-2 h-2 rounded-full" style={{background:on?"white":p.color}}/>
                  {p.label}
                </button>;
              })}
            </div>
          </div>
          {manager&&<div className="mt-2 inline-flex items-center gap-1 text-[10px] bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded">
            <AlertTriangle size={10}/> Will require review by {teamMembers.find(m=>m.id===manager)?.name}
          </div>}
        </div>

        {/* 3. Schedule */}
        <div className="bg-white rounded-xl border border-slate-200 p-3">
          <SectionHeader n="3" title="Schedule" icon={Calendar} color="#0891b2"/>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-2">
            <div>
              <div className="text-[9px] text-slate-400 mb-0.5 uppercase tracking-wider">Due date · time</div>
              <div className="flex gap-1">
                <input type="date" value={ddate} onChange={e=>setDdate(e.target.value)} className="flex-1 text-xs bg-white border border-slate-200 rounded-lg px-2 py-1.5 outline-none focus:border-blue-400"/>
                <input type="time" value={dtime} onChange={e=>setDtime(e.target.value)} className="w-24 text-xs bg-white border border-slate-200 rounded-lg px-2 py-1.5 outline-none focus:border-blue-400"/>
              </div>
            </div>
            <div>
              <div className="text-[9px] text-slate-400 mb-0.5 uppercase tracking-wider">Start date · time (optional)</div>
              <div className="flex gap-1">
                <input type="date" value={sdate} onChange={e=>setSdate(e.target.value)} className="flex-1 text-xs bg-white border border-slate-200 rounded-lg px-2 py-1.5 outline-none focus:border-blue-400"/>
                <input type="time" value={stime} onChange={e=>setStime(e.target.value)} className="w-24 text-xs bg-white border border-slate-200 rounded-lg px-2 py-1.5 outline-none focus:border-blue-400"/>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <div className="text-[9px] text-slate-400 mb-0.5 uppercase tracking-wider">Month {monthAuto&&ddate&&<span className="text-blue-500 normal-case font-normal">(auto)</span>}</div>
              <select value={month} onChange={e=>{setMonth(e.target.value);setMonthAuto(false);}} className="w-full text-xs bg-white border border-slate-200 rounded-lg px-2 py-1.5 outline-none focus:border-blue-400">
                {(monthsList||[]).map(m=><option key={m}>{m}</option>)}
              </select>
            </div>
            <div>
              <div className="text-[9px] text-slate-400 mb-0.5 uppercase tracking-wider">Week</div>
              <select value={week} onChange={e=>setWeek(+e.target.value)} className="w-full text-xs bg-white border border-slate-200 rounded-lg px-2 py-1.5 outline-none focus:border-blue-400">
                {[1,2,3,4,5].map(w=><option key={w} value={w}>Wk {w}</option>)}
              </select>
            </div>
            <div>
              <div className="text-[9px] text-slate-400 mb-0.5 uppercase tracking-wider">Hours</div>
              <input type="number" min={0.5} max={40} step={0.5} value={hours} onChange={e=>setHours(+e.target.value)} className="w-full text-xs bg-white border border-slate-200 rounded-lg px-2 py-1.5 outline-none focus:border-blue-400"/>
            </div>
          </div>
        </div>

        {/* 4. Recurrence — [Phase D3, refactored Phase D12-Stage1] now uses standalone RecurrencePicker.
            State still lives here in the parent so buildRecurrence() and the prefill effect are unchanged. */}
        <RecurrencePicker
          repeatOn={repeatOn} setRepeatOn={setRepeatOn}
          repeatType={repeatType} setRepeatType={setRepeatType}
          customWeekdays={customWeekdays} setCustomWeekdays={setCustomWeekdays}
          recurrenceEndDate={recurrenceEndDate} setRecurrenceEndDate={setRecurrenceEndDate}
          dueDate={ddate}
          sectionNumber="4"
        />

        {/* 5. Reminders — [Phase D9] */}
        <div className="bg-white rounded-xl border border-slate-200 p-3">
          <SectionHeader n="5" title={`Reminders${reminders.length?` · ${reminders.length}`:""}`} icon={Bell} color="#f59e0b"/>
          <div className="space-y-2">
            <div className="text-[10px] text-slate-400 italic">
              {ddate
                ?"Pick when to be notified before the due date. You can pick more than one."
                :<>Set a <span className="font-semibold text-slate-500">due date</span> in section 3 to enable reminders.</>}
            </div>
            <div className="flex flex-wrap gap-1">
              {REMINDER_OFFSETS.map(opt=>{
                const on=reminders.some(r=>r.offsetMinutes===opt.minutes);
                const disabled=!ddate;
                return <button
                  key={opt.minutes}
                  type="button"
                  disabled={disabled}
                  onClick={()=>{
                    setReminders(p=>on
                      ?p.filter(r=>r.offsetMinutes!==opt.minutes)
                      :[...p,{offsetMinutes:opt.minutes,channel:"app"}]);
                  }}
                  className="text-[10px] px-2.5 py-1 rounded-lg border-2 font-semibold transition-all flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed"
                  style={{
                    background:on?"#f59e0b":"white",
                    color:on?"white":"#92400e",
                    borderColor:"#f59e0b",
                  }}>
                  {on&&<Check size={10}/>}
                  {opt.label}
                </button>;
              })}
            </div>
            {reminders.length>0&&<div className="text-[10px] flex items-center gap-1 pt-1 text-amber-700">
              <Bell size={10}/>
              <span>Will alert at: <span className="font-semibold">{formatReminders(reminders)}</span> · channel: <span className="font-semibold">app</span></span>
            </div>}
          </div>
        </div>

        {/* 6. Categorization */}
        <div className="bg-white rounded-xl border border-slate-200 p-3">
          <SectionHeader n="6" title="Categorization" icon={GitBranch} color="#16a34a"/>
          <div className="space-y-2">
            <div>
              <div className="text-[9px] text-slate-400 mb-0.5 uppercase tracking-wider">Function / Sub-function</div>
              <FunctionComboPicker
                value={functionComboId}
                onChange={(id)=>setFunctionComboId(id)}
                combos={functionCombos||[]}
                placeholder="Pick a function combo (optional)…" compact={false}/>
            </div>
            <div>
              <div className="text-[9px] text-slate-400 mb-0.5 uppercase tracking-wider">
                Linked Goal (optional)
                {combo&&goalOptions.length>0&&<span className="text-blue-500 normal-case font-normal"> — filtered to {combo.bfShort}</span>}
              </div>
              <select value={parentGoalId} onChange={e=>setParentGoalId(e.target.value)} className="w-full text-xs bg-white border border-slate-200 rounded-lg px-2 py-1.5 outline-none focus:border-blue-400">
                <option value="">— None —</option>
                {goalOptions.map(g=><option key={g.id} value={g.id}>{g.name} <span className="text-slate-400">({g.bfShort} · {g.sfName})</span></option>)}
              </select>
              {goalOptions.length===0&&combo&&<div className="text-[10px] text-slate-400 italic mt-0.5">No goals under {combo.bfShort} yet.</div>}
            </div>
            <div>
              <div className="text-[9px] text-slate-400 mb-0.5 uppercase tracking-wider">Linked Plan / Big Block (optional)</div>
              <select value={parentPlanId} onChange={e=>setParentPlanId(e.target.value)} className="w-full text-xs bg-white border border-slate-200 rounded-lg px-2 py-1.5 outline-none focus:border-blue-400">
                <option value="">— None —</option>
                {planOptions.map(p=><option key={p.id} value={p.id}>{p.title} ({p.colName})</option>)}
              </select>
              {planOptions.length===0&&<div className="text-[10px] text-slate-400 italic mt-0.5">No Big Blocks yet — create one in Big Block Ideation first.</div>}
            </div>
          </div>
        </div>

        {/* 7. Checklist */}
        <div className="bg-white rounded-xl border border-slate-200 p-3">
          <SectionHeader n="7" title={`Checklist${checklist.length?` · ${checklist.length} item${checklist.length===1?"":"s"}`:""}`} icon={CheckCircle2} color="#d97706"/>
          <div className="flex gap-1 mb-2">
            <input value={checklistDraft} onChange={e=>setChecklistDraft(e.target.value)}
              onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();addChecklistItem();}}}
              placeholder="Add a checklist item and press Enter…"
              className="flex-1 text-xs bg-white border border-slate-200 rounded-lg px-2 py-1.5 outline-none focus:border-blue-400"/>
            <button onClick={addChecklistItem} disabled={!checklistDraft.trim()}
              className="text-[10px] px-3 py-1.5 bg-amber-500 text-white rounded-lg font-semibold hover:bg-amber-600 disabled:bg-slate-200 disabled:text-slate-400 flex items-center gap-1"><Plus size={10}/> Add</button>
          </div>
          {checklist.length===0
            ?<div className="text-[10px] text-slate-400 italic text-center py-3">No items. Add as many sub-steps as you need — they'll show as a checklist on the task card.</div>
            :<div className="space-y-1">
              {checklist.map((it,i)=>(
                <div key={it.id} className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1">
                  <span className="text-[10px] text-slate-400 w-5 shrink-0">{i+1}.</span>
                  <Circle size={11} className="text-slate-300 shrink-0"/>
                  <span className="text-xs text-slate-700 flex-1 truncate">{it.name}</span>
                  <button onClick={()=>moveChecklistItem(it.id,-1)} disabled={i===0} className="text-slate-400 hover:text-slate-700 disabled:opacity-30"><ArrowUp size={10}/></button>
                  <button onClick={()=>moveChecklistItem(it.id,1)} disabled={i===checklist.length-1} className="text-slate-400 hover:text-slate-700 disabled:opacity-30"><ArrowDown size={10}/></button>
                  <button onClick={()=>removeChecklistItem(it.id)} className="text-slate-300 hover:text-red-500"><Trash2 size={10}/></button>
                </div>
              ))}
            </div>}
        </div>

        {/* 8. Attachments — [Phase D14] Live picker. Replaces the prior stub.
            Per-file cap: ATTACHMENT_MAX_BYTES (2 MB raw). Allowed MIMEs: ATTACHMENT_ALLOWED_MIMES.
            Soft warning at ATTACHMENT_SOFT_COUNT_WARN attachments per task. */}
        <div className="bg-white rounded-xl border border-slate-200 p-3">
          <SectionHeader n="8" title={`Attachments${attachments.length?` · ${attachments.length}`:""}`} icon={Upload} color="#475569"/>

          {/* File picker — dashed dropzone with native file input */}
          <label className="block cursor-pointer">
            <input
              type="file"
              multiple
              accept={[...ATTACHMENT_ALLOWED_MIMES].join(",")}
              onChange={handleAttachmentPick}
              className="hidden"
            />
            <div className="border-2 border-dashed border-slate-200 rounded-lg p-3 text-center bg-slate-50 hover:bg-slate-100 hover:border-slate-300 transition-all">
              <Upload size={18} className="mx-auto text-slate-400 mb-1"/>
              <div className="text-[11px] text-slate-600 font-semibold">Click to attach files</div>
              <div className="text-[10px] text-slate-400 italic mt-0.5">
                PDF, images, Office docs, text · up to {formatBytes(ATTACHMENT_MAX_BYTES)} each
              </div>
            </div>
          </label>

          {/* Inline error — auto-clears after 5 s */}
          {attachmentError&&<div className="mt-2 inline-flex items-start gap-1 text-[10px] bg-red-50 text-red-700 border border-red-200 px-2 py-1 rounded">
            <AlertTriangle size={10} className="shrink-0 mt-0.5"/>
            <span className="leading-snug">{attachmentError}</span>
          </div>}

          {/* List of attached files */}
          {attachments.length>0&&<div className="mt-2 space-y-1">
            {attachments.map(att=>{
              const meta=attachmentMimeMeta(att.mime);
              return <div key={att.id} className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5">
                <div className="w-7 h-7 rounded flex items-center justify-center text-[8px] font-bold text-white shrink-0" style={{background:meta.color}}>
                  {meta.label}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[11px] font-semibold text-slate-700 truncate" title={att.name}>{att.name}</div>
                  <div className="text-[10px] text-slate-400">{formatBytes(att.size)}</div>
                </div>
                <button
                  onClick={()=>setAttachments(p=>p.filter(x=>x.id!==att.id))}
                  className="shrink-0 text-slate-400 hover:text-red-500 p-1"
                  title="Remove attachment"
                  aria-label={`Remove ${att.name}`}
                >
                  <Trash2 size={11}/>
                </button>
              </div>;
            })}
          </div>}

          {/* Soft warning at the configured threshold */}
          {attachments.length>=ATTACHMENT_SOFT_COUNT_WARN&&<div className="mt-2 inline-flex items-start gap-1 text-[10px] bg-amber-50 text-amber-700 border border-amber-200 px-2 py-1 rounded">
            <AlertTriangle size={10} className="shrink-0 mt-0.5"/>
            <span className="leading-snug">{attachments.length} attachments — saved files share a 5&nbsp;MB ceiling with all task data. If save fails, remove a file and retry.</span>
          </div>}
        </div>

        {/* 9. Voice note — [Phase D15] Single optional recording per task. MediaRecorder + native <audio>.
            Caps: VOICE_NOTE_MAX_DURATION_MS (60 s hard auto-stop), VOICE_NOTE_MAX_BYTES (2 MB raw).
            Three render branches keyed off voiceRecState + whether voiceNote exists. */}
        <div className="bg-white rounded-xl border border-slate-200 p-3">
          <SectionHeader n="9" title={`Voice note${voiceNote?` · ${formatDuration(voiceNote.durationMs)}`:""}`} icon={Mic} color="#7c3aed"/>

          {/* State A — empty / idle. No saved voice note, not currently recording. */}
          {!voiceNote&&voiceRecState!=="recording"&&voiceRecState!=="requesting"&&voiceRecState!=="denied"&&<div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-2 py-2">
            <button
              onClick={startVoiceRecording}
              className="inline-flex items-center gap-1.5 text-xs font-semibold bg-white border border-violet-300 hover:border-violet-500 hover:bg-violet-50 text-violet-700 rounded-lg px-3 py-1.5"
              title="Start recording a voice note"
            >
              <span className="inline-block w-2 h-2 rounded-full" style={{background:"#dc2626"}}/> Record
            </button>
            <span className="text-[10px] text-slate-500 leading-tight">
              Up to {Math.round(VOICE_NOTE_MAX_DURATION_MS/1000)}&nbsp;s · {formatBytes(VOICE_NOTE_MAX_BYTES)} max. Mic permission requested on first use.
            </span>
          </div>}

          {/* State A-requesting — getUserMedia is in flight. Brief, but worth showing so the user knows we're waiting on the browser. */}
          {voiceRecState==="requesting"&&<div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-2 py-2">
            <span className="inline-block w-2 h-2 rounded-full bg-amber-500 animate-pulse"/>
            <span className="text-[11px] text-slate-600">Waiting for microphone permission…</span>
          </div>}

          {/* State A-denied — friendly fallback when getUserMedia rejected the request. */}
          {voiceRecState==="denied"&&<div className="bg-amber-50 border border-amber-200 rounded-lg px-2 py-2">
            <div className="flex items-start gap-2">
              <AlertTriangle size={12} className="shrink-0 mt-0.5 text-amber-600"/>
              <div className="flex-1 min-w-0">
                <div className="text-[11px] font-semibold text-amber-800 leading-tight">Mic blocked</div>
                <div className="text-[10px] text-amber-700 leading-snug mt-0.5">Allow microphone access in your browser's site settings, then retry.</div>
              </div>
              <button
                onClick={retryVoiceRecording}
                className="text-[10px] font-semibold text-amber-700 hover:text-amber-900 px-2 py-0.5 rounded hover:bg-amber-100 shrink-0"
              >
                Retry
              </button>
            </div>
          </div>}

          {/* State B — actively recording. Pulse + mm:ss + progress bar to the cap + Stop button. */}
          {voiceRecState==="recording"&&<div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-2 py-2">
            <span className="inline-block w-2 h-2 rounded-full animate-pulse" style={{background:"#dc2626"}}/>
            <span className="text-xs font-mono text-slate-700 tabular-nums min-w-[36px]">{formatDuration(voiceElapsedMs)}</span>
            <div className="flex-1 h-1 bg-slate-200 rounded-full overflow-hidden" aria-hidden="true">
              <div className="h-full transition-all" style={{
                width:`${Math.min(100,(voiceElapsedMs/VOICE_NOTE_MAX_DURATION_MS)*100)}%`,
                background:"#dc2626",
              }}/>
            </div>
            <button
              onClick={stopVoiceRecording}
              className="inline-flex items-center gap-1 text-xs font-semibold bg-white border border-red-300 hover:border-red-500 hover:bg-red-50 text-red-700 rounded-lg px-3 py-1"
              title="Stop recording"
            >
              <span className="inline-block w-2 h-2 bg-red-600"/> Stop
            </button>
          </div>}

          {/* State C — recorded. Native <audio controls> + Re-record + Delete. */}
          {voiceNote&&voiceRecState!=="recording"&&voiceRecState!=="requesting"&&<div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-2 py-2">
            <audio
              controls
              src={voiceNote.dataUrl}
              className="flex-1 h-8"
              style={{minHeight:"32px",minWidth:0}}
              aria-label="Voice note playback"
            />
            <button
              onClick={reRecordVoiceNote}
              className="shrink-0 text-slate-500 hover:text-violet-700 p-1.5 rounded hover:bg-white border border-transparent hover:border-violet-200"
              title="Re-record (replaces current)"
              aria-label="Re-record voice note"
            >
              <RotateCcw size={11}/>
            </button>
            <button
              onClick={deleteVoiceNote}
              className="shrink-0 text-slate-400 hover:text-red-500 p-1.5 rounded hover:bg-white border border-transparent hover:border-red-200"
              title="Delete voice note"
              aria-label="Delete voice note"
            >
              <Trash2 size={11}/>
            </button>
          </div>}

          {/* Recorded meta line — duration, size, recorded-at (only when a note exists and we're not mid-record). */}
          {voiceNote&&voiceRecState!=="recording"&&<div className="mt-1 text-[9px] text-slate-400 px-1">
            {formatDuration(voiceNote.durationMs)} · {formatBytes(voiceNote.size)} · re-record replaces · delete clears
          </div>}

          {/* Inline error — auto-clears after 5 s (size-cap reject, no-mic, generic capture failure). */}
          {voiceError&&<div className="mt-2 inline-flex items-start gap-1 text-[10px] bg-red-50 text-red-700 border border-red-200 px-2 py-1 rounded">
            <AlertTriangle size={10} className="shrink-0 mt-0.5"/>
            <span className="leading-snug">{voiceError}</span>
          </div>}
        </div>

        {/* 10. Notes — [renumbered from 9 in Phase D15 to make room for Voice note] */}
        <div className="bg-white rounded-xl border border-slate-200 p-3">
          <SectionHeader n="10" title="Notes" icon={Edit3} color="#64748b"/>
          <textarea value={notes} onChange={e=>setNotes(e.target.value)}
            placeholder="Free-form notes — context, constraints, links, anything that helps the doer…"
            rows={3}
            className="w-full text-xs bg-white border border-slate-200 rounded-lg px-2 py-2 outline-none focus:border-blue-400 resize-y"/>
        </div>

      </div>

      {/* Sticky footer */}
      <div className="px-5 py-3 bg-white border-t border-slate-200 flex items-center justify-between shrink-0">
        <div className="text-[10px] text-slate-500 italic flex items-center gap-1">
          {repeatOn
            ?<><RotateCcw size={10} className="text-teal-600"/> <span>Recurring · {repeatType==="yearly"?"Annual":repeatType.charAt(0).toUpperCase()+repeatType.slice(1)}{recurrenceEndDate?` until ${recurrenceEndDate}`:""}</span></>
            :<><Circle size={10} className="text-slate-300"/> <span>One-time task</span></>
          }
        </div>
        <div className="flex items-center gap-2">
          <button onClick={onClose} className="text-[11px] px-3 py-1.5 bg-white border border-slate-200 text-slate-600 rounded-lg hover:bg-slate-100 font-semibold">Cancel</button>
          {/* [Phase D8] Save as Template — only in AI mode AND only when parent provides the callback.
              Captures the form's current values, hands them to the parent (which opens TemplateForm prefilled). */}
          {prefillSource==="ai"&&onSaveAsTemplate&&<button onClick={saveAsTemplate} disabled={!canSave}
            title={canSave?"Save the current draft as a reusable template instead of as a task":"Title and function are required"}
            className="text-[11px] px-3 py-1.5 bg-white border-2 border-purple-300 text-purple-700 rounded-lg font-semibold hover:bg-purple-50 disabled:border-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed flex items-center gap-1">
            <Copy size={11}/> Save as Template
          </button>}
          <button onClick={save} disabled={!canSave}
            className="text-[11px] px-4 py-1.5 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 flex items-center gap-1">
            <Check size={11}/> {selfMode?"Add Self Task":"Assign Task"}
          </button>
        </div>
      </div>
    </div>
  </div>;
}

/* ===== AddTaskForm — DEPRECATED IN D2 =====
   Replaced by ManualTaskForm above as the manual-entry surface. No longer wired
   into MyTasksTab. Kept in the file so future entry points (or rollback) can
   still mount it without surprise. Safe to delete in a future cleanup phase. */
function AddTaskForm({defaultMonth,defaultOwner,defaultPriority,monthsList,teamMembers,priorities,onSave,onCancel,currentUser,selfMode=false}){
  const nameRef=React.useRef();
  const today=new Date().toISOString().slice(0,10);
  const due=new Date();due.setDate(due.getDate()+7);
  const[sdate,setSdate]=React.useState(today);
  const[stime,setStime]=React.useState("09:00");
  const[ddate,setDdate]=React.useState(due.toISOString().slice(0,10));
  const[dtime,setDtime]=React.useState("18:00");
  const[month,setMonth]=React.useState(defaultMonth||monthsList[0]||"");
  const[week,setWeek]=React.useState(1);
  // Self mode: owner is current user. Otherwise use defaultOwner.
  const[owner,setOwner]=React.useState(selfMode?currentUser:(defaultOwner||teamMembers.find(m=>m.status==="Active")?.id||""));
  const[manager,setManager]=React.useState("");  // optional loop-in
  const[priority,setPriority]=React.useState(defaultPriority||1);
  const[hours,setHours]=React.useState(4);
  const[freq,setFreq]=React.useState("once");
  const[customWeekdays,setCustomWeekdays]=React.useState([1,2,3,4,5]);  // Mon-Fri default
  const[showLoad,setShowLoad]=React.useState(false);
  const ownerMember=teamMembers.find(m=>m.id===owner);
  const ownerCap=ownerMember?.dailyCap==="TB"?"TB":(ownerMember?.dailyCap||8);
  const capNum=ownerCap==="TB"?null:ownerCap;
  const workDays=React.useMemo(()=>{
    if(!sdate||!ddate)return[];
    const d=new Date(sdate),e=new Date(ddate),days=[];
    while(d<=e){if(d.getDay()!==0&&d.getDay()!==6)days.push(new Date(d));d.setDate(d.getDate()+1);}
    return days.slice(0,14);
  },[sdate,ddate]);
  const hpd=workDays.length?Math.round((hours/workDays.length)*10)/10:hours;
  const bC=pct=>pct>=110?"#ef4444":pct>=90?"#f59e0b":"#22c55e";

  const FREQS=[
    {id:"once",label:"Once"},
    {id:"daily",label:"Daily"},
    {id:"weekly",label:"Weekly"},
    {id:"fortnightly",label:"Fortnightly"},
    {id:"monthly",label:"Monthly"},
    {id:"quarterly",label:"Quarterly"},
    {id:"yearly",label:"Yearly"},
    {id:"custom",label:"Custom"},
  ];
  const WD=[{i:1,n:"Mon"},{i:2,n:"Tue"},{i:3,n:"Wed"},{i:4,n:"Thu"},{i:5,n:"Fri"},{i:6,n:"Sat"},{i:0,n:"Sun"}];
  const tgWeekday=i=>setCustomWeekdays(p=>p.includes(i)?p.filter(x=>x!==i):[...p,i].sort());

  const cadenceLabel=()=>{
    if(freq==="once")return "Single task";
    if(freq==="custom")return `Repeats on ${customWeekdays.map(i=>WD.find(w=>w.i===i)?.n).filter(Boolean).join(", ")||"(pick days)"}`;
    if(freq==="weekly"){const wd=new Date(ddate+"T00:00:00").toLocaleDateString("en-US",{weekday:"long"});return `Repeats every ${wd}`;}
    if(freq==="monthly"){const dom=new Date(ddate+"T00:00:00").getDate();return `Repeats on day ${dom} of every month (or last day if shorter)`;}
    if(freq==="quarterly"){const dom=new Date(ddate+"T00:00:00").getDate();return `Repeats on day ${dom} every 3 months`;}
    if(freq==="yearly")return `Repeats every year on this date`;
    if(freq==="daily")return `Repeats every day`;
    if(freq==="fortnightly")return `Repeats every 2 weeks`;
    return "";
  };

  const save=()=>{
    const name=(nameRef.current?.value||"").trim();if(!name)return;
    const dom=ddate?new Date(ddate+"T00:00:00").getDate():null;
    const recurrence=freq==="once"?null:{
      freq,
      ...(freq==="monthly"||freq==="quarterly"?{dayOfMonth:dom}:{}),
      ...(freq==="custom"?{weekdays:customWeekdays}:{}),
      stopped:false
    };
    const base={
      name,month,week,owner,
      managerId:manager||null,
      assignedBy:currentUser||null,  // stamp who delegated
      priority,hours,sdate,stime,ddate,dtime,
      reviewNeeded:!!manager,  // if manager looped in → review required
      recurrence,
      status:"Not Started"
    };
    onSave(base);
  };

  return <div className="mt-1 bg-blue-50/40 rounded-xl border border-blue-200 overflow-hidden">
    <div className="px-3 py-1.5 bg-blue-600 text-white text-[9px] font-bold uppercase tracking-wider flex items-center justify-between">
      <span>{selfMode?"New Self Task":"New Task"}</span>
      {manager&&<span className="text-[8px] bg-amber-400/30 text-amber-100 px-1.5 py-px rounded">Will require review</span>}
    </div>
    <div className="p-2.5 space-y-2">
      <input ref={nameRef} autoFocus defaultValue="" onKeyDown={e=>{if(e.key==="Escape")onCancel();}} placeholder="Task name…" className="w-full text-[10px] bg-white border border-gray-200 rounded px-1.5 py-1 outline-none focus:border-blue-400"/>
      <div className="grid grid-cols-2 gap-1.5">
        <div>
          <div className="text-[8px] text-gray-400 mb-0.5">Doer{selfMode&&<span className="text-blue-500"> (locked to you)</span>}</div>
          {selfMode
            ?<div className="w-full text-[9px] bg-gray-100 border border-gray-200 rounded px-1 py-0.5 text-gray-600">{teamMembers.find(m=>m.id===currentUser)?.name||currentUser}</div>
            :<select value={owner} onChange={e=>setOwner(e.target.value)} className="w-full text-[9px] bg-white border border-gray-200 rounded px-1 py-0.5 outline-none">{teamMembers.filter(m=>m.status==="Active").map(m=><option key={m.id} value={m.id}>{m.id} — {m.name}</option>)}</select>
          }
        </div>
        <div>
          <div className="text-[8px] text-gray-400 mb-0.5">Loop in (optional)</div>
          <select value={manager} onChange={e=>setManager(e.target.value)} className="w-full text-[9px] bg-white border border-gray-200 rounded px-1 py-0.5 outline-none">
            <option value="">— none (no review) —</option>
            {teamMembers.filter(m=>m.status==="Active"&&(m.role==="Admin"||m.role==="Manager")&&m.id!==owner).map(m=><option key={m.id} value={m.id}>{m.id} — {m.name} ({m.role})</option>)}
          </select>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <div><div className="text-[8px] text-gray-400 mb-0.5">Start date · time</div><div className="flex gap-1"><input type="date" value={sdate} onChange={e=>setSdate(e.target.value)} className="flex-1 text-[9px] bg-white border border-gray-200 rounded px-1 py-0.5 outline-none"/><input type="time" value={stime} onChange={e=>setStime(e.target.value)} className="w-20 text-[9px] bg-white border border-gray-200 rounded px-1 py-0.5 outline-none"/></div></div>
        <div><div className="text-[8px] text-gray-400 mb-0.5">Due date · time</div><div className="flex gap-1"><input type="date" value={ddate} onChange={e=>setDdate(e.target.value)} className="flex-1 text-[9px] bg-white border border-gray-200 rounded px-1 py-0.5 outline-none"/><input type="time" value={dtime} onChange={e=>setDtime(e.target.value)} className="w-20 text-[9px] bg-white border border-gray-200 rounded px-1 py-0.5 outline-none"/></div></div>
      </div>
      <div className="grid grid-cols-4 gap-1">
        <div><div className="text-[8px] text-gray-400 mb-0.5">Month</div><select value={month} onChange={e=>setMonth(e.target.value)} className="w-full text-[9px] bg-white border border-gray-200 rounded px-1 py-0.5 outline-none">{monthsList.map(m=><option key={m}>{m}</option>)}</select></div>
        <div><div className="text-[8px] text-gray-400 mb-0.5">Week</div><select value={week} onChange={e=>setWeek(+e.target.value)} className="w-full text-[9px] bg-white border border-gray-200 rounded px-1 py-0.5 outline-none">{[1,2,3,4,5].map(w=><option key={w} value={w}>Wk {w}</option>)}</select></div>
        <div><div className="text-[8px] text-gray-400 mb-0.5">Priority</div><select value={priority} onChange={e=>setPriority(+e.target.value)} className="w-full text-[9px] bg-white border border-gray-200 rounded px-1 py-0.5 outline-none">{priorities.map(p=><option key={p.level} value={p.level}>{p.label}</option>)}</select></div>
        <div><div className="text-[8px] text-gray-400 mb-0.5">Hours</div><input type="number" min={0.5} max={40} step={0.5} value={hours} onChange={e=>setHours(+e.target.value)} className="w-full text-[9px] bg-white border border-gray-200 rounded px-1 py-0.5 outline-none"/></div>
      </div>
      <div>
        <div className="text-[8px] text-gray-400 mb-1 flex items-center gap-1"><RotateCcw size={8}/> Repeat</div>
        <div className="flex gap-1 flex-wrap mb-1.5">{FREQS.map(f=><button key={f.id} onClick={()=>setFreq(f.id)} className="text-[9px] px-2 py-0.5 rounded border" style={{background:freq===f.id?"#2563eb":"white",color:freq===f.id?"white":"#64748b",borderColor:freq===f.id?"#2563eb":"#e2e8f0",fontWeight:freq===f.id?600:400}}>{f.label}</button>)}</div>
        {freq==="custom"&&<div className="bg-white rounded border border-gray-200 p-1.5 mb-1">
          <div className="text-[8px] text-gray-400 mb-1">Pick weekdays</div>
          <div className="flex gap-1 flex-wrap">{WD.map(w=>{const on=customWeekdays.includes(w.i);return <button key={w.i} onClick={()=>tgWeekday(w.i)} className="text-[9px] px-2 py-0.5 rounded border" style={{background:on?"#0d9488":"white",color:on?"white":"#64748b",borderColor:on?"#0d9488":"#e2e8f0",fontWeight:on?600:400}}>{w.n}</button>;})}</div>
        </div>}
        {freq!=="once"&&<div className="text-[9px] text-blue-600 italic flex items-center gap-1"><Clock size={9}/>{cadenceLabel()}. Stop anytime from the task.</div>}
      </div>
      <button onClick={()=>setShowLoad(p=>!p)} className="text-[9px] text-blue-500 hover:text-blue-700">{showLoad?"▲ Hide":"▼ Show"} load preview — {ownerMember?.name||owner} {ownerCap==="TB"?"(Task Based — no cap)":"("+ownerCap+"h/day cap)"}</button>
      {showLoad&&ownerCap==="TB"&&<div className="bg-amber-50 border border-amber-200 rounded p-2 text-[9px] text-amber-700">Task Based member — no daily cap. Assign freely.</div>}
      {showLoad&&capNum&&workDays.length>0&&<div className="bg-white rounded border border-gray-100 p-2 space-y-1">{workDays.map((day,i)=>{const pct=Math.round((hpd/capNum)*100);const col=bC(pct);const lbl=day.toLocaleDateString("en-GB",{weekday:"short",day:"numeric",month:"short"});return<div key={i} className="flex items-center gap-1.5"><span className="text-[8px] text-gray-400 w-16 shrink-0">{lbl}</span><div style={{flex:1,height:5,background:"#f1f5f9",borderRadius:3,overflow:"hidden"}}><div style={{height:"100%",width:`${Math.min(pct,100)}%`,background:col,borderRadius:3}}/></div><span className="text-[8px] font-semibold w-14 text-right shrink-0" style={{color:col}}>{hpd}h/{capNum}h</span>{pct>100&&<span className="text-[7px] bg-red-100 text-red-600 px-1 rounded shrink-0">+{Math.round((hpd-capNum)*10)/10}h</span>}</div>;})}</div>}
      <div className="flex gap-1 pt-0.5">
        <button onClick={save} className="text-[10px] px-3 py-1.5 bg-blue-600 text-white rounded font-semibold hover:bg-blue-700 flex items-center gap-1"><Plus size={10}/>{selfMode?"Add Self Task":"Assign Task"}</button>
        <button onClick={onCancel} className="text-[10px] px-2 py-1.5 bg-gray-200 text-gray-600 rounded hover:bg-gray-300">Cancel</button>
      </div>
    </div>
  </div>;
}


function GoalEditInput({initialValue,onCommit,onCancel}){
  const ref=React.useRef();
  React.useEffect(()=>{
    if(ref.current){ref.current.focus();const l=ref.current.value.length;ref.current.setSelectionRange(l,l);}
  },[]);
  return <div className="flex items-center gap-1 mb-1.5" onClick={e=>e.stopPropagation()}>
    <input ref={ref} defaultValue={initialValue}
      onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();onCommit(ref.current.value);}if(e.key==="Escape")onCancel();}}
      onBlur={()=>onCommit(ref.current.value)}
      className="text-[11px] font-semibold flex-1 bg-white border border-blue-400 rounded px-1.5 py-0.5 outline-none"/>
    <button onMouseDown={e=>{e.preventDefault();onCommit(ref.current.value);}} className="text-emerald-500 hover:text-emerald-700"><Check size={11}/></button>
    <button onMouseDown={e=>{e.preventDefault();onCancel();}} className="text-red-400 hover:text-red-600"><X size={11}/></button>
  </div>;
}

// [RETIRED IN C4 — v2026.04.30.5] YearlyPlannerTab — was the "ASGx Quarter Goals" tab. Superseded by Annual Planner. Function body deleted; restore from v2026.04.30.4 if ever needed.

function TeamPanelTab({state:s,dispatch:d}){
  const[openTeam,setOpenTeam]=useState(null);
  const[statusFilter,setStatusFilter]=useState("All");
  // Top-level view toggle: Directory (members admin) vs Analytics (focus + capacity + dept rollup)
  const[view,setView]=useState("directory");
  // Members directory state (lifted from Settings)
  const[editId,setEditId]=useState(null);const[draft,setDraft]=useState(null);
  const[profileId,setProfileId]=useState(null);
  const depts=s.businessFunctions.map(b=>b.name);

  const teams=useMemo(()=>{
    const map={};
    s.teamMembers.filter(m=>m.status==="Active").forEach(m=>{
      if(!map[m.department])map[m.department]=[];
      map[m.department].push(m);
    });
    return Object.entries(map).map(([dept,members])=>{
      const mIds=new Set(members.map(m=>m.id));
      const tasks=s.tasks.filter(t=>mIds.has(t.owner));
      const done=tasks.filter(t=>t.status==="Completed").length;
      const ip=tasks.filter(t=>t.status==="In Progress").length;
      const ns=tasks.filter(t=>t.status==="Not Started").length;
      const other=tasks.length-done-ip-ns;
      const pct=tasks.length?Math.round(done/tasks.length*100):0;
      return{dept,members,tasks,done,ip,ns,other,pct,total:tasks.length};
    }).sort((a,b)=>b.total-a.total);
  },[s.teamMembers,s.tasks]);

  const[capView,setCapView]=useState('daily');
  const[capMonth,setCapMonth]=useState(s.monthsList[0]);

  const capacityData=useMemo(()=>{
    return s.teamMembers.filter(m=>m.status==="Active").map(mem=>{
      const cap=mem.dailyCap||8;
      const monthData=s.monthsList.map(mo=>{
        const mTasks=s.tasks.filter(t=>t.owner===mem.id&&t.targetMonth===mo);
        const hrs=mTasks.reduce((a,t)=>a+(t.hoursRequired||0),0);
        const wDays=22;
        const mCap=cap*wDays;
        return{month:mo,hrs,cap:mCap,pct:Math.round((hrs/mCap)*100)};
      });
      return{mem,cap,monthData};
    });
  },[s.teamMembers,s.tasks,s.monthsList]);

  const barC=pct=>pct>=100?"#ef4444":pct>=80?"#f59e0b":"#22c55e";

  // When a profile is open, the entire Team Panel becomes the profile page
  // (back button returns to whichever view the user was in).
  if(profileId){
    const m=s.teamMembers.find(x=>x.id===profileId);
    if(!m){setProfileId(null);return null;}
    return <div className="h-full flex flex-col overflow-hidden">
      <MemberProfilePage
        member={m}
        allMembers={s.teamMembers}
        depts={depts}
        onBack={()=>setProfileId(null)}
        onSave={updated=>d({type:"SET_TEAM",val:s.teamMembers.map(x=>x.id===m.id?updated:x)})}
      />
    </div>;
  }

  return <div className="h-full flex flex-col overflow-hidden">
    {/* ── Top-level view toggle: Directory / Analytics ── */}
    <div className="flex items-center gap-3 px-4 py-2 bg-white border-b border-gray-100 shrink-0">
      <div className="flex bg-gray-100 rounded-lg p-0.5 gap-0.5">
        <button onClick={()=>setView("directory")}
          className={`text-[11px] px-3 py-1 rounded-md font-semibold transition-colors flex items-center gap-1.5 ${view==="directory"?"bg-white text-blue-700 shadow-sm":"text-gray-500 hover:text-gray-700"}`}>
          <UserCircle size={12}/> Directory
        </button>
        <button onClick={()=>setView("analytics")}
          className={`text-[11px] px-3 py-1 rounded-md font-semibold transition-colors flex items-center gap-1.5 ${view==="analytics"?"bg-white text-blue-700 shadow-sm":"text-gray-500 hover:text-gray-700"}`}>
          <LayoutDashboard size={12}/> Analytics
        </button>
      </div>
      <div className="text-[10px] text-gray-400 ml-auto">
        {view==="directory"
          ?`${s.teamMembers.length} members · ${s.teamMembers.filter(m=>m.status==="Active").length} active`
          :`${s.teamMembers.filter(m=>m.status==="Active").length} active members across departments`}
      </div>
    </div>

    {/* ── DIRECTORY VIEW: editable members table + Add Member ── */}
    {view==="directory"&&<div className="flex-1 overflow-y-auto px-4 py-3">
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>{["ID","Name","Role","Status","Dept","Reports To","Cap/day","Hours Load",""].map((c,i)=><th key={i} className="text-left py-2 px-2 text-[10px] text-gray-500 font-bold uppercase tracking-wider">{c}</th>)}</tr>
            </thead>
            <tbody>{s.teamMembers.map((m,i)=>{const isE=editId===m.id;const dd=isE?draft:m;return <tr key={m.id} className={`border-b border-gray-50 group ${m.status==="Left"&&!isE?"opacity-40":""} ${i%2?"bg-gray-50/30":""} hover:bg-blue-50/40`}>
              <td className="py-1.5 px-2">{isE?<StableInput defaultValue={dd.id} onCommit={v=>setDraft({...dd,id:v})} className="w-full bg-transparent border-b border-blue-300 outline-none text-xs"/>:<span className="font-mono font-bold text-gray-700">{m.id}</span>}</td>
              <td className="py-1.5 px-2">{isE?<StableInput defaultValue={dd.name} onCommit={v=>setDraft({...dd,name:v})} className="w-full bg-transparent border-b border-blue-300 outline-none text-xs"/>:m.name}</td>
              <td className="py-1.5 px-2">{isE?<select value={dd.role} onChange={e=>setDraft({...dd,role:e.target.value})} className="bg-transparent border-b border-blue-300 outline-none text-xs">{["Admin","Manager","Doer"].map(r=><option key={r}>{r}</option>)}</select>:<Bdg bg={RB[m.role]} fg={RT[m.role]}>{m.role}</Bdg>}</td>
              <td className="py-1.5 px-2">{isE?<select value={dd.status} onChange={e=>setDraft({...dd,status:e.target.value})} className="bg-transparent border-b border-blue-300 outline-none text-xs">{["Active","Left"].map(x=><option key={x}>{x}</option>)}</select>:<span className={m.status==="Active"?"text-emerald-600":"text-red-400"}>{m.status}</span>}</td>
              <td className="py-1.5 px-2 max-w-[120px] truncate">{isE?<select value={dd.department} onChange={e=>setDraft({...dd,department:e.target.value})} className="bg-transparent border-b border-blue-300 outline-none text-xs w-full">{depts.map(dp=><option key={dp}>{dp}</option>)}</select>:<span className="text-gray-600">{m.department}</span>}</td>
              <td className="py-1.5 px-2">{isE
                ?<select value={dd.reportsTo||""} onChange={e=>setDraft({...dd,reportsTo:e.target.value||null})} className="bg-transparent border-b border-blue-300 outline-none text-xs">
                  <option value="">— none —</option>
                  {s.teamMembers.filter(x=>x.id!==dd.id&&x.status==="Active"&&(x.role==="Admin"||x.role==="Manager")).map(x=><option key={x.id} value={x.id}>{x.id} — {x.name}</option>)}
                </select>
                :<span className="text-gray-500 text-[10px]">{m.reportsTo?(s.teamMembers.find(x=>x.id===m.reportsTo)?.id||m.reportsTo):"—"}</span>}</td>
              <td className="py-1.5 px-2">{isE
                ?<select value={dd.dailyCap||8} onChange={e=>setDraft({...dd,dailyCap:e.target.value==="TB"?"TB":+e.target.value})} className="w-16 bg-transparent border-b border-blue-300 outline-none text-xs">
                  {[3,6,8,"TB"].map(v=><option key={v} value={v}>{v==="TB"?"Task Based":v+"h"}</option>)}
                </select>
                :<span className="font-semibold text-blue-600">{m.dailyCap==="TB"?"TB":((m.dailyCap||8)+"h")}</span>}</td>
              <td className="py-1.5 px-2">{(()=>{
                const role=isE?dd.role:m.role;
                const showLoad=isE?(dd.prefs?.showHoursLoad??(role==="Admin")):(m.prefs?.showHoursLoad??(role==="Admin"));
                if(role==="Doer") return <span className="text-[10px] text-gray-300">—</span>;
                if(role==="Admin") return <span className="text-[10px] text-emerald-600 font-semibold" title="Admins always see hours load">Always</span>;
                if(isE){
                  return <button onClick={()=>setDraft({...dd,prefs:{...(dd.prefs||{}),showHoursLoad:!showLoad}})} className="text-[10px] px-1.5 py-0.5 rounded font-semibold" style={{background:showLoad?"#dcfce7":"#f3f4f6",color:showLoad?"#166534":"#6b7280"}}>{showLoad?"On":"Off"}</button>;
                }
                return <button onClick={()=>d({type:"SET_TEAM",val:s.teamMembers.map(x=>x.id===m.id?{...x,prefs:{...(x.prefs||{}),showHoursLoad:!showLoad}}:x)})} className="text-[10px] px-1.5 py-0.5 rounded font-semibold cursor-pointer" style={{background:showLoad?"#dcfce7":"#f3f4f6",color:showLoad?"#166534":"#6b7280"}} title="Click to toggle">{showLoad?"On":"Off"}</button>;
              })()}</td>
              <td className="py-1.5 px-2"><div className="flex gap-1.5 text-gray-400">{isE?<><button onClick={()=>{d({type:"SET_TEAM",val:s.teamMembers.map(x=>x.id===editId?draft:x)});setEditId(null)}} className="hover:text-emerald-600"><Check size={13}/></button><button onClick={()=>setEditId(null)} className="hover:text-red-500"><X size={13}/></button></>:<>
                <button onClick={()=>setProfileId(m.id)} title="Open profile (contact, R&R, links, tools)" className="hover:text-purple-600 relative">
                  <UserCircle size={14}/>
                  {(()=>{const p=m.profile;if(!p)return null;
                    const has=(p.personal&&Object.values(p.personal).some(Boolean))
                      ||(p.contact&&Object.values(p.contact).some(Boolean))
                      ||(p.identity&&Object.values(p.identity).some(Boolean))
                      ||(p.bank&&Object.values(p.bank).some(Boolean))
                      ||p.joinedOn||p.responsibilities?.length||p.links?.length||p.tools?.length;
                    return has?<span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-emerald-500" title="Profile has data"/>:null;})()}
                </button>
                <button onClick={()=>{setEditId(m.id);setDraft({...m})}} title="Edit row" className="hover:text-blue-600"><Edit3 size={13}/></button>
              </>}</div></td>
            </tr>})}</tbody>
          </table>
        </div>
      </div>
      <button onClick={()=>{const newM={id:"NEW",name:"New Member",role:"Doer",status:"Active",department:depts[0]||"",replacement:null,dailyCap:8};d({type:"SET_TEAM",val:[...s.teamMembers,newM]});setEditId("NEW");setDraft(newM);}} className="mt-3 flex items-center gap-1.5 text-[11px] text-blue-600 hover:text-blue-800 hover:bg-blue-50 px-3 py-1.5 rounded-md border border-dashed border-blue-300 font-semibold">
        <Plus size={12}/> Add Team Member
      </button>
      <div className="mt-3 text-[10px] text-gray-400 leading-relaxed max-w-2xl">
        <span className="font-semibold text-gray-500">Tip:</span> click the <UserCircle size={10} className="inline text-purple-500 -mt-0.5"/> icon on any row to open the full profile (contact details, joining date, identity docs, bank details, R&amp;R, links, and tools allotted). A green dot on the icon means the profile has data.
      </div>
    </div>}

    {/* ── ANALYTICS VIEW: Team Focus + Capacity + Department accordion ── */}
    {view==="analytics"&&<>

    {/* ── Team Focus Panel ── */}
    {(()=>{const focusTasks=s.tasks.filter(t=>t.selectedToday);if(!focusTasks.length)return null;
      const byMem={};focusTasks.forEach(t=>{if(!byMem[t.owner])byMem[t.owner]=[];byMem[t.owner].push(t);});
      return <div className="mx-3 mt-2 rounded-xl border overflow-hidden shrink-0" style={{borderColor:"#fca5a5",background:"#fff7f7"}}>
        <div className="flex items-center gap-2 px-3 py-1.5 border-b" style={{borderColor:"#fecaca",background:"#fee2e2"}}>
          <Sun size={11} className="text-red-500 shrink-0"/>
          <span className="text-[9px] font-bold text-red-700 uppercase tracking-wider">Team Focus Today</span>
          <span className="text-[9px] text-red-400">{focusTasks.filter(t=>t.status==="Completed").length}/{focusTasks.length} done</span>
          <div className="flex-1 mx-2 h-1.5 bg-red-100 rounded-full overflow-hidden">
            <div className="h-full rounded-full" style={{width:`${focusTasks.length?Math.round(focusTasks.filter(t=>t.status==="Completed").length/focusTasks.length*100):0}%`,background:"#16a34a"}}/>
          </div>
        </div>
        <div className="divide-y divide-red-50 max-h-48 overflow-y-auto">
          {Object.entries(byMem).map(([ownerId,tasks])=>{
            const mem=s.teamMembers.find(m=>m.id===ownerId);
            return <div key={ownerId}>
              <div className="flex items-center gap-1.5 px-3 pt-1.5 pb-0.5">
                <div className="w-4 h-4 rounded-full flex items-center justify-center text-[7px] font-bold text-white shrink-0" style={{background:RB[mem?.role]||"#999"}}>{ownerId}</div>
                <span className="text-[9px] font-bold text-gray-700">{mem?.name}</span>
              </div>
              {tasks.map(t=>{const od=isOverdue(t);return <div key={t.id} className={`flex items-center gap-2 px-3 py-1 ${od?"bg-red-50":""}`}>
                <button onClick={()=>d({type:"UPDATE_TASK",id:t.id,updates:{status:t.status==="Completed"?"In Progress":"Completed"}})} className="shrink-0">
                  {t.status==="Completed"?<CheckCircle2 size={12} className="text-emerald-500"/>:<Circle size={12} className={od?"text-red-300":"text-gray-300"}/>}
                </button>
                <span className={`text-[10px] flex-1 truncate ${t.status==="Completed"?"line-through text-gray-400":od?"text-red-700 font-semibold":"text-gray-700"}`}>{t.name}</span>
                {od&&<span className="text-[7px] font-bold text-red-500 px-1 py-px rounded bg-red-100 shrink-0">Overdue</span>}
                <select value={t.status} onChange={e=>d({type:"UPDATE_TASK",id:t.id,updates:{status:e.target.value}})} className={`text-[8px] bg-white border rounded px-1 py-0.5 outline-none ${od?"border-red-300":"border-gray-200"}`}>{s.statuses.map(st=><option key={st}>{st}</option>)}</select>
                <button onClick={()=>d({type:"UPDATE_TASK",id:t.id,updates:{selectedToday:false}})} className="text-gray-300 hover:text-red-400 shrink-0"><X size={8}/></button>
              </div>;})}
            </div>;
          })}
        </div>
      </div>;
    })()}

    {/* ── Filter bar ── */}
    <div className="flex items-center gap-3 px-4 py-2 bg-white border-b border-gray-100 shrink-0">
      <div className="text-[9px] text-gray-400 uppercase tracking-wider font-semibold">Team View</div>
      <div className="text-xs font-bold text-gray-800">{teams.length} depts · {s.teamMembers.filter(m=>m.status==="Active").length} members</div>
      <div className="flex gap-1 ml-auto">
        <button onClick={()=>setCapView(v=>v?null:'daily')} className="text-[9px] px-2.5 py-1 rounded-md border font-semibold transition-colors" style={{background:capView?"#eff6ff":"white",color:capView?"#1d4ed8":"#64748b",borderColor:capView?"#93c5fd":"#e2e8f0"}}>📊 Capacity</button>
      </div>
      {!capView&&<div className="flex items-center gap-2">
        <span className="text-[10px] text-gray-400">Filter:</span>
        <select value={statusFilter} onChange={e=>setStatusFilter(e.target.value)} className="text-[10px] bg-gray-50 border border-gray-200 rounded px-2 py-1 outline-none font-medium text-gray-700">
          <option value="All">All Tasks</option>
          {s.statuses.map(st=><option key={st} value={st}>{st}</option>)}
        </select>
      </div>}
    </div>

    {/* ── Capacity View ── */}
    {capView&&<div className="flex-1 overflow-y-auto px-3 py-2.5">
      <div className="flex items-center gap-2 mb-3">
        <button onClick={()=>setCapView('daily')} className="text-[9px] px-2 py-0.5 rounded border" style={{background:capView==='daily'?"#2563eb":"white",color:capView==='daily'?"white":"#64748b",borderColor:capView==='daily'?"#2563eb":"#e2e8f0"}}>Daily</button>
        <button onClick={()=>setCapView('monthly')} className="text-[9px] px-2 py-0.5 rounded border" style={{background:capView==='monthly'?"#2563eb":"white",color:capView==='monthly'?"white":"#64748b",borderColor:capView==='monthly'?"#2563eb":"#e2e8f0"}}>Monthly</button>
        {capView==='monthly'&&<select value={capMonth} onChange={e=>setCapMonth(e.target.value)} className="text-[9px] bg-white border border-gray-200 rounded px-1.5 py-0.5 outline-none ml-2">
          {s.monthsList.map(m=><option key={m}>{m}</option>)}
        </select>}
      </div>

      {capView==='monthly'&&<div className="space-y-4">
        {capacityData.map(({mem,cap,monthData})=><div key={mem.id} className="bg-white rounded-xl border border-gray-200 p-3 shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-6 h-6 rounded-full flex items-center justify-center text-[8px] font-bold text-white shrink-0" style={{background:RB[mem.role]}}>{mem.id}</div>
            <span className="text-[11px] font-bold text-gray-800">{mem.name}</span>
            <span className="text-[9px] text-gray-400">{cap}h/day cap</span>
          </div>
          <div className="space-y-1">
            {monthData.map(({month:m,hrs,cap:mCap,pct})=>{
              const col=barC(pct);
              return <div key={m} className="flex items-center gap-1.5">
                <span className="text-[8px] text-gray-400 w-8 shrink-0">{m.slice(0,3)}</span>
                <div style={{flex:1,height:6,background:"#f1f5f9",borderRadius:3,overflow:"hidden"}}>
                  <div style={{height:"100%",width:`${Math.min(pct,100)}%`,background:col,borderRadius:3}}/>
                </div>
                <span className="text-[8px] font-semibold w-12 text-right shrink-0" style={{color:col}}>{hrs}h/{mCap}h</span>
                <span className="text-[8px] w-8 text-right shrink-0" style={{color:col}}>{pct}%</span>
                {pct>=100&&<span className="text-[7px] bg-red-100 text-red-600 px-1 rounded shrink-0">Over</span>}
              </div>;
            })}
          </div>
        </div>)}
      </div>}

      {capView==='daily'&&<div className="space-y-3">
        {capacityData.map(({mem,cap,monthData})=>{
          const sel=monthData.find(x=>x.month===capMonth)||monthData[0];
          const hpd=sel?Math.round((sel.hrs/22)*10)/10:0;
          const pct=Math.round((hpd/cap)*100);
          const col=barC(pct);
          return <div key={mem.id} className="bg-white rounded-xl border border-gray-200 p-3 shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 rounded-full flex items-center justify-center text-[8px] font-bold text-white shrink-0" style={{background:RB[mem.role]}}>{mem.id}</div>
                <span className="text-[11px] font-bold text-gray-800">{mem.name}</span>
              </div>
              <span className="text-[9px] font-semibold px-1.5 py-px rounded" style={{background:col+"22",color:col}}>{pct}% utilised · {hpd}h avg/day</span>
            </div>
            <div className="space-y-0.5">
              {[...Array(5)].map((_,wi)=>{
                const wHrs=Math.round(hpd*5*10)/10;
                const wPct=Math.round((wHrs/(cap*5))*100);
                const wC=barC(wPct);
                return <div key={wi} className="flex items-center gap-1.5">
                  <span className="text-[8px] text-gray-400 w-10 shrink-0">Wk {wi+1}</span>
                  <div style={{flex:1,height:5,background:"#f1f5f9",borderRadius:3,overflow:"hidden"}}>
                    <div style={{height:"100%",width:`${Math.min(wPct,100)}%`,background:wC,borderRadius:3}}/>
                  </div>
                  <span className="text-[8px] font-semibold w-16 text-right shrink-0" style={{color:wC}}>{wHrs}h / {cap*5}h</span>
                </div>;
              })}
            </div>
          </div>;
        })}
      </div>}
    </div>}

    {/* ── Team accordion ── */}
    {!capView&&<div className="flex-1 overflow-y-auto px-3 py-2.5 space-y-2">
      {teams.map(team=>{
        const isOpen=openTeam===team.dept;
        const pieData=[
          {v:team.done,c:"#16a34a",l:"Done"},
          {v:team.ip,c:"#2563eb",l:"Active"},
          {v:team.ns,c:"#e2e8f0",l:"Pending"},
          {v:team.other,c:"#f59e0b",l:"Other"},
        ].filter(x=>x.v>0);
        const emptyPie=pieData.length===0;

        return <div key={team.dept} className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">

          {/* ── Team header row ── */}
          <button onClick={()=>setOpenTeam(isOpen?null:team.dept)}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 hover:bg-gray-50/60 transition-colors text-left">

            <span className={`text-gray-400 transition-transform duration-150 ${isOpen?"rotate-90":""}`}><ChevronRight size={12}/></span>

            {/* name + sub */}
            <div className="flex-1 min-w-0">
              <div className="text-[11px] font-bold text-gray-800 truncate">{team.dept}</div>
              <div className="text-[9px] text-gray-400">{team.members.map(m=>m.id).join(" · ")} · {team.total} tasks</div>
            </div>

            {/* Stat legend — tight 3-line block */}
            <div className="flex flex-col gap-px mr-1 shrink-0">
              {[["Done",team.done,"#16a34a"],["Active",team.ip,"#2563eb"],["Other",team.ns+team.other,"#94a3b8"]].map(([l,v,c])=>
                <div key={l} className="flex items-center gap-1">
                  <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{background:c}}/>
                  <span className="text-[8px] text-gray-400 w-8">{l}</span>
                  <span className="text-[8px] font-bold tabular-nums w-4 text-right" style={{color:c}}>{v}</span>
                </div>
              )}
            </div>

            {/* Donut pie — 44×44, no ResponsiveContainer */}
            <div className="shrink-0">
              <PieChart width={44} height={44}>
                <Pie data={emptyPie?[{v:1,c:"#f1f5f9"}]:pieData}
                  cx={22} cy={22} innerRadius={11} outerRadius={20}
                  dataKey="v" strokeWidth={1.5} stroke="#fff" startAngle={90} endAngle={-270}>
                  {(emptyPie?[{c:"#f1f5f9"}]:pieData).map((e,i)=><Cell key={i} fill={e.c}/>)}
                </Pie>
              </PieChart>
            </div>

            {/* % badge */}
            <div className="w-10 text-right shrink-0">
              <div className="text-sm font-black tabular-nums leading-none" style={{color:team.pct>=80?"#16a34a":team.pct>=40?"#2563eb":"#94a3b8"}}>{team.pct}%</div>
              <div className="text-[8px] text-gray-400">done</div>
            </div>
          </button>

          {/* ── Expanded: member rows ── */}
          {isOpen&&<div className="border-t border-gray-100">
            {team.members.map((mem,mi)=>{
              const raw=s.tasks.filter(t=>t.owner===mem.id);
              const shown=statusFilter==="All"?raw:raw.filter(t=>t.status===statusFilter);
              const sorted=[...shown].sort((a,b)=>{
                const md=s.monthsList.indexOf(a.targetMonth)-s.monthsList.indexOf(b.targetMonth);
                return md!==0?md:a.suggestedWeek-b.suggestedWeek;
              });
              const mDone=raw.filter(t=>t.status==="Completed").length;
              const mPct=raw.length?Math.round(mDone/raw.length*100):0;

              return <div key={mem.id} className={`${mi>0?"border-t border-gray-50":""}`}>
                {/* Member sub-header */}
                <div className="flex items-center gap-2 px-4 py-1.5 bg-gray-50/60">
                  <div className="w-5 h-5 rounded-full flex items-center justify-center text-[8px] font-bold text-white shrink-0" style={{background:RB[mem.role]}}>{mem.id}</div>
                  <div className="flex-1 min-w-0">
                    <span className="text-[11px] font-bold text-gray-800">{mem.name}</span>
                    <span className="text-[9px] text-gray-400 ml-1.5">{mem.role}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="w-16 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                      <div className="h-full rounded-full transition-all" style={{width:`${mPct}%`,background:mPct===100?"#16a34a":"#2563eb"}}/>
                    </div>
                    <span className="text-[9px] font-bold w-6 text-right" style={{color:mPct===100?"#16a34a":mPct>=50?"#2563eb":"#94a3b8"}}>{mPct}%</span>
                    <span className="text-[9px] text-gray-400">{shown.length}/{raw.length}</span>
                  </div>
                </div>

                {/* Task table */}
                {sorted.length===0
                  ?<div className="text-[9px] text-gray-300 italic px-5 py-2">No tasks{statusFilter!=="All"?` matching "${statusFilter}"`:""}.</div>
                  :<table className="w-full text-[10px]">
                    <thead><tr className="border-b border-gray-100">
                      {["","Task","BF","Month","Wk","Status","Hrs"].map(h=><th key={h} className="text-left py-1 px-2 text-[8px] text-gray-400 font-semibold uppercase tracking-wider whitespace-nowrap">{h}</th>)}
                    </tr></thead>
                    <tbody>{sorted.map((t,i)=>{
                      const od=isOverdue(t);
                      const sc_=od?"#dc2626":STC[t.status]||"#94a3b8";
                      return <tr key={t.id} className={`border-b border-gray-50 ${od?"bg-red-50/40":i%2?"bg-gray-50/20":""} hover:bg-blue-50/30`}>
                        <td className="py-1 px-2"><button onClick={()=>d({type:"UPDATE_TASK",id:t.id,updates:{selectedToday:!t.selectedToday}})} title={t.selectedToday?"Remove from focus":"Add to today's focus"}>{t.selectedToday?<Sun size={10} className="text-amber-400"/>:<Sun size={10} className="text-gray-200 hover:text-amber-300"/>}</button></td>
                        <td className="py-1 px-2"><span className={`text-[10px] leading-tight line-clamp-1 max-w-[180px] block ${od?"text-red-700 font-semibold":"text-gray-700"}`}>{t.name}</span>{od&&<span className="text-[7px] font-bold text-red-500">Overdue</span>}</td>
                        <td className="py-1 px-2 whitespace-nowrap"><span className="text-[8px] text-gray-400 font-mono">{t.businessFunction}</span></td>
                        <td className="py-1 px-2 whitespace-nowrap"><span className="text-[9px] text-gray-600">{t.targetMonth.slice(0,3)}</span></td>
                        <td className="py-1 px-2 whitespace-nowrap"><span className="text-[9px] font-semibold text-gray-500">W{t.suggestedWeek}</span></td>
                        <td className="py-1 px-2">
                          <select value={t.status} onChange={e=>d({type:"UPDATE_TASK",id:t.id,updates:{status:e.target.value}})}
                            className="text-[8px] rounded px-1.5 py-0.5 border outline-none font-semibold"
                            style={{color:sc_,borderColor:sc_+"55",background:sc_+"12"}}>
                            {s.statuses.map(st=><option key={st}>{st}</option>)}
                          </select>
                        </td>
                        <td className="py-1 px-2 whitespace-nowrap text-center"><span className="text-[9px] text-gray-400">{t.hoursRequired}h</span></td>
                      </tr>;
                    })}</tbody>
                  </table>
                }
              </div>;
            })}
          </div>}
        </div>;
      })}
    </div>}
    </>}
  </div>;
}

// =====================================================================
// BACKUP & RESTORE TAB
// Reads/writes window.storage. After import, dispatches HYDRATE so the
// live state refreshes without needing a page reload.
// =====================================================================
const BACKUP_SCHEMA_VERSION = 1;
const BACKUP_APP_ID = "ASGx Workspace";
const BACKUP_APP_KEYS = ["beos-app-state", "nav-order", "tab-labels"];

// ── Auto-snapshot config ────────────────────────────────────────────────
// Keep up to N rolling snapshots, written on every successful Save,
// throttled so a burst of saves doesn't spam storage.
const SNAPSHOT_PREFIX = "auto-backup-";
const SNAPSHOT_MAX = 5;
const SNAPSHOT_MIN_GAP_MS = 30 * 60 * 1000; // 30 min between auto-snapshots
const LAST_EXPORT_KEY = "last-export-at";
const EXPORT_REMIND_DAYS = 7; // banner shows if last export older than this

// Filename-safe ISO-like timestamp: 2026-04-25T16-30-45
const fmtTs = (d = new Date()) => d.toISOString().replace(/[:.]/g, "-").slice(0, 19);

// Read every BACKUP_APP_KEY from storage into a plain object {key: rawValue}
const readAppKeys = async () => {
  const out = {};
  for (const k of BACKUP_APP_KEYS) {
    try {
      const r = await window.storage.get(k);
      out[k] = r?.value ?? null;
    } catch (e) {
      out[k] = null;
    }
  }
  return out;
};

// Write one rolling auto-snapshot, evict oldest beyond SNAPSHOT_MAX.
// Returns the snapshot key written, or null if throttled / failed.
const writeAutoSnapshot = async () => {
  try {
    // Throttle: skip if newest snapshot is younger than SNAPSHOT_MIN_GAP_MS
    const list = await window.storage.list(SNAPSHOT_PREFIX);
    const existing = (list?.keys || []).filter(k => k.startsWith(SNAPSHOT_PREFIX)).sort();
    if (existing.length) {
      const newest = existing[existing.length - 1];
      try {
        const r = await window.storage.get(newest);
        if (r?.value) {
          const obj = JSON.parse(r.value);
          if (obj?.exportedAt) {
            const ageMs = Date.now() - new Date(obj.exportedAt).getTime();
            if (ageMs < SNAPSHOT_MIN_GAP_MS) return null;
          }
        }
      } catch (e) { /* fall through and write anyway */ }
    }

    const data = await readAppKeys();
    const snap = {
      schemaVersion: BACKUP_SCHEMA_VERSION,
      app: BACKUP_APP_ID,
      snapshotType: "auto",
      exportedAt: new Date().toISOString(),
      keyCount: Object.keys(data).length,
      data
    };
    const key = SNAPSHOT_PREFIX + fmtTs();
    await window.storage.set(key, JSON.stringify(snap));

    // Rotate: keep only the SNAPSHOT_MAX newest
    const after = await window.storage.list(SNAPSHOT_PREFIX);
    const all = (after?.keys || []).filter(k => k.startsWith(SNAPSHOT_PREFIX)).sort();
    if (all.length > SNAPSHOT_MAX) {
      const toDelete = all.slice(0, all.length - SNAPSHOT_MAX);
      for (const k of toDelete) {
        try { await window.storage.delete(k); } catch (e) { /* ignore */ }
      }
    }
    return key;
  } catch (e) {
    return null;
  }
};

// Mark "last manual export" timestamp for the overdue banner.
const stampLastExport = async () => {
  try { await window.storage.set(LAST_EXPORT_KEY, new Date().toISOString()); }
  catch (e) { /* ignore */ }
};

// Days since last manual export (null if never).
const daysSinceLastExport = async () => {
  try {
    const r = await window.storage.get(LAST_EXPORT_KEY);
    if (!r?.value) return null;
    const t = new Date(r.value).getTime();
    if (isNaN(t)) return null;
    return Math.floor((Date.now() - t) / (1000 * 60 * 60 * 24));
  } catch (e) { return null; }
};

function BackupRestoreTab({ dispatch, onAfterExport }) {
  const [storageInfo, setStorageInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const [dumpModal, setDumpModal] = useState(null);
  const [pasteModal, setPasteModal] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [importPreview, setImportPreview] = useState(null);
  const [snapshots, setSnapshots] = useState([]);
  const [snapConfirm, setSnapConfirm] = useState(null);
  const fileInputRef = useRef(null);

  // Load all auto-snapshot keys with metadata
  const refreshSnapshots = async () => {
    try {
      const list = await window.storage.list(SNAPSHOT_PREFIX);
      const keys = (list?.keys || []).filter(k => k.startsWith(SNAPSHOT_PREFIX)).sort().reverse();
      const rows = [];
      for (const k of keys) {
        try {
          const r = await window.storage.get(k);
          const v = r?.value || "";
          const size = new Blob([v]).size;
          let exportedAt = null;
          try { exportedAt = JSON.parse(v).exportedAt; } catch (e) { /* ignore */ }
          rows.push({ key: k, exportedAt, size });
        } catch (e) { /* skip */ }
      }
      setSnapshots(rows);
    } catch (e) {
      setSnapshots([]);
    }
  };

  // Restore from a specific auto-snapshot key
  const restoreSnapshot = async (key) => {
    setBusy(true);
    try {
      const r = await window.storage.get(key);
      if (!r?.value) throw new Error("Snapshot empty");
      const snap = JSON.parse(r.value);
      if (!snap.data) throw new Error("Malformed snapshot");
      let ok = 0, fail = 0;
      for (const [k, v] of Object.entries(snap.data)) {
        try {
          if (v === null || v === undefined || v === "") await window.storage.delete(k).catch(() => {});
          else await window.storage.set(k, v);
          ok++;
        } catch (e) { fail++; }
      }
      try {
        const r2 = await window.storage.get("beos-app-state");
        if (r2?.value) dispatch({ type: "HYDRATE", state: JSON.parse(r2.value) });
      } catch (e) { /* ignore */ }
      setSnapConfirm(null);
      await refreshStorage();
      await refreshSnapshots();
      showToast(`Restored snapshot — ${ok} keys${fail ? `, ${fail} failed` : ""}`);
    } catch (e) {
      showToast(`Restore failed: ${e.message}`, "error");
    }
    setBusy(false);
  };

  // Delete a specific auto-snapshot
  const deleteSnapshot = async (key) => {
    try {
      await window.storage.delete(key);
      await refreshSnapshots();
      showToast(`Snapshot deleted`);
    } catch (e) {
      showToast(`Delete failed: ${e.message}`, "error");
    }
  };

  const refreshStorage = async () => {
    setLoading(true);
    try {
      const list = await window.storage.list();
      const keys = (list?.keys || []).filter(k => !k.startsWith(SNAPSHOT_PREFIX));
      const info = [];
      for (const key of keys) {
        try {
          const r = await window.storage.get(key);
          const value = r?.value ?? "";
          info.push({
            key,
            size: new Blob([typeof value === "string" ? value : JSON.stringify(value)]).size,
            isAppKey: BACKUP_APP_KEYS.includes(key)
          });
        } catch (e) {
          info.push({ key, size: 0, isAppKey: BACKUP_APP_KEYS.includes(key), error: true });
        }
      }
      info.sort((a, b) => (b.isAppKey - a.isAppKey) || a.key.localeCompare(b.key));
      setStorageInfo(info);
    } catch (e) {
      setStorageInfo([]);
    }
    setLoading(false);
  };

  useEffect(() => { refreshStorage(); refreshSnapshots(); }, []);

  const showToast = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4500);
  };

  const buildDump = async () => {
    const data = {};
    const list = await window.storage.list();
    const keys = list?.keys || [];
    // Skip auto-snapshot rolling keys — they're derivative of beos-app-state
    // and would balloon the export file ~5x for no extra recovery value.
    const exportable = keys.filter(k => !k.startsWith(SNAPSHOT_PREFIX));
    for (const key of exportable) {
      try {
        const r = await window.storage.get(key);
        data[key] = r?.value ?? null;
      } catch (e) {
        data[key] = null;
      }
    }
    return {
      schemaVersion: BACKUP_SCHEMA_VERSION,
      app: BACKUP_APP_ID,
      exportedAt: new Date().toISOString(),
      keyCount: exportable.length,
      data
    };
  };

  const handleExport = async () => {
    setBusy(true);
    try {
      const backup = await buildDump();
      const json = JSON.stringify(backup, null, 2);
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const ts = fmtTs();
      const filename = `asgx-backup-${ts}.json`;
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      await stampLastExport();
      showToast(`Exported ${backup.keyCount} keys → ${filename}`);
      refreshStorage();
      if (typeof onAfterExport === "function") onAfterExport();
    } catch (e) {
      showToast(`Export failed: ${e.message}`, "error");
    }
    setBusy(false);
  };

  const validateAndPreview = (text, source) => {
    let backup;
    try {
      backup = JSON.parse(text);
    } catch (err) {
      showToast(`Could not parse JSON: ${err.message}`, "error");
      return;
    }
    if (!backup || typeof backup !== "object") {
      showToast("Invalid backup: not a JSON object", "error");
      return;
    }
    if (!backup.data || typeof backup.data !== "object") {
      showToast("Invalid backup: missing 'data' field", "error");
      return;
    }
    setImportPreview({ backup, source });
    setPasteModal(false);
    setPasteText("");
  };

  const handleFilePick = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => validateAndPreview(ev.target.result, file.name);
    reader.readAsText(file);
    e.target.value = "";
  };

  const confirmImport = async () => {
    if (!importPreview) return;
    setBusy(true);
    try {
      const { backup } = importPreview;
      const results = { ok: 0, fail: 0 };
      for (const [key, value] of Object.entries(backup.data)) {
        try {
          if (value === null || value === undefined || value === "") {
            await window.storage.delete(key).catch(() => {});
          } else {
            await window.storage.set(key, value);
          }
          results.ok++;
        } catch (e) {
          results.fail++;
        }
      }
      // Re-hydrate the live reducer so UI updates without a reload
      try {
        const r = await window.storage.get("beos-app-state");
        if (r?.value) {
          const parsed = JSON.parse(r.value);
          dispatch({ type: "HYDRATE", state: parsed });
        }
      } catch (e) { /* ignore */ }
      setImportPreview(null);
      await refreshStorage();
      showToast(`Restored ${results.ok} keys${results.fail ? `, ${results.fail} failed` : ""}. Sidebar order/labels need a reload to refresh.`);
    } catch (e) {
      showToast(`Import failed: ${e.message}`, "error");
    }
    setBusy(false);
  };

  const handleShowDump = async () => {
    setBusy(true);
    try {
      const dump = await buildDump();
      setDumpModal({
        json: JSON.stringify(dump, null, 2),
        keyCount: dump.keyCount
      });
    } catch (e) {
      showToast(`Dump failed: ${e.message}`, "error");
    }
    setBusy(false);
  };

  const copyDump = async () => {
    if (!dumpModal) return;
    try {
      await navigator.clipboard.writeText(dumpModal.json);
      showToast("Copied to clipboard");
    } catch (e) {
      showToast("Clipboard blocked — select the text manually", "error");
    }
  };

  const formatSize = (bytes) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  };

  const totalSize = storageInfo?.reduce((sum, k) => sum + k.size, 0) || 0;
  const appKeyCount = storageInfo?.filter(k => k.isAppKey).length || 0;
  const isEmpty = storageInfo?.length === 0;

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center gap-3 mb-1">
        <div className="w-9 h-9 rounded-lg flex items-center justify-center text-white" style={{background: "linear-gradient(135deg, #2563eb, #1e40af)"}}>
          <Shield size={16} strokeWidth={2.2} />
        </div>
        <div>
          <h2 className="text-base font-bold text-slate-900 tracking-tight">Backup & Restore</h2>
          <p className="text-[10px] text-slate-500 font-medium">Export and restore window.storage · v{BACKUP_SCHEMA_VERSION}</p>
        </div>
      </div>
      <p className="text-xs text-slate-600 mt-2 mb-4 leading-relaxed">
        Export everything in this conversation's storage as a JSON file, or restore from one. Use this before any risky operation, and to move data between conversations.
      </p>

      {/* Storage status */}
      <div className="bg-white rounded-xl border border-slate-200 mb-3 overflow-hidden">
        <div className="flex items-center justify-between px-3 py-2 border-b border-slate-100">
          <h3 className="text-[10px] font-bold text-slate-700 uppercase tracking-wider">Storage in this conversation</h3>
          <button onClick={refreshStorage} disabled={loading} className="text-[10px] text-slate-500 hover:text-blue-600 flex items-center gap-1 disabled:opacity-50 transition-colors">
            <RotateCcw size={10} className={loading ? "animate-spin" : ""} /> Refresh
          </button>
        </div>
        {loading ? (
          <div className="px-3 py-6 text-xs text-slate-400 text-center">Reading storage...</div>
        ) : isEmpty ? (
          <div className="m-3 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-md p-2.5 flex items-start gap-2">
            <AlertTriangle size={13} className="shrink-0 mt-0.5 text-amber-500" />
            <div>
              <div className="font-semibold text-amber-900">Nothing in storage</div>
              <div className="mt-0.5">No saved data yet in this conversation. Add data via the other tabs first, or import a backup below.</div>
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-3 divide-x divide-slate-100 border-b border-slate-100">
              <div className="px-3 py-2.5">
                <div className="text-[8px] uppercase tracking-wider text-slate-400 font-bold">Total keys</div>
                <div className="text-xl font-bold text-slate-900 mt-0.5">{storageInfo.length}</div>
              </div>
              <div className="px-3 py-2.5">
                <div className="text-[8px] uppercase tracking-wider text-slate-400 font-bold">App keys</div>
                <div className="text-xl font-bold text-blue-600 mt-0.5">{appKeyCount}<span className="text-xs font-medium text-slate-400">/{BACKUP_APP_KEYS.length}</span></div>
              </div>
              <div className="px-3 py-2.5">
                <div className="text-[8px] uppercase tracking-wider text-slate-400 font-bold">Size</div>
                <div className="text-xl font-bold text-slate-900 mt-0.5">{formatSize(totalSize)}</div>
              </div>
            </div>
            <div className="max-h-40 overflow-y-auto">
              {storageInfo.map(k => (
                <div key={k.key} className="flex items-center justify-between px-3 py-1.5 border-b border-slate-50 last:border-b-0 hover:bg-slate-50/60">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${k.isAppKey ? "bg-blue-500" : "bg-slate-300"}`} />
                    <code className="text-[11px] text-slate-700 truncate font-mono">{k.key}</code>
                    {!k.isAppKey && <span className="text-[8px] text-slate-400 bg-slate-100 px-1 py-0.5 rounded">extra</span>}
                  </div>
                  <span className="text-[9px] text-slate-400 shrink-0 ml-2 font-medium">{formatSize(k.size)}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Auto-snapshots panel */}
      <div className="bg-white rounded-xl border border-slate-200 mb-3 overflow-hidden">
        <div className="flex items-center justify-between px-3 py-2 border-b border-slate-100">
          <h3 className="text-[10px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
            <History size={11} className="text-purple-600" /> Rolling auto-snapshots
            <span className="text-[9px] font-medium text-slate-400 normal-case tracking-normal">· last {SNAPSHOT_MAX} saves, throttled to 30 min</span>
          </h3>
          <button onClick={refreshSnapshots} disabled={busy} className="text-[10px] text-slate-500 hover:text-purple-600 flex items-center gap-1 disabled:opacity-50 transition-colors">
            <RotateCcw size={10} /> Refresh
          </button>
        </div>
        {snapshots.length === 0 ? (
          <div className="px-3 py-4 text-[11px] text-slate-400 text-center">
            No auto-snapshots yet. They're written automatically when you click <strong className="text-slate-600">Save</strong> in the header.
          </div>
        ) : (
          <div className="divide-y divide-slate-50">
            {snapshots.map((s, idx) => (
              <div key={s.key} className="flex items-center gap-2 px-3 py-2 hover:bg-slate-50/60">
                <div className="w-1.5 h-1.5 rounded-full bg-purple-500 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] text-slate-700 font-medium">
                    {s.exportedAt ? new Date(s.exportedAt).toLocaleString() : s.key.slice(SNAPSHOT_PREFIX.length)}
                    {idx === 0 && <span className="ml-2 text-[8px] text-purple-600 bg-purple-50 px-1 py-0.5 rounded font-bold uppercase">newest</span>}
                  </div>
                  <code className="text-[9px] text-slate-400 font-mono">{s.key}</code>
                </div>
                <span className="text-[9px] text-slate-400 shrink-0 font-medium">{formatSize(s.size)}</span>
                <button onClick={() => setSnapConfirm(s)} className="text-[10px] px-2 py-0.5 rounded bg-purple-50 text-purple-700 hover:bg-purple-100 font-semibold shrink-0">Restore</button>
                <button onClick={() => deleteSnapshot(s.key)} className="text-slate-300 hover:text-red-500 shrink-0" title="Delete this snapshot"><Trash2 size={11} /></button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Source-code reminder */}
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 mb-3 flex items-start gap-2">
        <AlertTriangle size={13} className="shrink-0 mt-0.5 text-amber-500" />
        <div className="text-[11px] text-amber-900 leading-relaxed">
          <div className="font-bold mb-0.5">This backup covers DATA — not the app's source code.</div>
          <div className="text-amber-800">If the artifact build fails or this React component breaks, the JSON backup will restore your team / BFs / goals / tasks, but won't rebuild the app itself. Keep a copy of <code className="bg-amber-100 px-1 rounded font-mono text-[10px]">asgx-workspace.jsx</code> outside this conversation (download from chat / save to Drive / git) on the same cadence you export data.</div>
        </div>
      </div>

      {/* Action buttons */}
      <div className="grid grid-cols-2 gap-2 mb-3">
        <button onClick={handleExport} disabled={busy || isEmpty} className="group bg-blue-600 hover:bg-blue-700 text-white rounded-lg p-3 text-left transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-sm hover:shadow-md">
          <div className="flex items-center justify-between mb-1.5">
            <Download size={16} />
            <ArrowRight size={12} className="opacity-50 group-hover:translate-x-0.5 transition-transform" />
          </div>
          <div className="text-xs font-semibold">Export Backup</div>
          <div className="text-[10px] text-blue-100 mt-0.5 leading-tight">Download all storage as a JSON file</div>
        </button>

        <button onClick={() => fileInputRef.current?.click()} disabled={busy} className="group bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg p-3 text-left transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-sm hover:shadow-md">
          <div className="flex items-center justify-between mb-1.5">
            <Upload size={16} />
            <ArrowRight size={12} className="opacity-50 group-hover:translate-x-0.5 transition-transform" />
          </div>
          <div className="text-xs font-semibold">Import from File</div>
          <div className="text-[10px] text-emerald-100 mt-0.5 leading-tight">Restore from a previously exported JSON</div>
        </button>

        <button onClick={() => setPasteModal(true)} disabled={busy} className="group bg-white hover:bg-slate-50 border border-slate-200 hover:border-slate-300 text-slate-700 rounded-lg p-3 text-left transition-all disabled:opacity-40 shadow-sm">
          <div className="flex items-center justify-between mb-1.5">
            <ClipboardPaste size={16} className="text-slate-500" />
            <ArrowRight size={12} className="opacity-30 group-hover:translate-x-0.5 transition-transform" />
          </div>
          <div className="text-xs font-semibold">Paste JSON</div>
          <div className="text-[10px] text-slate-500 mt-0.5 leading-tight">Restore by pasting JSON text directly</div>
        </button>

        <button onClick={handleShowDump} disabled={busy || isEmpty} className="group bg-white hover:bg-slate-50 border border-slate-200 hover:border-slate-300 text-slate-700 rounded-lg p-3 text-left transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-sm">
          <div className="flex items-center justify-between mb-1.5">
            <Eye size={16} className="text-slate-500" />
            <ArrowRight size={12} className="opacity-30 group-hover:translate-x-0.5 transition-transform" />
          </div>
          <div className="text-xs font-semibold">Show Raw Dump</div>
          <div className="text-[10px] text-slate-500 mt-0.5 leading-tight">View / copy storage as plain text</div>
        </button>
      </div>

      <input ref={fileInputRef} type="file" accept=".json,application/json" onChange={handleFilePick} className="hidden" />

      {/* Help */}
      <div className="bg-white border border-slate-200 rounded-xl p-3">
        <h3 className="text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-2 flex items-center gap-1.5"><FileJson size={11} /> How it works</h3>
        <div className="space-y-1.5 text-[11px] text-slate-600 leading-relaxed">
          <div className="flex gap-2"><span className="text-blue-500 font-bold shrink-0">1.</span><div><strong className="text-slate-800">Export</strong> downloads a timestamped JSON containing every key in <code className="text-[10px] bg-slate-100 px-1 rounded">window.storage</code> — your team, BFs, SFs, CTs, IGs, goals, tasks, all of it.</div></div>
          <div className="flex gap-2"><span className="text-blue-500 font-bold shrink-0">2.</span><div><strong className="text-slate-800">Import</strong> overwrites matching keys with the contents of the file/paste. Preview before write. The live UI re-hydrates automatically — no reload needed for the main state.</div></div>
          <div className="flex gap-2"><span className="text-blue-500 font-bold shrink-0">3.</span><div><strong className="text-slate-800">Cross-conversation transfer:</strong> in the source conversation, click <em>Show Raw Dump</em> → copy. Come here, click <em>Paste JSON</em> → paste → restore.</div></div>
        </div>
      </div>

      {/* Toast */}
      {toast && (
        <div className={`fixed bottom-6 right-6 px-4 py-3 rounded-lg shadow-2xl text-xs font-medium max-w-sm z-50 ${toast.type === "error" ? "bg-red-600 text-white" : "bg-slate-900 text-white"}`}>
          {toast.msg}
        </div>
      )}

      {/* Snapshot restore confirm modal */}
      {snapConfirm && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-md w-full p-5 shadow-2xl">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-lg bg-purple-100 flex items-center justify-center"><History className="text-purple-600" size={15} /></div>
              <h3 className="text-sm font-bold text-slate-900">Restore auto-snapshot</h3>
            </div>
            <p className="text-xs text-slate-600 mb-3 leading-relaxed">
              This will overwrite your current data with the snapshot from <strong className="text-slate-900">{snapConfirm.exportedAt ? new Date(snapConfirm.exportedAt).toLocaleString() : snapConfirm.key}</strong>. The current state will be replaced — export it first if you want to keep it.
            </p>
            <div className="flex gap-2 justify-end">
              <button onClick={() => setSnapConfirm(null)} disabled={busy} className="px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-md transition-colors">Cancel</button>
              <button onClick={() => restoreSnapshot(snapConfirm.key)} disabled={busy} className="px-3 py-1.5 text-xs font-semibold text-white bg-purple-600 hover:bg-purple-700 rounded-md flex items-center gap-1.5 transition-colors disabled:opacity-60">
                {busy ? "Restoring..." : <><Check size={12} /> Restore now</>}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Import preview modal */}
      {importPreview && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-lg w-full p-5 shadow-2xl">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center"><AlertTriangle className="text-amber-600" size={15} /></div>
              <h3 className="text-sm font-bold text-slate-900">Confirm restore</h3>
            </div>
            <p className="text-xs text-slate-600 mb-3 leading-relaxed">This will <strong className="text-slate-900">overwrite all matching keys</strong> in this conversation's storage. Export first if you want to keep what's there.</p>
            <div className="bg-slate-50 rounded-md p-2.5 text-[11px] space-y-1 mb-3 border border-slate-100">
              <div className="flex justify-between gap-2"><span className="text-slate-500">Source</span> <code className="font-mono text-slate-700 truncate">{importPreview.source}</code></div>
              <div className="flex justify-between gap-2"><span className="text-slate-500">App</span> <span className="text-slate-700 font-medium">{importPreview.backup.app || "unknown"}</span></div>
              <div className="flex justify-between gap-2"><span className="text-slate-500">Exported</span> <span className="text-slate-700">{importPreview.backup.exportedAt ? new Date(importPreview.backup.exportedAt).toLocaleString() : "unknown"}</span></div>
              <div className="flex justify-between gap-2"><span className="text-slate-500">Schema</span> <span className="text-slate-700">v{importPreview.backup.schemaVersion ?? "?"}{importPreview.backup.schemaVersion !== BACKUP_SCHEMA_VERSION && <span className="text-amber-600 ml-1 font-semibold">⚠ differs from current v{BACKUP_SCHEMA_VERSION}</span>}</span></div>
              <div className="flex justify-between gap-2"><span className="text-slate-500">Keys to restore</span> <span className="text-slate-700 font-semibold">{Object.keys(importPreview.backup.data).length}</span></div>
            </div>
            <details className="mb-3">
              <summary className="text-[11px] text-slate-500 cursor-pointer hover:text-slate-700 select-none">Show keys ({Object.keys(importPreview.backup.data).length})</summary>
              <div className="mt-2 bg-slate-900 rounded-md p-2 max-h-32 overflow-y-auto">
                {Object.keys(importPreview.backup.data).map(k => (
                  <div key={k} className="text-[10px] text-emerald-300 font-mono">{k}</div>
                ))}
              </div>
            </details>
            <div className="flex gap-2 justify-end">
              <button onClick={() => setImportPreview(null)} disabled={busy} className="px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-md transition-colors">Cancel</button>
              <button onClick={confirmImport} disabled={busy} className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-md flex items-center gap-1.5 transition-colors disabled:opacity-60">
                {busy ? "Restoring..." : <><Check size={12} /> Restore now</>}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Paste modal */}
      {pasteModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-2xl w-full p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-900">Paste JSON to restore</h3>
              <button onClick={() => { setPasteModal(false); setPasteText(""); }} className="text-slate-400 hover:text-slate-700"><X size={16} /></button>
            </div>
            <p className="text-[11px] text-slate-500 mb-3">Paste the contents of a backup JSON. You'll see a preview before anything is written.</p>
            <textarea
              value={pasteText}
              onChange={e => setPasteText(e.target.value)}
              placeholder='{"schemaVersion":1,"app":"ASGx Workspace","exportedAt":"...","data":{...}}'
              className="w-full font-mono text-[10px] bg-slate-900 text-emerald-300 p-3 rounded-md resize-y outline-none border border-slate-700 focus:border-blue-500"
              style={{minHeight: "220px"}}
            />
            <div className="flex gap-2 justify-end mt-3">
              <button onClick={() => { setPasteModal(false); setPasteText(""); }} className="px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-md">Cancel</button>
              <button onClick={() => validateAndPreview(pasteText, "pasted text")} disabled={!pasteText.trim()} className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-md disabled:opacity-40 disabled:cursor-not-allowed">Validate & preview</button>
            </div>
          </div>
        </div>
      )}

      {/* Raw dump modal */}
      {dumpModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-3xl w-full p-5 shadow-2xl flex flex-col" style={{maxHeight: "90vh"}}>
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Raw storage dump</h3>
                <p className="text-[10px] text-slate-500 mt-0.5">{dumpModal.keyCount} keys · click textarea to select all</p>
              </div>
              <button onClick={() => setDumpModal(null)} className="text-slate-400 hover:text-slate-700"><X size={16} /></button>
            </div>
            <textarea
              readOnly
              value={dumpModal.json}
              className="flex-1 text-[10px] bg-slate-900 text-emerald-300 p-3 rounded-md resize-none outline-none border border-slate-700 font-mono"
              style={{minHeight: "300px"}}
              onClick={e => e.target.select()}
            />
            <div className="flex gap-2 justify-end mt-3">
              <button onClick={copyDump} className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-md flex items-center gap-1.5">
                <Copy size={12} /> Copy to clipboard
              </button>
              <button onClick={() => setDumpModal(null)} className="px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-md">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const tabDefs=[
  {id:"settings",label:"Settings",icon:Settings},
  {id:"backup",label:"Backup & Restore",icon:Shield},
  {id:"workflow",label:"ASGx Functions",icon:Network},
  {id:"bigblock",label:"Big Block Ideation",icon:Lightbulb},
  {id:"planner",label:"Annual Planner",icon:Calendar},
  {id:"products",label:"ABG Phases & Programs",icon:Layers},
  {id:"dashboard",label:"Dashboard",icon:LayoutDashboard},
  {id:"hierarchy",label:"Hierarchy View",icon:GitBranch},
  {id:"teamview",label:"Team Panel",icon:User},
  {id:"templates",label:"Task Templates",icon:Copy},  // [Phase D4]
  {id:"delegate",label:"Task Delegation",icon:Send},  // [Phase D11]
  {id:"mytasks",label:"My Tasks",icon:User},
];
const roleAccess={Admin:tabDefs.map(t=>t.id),Manager:["dashboard","planner","hierarchy","teamview","templates","delegate","mytasks"],Lead:["dashboard","planner","teamview","delegate","mytasks"],Doer:["dashboard","mytasks"]};

const STORAGE_KEY = "beos-app-state";

function usePersistedReducer(red, init) {
  const [loading, setLoading] = useState(true);
  const [state, dispatch] = useReducer(red, init);
  const initialized = useRef(false);

  // Load saved state on mount
  useEffect(() => {
    (async () => {
      try {
        const result = await window.storage.get(STORAGE_KEY);
        if (result && result.value) {
          const saved = JSON.parse(result.value);

          // ── ONE-TIME MIGRATION ──
          if ((saved.bfDataVersion || 0) < BF_DATA_VERSION) {
            // Universal goal preservation — works for every BF_DATA bump.
            // Captures existing goals by SF id, replaces businessFunctions with new BF_DATA,
            // then re-attaches goals to SFs whose ids still exist.
            const oldGoalsBySFId = {};
            (saved.businessFunctions||[]).forEach(bf=>{
              (bf.subFunctions||[]).forEach(sf=>{
                if(sf.goals && sf.goals.length) oldGoalsBySFId[sf.id] = sf.goals;
              });
            });
            saved.businessFunctions = JSON.parse(JSON.stringify(BF_DATA));
            saved.businessFunctions.forEach(bf=>{
              bf.subFunctions.forEach(sf=>{
                if(oldGoalsBySFId[sf.id]) sf.goals = oldGoalsBySFId[sf.id];
              });
            });

            if ((saved.bfDataVersion || 0) < 3) {
              saved.teamMembers = initState.teamMembers;
            }
            // v4: add reportsTo to existing members; ensure notifications array; backfill review fields on tasks
            if ((saved.bfDataVersion || 0) < 4) {
              const adminId = (saved.teamMembers||[]).find(m=>m.role==="Admin"&&m.status==="Active")?.id||null;
              saved.teamMembers = (saved.teamMembers||[]).map(m=>({
                ...m,
                reportsTo: m.reportsTo === undefined ? (m.role==="Admin" ? null : adminId) : m.reportsTo
              }));
              if (!Array.isArray(saved.notifications)) saved.notifications = [];
              saved.tasks = (saved.tasks||[]).map(t=>({
                ...t,
                reviewState: t.reviewState || "none",
                submittedAt: t.submittedAt ?? null,
                reviewer: t.reviewer || null,
                reviewedAt: t.reviewedAt ?? null,
                reviewedBy: t.reviewedBy || null,
                reviewNote: t.reviewNote || null,
                assignedBy: t.assignedBy || null,
              }));
            }
            // v5: focusOrder + per-user prefs.showHoursLoad
            if ((saved.bfDataVersion || 0) < 5) {
              if (!saved.focusOrder || typeof saved.focusOrder !== "object") saved.focusOrder = {};
              saved.teamMembers = (saved.teamMembers||[]).map(m=>({
                ...m,
                prefs: m.prefs || { showHoursLoad: m.role==="Admin" }
              }));
            }
            // v6 and v7: covered by universal goal preservation above (BF_DATA structural updates).
            // v8: (no specific migration recorded — covered by universal goal preservation as well).
            // v9 (Phase D1): default new task fields + introduce taskTemplates collection.
            // The HYDRATE reducer also has these defaults for safety, but doing it here too
            // means the persisted JSON is normalised on disk on first run after upgrade.
            if ((saved.bfDataVersion || 0) < 9) {
              if (!Array.isArray(saved.taskTemplates)) saved.taskTemplates = [];
              saved.tasks = (saved.tasks||[]).map(t=>({
                ...t,
                reminders: Array.isArray(t.reminders) ? t.reminders : [],
                templateId: t.templateId === undefined ? null : t.templateId,
              }));
            }
            // v10 (Phase D2): default description + parentPlanId on every task.
            // description was referenced as a CSV column since v2026.04.29.4 but never editable;
            // now it's a first-class field. parentPlanId is brand new (linked Big Block).
            if ((saved.bfDataVersion || 0) < 10) {
              saved.tasks = (saved.tasks||[]).map(t=>({
                ...t,
                description: t.description === undefined ? "" : t.description,
                parentPlanId: t.parentPlanId === undefined ? null : t.parentPlanId,
              }));
            }
            saved.bfDataVersion = BF_DATA_VERSION;
            try { await window.storage.set(STORAGE_KEY, JSON.stringify(saved)); } catch(e) {}
          }

          dispatch({ type: "HYDRATE", state: saved });
        }
      } catch (e) {
        // No saved data or error — use defaults
      }
      initialized.current = true;
      setLoading(false);
    })();
  }, []);

  // Manual save function — called explicitly from Save button or auto-save fields
  const saveNow = useCallback(async (currentState) => {
    if (!initialized.current) return;
    try {
      await window.storage.set(STORAGE_KEY, JSON.stringify(currentState || state));
    } catch (e) {
      // Storage write failed silently
    }
  }, [state]);

  // Auto-save: debounced. Whenever state changes after initial hydration, persist 1s later.
  // This avoids the user having to click Save; the Save button still works for explicit saves.
  useEffect(() => {
    if (!initialized.current) return;
    const t = setTimeout(() => {
      window.storage.set(STORAGE_KEY, JSON.stringify(state))
        .then(() => { try { window.dispatchEvent(new CustomEvent('asgx-saved')); } catch(e){} })
        .catch(() => {});
    }, 1000);
    return () => clearTimeout(t);
  }, [state]);

  return [state, dispatch, loading, saveNow];
}

// ─── FOCUS PANEL ───
// Pinned strip at the top of every workspace tab. Shows tasks the current user has
// ticked into focus for today (selectedToday=true). Auto-hides when no tasks.
function FocusPanel({state:s, dispatch:d, currentUser:cu}){
  const [collapsed, setCollapsed] = useState(false);
  const [draggedId, setDraggedId] = useState(null);
  const [dragOverId, setDragOverId] = useState(null);

  const me = s.teamMembers.find(m=>m.id===cu);
  const myFocus = useMemo(()=>s.tasks.filter(t=>t.owner===cu && t.selectedToday),[s.tasks, cu]);

  // Apply manual order if present, else auto-sort by priority then due date
  const ordered = useMemo(()=>{
    const customOrder = s.focusOrder?.[cu];
    if(customOrder && customOrder.length){
      const map = new Map(myFocus.map(t=>[t.id, t]));
      const ordered = customOrder.map(id=>map.get(id)).filter(Boolean);
      const remaining = myFocus.filter(t=>!customOrder.includes(t.id));
      return [...ordered, ...remaining];
    }
    return [...myFocus].sort((a,b)=>{
      if(a.priority!==b.priority) return a.priority-b.priority;
      if(a.dueDate&&b.dueDate) return a.dueDate.localeCompare(b.dueDate);
      return 0;
    });
  },[myFocus, s.focusOrder, cu]);

  if(!myFocus.length) return null;

  // Hours load — only Admin always; Manager if pref is on; Doer never
  const showHours = me?.role==="Admin" || (me?.role==="Manager" && me?.prefs?.showHoursLoad);
  const cap = me?.dailyCap==="TB" ? null : (me?.dailyCap||8);
  const totalHours = ordered.reduce((sum,t)=>sum+(t.hoursRequired||0),0);
  const pct = cap ? Math.min(100, (totalHours/cap)*100) : 0;
  const overBy = cap && totalHours>cap ? totalHours-cap : 0;
  const barColor = !cap ? "#94a3b8" : pct>=110 ? "#ef4444" : pct>=90 ? "#f59e0b" : "#22c55e";

  const handleDragStart = (id) => setDraggedId(id);
  const handleDragOver = (e, id) => { e.preventDefault(); setDragOverId(id); };
  const handleDrop = (e, targetId) => {
    e.preventDefault();
    if(!draggedId || draggedId===targetId) {setDraggedId(null);setDragOverId(null);return;}
    const ids = ordered.map(t=>t.id);
    const fromIdx = ids.indexOf(draggedId);
    const toIdx = ids.indexOf(targetId);
    if(fromIdx<0||toIdx<0) return;
    const newIds = [...ids];
    newIds.splice(fromIdx,1);
    newIds.splice(toIdx,0,draggedId);
    d({type:"SET_FOCUS_ORDER",userId:cu,order:newIds});
    setDraggedId(null);setDragOverId(null);
  };

  const completeTask = (t) => {
    if(t.managerId){
      // Has loop-in manager → submit for review instead of complete
      const reviewerId = t.managerId;
      d({type:"SUBMIT_FOR_REVIEW",taskId:t.id,actorId:cu,reviewerId});
    } else {
      // No reviewer → complete directly (auto-rearm if recurring is handled in reducer)
      d({type:"UPDATE_TASK",id:t.id,updates:{status:"Completed",completedAt:Date.now()}});
      // Remove from focus when completed (and not re-armed)
      // The reducer handles re-arm via the dueDate update path; selectedToday will be cleared on completion
      d({type:"UPDATE_TASK",id:t.id,updates:{selectedToday:false}});
    }
  };

  const removeFromFocus = (id) => d({type:"UPDATE_TASK",id,updates:{selectedToday:false}});

  const customOrderActive = !!(s.focusOrder?.[cu]?.length);
  const fmtDate = iso => {
    if(!iso) return "—";
    const dt = new Date(iso+"T00:00:00");
    return dt.toLocaleDateString("en-GB",{day:"numeric",month:"short"});
  };

  return <div className="bg-amber-50/60 border-b border-amber-200">
    {/* Header bar */}
    <div className="flex items-center gap-2 px-3 py-1.5 border-b border-amber-100">
      <Sun size={11} className="text-amber-600 shrink-0"/>
      <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wider">Focus Today</span>
      <span className="text-[10px] text-amber-600">{ordered.length} task{ordered.length===1?"":"s"}</span>

      {showHours && cap && <div className="flex items-center gap-1.5 ml-2">
        <div className="w-24 h-1.5 bg-amber-100 rounded-full overflow-hidden"><div className="h-full rounded-full transition-all" style={{width:`${pct}%`,background:barColor}}/></div>
        <span className="text-[10px] font-semibold" style={{color:barColor}}>{totalHours}h / {cap}h</span>
        {overBy>0 && <span className="text-[9px] bg-red-100 text-red-600 px-1.5 py-px rounded font-semibold">+{overBy}h over</span>}
      </div>}
      {showHours && !cap && <span className="text-[10px] text-amber-600 ml-2 italic">Task Based — no cap</span>}

      <div className="ml-auto flex items-center gap-1">
        {customOrderActive && <button onClick={()=>d({type:"CLEAR_FOCUS_ORDER",userId:cu})} className="text-[9px] text-amber-700 hover:text-amber-900 underline">Auto-sort</button>}
        <button onClick={()=>setCollapsed(!collapsed)} className="text-amber-600 hover:text-amber-900 p-0.5" title={collapsed?"Expand":"Collapse"}>
          {collapsed?<ChevronDown size={12}/>:<ChevronUp size={12}/>}
        </button>
      </div>
    </div>

    {/* Task rows */}
    {!collapsed && <div className="divide-y divide-amber-100">
      {ordered.map(t=>{
        const isDragOver = dragOverId===t.id && draggedId!==t.id;
        const isDragging = draggedId===t.id;
        const reviewer = t.managerId ? s.teamMembers.find(m=>m.id===t.managerId) : null;
        const pending = t.reviewState==="pending";
        const recurring = t.recurrence?.freq && t.recurrence.freq!=="once" && !t.recurrence.stopped;

        return <div key={t.id}
          draggable
          onDragStart={()=>handleDragStart(t.id)}
          onDragOver={e=>handleDragOver(e,t.id)}
          onDragLeave={()=>setDragOverId(null)}
          onDrop={e=>handleDrop(e,t.id)}
          onDragEnd={()=>{setDraggedId(null);setDragOverId(null);}}
          className={`flex items-center gap-2 px-3 py-1.5 hover:bg-amber-50 transition-colors ${isDragging?"opacity-40":""} ${isDragOver?"border-t-2 border-blue-400":""}`}
          style={{cursor:"grab"}}>

          <Move size={9} className="text-amber-300 shrink-0"/>
          <PD level={t.priority} p={s.priorities}/>
          <span className="text-xs text-gray-800 flex-1 truncate font-medium">{t.name}</span>

          {recurring && <span className="text-[8px] text-purple-500" title="Recurring"><RotateCcw size={9}/></span>}

          <span className="text-[9px] text-gray-500 shrink-0">{fmtDate(t.dueDate)}</span>
          <span className="text-[9px] text-gray-500 shrink-0 font-medium">{t.hoursRequired||0}h</span>

          <Bdg bg={(STC[t.status]||"#999")+"20"} fg={STC[t.status]||"#999"}>{t.status}</Bdg>

          {pending
            ? <span className="text-[9px] text-purple-600 italic shrink-0">Review pending — {reviewer?.name||"…"}</span>
            : t.status==="Completed"
              ? <span className="text-[9px] text-emerald-600 font-semibold shrink-0">✓ Done</span>
              : <button onClick={()=>completeTask(t)} className="text-[9px] px-2 py-0.5 bg-emerald-500 hover:bg-emerald-600 text-white rounded font-semibold shrink-0 flex items-center gap-1">
                  <Check size={9}/> {reviewer?"Submit":"Complete"}
                </button>
          }

          <button onClick={()=>removeFromFocus(t.id)} title="Remove from focus" className="text-amber-300 hover:text-red-500 shrink-0 p-0.5"><X size={10}/></button>
        </div>;
      })}
    </div>}
  </div>;
}

// ─── NOTIFICATION BELL ───
function NotificationBell({state, dispatch, cu, setActiveTab}){
  const [open, setOpen] = useState(false);
  const all = state.notifications || [];
  const mine = all.filter(n => n.toUserId === cu).sort((a,b) => b.createdAt - a.createdAt);
  const unread = mine.filter(n => !n.read).length;
  const labels = {review_request: "wants review", approved: "approved your task", rejected: "needs rework"};
  const colors = {review_request: "#7c3aed", approved: "#16a34a", rejected: "#dc2626"};
  const goTo = (n) => {
    dispatch({type:"MARK_NOTIFICATION_READ", id:n.id});
    if(n.type === "review_request") setActiveTab("mytasks"); // reviewer goes to My Tasks
    else setActiveTab("mytasks"); // doer also goes to My Tasks
    setOpen(false);
  };
  const fmtTime = (ts) => {const diff = Date.now() - ts; const m = Math.floor(diff/60000); if(m<1)return "just now"; if(m<60)return `${m}m ago`; const h=Math.floor(m/60); if(h<24)return `${h}h ago`; const d=Math.floor(h/24); return `${d}d ago`;};
  return <div className="relative">
    <button onClick={()=>setOpen(!open)} className="relative p-1.5 rounded hover:bg-gray-100 text-gray-500 hover:text-gray-700">
      <Bell size={14}/>
      {unread > 0 && <span className="absolute -top-0.5 -right-0.5 bg-red-500 text-white text-[8px] font-bold rounded-full min-w-[14px] h-[14px] flex items-center justify-center px-0.5">{unread > 9 ? "9+" : unread}</span>}
    </button>
    {open && <>
      <div className="fixed inset-0 z-40" onClick={()=>setOpen(false)}/>
      <div className="absolute right-0 top-full mt-1 w-80 bg-white border border-gray-200 rounded-lg shadow-xl z-50 overflow-hidden">
        <div className="flex items-center justify-between px-3 py-2 border-b border-gray-100 bg-gray-50">
          <span className="text-xs font-bold text-gray-700">Notifications</span>
          <div className="flex gap-2">
            {unread > 0 && <button onClick={()=>dispatch({type:"MARK_ALL_NOTIFICATIONS_READ", userId:cu})} className="text-[9px] text-blue-500 hover:text-blue-700">Mark all read</button>}
            {mine.length > 0 && <button onClick={()=>{if(confirm("Clear all notifications?"))dispatch({type:"CLEAR_NOTIFICATIONS", userId:cu})}} className="text-[9px] text-gray-400 hover:text-red-500">Clear</button>}
          </div>
        </div>
        <div className="max-h-80 overflow-y-auto">
          {mine.length === 0
            ? <div className="px-3 py-6 text-center text-[11px] text-gray-400">No notifications</div>
            : mine.slice(0,30).map(n => {
              const fromMember = state.teamMembers.find(m => m.id === n.fromUserId);
              const task = state.tasks.find(t => t.id === n.taskId);
              return <button key={n.id} onClick={()=>goTo(n)} className={`w-full text-left px-3 py-2 border-b border-gray-50 hover:bg-blue-50/50 flex items-start gap-2 ${!n.read ? "bg-blue-50/30" : ""}`}>
                <span className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0" style={{background: !n.read ? colors[n.type] : "#cbd5e1"}}/>
                <div className="flex-1 min-w-0">
                  <div className="text-[11px] text-gray-800">
                    <strong>{fromMember?.name || n.fromUserId}</strong> <span className="text-gray-500">{labels[n.type]}</span>
                  </div>
                  <div className="text-[10px] text-gray-500 truncate">{task?.name || "Task removed"}</div>
                  {n.extra && <div className="text-[10px] text-red-600 mt-0.5">"{n.extra}"</div>}
                  <div className="text-[9px] text-gray-400 mt-0.5">{fmtTime(n.createdAt)}</div>
                </div>
              </button>;
            })
          }
        </div>
      </div>
    </>}
  </div>;
}

// ─── REVIEW CONTROLS ───
// Drop-in panel for task detail. Shows the right buttons based on user role and reviewState.
function ReviewControls({task, cu, state, dispatch, compact=false}){
  if(!task) return null;
  const me = state.teamMembers.find(m => m.id === cu);
  const isAdmin = me?.role === "Admin";
  const isOwner = task.owner === cu;
  const reviewable = canReview(task, cu, state.teamMembers);
  const rs = task.reviewState || "none";
  const reviewer = state.teamMembers.find(m => m.id === task.reviewer);
  const reviewedBy = state.teamMembers.find(m => m.id === task.reviewedBy);
  const [rejNote, setRejNote] = useState("");
  const [rejecting, setRejecting] = useState(false);

  const submit = () => {
    const reviewerId = resolveReviewer(task, cu, state.teamMembers);
    if(!reviewerId){alert("No reviewer available — please ask Admin to set up reportsTo or Manager loop-in");return;}
    dispatch({type:"SUBMIT_FOR_REVIEW", taskId:task.id, actorId:cu, reviewerId});
  };
  const approve = () => dispatch({type:"APPROVE_TASK", taskId:task.id, actorId:cu});
  const reject = () => {dispatch({type:"REJECT_TASK", taskId:task.id, actorId:cu, note:rejNote.trim()}); setRejecting(false); setRejNote("");};
  const withdraw = () => dispatch({type:"WITHDRAW_SUBMISSION", taskId:task.id});

  const sz = compact ? "text-[10px] px-1.5 py-0.5" : "text-xs px-2.5 py-1";

  // State 1: Pending → reviewer/Admin sees Approve/Reject; owner sees waiting + withdraw
  if(rs === "pending"){
    if(reviewable){
      return <div className={`${compact?"":"mt-2"} px-2 py-1.5 rounded border border-purple-200 bg-purple-50 ${compact?"":"space-y-1.5"}`}>
        <div className="flex items-center gap-1.5">
          <Clock size={compact?9:11} className="text-purple-600"/>
          <span className={`${compact?"text-[9px]":"text-[10px]"} font-bold text-purple-700 uppercase tracking-wider`}>Awaiting Your Review</span>
        </div>
        {!rejecting
          ? <div className="flex gap-1.5 mt-1">
              <button onClick={approve} className={`${sz} bg-emerald-600 hover:bg-emerald-700 text-white rounded font-semibold flex items-center gap-1`}><Check size={compact?9:11}/> Approve</button>
              <button onClick={()=>setRejecting(true)} className={`${sz} bg-red-500 hover:bg-red-600 text-white rounded font-semibold flex items-center gap-1`}><X size={compact?9:11}/> Reject</button>
            </div>
          : <div className="space-y-1 mt-1">
              <textarea autoFocus value={rejNote} onChange={e=>setRejNote(e.target.value)} placeholder="Reason for rejection (optional)..." className="w-full text-[11px] bg-white border border-red-200 rounded px-1.5 py-1 outline-none focus:border-red-400 resize-none" rows={2}/>
              <div className="flex gap-1.5">
                <button onClick={reject} className={`${sz} bg-red-600 hover:bg-red-700 text-white rounded font-semibold`}>Send Back</button>
                <button onClick={()=>{setRejecting(false);setRejNote("");}} className={`${sz} bg-gray-200 text-gray-700 rounded`}>Cancel</button>
              </div>
            </div>
        }
      </div>;
    }
    if(isOwner){
      return <div className={`${compact?"":"mt-2"} px-2 py-1.5 rounded border border-purple-200 bg-purple-50/60 flex items-center gap-2`}>
        <Clock size={compact?9:11} className="text-purple-500 shrink-0"/>
        <span className={`${compact?"text-[9px]":"text-[10px]"} text-purple-700 flex-1`}>Awaiting review by <strong>{reviewer?.name || task.reviewer}</strong></span>
        <button onClick={withdraw} className={`${compact?"text-[9px]":"text-[10px]"} text-gray-400 hover:text-red-500 underline`}>Withdraw</button>
      </div>;
    }
    return null;
  }

  // State 2: Rejected → owner sees the note + resubmit
  if(rs === "rejected" && isOwner){
    return <div className={`${compact?"":"mt-2"} px-2 py-1.5 rounded border border-red-200 bg-red-50 ${compact?"":"space-y-1"}`}>
      <div className="flex items-center gap-1.5">
        <AlertTriangle size={compact?9:11} className="text-red-600"/>
        <span className={`${compact?"text-[9px]":"text-[10px]"} font-bold text-red-700 uppercase tracking-wider`}>Sent Back for Rework</span>
        <span className={`${compact?"text-[8px]":"text-[9px]"} text-red-500 ml-auto`}>by {reviewedBy?.name || task.reviewedBy}</span>
      </div>
      {task.reviewNote && <div className={`${compact?"text-[9px]":"text-[10px]"} text-red-600 italic`}>"{task.reviewNote}"</div>}
      <button onClick={submit} className={`${sz} bg-blue-600 hover:bg-blue-700 text-white rounded font-semibold flex items-center gap-1 mt-1`}><RotateCcw size={compact?9:11}/> Submit Again</button>
    </div>;
  }

  // State 3: Approved → completed badge
  if(rs === "approved"){
    return <div className={`${compact?"":"mt-2"} px-2 py-1 rounded border border-emerald-200 bg-emerald-50/60 flex items-center gap-2`}>
      <CheckCircle2 size={compact?9:11} className="text-emerald-600 shrink-0"/>
      <span className={`${compact?"text-[9px]":"text-[10px]"} text-emerald-700`}>Approved by <strong>{reviewedBy?.name || task.reviewedBy}</strong></span>
    </div>;
  }

  // State 4: None → owner sees Submit (or Mark Complete if Admin)
  if(isOwner && task.status !== "Completed" && task.status !== "Cancelled"){
    if(isAdmin){
      // Admin doesn't need review — they can mark Completed directly via the existing status dropdown
      return null;
    }
    return <div className={`${compact?"":"mt-2"}`}>
      <button onClick={submit} className={`${sz} bg-blue-600 hover:bg-blue-700 text-white rounded font-semibold flex items-center gap-1`}><Check size={compact?9:11}/> Submit for Review</button>
    </div>;
  }

  return null;
}

export default function ASGxWorkspace(){
  const[state,dispatch,loading,saveNow]=usePersistedReducer(reducer,initState);
  const[activeTab,setActiveTab]=useState("dashboard");
  const[sc,setSc]=useState(false);
  const[cu,setCu]=useState(()=>initState.teamMembers.find(m=>m.role==="Admin"&&m.status==="Active")?.id||initState.teamMembers[0]?.id||"ADM");
  const[isDirty,setIsDirty]=useState(false);
  const[saving,setSaving]=useState(false);
  const[exportDays,setExportDays]=useState(null);
  // Refresh "days since last export" on mount and after every save
  const refreshExportAge=useCallback(async()=>{const d=await daysSinceLastExport();setExportDays(d);},[]);
  useEffect(()=>{refreshExportAge();},[refreshExportAge]);
  const[navOrder,setNavOrder]=useState(()=>[...tabDefs]);
  useEffect(()=>{window.storage.get("nav-order").then(r=>{if(r?.value){const ids=JSON.parse(r.value);const sorted=ids.map(id=>tabDefs.find(t=>t.id===id)).filter(Boolean);const missing=tabDefs.filter(t=>!ids.includes(t.id));setNavOrder([...sorted,...missing])}}).catch(()=>{})},[]);
  const moveTab=(idx,dir)=>setNavOrder(prev=>{const n=[...prev];const ni=idx+dir;if(ni<0||ni>=n.length)return prev;const tmp=n[idx];n[idx]=n[ni];n[ni]=tmp;window.storage.set("nav-order",JSON.stringify(n.map(t=>t.id))).catch(()=>{});return n;});
  // Auto-mark overdue/past-due tasks as Delayed on load AND every 5 min while open.
  // isOverdue: task was selected for today but sat there >48h. isPastDue: due date+time has passed.
  // Either condition → Delayed, so user analysis reflects reality without requiring manual updates.
  useEffect(()=>{
    if(loading)return;
    const sweep=()=>{state.tasks.forEach(t=>{if(isOverdue(t)||isPastDue(t))dispatch({type:"UPDATE_TASK",id:t.id,updates:{status:"Delayed"}});});};
    sweep();
    const iv=setInterval(sweep,5*60*1000);
    return()=>clearInterval(iv);
  },[loading,state.tasks,dispatch]);
  const[tabLabels,setTabLabels]=useState({});
  useEffect(()=>{window.storage.get("tab-labels").then(r=>{if(r?.value)setTabLabels(JSON.parse(r.value))}).catch(()=>{})},[]);
  const setLabel=(id,val)=>{const next={...tabLabels,[id]:val};setTabLabels(next);window.storage.set("tab-labels",JSON.stringify(next)).catch(()=>{});};
  const cm=state.teamMembers.find(m=>m.id===cu);const cr=cm?.role||"Doer";const at=roleAccess[cr]||[];
  const titlesDefault={settings:"Master Settings",backup:"Backup & Restore",workflow:"ASGx Functions",bigblock:"Big Block Ideation",planner:"Annual Planner",products:"ABG Phases & Programs",dashboard:"Dashboard",hierarchy:"Hierarchy View",teamview:"Team Panel",templates:"Task Templates",delegate:"Task Delegation",mytasks:"My Tasks"};
  const titles={...titlesDefault,...tabLabels};

  // Wrapped dispatch that marks dirty for non-auto-save actions
  const wrappedDispatch=useCallback((action)=>{
    dispatch(action);
    if(action.type!=="SET_START_MONTH"&&action.type!=="SET_HOURS"&&action.type!=="HYDRATE"){
      setIsDirty(true);
    }
  },[dispatch]);

  // Listen for the auto-save completion event from usePersistedReducer and clear dirty flag
  useEffect(()=>{
    const handler = ()=>setIsDirty(false);
    window.addEventListener('asgx-saved', handler);
    return ()=>window.removeEventListener('asgx-saved', handler);
  },[]);

  const[clearConfirm,setClearConfirm]=useState(false);
  const clearGoals=useCallback(async(confirmed)=>{
    if(confirmed===undefined){setClearConfirm(true);return;}
    setClearConfirm(false);
    if(!confirmed)return;
    const cleared={...state,
      businessFunctions:state.businessFunctions.map(bf=>({...bf,subFunctions:bf.subFunctions.map(sf=>({...sf,goals:[]}))})),
      tasks:[]
    };
    dispatch({type:"HYDRATE",state:cleared});
    setIsDirty(false);
    try{await saveNow(cleared);}catch(e){}
  },[state,dispatch,saveNow]);
  clearGoals._confirming=clearConfirm;

  const handleSave=async()=>{
    setSaving(true);
    await saveNow(state);
    setIsDirty(false);
    setSaving(false);
    // Fire-and-forget rolling auto-snapshot (throttled internally to 30 min).
    writeAutoSnapshot().then(()=>{refreshExportAge();}).catch(()=>{});
  };

  if(loading) return <div className="flex items-center justify-center h-screen w-full bg-gray-50" style={{fontFamily:"'DM Sans',system-ui,sans-serif"}}>
    <div className="text-center"><div className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold text-lg mx-auto mb-3" style={{background:"#2563eb"}}>AW</div><div className="text-sm font-bold text-gray-700">ASGx Workspace</div><div className="text-xs text-gray-400 mt-1">Loading your data...</div></div>
  </div>;

  return <div className="flex h-screen w-full overflow-hidden" style={{fontFamily:"'DM Sans','Segoe UI',system-ui,sans-serif"}}>
    <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600;700&display=swap" rel="stylesheet"/>
    <div className={`${sc?"w-11":"w-44"} shrink-0 flex flex-col transition-all duration-200`} style={{background:"#12122a"}}>
      <div className="flex items-center gap-2 px-2.5 py-2 border-b border-white/5">
        <div className="w-6 h-6 rounded-md flex items-center justify-center text-white font-bold text-[10px] shrink-0" style={{background:"#2563eb"}}>AW</div>
        {!sc&&<div className="flex-1 min-w-0"><div className="text-white text-xs font-bold truncate">ASGx Workspace</div></div>}
        <button onClick={()=>setSc(!sc)} className="shrink-0 text-gray-500 hover:text-white transition-colors" title={sc?"Expand sidebar":"Collapse sidebar"}>
          {sc?<ArrowRight size={12}/>:<ArrowLeft size={12}/>}
        </button>
      </div>
      <nav className="flex-1 py-0.5 overflow-y-auto">{navOrder.map((tab,idx)=>{const Icon=tab.icon;const active=activeTab===tab.id;const ok=at.includes(tab.id);const label=tabLabels[tab.id]||tab.label;
        return <div key={tab.id} className="relative" onMouseEnter={e=>e.currentTarget.querySelector('.nav-arrows').style.opacity='1'} onMouseLeave={e=>e.currentTarget.querySelector('.nav-arrows').style.opacity='0'}>
          <button onClick={()=>ok&&setActiveTab(tab.id)} className={`flex items-center gap-2 w-full text-left px-2.5 py-1.5 text-[11px] transition-all relative ${active?"text-white bg-white/5":ok?"text-gray-400 hover:text-gray-200 hover:bg-white/5":"text-gray-600 cursor-not-allowed"}`}>
            {active&&<div className="absolute left-0 top-1 bottom-1 w-0.5 rounded-r" style={{background:"#2563eb"}}/>}<Icon size={12} className="shrink-0"/>{!sc&&<span className="flex-1 truncate">{label}</span>}{!sc&&!ok&&<Lock size={7} className="text-gray-700"/>}
          </button>
          {!sc&&<div className="nav-arrows absolute right-1.5 top-1/2 flex flex-col gap-px" style={{transform:"translateY(-50%)",opacity:0,transition:"opacity 0.15s"}}>
            <button onClick={e=>{e.stopPropagation();moveTab(idx,-1)}} disabled={idx===0} style={{opacity:idx===0?0:1}} className="text-gray-400 hover:text-white leading-none"><ArrowUp size={9}/></button>
            <button onClick={e=>{e.stopPropagation();moveTab(idx,1)}} disabled={idx===navOrder.length-1} style={{opacity:idx===navOrder.length-1?0:1}} className="text-gray-400 hover:text-white leading-none"><ArrowDown size={9}/></button>
          </div>}
        </div>})}</nav>
      {!sc&&<div className="border-t border-white/5 px-2.5 py-2 flex items-center gap-2"><div className="w-5 h-5 rounded-full flex items-center justify-center text-[8px] font-bold text-white" style={{background:RB[cr]}}>{cu}</div><div><div className="text-white text-[10px] font-medium">{cm?.name}</div><div style={{color:RB[cr],fontSize:8}}>{cr}</div></div></div>}
    </div>
    <div className="flex-1 flex flex-col min-w-0 bg-gray-50">
      <header className="flex items-center justify-between px-4 py-2 bg-white border-b border-gray-100">
        <div className="flex items-center gap-2">
          <h1 className="text-sm font-bold text-gray-900">{titles[activeTab]}</h1>
          {isDirty
            ?<span className="text-[9px] text-amber-600 flex items-center gap-0.5 font-semibold px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200">● Unsaved changes</span>
            :<span className="text-[9px] text-emerald-500 flex items-center gap-0.5"><CheckCircle2 size={8}/> Saved</span>
          }
        </div>
        <div className="flex items-center gap-2">
          {isDirty&&<button onClick={handleSave} disabled={saving} className="text-xs px-3 py-1 rounded-md font-semibold text-white flex items-center gap-1 disabled:opacity-60" style={{background:"#2563eb"}}>{saving?"Saving...":"Save"}</button>}
          <NotificationBell state={state} dispatch={wrappedDispatch} cu={cu} setActiveTab={setActiveTab}/>
          <span className="text-[10px] text-gray-400">View as:</span>
          <select value={cu} onChange={e=>{setCu(e.target.value);const r=state.teamMembers.find(m=>m.id===e.target.value)?.role;if(r==="Doer"&&!roleAccess.Doer.includes(activeTab))setActiveTab("mytasks");else if((r==="Manager"||r==="Lead")&&!roleAccess.Manager.includes(activeTab))setActiveTab("dashboard")}} className="text-xs bg-gray-50 border border-gray-200 rounded px-2 py-0.5 outline-none font-semibold">{state.teamMembers.filter(m=>m.status==="Active").map(m=><option key={m.id} value={m.id}>{m.id} — {m.name} ({m.role})</option>)}</select>
          <Bdg bg={RB[cr]} fg={RT[cr]}>{cr}</Bdg>
        </div>
      </header>
      {exportDays !== null && exportDays >= EXPORT_REMIND_DAYS && activeTab !== "backup" && (
        <button onClick={()=>setActiveTab("backup")} className="flex items-center gap-2 px-4 py-1.5 bg-amber-50 border-b border-amber-200 hover:bg-amber-100 text-left transition-colors">
          <Bell size={11} className="text-amber-600 shrink-0" />
          <span className="text-[11px] text-amber-900 font-medium">
            Last export was <strong>{exportDays} day{exportDays === 1 ? "" : "s"}</strong> ago.
          </span>
          <span className="text-[10px] text-amber-700">Click to back up now →</span>
        </button>
      )}
      {exportDays === null && activeTab !== "backup" && (
        <button onClick={()=>setActiveTab("backup")} className="flex items-center gap-2 px-4 py-1.5 bg-amber-50 border-b border-amber-200 hover:bg-amber-100 text-left transition-colors">
          <Bell size={11} className="text-amber-600 shrink-0" />
          <span className="text-[11px] text-amber-900 font-medium">No backup exported yet.</span>
          <span className="text-[10px] text-amber-700">Click to export your first backup →</span>
        </button>
      )}
      <FocusPanel state={state} dispatch={wrappedDispatch} currentUser={cu}/>
      <main className="flex-1 overflow-hidden">
        {activeTab==="settings"&&<div className="h-full overflow-y-auto px-4 py-3"><SettingsTab state={state} dispatch={wrappedDispatch} saveNow={()=>handleSave()} tabLabels={tabLabels} onLabelChange={setLabel} onClearGoals={clearGoals}/></div>}
        {activeTab==="backup"&&<div className="h-full overflow-y-auto px-4 py-3"><BackupRestoreTab dispatch={dispatch} onAfterExport={refreshExportAge}/></div>}
        {activeTab==="workflow"&&<div className="h-full overflow-y-auto px-4 py-3"><WorkflowTab state={state} dispatch={wrappedDispatch}/></div>}
        {activeTab==="bigblock"&&<BigBlockTab state={state} dispatch={wrappedDispatch}/>}
        {activeTab==="planner"&&<AnnualPlannerTab state={state} dispatch={wrappedDispatch} currentUser={cu}/>}
        {activeTab==="products"&&<ProductsTab state={state} dispatch={wrappedDispatch}/>}
        {activeTab==="dashboard"&&<DashboardTab state={state}/>}
        {/* [RETIRED IN C4] Legacy tab IDs redirect to Annual Planner. Mirrors the selftasks→mytasks pattern. */}
        {(activeTab==="functions"||activeTab==="yearlyplan"||activeTab==="goals"||activeTab==="execution")&&<AnnualPlannerTab state={state} dispatch={wrappedDispatch} currentUser={cu}/>}
        {activeTab==="hierarchy"&&<HierarchyTab state={state}/>}
        {activeTab==="teamview"&&<TeamPanelTab state={state} dispatch={wrappedDispatch}/>}
        {activeTab==="templates"&&<TaskTemplatesTab state={state} dispatch={wrappedDispatch} currentUser={cu}/>}
        {activeTab==="delegate"&&<TaskDelegationTab state={state} dispatch={wrappedDispatch} currentUser={cu} setActiveTab={setActiveTab}/>}
        {activeTab==="mytasks"&&<MyTasksTab state={state} dispatch={wrappedDispatch} currentUser={cu}/>}
        {activeTab==="selftasks"&&<MyTasksTab state={state} dispatch={wrappedDispatch} currentUser={cu}/>}
      </main>
    </div>
  </div>;
}
