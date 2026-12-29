# 6. Frontend, Screens, and Assets

## Frontend technology and structure

The mobile app is a separate Expo Router project in `../../fre-haymanot`. It uses React Native, TypeScript, TanStack Query, Zustand, an Amharic/Ethiopic font setup, and shared theme/components.

```text
src/
  app/           Expo Router routes and navigation
  components/    Shared UI components and theme
  features/      Feature screens and presentation logic
  lib/           API clients, local mock APIs, date helpers, validation
  store/         Zustand auth/preferences state
assets/
  bible-word-assets/  Existing image assets used by local library/Mezmur demos
```

## Current route inventory

| Route/screen | Current behavior/status |
| --- | --- |
| `/(onboarding)/welcome` | Onboarding entry screen |
| `/(auth)/login` | Login screen; current auth helper uses local mock sign-in |
| `/(auth)/register` | Registration screen; current helper simulates local success |
| `/(tabs)` | Home, announcement preview, demo duty card, library preview |
| `/(tabs)/mezmur` | Mezmur catalog screen; mock mode is currently hard-coded on |
| `/(tabs)/library` | Library screen backed by a local static item catalog |
| `/(tabs)/announcements` | Announcement listing/detail UI backed by fixed local mock announcements and bundled images |
| `/(tabs)/profile` | Profile UI backed by one fixed local demo profile; displayed balance/attendance/payment values are not live |
| `/(tabs)/attendance` | QR-shaped demo UI; button changes local state and explicitly does not save attendance |
| `/(tabs)/work` | Finance work screen; reads/writes temporary in-memory demo data |
| `/duty-management` | Duty administration screen; reads/writes temporary in-memory demo data |
| `/announcement/[id]` | Announcement detail route |
| `/mezmur/[id]` | Mezmur lyrics/detail route |
| `/mezmur/subcategory/[id]` | Mezmur subcategory route |

The tab bar hides the attendance and announcements tabs from its regular tab list, exposes attendance as an action, and hides the work/finance tab for users whose current local role is `student`. Protected route groups enforce local signed-in/onboarding state, not department authorization.

There is currently no event screen or event API client in the inspected route inventory. The backend Events API exists independently.

## Demo data and integration status

| Feature | Current client data source | Consequence |
| --- | --- | --- |
| Authentication | `src/lib/auth/authApi.ts` creates a demo token/user; password is not sent to backend | Not production authentication |
| Finance | `src/lib/finance/financeApi.ts` stores obligations/payments in memory | Changes disappear when the app process restarts; not finance records |
| Duties | `src/lib/duty/dutyApi.ts` uses fixed students/classes/duties and in-memory mutations | Eligibility/assignment screens are demonstrations, not backend decisions |
| Attendance | `src/app/(tabs)/attendance.tsx` is local UI state | QR scan, location verification, and server attendance are not integrated |
| Mezmur | `USE_MOCK_MEZMUR_API = true` | Client remains in mock mode even when an API URL is provided |
| Library | Static `libraryItems` data and bundled images | No live category/item/PDF API integration from this screen |
| Announcements | Fixed local `mockAnnouncements` content and bundled images | No live announcement API integration in the current feature screens |
| Profile | `getProfile()` returns a fixed local object | Membership, attendance, payment, and contact information are demo values |
| API base | `EXPO_PUBLIC_API_URL` is optional and defaults to empty | Empty value leaves API-based calls unavailable or in their configured fallback |

The generic API helper can attach a stored bearer token, but that does not make mock feature functions live. Do not use demo credentials/data for real accounting, attendance, or duty operations.

## UX and backend ownership alignment

- Finance UI should eventually expose monthly obligation generation, payment recording, balance/history, exemption approval, and reports, while enforcing Finance ADMIN-only operations both in UI and API.
- The profile UI currently says that monthly payments are only for approved students with active Mezmur enrollment, while the backend obligation generator selects approved, active students with **any** active class enrollment. Confirm the intended policy and align both the UI copy and backend query before using real finance data.
- Duty UI should use server eligibility results and assignment checks. Members owns duty management; Finance data is consumed as an eligibility prerequisite rather than administered in the duty screen.
- Attendance UI needs camera/QR and location permission flows, distinct Education Course and Members Mezmur administration, manual corrections/finalization, and clear offline/error states.
- The Mezmur content manager and Mezmur attendance workflow belong to different departments.
- Event publication/visibility needs a student event list if event discovery is a product requirement; current API does not imply that a mobile event screen exists.

## Image assets (existing artwork)

The following are the actual files in `assets/bible-word-assets/`. They are content artwork, not screenshots of the application. Some are used in the static library and Mezmur demos; exact runtime mapping is in the client source.

| Asset | Preview |
| --- | --- |
| `church.jpg` | ![Church artwork](../../fre-haymanot/assets/bible-word-assets/church.jpg) |
| `ገብርኤል.png` | ![Gabriel artwork](<../../fre-haymanot/assets/bible-word-assets/ገብርኤል.png>) |
| `ዕርገታለማርያም.jpg` | ![Ascension of Mary artwork](<../../fre-haymanot/assets/bible-word-assets/ዕርገታለማርያም.jpg>) |
| `ወርሀፅጌ.png` | ![Woreha Tsige artwork](<../../fre-haymanot/assets/bible-word-assets/ወርሀፅጌ.png>) |
| `ክርስቶስሰምራ.jpg` | ![Christ Semra artwork](<../../fre-haymanot/assets/bible-word-assets/ክርስቶስሰምራ.jpg>) |
| `ኪዳነምህረት.jpg` | ![Kidane Mihret artwork](<../../fre-haymanot/assets/bible-word-assets/ኪዳነምህረት.jpg>) |
| `እመቤታችን.png` | ![Our Lady artwork](<../../fre-haymanot/assets/bible-word-assets/እመቤታችን.png>) |
| `አቡነ አረጋዊ.png` | ![Abune Aregawi artwork](<../../fre-haymanot/assets/bible-word-assets/አቡነ አረጋዊ.png>) |
| `ተክለሃይማኖት.png` | ![Tekle Haymanot artwork](<../../fre-haymanot/assets/bible-word-assets/ተክለሃይማኖት.png>) |
| `ቅዱስያሬድ.jpg` | ![Saint Yared artwork](<../../fre-haymanot/assets/bible-word-assets/ቅዱስያሬድ.jpg>) |
| `ቅዱስሚካኤል.jpg` | ![Saint Michael artwork](<../../fre-haymanot/assets/bible-word-assets/ቅዱስሚካኤል.jpg>) |
| `ቅዱሳንመላዕክት.png` | ![Holy angels artwork](<../../fre-haymanot/assets/bible-word-assets/ቅዱሳንመላዕክት.png>) |
| `ቃና ዘገሊላ.jpg` | ![Kana of Galilee artwork](<../../fre-haymanot/assets/bible-word-assets/ቃና ዘገሊላ.jpg>) |
| `መድኅኔዓለም.png` | ![Medhane Alem artwork](<../../fre-haymanot/assets/bible-word-assets/መድኅኔዓለም.png>) |
| `ልደት.png` | ![Nativity artwork](<../../fre-haymanot/assets/bible-word-assets/ልደት.png>) |

Markdown renderers vary in Unicode-path support. If an image does not preview after PDF export, copy the exact asset to a presentation working folder or use an image tool that supports Unicode filenames; do not rename/replace source assets without coordinating the application imports.

## Screenshots

No verified application screenshots are included in the current source asset folder. The image gallery above is artwork only. Capture real screens from a running app after the UI-to-API status is made explicit; do not present artwork previews as screenshots or imply a demo screen persists data.

