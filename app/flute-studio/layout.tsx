import type { Metadata } from "next";
import "./studio-tokens.css";
import "./studio-shared.css";
import "./ios-theme.css";
import "./studio-shell.css";
import "./viewer-fixes.css";
import "./reader-cards.css";
import "./key-grid.css";
// Preview geometry must be present before the server-rendered SVGs paint.
import "./home-preview-cards.css";
import "./studio-home.css";
import "./components/preview-grid.css";
// Shared by several client pages. Imported here once, not in each page: a CSS file imported by two or more client
// modules became a CSS-only chunk whose empty JS file the build dropped while the RSC manifest still preloaded it,
// five 404s on every studio page (decision 45). Keep these imports here only.
import "./components/status-button.css";
import "./components/tag-pill.css";
import "./components/piece-chip.css";
import {PracticeAudioProvider} from "./PracticeAudio";
import PracticeToolDock from "./PracticeToolDock";
import StudioNavigation from "./StudioNavigation";
import OfflineWorker from "./OfflineWorker";
import {LanguageProvider} from "./i18n/LanguageContext";

export const metadata: Metadata = {title:"Cookie Flute Studio",description:"A flute practice studio with scales, long tones, interactive sheet music and more."};

// CookiePet stays unmounted while its future role is undecided, so its separate timer cannot run.
export default function FluteStudioLayout({children}:{children:React.ReactNode}){return <LanguageProvider><PracticeAudioProvider><StudioNavigation/><div className="studio-route">{children}</div><PracticeToolDock/><OfflineWorker/></PracticeAudioProvider></LanguageProvider>}
