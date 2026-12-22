# FITAI frontend test index

## Contents

- [Unit coverage](#unit-coverage)
- [Component coverage](#component-coverage)
- [End-to-end coverage](#end-to-end-coverage)
- [Required UI states](#required-ui-states)
- [Commands](#commands)

## Unit coverage

| File                                      | Scenarios                                                                                                                                                                                                                                 |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `unit/availability-scheduler.test.tsx`    | Row-by-row Availability Scheduler: 7 weekday rows, toggle switch for rest days vs active days, start/end time select dropdowns                                                                                                            |
| `unit/workout-times-normalizer.test.ts`   | Workout Schedule Normalizer: Bidirectional Key-Value map parsing, slot duration calculation, weekly schedule stats, presets (MWF, TTS, 4-day, 5-day), copy day schedule                                                                   |
| `unit/onboarding-schema.test.ts`          | Onboarding Zod Schema: Multi-goals selection, Date of Birth & Age validation (14-90 years), Body Fat (5-60%), Preferred workout times (Key-Value map / array), Standardized equipment enum                                                |
| `unit/onboarding-grpc-actions.test.ts`    | Onboarding Server Actions: Multi-goals to proto enum, preferredWorkoutTimes normalization to standardized string array, DOB, bodyFatPercent, equipment normalization to gRPC SaveHealthProfile, fallback error recovery                   |
| `unit/profile-grpc-service.test.ts`       | Profile Service: aggregates GetProfile, GetPersonalRecords, GetNotificationSettings, handles empty state and 401 unauthenticated                                                                                                          |
| `unit/planning-grpc-actions.test.ts`      | Coaching & Roadmap: InitiateRoadmap, RegenerateSchedule on adaptation, CreateAdhocSessionPlan                                                                                                                                             |
| `unit/workout-grpc-actions.test.ts`       | Workout Execution: beginWorkoutSession, logWorkoutSet with camera angle/RPE, syncWorkoutLogs, completeWorkoutSession                                                                                                                      |
| `unit/nutrition-grpc-actions.test.ts`     | Nutrition Engine: getNutritionPageData aggregation, logMeal with wire enum, recalibratePantryAction                                                                                                                                       |
| `unit/exercise-grpc-repository.test.ts`   | Exercise Catalog: searchExercises with enum filters (primary muscle, equipment, level, AI), ExerciseInfo → ExerciseSummary, getById (see `exercise-catalog-taxonomy-scenarios.md`)                                                        |
| `unit/taxonomy-labels.test.ts`            | Taxonomy label map from generated enums (options, labels, short-code parsing, coaching muscle codes)                                                                                                                                      |
| `unit/injury-mapping.test.ts`             | Injury draft → InjuryInput (region required, muscle optional, side, severity), onboarding injury mapping                                                                                                                                  |
| `unit/pain-report.test.ts`                | Pain dialog report → MODERATE injury only when a region is picked; fire-and-forget never throws                                                                                                                                           |
| `unit/exercise-ai-support.test.ts`        | Admin AI support rule (motion slug required), Connect error → clear admin message                                                                                                                                                         |
| `unit/report-pain-injury.test.ts`         | Pain injury save after stop: AI adjustment only when saved, toast on failure, silent on AlreadyExists                                                                                                                                     |
| `unit/abort-session-pain.test.ts`         | abortSession(pain): report fires after a successful abort, never blocks navigation, nothing on abort failure                                                                                                                              |
| `component/admin-exercise-form.test.tsx`  | Admin new exercise: no draft on click, create on first save with the real name, edit flow updates by id                                                                                                                                   |
| `unit/video-source-parser.test.ts`        | Video Parser: YouTube watch/shorts/embed recognition, direct MP4 file resolution                                                                                                                                                          |
| `unit/prerecorded-audio-playback.test.ts` | Prerecorded MP3 cues: interrupted error cue stays silent, single failure report, stale failure after cancel ignored; cache miss returns network URL immediately, cached MP3 served as one Blob URL                                        |
| `unit/audio-cues-synthesizer.test.ts`     | Web Audio Tone Synthesizer: Synthetic cue tones (start/good/warning/end) safe fallback                                                                                                                                                    |
| `unit/allowed-services.test.ts`           | User RPC allowlist, Admin denial, malformed path denial                                                                                                                                                                                   |
| `unit/app-error.test.ts`                  | Authentication and service-unavailable error mapping                                                                                                                                                                                      |
| `unit/oauth-bff-routes.test.ts`           | BFF entry: invalid provider, missing RPC URL, 307 + state cookie, backend error; Callback: missing code, state mismatch, route resolution (onboarding/planning), auth cookies, Profile API fallback                                       |
| `unit/auth-logout-route.test.ts`          | Logout route: calls gRPC AuthService.Logout, clears access/refresh/user_id cookies, supports JSON and 302 redirect                                                                                                                        |
| `unit/rpc-single-flight-refresh.test.ts`  | Single-flight Token Refresh on 401: prevents duplicate refresh calls, updates cookies, transparent retry                                                                                                                                  |
| `unit/proxy-auto-refresh.test.ts`         | Middleware Auto-refresh: bypasses public routes, redirects unauthenticated requests, auto-refreshes expired access token when refresh token is valid, clears cookies on refresh failure                                                   |
| `unit/roadmap-page.mapper.test.ts`        | Roadmap & Workout Stats Mapper: Standard 7-day week date range (Mon to Sun, e.g. Aug 10-Aug 16), adaptRoadmapPageData active week format, next session skips missed days in both week views, and adaptWorkoutStatsData target window sync |
| `unit/progress-aggregator.test.ts`        | Calculates adherence percentage, formats volume (kg/tonnes), sorts top PRs                                                                                                                                                                |
| `unit/adhoc-ai-recommendation.test.ts`    | Adhoc AI Workout Recommendation: calls CoachingService.suggestAdHocSession directly with ConnectRPC AdHocHint, extracts reasoning & estimated RPE, throws on gRPC error                                                                   |
| `unit/get-live-session-data.test.ts`      | Live Workout Session Data: fetches session plan from CoachingService, starts execution session, maps exercise catalog details, triggers notFound on missing plan                                                                          |

## Component coverage

- `component/next-workout-row.test.tsx` shows Home's next workout on its scheduled calendar day
  in any time zone (see `component/next-workout-row.md`).
- `component/challenge-lobby.test.tsx` covers the Solo result summary for rep and hold matches,
  elapsed time, a single score per athlete, missing telemetry, cancelled matches, result navigation,
  and the victory sprite sheet.

- `unit/toast-ding.test.tsx` covers live announcements, keyboard activation, and decorative
  mascot images that clear when the toast is reused.
- `unit/notification-routing.test.ts` covers mascot selection from event metadata, localized
  notification titles, and the unknown-event fallback.

- `unit/gamification/gamification-views.test.tsx` covers the empty Achievements screen,
  artwork that follows each badge when the list is reordered, unlock labels, and progress values.

| File                                          | Scenarios                                                                                                                                                                                   |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `component/adhoc-ai-generator-modal.test.tsx` | Tests AI Workout Generator Modal: open/close dialog, free-text prompt typing, duration pill selection, AI generation trigger, reasoning display, and apply/append exercises with undo toast |
| `component/login-actions.test.tsx`            | Popup opens for Google/Facebook, popup-blocker fallback, OAUTH_COMPLETE navigates to dest, OAUTH_ERROR resets pending, popup closed manually resets, no duplicate clicks                    |
| `component/onboarding-schedule-flow.test.tsx` | Wizard multi-step schedule selection and form submission flow in Onboarding                                                                                                                 |
| `component/today-timeline.test.tsx`           | Render 4 meals + 1 workout, event time format, clean sub-labels without status duplication, accessible item links                                                                           |
| `component/quick-actions-fab.test.tsx`        | Renders closed by default, opens menu on click, toggles aria-expanded, renders correct number of items from BFF props, aria-controls links trigger to menu                                  |
| `component/log-meal-form.test.tsx`            | Tests collapsed trigger, opening input form, expanding macros (Protein/Carbs/Fat), cancelling, and validation error on empty submit                                                         |
| `component/meal-detail-view.test.tsx`         | Tests rendering logged meal details, suggestions list, and log something else form section                                                                                                  |
| `component/meal-timeline.test.tsx`            | Tests rendering daily meal cards and nutrition timeline with caloric badges                                                                                                                 |
| `component/nutrition-view.test.tsx`           | Static mascot for zero, partial or target calorie intake, including days without a target                                                                                                   |
| `component/workout-stats-panel.test.tsx`      | Static mascot, logged minutes and sets this week, muscles-this-week section, children placement and error fallback                                                                          |
| `component/invite-lobby-view.test.tsx`        | Invitation replacement and explicit Community publishing with the selected audience                                                                                                         |
| `component/thread-comments-flow.test.tsx`     | Thread interactions and usable Solo invitation links in the feed and post details                                                                                                           |
| `component/bottom-navigation.test.tsx`        | nav landmark label, aria-current="page" on active route, no aria-current on inactive, all 5 destinations, /schedule treated as Workout active, icons aria-hidden                            |
| `component/app-header.test.tsx`               | header banner landmark, BrandMark on top-level, back link aria-label for /nutrition and /roadmap sub-routes, /schedule routes, ArrowLeft icon aria-hidden                                   |
| `component/live-active-screen.test.tsx`       | Live Workout active set: exercise title in header, rep counter, form coaching feedback, complete set button                                                                                 |
| `component/live-rest-screen.test.tsx`         | Live Workout rest interval: workout name in header, countdown ring, next exercise preview                                                                                                   |
| `component/live-pain-report.test.tsx`         | Live Workout pain dialog: one-tap stop, optional joint region + side picker, note passthrough                                                                                               |
| `component/live-coaching-panel.test.tsx`      | AI Coach panel: real-time form cues, posture correction alerts, voice synthesis indicator                                                                                                   |
| `component/live-camera-stage.test.tsx`        | Tests CameraStage component: un-mirrored default mode, toggle mirror button, custom video upload, switch camera trigger                                                                     |
| `component/live-pose-overlay.test.tsx`        | Tests PoseOverlay component: canvas DOM element rendering, keypoint coordinate mapping and drawing in non-mirrored & mirrored modes                                                         |
| `component/live-countdown-ring.test.tsx`      | Circular countdown SVG ring for rest and isometric hold timers                                                                                                                              |
| `component/live-active-timer-bar.test.tsx`    | Active set timer bar: elapsed time display, add time button, no restart control                                                                                                             |
| `component/live-session-header.test.tsx`      | Live workout header: session title, elapsed total time, close button with confirmation                                                                                                      |
| `component/live-instructions-sheet.test.tsx`  | Live workout exercise instructions sheet: thumbnail image from exercise catalog, AI badge, fallback icon, cues, notes, speech synthesis, and video button                                   |
| `component/live-exercise-media.test.tsx`      | Exercise technique media: video player, loop mode, fallback image                                                                                                                           |
| `component/live-exercise-meta-row.test.tsx`   | Exercise meta row: target sets, target reps, recommended weight, RPE guidance                                                                                                               |
| `component/workout-summary-flow.test.tsx`     | Workout completion summary: volume comparison (+25% vs average), personal records, safe return home                                                                                         |

## End-to-end coverage

| File                                      | Scenarios                                                                                                                                                                                                                                   |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `e2e/public-smoke.spec.ts`                | Standalone FE smoke: English/Vietnamese landing SSR, single H1, Guides/Lab/Login pages, SEO/AEO/GEO endpoints (`/robots.txt`, `/sitemap.xml`, `/llms.txt`, `/knowledge.json`)                                                               |
| `e2e/profile-and-regenerate-flow.spec.ts` | Profile & Adaptive Plan Regeneration: Flow 4.1 Body metrics & Anti-overwrite, Flow 4.2 Report Active Injury & InjuryReported event, Flow 4.3 Recover Injury & InjuryRecovered event, Flow 4.4 Live Workout Pain Stop & History Invariant D3 |

## Required UI states

- Loading: Granular Suspense fallbacks (e.g. Schedule, Live Workout with LaneSkeleton; Home, Nutrition with tailored skeletons) without coarse-grained root blocking.
- Error: `src/app/[locale]/error.tsx` explains the failed route and exposes an explicit retry action.
- Empty: feature-level `FeedbackState` explains why content is absent and supplies one next action.
- Offline: Live Workout keeps the current set visible and disables submission until connectivity returns.
- Injury: Live Workout stops first, explains the consequence, and requires an explicit safe action.

## Commands

```powershell
pnpm.cmd typecheck
pnpm.cmd lint
pnpm.cmd test
pnpm.cmd test:e2e
pnpm.cmd build
```
