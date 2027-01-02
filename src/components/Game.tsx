import { remoteIsle } from "@/game/island";
import { dropSeedId, withoutSeed, detachSeed, withoutKeys, LoadGate, applySign, mergeRows, onIds, snapRows, refreshMap } from "@/game/realtime";
import { allIn, allPages, allEither } from "@/lib/fetch-all";
import { loadWithRetry } from "@/lib/retry-load";
import { NOTHING_LATE, SyncTrigger, treasurySignature } from "@/lib/treasury-signature";
import { MapRefresher, wireWake } from "@/lib/map-refresh";
import { superviseChannel } from "@/lib/realtime-supervisor";
import { tradeShown } from "@/game/trade-shown";
import { KNIGHT_HOURS_TEXT } from "@/game/lang/knight-hours";
import { KNIGHT_FEST } from "@/game/lang/knight-fest";
import { ACCOLADE, KNEEL_SPOT, startAccolade, endAccolade } from "@/game/accolade";
import { approachStart, approachStep, approachBudget, knightGate, knightOnce, type Approach } from "@/game/accolade-walk";
import { KnightFest } from "./hud/KnightFest";
import { noteKnightFest, owedKnightFest } from "@/lib/knight-fest-pending";
import { homecomingOwed, ridesIn, welcomedHome, noteWelcomedHome, planHomecoming, startHomecoming, homecomingArrived, homecomingRuns, endHomecoming, seatFront, entryTile } from "@/game/homecoming";
import { KNIGHT_HOME } from "@/game/lang/knight-home";
import { withKnight, withStory } from "@/game/chronicle";
import { inMark, MARK_NW } from "@/game/mark-field";
import { actInStory } from "@/lib/story.functions";
import type { ActionRequest } from "@/game/story/service";
import { seatTile } from "@/game/supporter";
import type { RitterApi } from "@/components/ritter/RitterStory";
import { errandQuery, loadErrandRows, type ErrandRow } from "@/lib/errand-rows";
import { readBodies, toFetch, bodyView, type BodyMiss } from "@/lib/letter-bodies";
import { maxZoom } from "@/game/camera";
import { personHit } from "@/game/hit";
import { CharacterBadge, CharacterDetails, CharacterShield } from "./hud/CharacterBadge";
import { tileHits } from "@/game/disasters";
import { GenderMark } from "@/components/gender-mark";
import { BOOK, firstRules } from "@/game/lang/book";
import { bookChapters } from "@/game/book-at";
import { PROSPERITY } from "@/game/lang/prosperity";
import { ESTATE_TAX } from "@/game/prosperity";
import { AID_TALER, GIFT_TALER, sentToday, thankable, type Gift, type GiftKind } from "@/game/gifts";
import { giftReadKey, mergeGiftReads, parseGiftReads } from "@/game/gift-read";
/** Accounts that always found their village on Europa I (Altenland), bypassing the overflow to Europa II. */
const FORCE_EUROPE = new Set(["victoria.halper@gmail.com", "johanna.mellentin@gmail.com"]);
import { REALMS, REALM_TZ, detectRealm, setRealm, clock, worldHour, isSunday, isLab, labJump, setLabJump, LAB_SPEED, gameDate, workDone, openRealm, isRealmFull, nextOpenRealm, initTimeSync, syncServerTime, wakeSync, SYNC_EVERY, type Realm } from "@/game/time";
import { getServerTime } from "@/game/time.functions";
import { useModeCursor } from "@/components/hooks/useModeCursor";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { wonders, wonderClaims, firstFinder, daysSince, ownSites, WONDER_REACH, type WonderFind } from "@/game/wonders";
import { wonderLook, wonderName, type WonderLook } from "@/game/wonder-look";
import { draw, drawSitzGhost, sitzHit, renderStats, iso, toTile, MIN_ZOOM, lastPeople, lastTraders, lastApples, lastSources, peopleFocus, signFocus, prewarmOverview, setBakeHold, setSignposts, setWonderFound, setWonderReady, setKnights, signpostMap, type Camera } from "@/game/render";
/** Stroll position kept across reloads (browser only, never stored on the server). */
/** Knight story: its rules, scenes and texts are loaded only for the owner of a knighted village (story/, ritter/). */
const RitterStory = lazy(() => import("@/components/ritter/RitterStory"));
const STROLL_KEY = "samenland-stroll", STROLL_TTL = 30 * 60e3, VIEW_KEY = "samenland-view";
/** Tiles within which strangers in a foreign village speak to the strolling mayor. */
const MEET_TILES = 4;
/** How often the notice and feast receipts are asked for while the tab is visible (M1: never in a hidden tab). */
const NOTICE_EVERY_MS = 60_000;
const pkey = (p: { id: number; seed: { id: string } }) => `${p.seed.id}:${p.id}`;
import { townRank, rankInput, nextRankNeed, roadsFor } from "@/game/rank";
import { townOf, poseOf, jobKey, weddingFocus, kinOf, FETE_SECS, commandMayor, driveMayor, placeMayor, holdMayor, restoreDrive, clearMayorOrder, parkMayor, mayorAway, setMounted, setStrollHold, setOwnMayor, citizensOf, isHomeKind, type Person } from "@/game/people";
import { traitsOf, thoughtOf } from "@/game/traits";
import { banter } from "@/game/banter";
import { weddingJoy, weddingLive } from "@/game/weddings";
import { inspectAt, ensembleOver, paintedKind, type Inspect } from "@/game/inspect";
import { chainOf, workplacesOf } from "@/game/goods";
import { JoyRing } from "@/components/hud/JoyRing";
import { closeTopEscapeLayer, closeViaRule, escapeConsumed, pushEscapeLayer, ESC_LEVEL } from "@/components/escape-layers";
import { SIDE_BY_SIDE_QUERY, settingsMustClose, drawerMustClose } from "@/components/window-rule";
import { Maximize2, Minimize2, Volume2, VolumeX, Hammer, Bell, Signpost as SignIcon, Map as MapIcon, Sprout, Settings, Plus, Minus, Home, Crown, X, LogIn, Footprints } from "lucide-react";
import { Panel, WoodButton } from "@/components/hud/Panel";
import { Nav, type Area } from "@/components/ui2/Nav";
import { DorfPanel } from "@/components/ui2/DorfPanel";
import { TopBar } from "@/components/ui2/TopBar";
import { BuildList, Stock, type BuildEntry, type StockRow } from "@/components/ui2/BuildList";
import { Gipfelbuch, Hof, WorldOverview } from "@/components/ui2/World";
import { Tabs as Tabs2 } from "@/components/ui2/primitives";
import { townTiles } from "@/game/households";
import { marketBig } from "@/game/markttag";
import { marketDate } from "@/game/ft2-3";
import { FLAT } from "@/game/world";
import { Panel as Panel2 } from "@/components/ui2/primitives";
import { ensureUi2Fonts, readUi2, writeUi2 } from "@/components/ui2/flag";
import { UI2 } from "@/game/lang/ui2";
import { careMissing, isWater } from "@/game/world";
import { Parchment, WaxSeal, buzz, Dock, type DockValue } from "@/components/hud/Parchment";
import { ChestBook } from "@/components/hud/ChestBook";
import { chestBook, CAP_ALL_SINCE } from "@/game/economy";
import { bookLabel } from "@/game/chest-book-names";
import { worldDayStart } from "@/game/time";
import { CHEST_BOOK } from "@/game/lang/chest-book";
import { EncounterDialog, RoadDialog, PactDialog, CharterDialog } from "@/components/dialogs/DecisionDialogs";
import { ART, pickDecision } from "@/game/decisions";
import { ITEM_RANK } from "@/game/disasters";
import type { DecisionKind } from "@/game/decision-order";
import { Minimap } from "@/components/hud/Minimap";
import { rideTime, letterArrives } from "@/game/wander";
import { IslandRegister, type RegisterRow } from "@/components/hud/IslandRegister";
type MoveRow = { id: string; seed_id: string; item: string; x: number; y: number; cost: number; created_at: string };
type LetterRow = { id: string; from_seed: string; to_seed: string; created_at: string };
import { chronicle, chronicleEvents, FEST_GAP, CHRON_LETTER, CHRON_BANNER, type Chronicle, type ChronEvent } from "@/game/chronicle";
import { scribeGreeting } from "@/game/lang/scribe";
import { deleteAccount } from "@/lib/account.functions";
import { certifyMyRank, callNothilfe } from "@/lib/treasury.functions";
import { certifyMyFounding } from "@/lib/founding.functions";
import { decideEncounter } from "@/lib/encounter.functions";
import { holdMarketSale } from "@/lib/market.functions";
import { retryOnPending, dbPending, codePending, isSettlementPending } from "@/lib/settlement-pending";
import { SETTLEMENT_T } from "@/game/lang/settlement";
import { CLIENT_PROTOCOL } from "@/lib/client-protocol";
import { fresh } from "@/lib/fresh-auth";
import { callFault, type CallFault } from "@/lib/server-call";
import { useBooking } from "@/components/hooks/useBooking";
import { BookingNote } from "@/components/hud/BookingNote";
import { useTreasurySync } from "@/components/hooks/useTreasurySync";
import { useVisiblePoll } from "@/components/hooks/useVisiblePoll";
import { confirmedBalance, paysFromChest } from "@/lib/treasury-confirmed";
import { useResources } from "@/components/hooks/useResources";
import { ResourceBar, MaterialLine } from "@/components/hud/ResourceBar";
import { RESOURCE_T } from "@/game/lang/resources";
import { kontorQuote, materialOf, STEINGRUBE, STEINGRUBE_PRICE, SITE_STONE } from "@/game/resources";
import { GEMEINWESEN, gemeinwesenActive } from "@/game/gemeinwesen";
import { GEMEINWESEN_T, BADESTUBE_WINTER_T } from "@/game/lang/gemeinwesen";
const GEMEINWESEN_ALL: readonly string[] = GEMEINWESEN;
import { civicRoadsOf, sameArchivedRoads, withArchivedRoads } from "@/game/civic-roads";
import { useServerFn } from "@tanstack/react-start";
import { BookOpen, ScrollText, MoreHorizontal, Feather } from "lucide-react";
import logoUrl from "@/assets/logo-keimling.png";
import { TRACK_NAMES, TRACK_ICONS } from "@/game/lang/tracks";
import { ORPHAN_FAREWELL } from "@/game/lang/orphan";
import { QUESTS, questHeads, questKey, WAY_SMALL, WAY_BIG, type Quest, type QuestClaim } from "@/game/quests";
import { petitionOf, feastTitle } from "@/game/lang/petitions";
import { LoadingScreen } from "@/components/LoadingScreen";
import { splashDone } from "@/game/splash";
import { VillageRoll } from "@/components/VillageRoll";
import { TownProfile } from "@/components/TownProfile";
import { Outlook } from "@/components/Outlook";
import { OUTLOOK } from "@/game/lang/outlook";
import { RANK_NEED } from "@/game/rank";
import { Tavern } from "@/components/Tavern";
import { BugReport } from "@/components/BugReport";
import { MayorEditor } from "@/components/MayorEditor";
import { MAYOR } from "@/game/lang/mayor";
import { ownHead, addressMayor, mayorWord, titleForm } from "@/game/lang/address";
import { COURT } from "@/game/lang/court";
import { MARK_TEXT } from "@/game/lang/mark";
import { MARK_H, MARK_W, markCorner } from "@/game/mark-field";
import { dropRide, endRide, flightAt, startRide, stepRide, type Flight, type Ride } from "@/game/mark-ride";
import { setWayside, lastWayside, storySpots, WAY_MARK } from "@/game/render";
import { storyAt } from "@/game/mark-paint";
import { waysideNear, freeLand, readWayMem, markMet, wayHintDue, WAY_HINT_MS, WAYSIDE, WAY_PROP, wayStart, type Wayside } from "@/game/wayside";
import { WAYSIDE_HINT } from "@/game/lang/wayside-hint";
import { hutNear } from "@/game/huts";
import { WAYSIDE_TEXT } from "@/game/lang/wayside";
import { HUT_UI } from "@/game/lang/forest-hut";
import { keepTalk, readTalk, talkStart, tradeOfHouse, tradeOfJob, type Answer, type TalkNode, type Trade } from "@/game/village-talk";
import { VillageTalk } from "@/components/VillageTalk";
import { WaysideTalk } from "@/components/WaysideTalk";
import { SatchelBag } from "@/components/Satchel";
import { readSatchel, worthAVisit } from "@/game/satchel";
import { useStrollMemory } from "@/components/hooks/useStrollMemory";
import { setCourtLabel, setMarkLabel, setSupportOwned, decorOn, decorPlace, dogSpots, iso as dogIso, setHeraldRows, setHeraldQuiet, heraldSpots, isPlantedRare } from "@/game/render";
import { DOG } from "@/game/lang/dog";
import { SupportBox } from "@/components/SupportBox";
import { SUPPORT, UKRAINE_URL } from "@/game/lang/support";
import { FOUNTAIN } from "@/game/lang/fountain";
import { CIVIC_T } from "@/game/lang/civic";
import { GEMEINDEBAU_T } from "@/game/lang/gemeindebau";
import { meisterActive } from "@/game/meister";
import { MEISTER_T } from "@/game/lang/meister";
import { GELDPAKET_NOTICE_KEY, geldpaketActive, geldpaketNoticeDue, kaufHebtWohlstand } from "@/game/geldpaket";
import { GELDPAKET_T } from "@/game/lang/geldpaket";
import { buildingName } from "@/game/building-name";
import { CivicSiteStatus, KontorChoice, KontorStatus } from "@/components/hud/KontorChoice";
import { monumentStepPrice, monumentPaid, monumentDeposit, monumentInstalments, monumentEffects } from "@/game/monument-price";
import { ECONOMY } from "@/game/lang/economy-guide";
import { ZUZUG_NOTICE_KEY, zuzugLaeuft, zuzugNoticeDue } from "@/game/zuzug-hinweis";
import { ZUZUG_NAHRUNG } from "@/game/lang/zuzug-nahrung";
import { ECONOMY_NOTICE_ENABLED, ECONOMY_NOTICE_KEY, ECONOMY_NOTICE_P6_KEY, economyActive, economyChapter, economyNotice, economyNoticeKind, economyNoticeP6, geldpaketNotice } from "@/game/economy-notice";
import { MONUMENT_PLUS, BUILDING_PLUS } from "@/game/lang/monument-plus";
import { FT1_PLUS } from "@/game/lang/versorgung-ft1";
import { FT2_1_TEXT } from "@/game/lang/ft2-1";
import { ft21Active } from "@/game/ft2-1";
import { STIFT_ABGABE_T } from "@/game/lang/stiftabgabe";
import { handelsText } from "@/game/lang/handelsabgabe";
import { abgabeMark } from "@/game/handelsabgabe";
import { handelsabgabeActive } from "@/game/handelsabgabe-ab";
import { FT2_4_TEXT, ausbauStepText, ft24Date } from "@/game/lang/ft2-4";
import { ft1Active } from "@/game/versorgung-ft1";
import { CIVIC, CIVIC_MIN_RANK, CIVIC_STAGES, countsAsBuilding, civicBudgetMax, kontorChoiceBudget, type KontorChoice as KontorChoiceKind, civicLock, civicRaiseRange, isCivicStage, civicDeposit, isCivicInstalment, civicDone, civicNeed, civicPhase, civicPayMax, type CivicStage } from "@/game/civic";
import { useCivic } from "@/components/hooks/useCivic";
import { stiftAttempt, useStiftung } from "@/components/hooks/useStiftung";
import { StiftungCard } from "@/components/hud/StiftungCard";
import { waageFactor, type StiftBau } from "@/game/stiftung";
import { STIFT_T, stiftErrorText } from "@/game/lang/stiftung";
import { FREIMARKT } from "@/game/lang/freimarkt";
import { NOTHILFE } from "@/game/lang/nothilfe";
import { NOTHILFE_PRICE, NOTHILFE_RANK, nothilfeItem } from "@/game/nothilfe";
import { activeRuins } from "@/game/disasters";
import { VORHABEN_T } from "@/game/lang/vorhaben";
import { VORHABEN, VORHABEN_KEYS, vorhabenOf, vorhabenPrice, nextVorhaben, vorhabenReady, lastDayTax } from "@/game/vorhaben";
import { FREIMARKT_PRICE, FREIMARKT_RANK, FREIMARKT_LEN, isFreimarkt, nextFreimarkt, freimarktReady } from "@/game/freimarkt";
import { AUSBAU_BASES, AUSBAU_STEPS, AUSBAU_PRICE, AUSBAU_RANK, ausbauStatus, isAusbau } from "@/game/ausbau";
import { AUSBAU } from "@/game/lang/ausbau";
import { FOUNTAIN_STEPS, FOUNTAIN_PRICE, FOUNTAIN_DAYS, FOUNTAIN_RANK, fountainChain, nextFountainStep, isFountain } from "@/game/civic-fountain";
import { Survey } from "@/components/Survey";
import { Stube, STUBE_KINDS, type StubeKind } from "@/components/Stube";
import { STUBE } from "@/game/lang/stube";
import { Search } from "lucide-react";
import { THANKS, OSS } from "@/game/lang/thanks";
import { TILEINFO } from "@/game/lang/tileinfo";
import { tileFacts } from "@/game/tile-info";
import { RENAME } from "@/game/lang/rename";
import { renameDaysLeft, renameReadyAt } from "@/game/rename";
import { paymentsEnvOrNull } from "@/lib/stripe";
import { PRINCELY } from "@/game/lang/princely";
import { FIRE_HIT } from "@/game/lang/fire-name";
import { edictLore, LORE_HEAD } from "@/game/lang/edict-lore";
import { APPLE_H, appleTreeOn } from "@/game/apple-tree";
import { nameLore, placeLore } from "@/game/lang/local-lore";
import { HERALD, edictText, DECREE_HEAD, DECREE_STATUS, DECREE_STANDING_TEXT } from "@/game/lang/edicts";
import { VISIT_REACH, visitCounts, visitList, visitZone, visitArrives } from "@/game/visit-reach";
import { VISIT_REACH_TEXT } from "@/game/lang/visit-reach";
import { princelyClaims, favourOf, openTaskOf, heraldVisit, decreeMetBy, DECREE_STANDING, heraldArrives, PRINCELY_COUNT, type PrincelyRow, type PrincelyKind, type StandingKind } from "@/game/princely";
import { courtPoses, courtCenter, atCourt, audienceHost, PRINCE_HOURS, courtSite, errandNear, ERRANDS, type AudienceHost, type Errand } from "@/game/court";
import { BUGS } from "@/game/lang/bugs";
import { ALWAYS_DAY } from "@/game/lang/daylight";
import { isAlwaysDay, setAlwaysDay } from "@/game/sun";
import { Beer, ChevronDown, MapPin, Dices, Music, Wheat, Heart, Coins } from "lucide-react";
import { setMusic, setTavernMusic } from "@/game/music";
import { MUSIC } from "@/game/lang/music";
import { suggestTownName } from "@/game/town-names";
import { seasonAt } from "@/game/season";
import { frameDue } from "@/game/frame-rate";
import { setScene, setSound, unlock, audioRunning, animalCall, hm, tap, bell, jingle, festivePeal, disposeAudio } from "@/game/audio";
import {
  canPlant,
  MIN_SEED_DISTANCE,
  specialSites,
  specialBuild,
  specialDone,
  monumentProgress,
  MONUMENT_KEYS, MONUMENT_DEFS, monumentSteps, monumentOf,
  radiusOf,
  ageHours,
  effAge,
  speedOf,
  speedParts,
  tradeProfile,
  tradePartners,
  mentoring,
  mentorOf,
  tradeHints,
  townStats,
  terrain,
  buildable,
  resourceAt,
  MAP,

  links,
  isBlessed,
  blessCooldown,
  BLESS_MS,
  type Signpost,
  type Planting,
  roadCandidates, roadHours,
  roadBuilding,
  roadIncoming,
  type Seed,
  canPlaceSpecial,
  CIVIC_SITE_KIND,
  SPECIAL_KIND,
  CHARTER_PATHS,
  charterReady,
  type CharterPath,
  twinLinks, pactOf, pactPending, workOf, marketDay, marketHours, festivalDate, twinGateAt, PACTS, TWIN_WORKS, PACT_WAIT, type PactKind, type WorkKind,
  SEAT_KINDS,
  signTile,
  hash,
  FOOT2,
  TRADE_DIST,
  seedsKey,
} from "@/game/world";
const PATH_ICON: Record<string, string> = { trade: "⚖️", craft: "🔨", culture: "📜", farm: "🌾" };
const CHAR_ICON: Record<TownWay, string> = { grain: "🌾", workshop: "⚒", gateway: "⚓" };
const WAY_BUILDS: Record<TownWay, string[]> = { grain: ["bigstore", "millrow", "harvesthall"], workshop: ["stonemason", "hammerworks", "guildtower"], gateway: ["smokehouse", "saltquay", "lighthouse"] };
const wayOf = (p: { x: number; y: number }) => townCharacter(p).main;
import { drawBuildingSprite, spriteUrl, GHOST_WIDTH } from "@/game/building-sprites";
import { TOWN_CHARACTER } from "@/game/i18n";
import { onIsland, ISLAND } from "@/game/islands";
import { townCharacter, type TownWay } from "@/game/character";
import { LabDesk } from "@/components/hud/LabDesk";
import { DICT, LANGS, LANG_LABEL, LANG_NAME, RTL, LOCALE, plantError, type Lang } from "@/game/i18n";
import { CHEST } from "@/game/lang/chest";
import { FOUNDING } from "@/game/lang/founding";
import { foundingCheck } from "@/game/founding-roads";
import { seedMove, zulassungenAus, type Zulassungszeile } from "@/game/economy-world";
import { istGekoppelt } from "@/game/versorgung/kopplung";
import { zulassungenDerKarte } from "@/lib/zuzug.functions";
import { useVersorgungslage } from "@/components/hooks/useVersorgungslage";
import { FoodCard } from "@/components/ui2/FoodCard";
import { nahrungsnotiz } from "@/game/lang/nahrung-lage";
import { keepSame } from "@/lib/same-content";
import { canPlaceSitz, SITZ, SITZ_REACH } from "@/game/rittersitz";
import { structureView } from "@/game/burg-ansicht";
import { allePlaetze, hinterPlatz, mitZwillingen, neueRegel, strasseVon, werkSteht, zwillingsbauZahlbar, type ZwillingsplatzRow } from "@/game/zwillingsplatz";
import { payMyTwinWork } from "@/lib/zwilling.functions";
import { ZWILLINGSBAU_FRUEH, ZWILLINGSBAU_GRUENDUNG, ZWILLINGSBAU_KEIN_PLATZ, ZWILLINGSBAU_WIRKUNG } from "@/game/lang/zwillingsbau";
import { platztauschSince } from "@/game/platztausch";
import { mitBurgen, setSitze, sitzAt, sitze, sitzTiles, type SitzRow } from "@/game/sitz-ebene";
import { SITZ_UI } from "@/game/lang/sitz";
import sitzArt from "@/assets/sprites/mark/rittersitz.webp";
import { buildMySitz } from "@/lib/sitz.functions";
import { canPlaceCivic, civicChainOf, civicSiteOf, civicSitesAt, civicStagesOf, isCivicChain, type CivicChain, type CivicSiteRow } from "@/game/civic-site";
import { certifyMyCivicPlace } from "@/lib/civic-place.functions";
import { CHEST_STAGE, RANK_STAGE, CHEST_STEPS, CHEST_PRICE, chestLevel, chestCap, chestSize, chestBlock } from "@/game/economy";
import { titleOfSeed, titlePrice, TITLE_STAGE, TITLE_STEPS, TITLE_RANK, TITLE_BONUS, titleOf, titleBlock, rankPrice, RANK_ROADS, rankOf, rankBlock, type RankStep, ITEMS, MONUMENT_PRICE, MONUMENTS, nextMonumentStep, monumentRank, needRankOf, GUILD, canBuy, canBuyWay, WAY_ITEM, dailyTax, attributes, referralClaims, visitClaims, type Item, type Purchase } from "@/game/economy";
import { ENCOUNTERS, RES_PAUSE_DAYS, choiceOf, pauseBis, resOf, saplingsOwed, type Decision } from "@/game/encounters";
import { ENCOUNTER_PACK } from "@/game/lang/encounter-pack";
import { pendingAll, isCommons, commonsVoices, adviceIdx, bakeCost } from "@/game/commons";
import { COMMONS_TEXT } from "@/game/lang/commons";
import { fillLife } from "@/game/lang/village-life";
import { lovable } from "@/integrations/lovable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { authReturn } from "@/lib/auth-mail-lang";
import { ForgotForm, RecoveryDialog, ChangePasswordDialog, ChangeEmailDialog } from "@/components/dialogs/AccountDialogs";
import { firstFreeSite, placeTap, footprint, footTileFree, goodSpots } from "@/game/placement";
import { canMoveTo, moveBlock, moveCost, itemOfKind, treeGuard } from "@/game/relocate";
import { RELOCATE } from "@/game/lang/relocate";
import { saplingSpots } from "@/game/saplings";
import FigureLab from "@/components/FigureLab";
import { feastOn, feastKey, type FeastCode } from "@/game/feasts";
import { FEAST_TEXT } from "@/game/lang/feasts";
import { pBegin, pEnd, pFrame, perfCamOn } from "@/game/perf-probe";

/** Painted scene per feast; feasts without their own picture borrow a fitting encounter scene. */
const FEAST_ART: Record<FeastCode, string> = { christmas: "feast-christmas", easter: "feast-easter", midsummer: "feast-midsummer", pentecost: "maypole", michaelmas: "harvest", martinmas: "tithe", shrovetide: "minstrel", palm: "pilgrims", ascension: "pilgrims", corpus: "pilgrims", epiphany: "monk", candlemas: "monk", ashwed: "monk", goodfriday: "monk", allsaints: "monk" };

type Mode = "look" | "seed" | "tree" | "flower" | "lantern" | "sapling";

const SHEET = "pointer-events-auto w-full max-w-xs rounded-md border-2 border-wood bg-card px-3 py-2 text-foreground shadow-[var(--shadow-cozy)] max-md:max-h-[45dvh] max-md:max-w-none max-md:overflow-y-auto max-md:overflow-x-hidden max-md:overscroll-contain max-md:rounded-t-2xl";
/** swipe a phone sheet down to close it */
const sheetSwipe = (close: () => void) => {
  let y0: number | null = null;
  return {
    onTouchStart: (e: import("react").TouchEvent<HTMLDivElement>) => { y0 = e.currentTarget.scrollTop <= 0 ? e.touches[0]!.clientY : null; },
    onTouchEnd: (e: import("react").TouchEvent<HTMLDivElement>) => { if (y0 != null && e.changedTouches[0]!.clientY - y0 > 60) close(); y0 = null; },
  };
};

/** One local speech bubble at a time (never stored): follows a villager (pid) or sits at a world point. */
const bubble: { text: string; until: number; pid: number | null; sid: string | null; wx: number; wy: number; lift: number } = { text: "", until: 0, pid: null, sid: null, wx: 0, wy: 0, lift: 9 };
const sayAt = (text: string, wx: number, wy: number, lift: number, pid: number | null = null, sid: string | null = null) => {
  Object.assign(bubble, { text, wx, wy, lift, pid, sid, until: performance.now() + Math.min(9000, 3000 + text.length * 70) });
};
function drawBubble(ctx: CanvasRenderingContext2D, cv: HTMLCanvasElement, cam: Camera, dpr: number) {
  const nowT = performance.now(); if (nowT > bubble.until || !bubble.text) return;
  if (bubble.pid !== null) { const f = lastPeople.find((o) => o.q.p.id === bubble.pid && o.q.p.seed.id === bubble.sid); if (f) { bubble.wx = f.x; bubble.wy = f.y; } }
  const sx = (bubble.wx - cam.x) * cam.zoom * dpr + cv.width / 2, sy = (bubble.wy - bubble.lift) * cam.zoom * dpr + cv.height / 2 - (cam.y * cam.zoom * dpr) - 6 * dpr;
  const fs = 14 * dpr, maxW = 220 * dpr, pad = 8 * dpr;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.font = `italic 600 ${fs}px Georgia, 'Times New Roman', 'Noto Serif CJK SC', serif`; ctx.textAlign = "center"; ctx.textBaseline = "top";
  // word wrap (CJK has no spaces: wrap per character)
  const words = /\s/.test(bubble.text) ? bubble.text.split(/(\s+)/) : [...bubble.text];
  const lines: string[] = []; let cur = "";
  for (const w of words) { const nx = cur + w; if (ctx.measureText(nx).width > maxW && cur.trim()) { lines.push(cur.trim()); cur = w.trimStart(); } else cur = nx; }
  if (cur.trim()) lines.push(cur.trim());
  const lh = fs * 1.25, bw = Math.min(maxW, Math.max(...lines.map((l) => ctx.measureText(l).width))) + pad * 2, bh = lines.length * lh + pad * 1.6;
  const fade = Math.min(1, (bubble.until - nowT) / 400);
  const bx = Math.max(4, Math.min(cv.width - bw - 4, sx - bw / 2)), by = Math.max(4, sy - bh - 10 * dpr);
  ctx.globalAlpha = fade;
  ctx.fillStyle = "rgba(246,238,220,0.97)"; ctx.strokeStyle = "rgba(92,62,36,0.85)"; ctx.lineWidth = 2 * dpr;
  ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 10 * dpr); ctx.fill(); ctx.stroke();
  const tx = Math.max(bx + 12 * dpr, Math.min(bx + bw - 12 * dpr, sx));
  ctx.beginPath(); ctx.moveTo(tx - 7 * dpr, by + bh - 1); ctx.lineTo(sx, by + bh + 9 * dpr); ctx.lineTo(tx + 7 * dpr, by + bh - 1); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillRect(tx - 6 * dpr, by + bh - 3 * dpr, 12 * dpr, 3 * dpr);
  ctx.fillStyle = "rgba(52,34,20,1)";
  lines.forEach((l, i) => ctx.fillText(l, bx + bw / 2, by + pad * 0.8 + i * lh));
  ctx.restore();
}

export function Game({ serverTime }: { serverTime?: number } = {}) {
  // shared realm clock: anchor on the server time from the page load, then NTP-lite re-syncs
  // `live`: false for the first render — the server's, and the browser's take-over of that HTML. Both then read the page
  // load's server time instead of their own wall clocks (see `now` below), so they print the same minute; a different
  // text makes React discard the server-rendered page and build it again in the browser.
  const [live, setLive] = useState(false);
  useEffect(() => { if (serverTime) initTimeSync(serverTime); setLive(true); }, []);
  // M1: the re-sync runs only while the tab is visible (first when it is first seen, then every SYNC_EVERY); a wake-up
  // has its own sync in wireWake, and syncServerTime drops a call while one is in flight
  useVisiblePoll({ enabled: true, key: [], every: SYNC_EVERY, onDue: () => { void syncServerTime(() => getServerTime()); } });
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // dev diagnostics HUD: written straight to the DOM, never through React state
  const perfRef = useRef<HTMLDivElement>(null);
  const perf = useRef({ sum: 0, n: 0, max: 0, t: 0 });
  const [rawSeeds, setSeeds] = useState<Seed[]>([]);
  const [blessings, setBlessings] = useState<{ id: string; seed_id: string; created_at: string }[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [gifts, setGifts] = useState<Gift[]>([]);
  const [letters, setLetters] = useState<LetterRow[]>([]);
  const [bodies, setBodies] = useState<Record<string, string>>({});
  // per-letter state of a text not (yet) here: on the way, or the read failed (retry offered)
  const [bodyMiss, setBodyMiss] = useState<Record<string, BodyMiss>>({});
  const bodiesRef = useRef(bodies); bodiesRef.current = bodies;
  const bodyMissRef = useRef(bodyMiss); bodyMissRef.current = bodyMiss;
  const [postTo, setPostTo] = useState<Seed | null>(null);
  const [profile, setProfile] = useState<Seed | null>(null);
  const [postText, setPostText] = useState("");
  const [claims, setClaims] = useState<QuestClaim[]>([]);
  const [claimsReady, setClaimsReady] = useState(false);
  const [charters, setCharters] = useState<{ id: string; seed_id: string; path: string; created_at: string }[]>([]);
  const [charterOpen, setCharterOpen] = useState(false);
  const [firstRoads, setFirstRoads] = useState<{ id: string; seed_id: string; target_id: string; created_at: string }[]>([]);
  // migration 0189: the own village's roads to neighbours deleted since, from the treasury answer (kept until a new answer differs)
  const [ownRoads, setOwnRoads] = useState<{ seed: string; roads: { at: number; until?: number }[] } | null>(null);
  const [roadOpen, setRoadOpen] = useState(false);
  type EncRow = { id: string; seed_id: string; event: string; choice: string; cost: number; created_at: string; request_id?: string | null };
  const [encounters, setEncounters] = useState<EncRow[]>([]);
  const [votes, setVotes] = useState<{ id: string; seed_id: string; partner_id: string; pact: string; created_at: string }[]>([]);
  const [moves, setMoves] = useState<MoveRow[]>([]);
  // Gemeindebau tiles of the loaded map (G0, DB civic_sites): public, like relocations
  const [civicSites, setCivicSites] = useState<CivicSiteRow[]>([]);
  // Rittersitze of the loaded map (DB ritter_sitze): a painted layer of their own (rittersitz.ts); a Seed only knows the tiles (mitBurgen)
  const [sitzRows, setSitzRows] = useState<SitzRow[]>([]);
  if (typeof window !== "undefined") setSitze(sitzRows);
  // reserved places of joint buildings of the loaded map (DB twin_sites); read with the payments, so both always match (zwillingsplatz.ts)
  const [twinSiteRows, setTwinSiteRows] = useState<ZwillingsplatzRow[]>([]);
  const [sitzAsk, setSitzAsk] = useState<[number, number] | null>(null);
  const sitzBusy = useRef(false);
  // FT4 E1: booked admissions of the loaded map (empty on every map that is not coupled)
  const [zulassungen, setZulassungen] = useState<Zulassungszeile[]>([]);
  /** the stage (and its Kontor limit) waiting for a tile while the player picks one on the map */
  const civicPending = useRef<{ stage: CivicStage; budget: number } | null>(null);
  const [works, setWorks] = useState<{ id: string; seed_id: string; partner_id: string | null; work: string; cost: number; created_at: string }[]>([]);
  const [pactOpen, setPactOpen] = useState(false);
  const [pactPick, setPactPick] = useState<PactKind | null>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const [barH, setBarH] = useState(88);
  useEffect(() => {
    const el = barRef.current; if (!el) return;
    const ro = new ResizeObserver(() => setBarH(el.offsetTop + el.offsetHeight));
    ro.observe(el); return () => ro.disconnect();
  }, []);
  const [encOpen, setEncOpen] = useState(false);
  // "watching": the tab has been visible for WATCH_MS without interruption; encounters reward watching
  const [watching, setWatching] = useState(false);
  useEffect(() => {
    const WATCH_MS = 3 * 60000;
    let id: ReturnType<typeof setTimeout> | undefined;
    const arm = () => { clearTimeout(id); setWatching(false); if (document.visibilityState === "visible") id = setTimeout(() => setWatching(true), WATCH_MS); };
    arm();
    document.addEventListener("visibilitychange", arm);
    return () => { clearTimeout(id); document.removeEventListener("visibilitychange", arm); };
  }, []);
  const instantOpen = useRef(false);
  // true while an encounter answer is being saved: keeps the auto-open timer from re-asking the same question
  const encSaving = useRef(false);
  const [snooze, setSnooze] = useState<Partial<Record<DecisionKind, number>>>({});
  const [roadPick, setRoadPick] = useState<string | null>(null);
  const [charterPick, setCharterPick] = useState<CharterPath | null>(null);
  const [signs, setSigns] = useState<Signpost[]>([]);
  const [signDraft, setSignDraft] = useState<Record<string, string>>({});
  // blessing timestamps travel with the seed, so growth stays a pure function of shared rows
  const seedsOhneBurgen = useMemo(() => {
    const by = new Map<string, number[]>();
    for (const b of blessings) { if (!by.has(b.seed_id)) by.set(b.seed_id, []); by.get(b.seed_id)!.push(Date.parse(b.created_at)); }
    const buys = new Map<string, NonNullable<Seed["bought"]>>();
    const decs = new Map<string, Decision[]>();
    for (const e of encounters) { if (!decs.has(e.seed_id)) decs.set(e.seed_id, []); decs.get(e.seed_id)!.push({ event: e.event, choice: e.choice, cost: e.cost, at: Date.parse(e.created_at), ...(e.request_id ? { request: e.request_id } : {}) }); }
    for (const p of purchases) { if (!buys.has(p.seed_id)) buys.set(p.seed_id, []); buys.get(p.seed_id)!.push({ item: p.item, at: Date.parse(p.created_at), x: p.x ?? null, y: p.y ?? null }); }
    const vo = new Map<string, NonNullable<Seed["votes"]>>(), wo = new Map<string, NonNullable<Seed["works"]>>();
    for (const v of votes) { if (!vo.has(v.seed_id)) vo.set(v.seed_id, []); vo.get(v.seed_id)!.push({ partner: v.partner_id, pact: v.pact as PactKind, at: Date.parse(v.created_at) }); }
    for (const w of works) { if (!wo.has(w.seed_id)) wo.set(w.seed_id, []); wo.get(w.seed_id)!.push({ partner: w.partner_id, work: w.work as WorkKind, cost: w.cost, at: Date.parse(w.created_at) }); }
    const mo = new Map<string, NonNullable<Seed["moves"]>>();
    for (const m of moves) { if (!mo.has(m.seed_id)) mo.set(m.seed_id, []); mo.get(m.seed_id)!.push(seedMove(m)); }
    const civic = civicRoadsOf(rawSeeds, firstRoads);
    const cs = new Map<string, CivicSiteRow[]>();
    for (const c of civicSites) { if (!cs.has(c.seed_id)) cs.set(c.seed_id, []); cs.get(c.seed_id)!.push(c); }
    const zu = new Map<string, Zulassungszeile[]>();
    for (const z of zulassungen) { if (!zu.has(z.seed_id)) zu.set(z.seed_id, []); zu.get(z.seed_id)!.push(z); }
    return rawSeeds.map((r0) => {
      const s0 = zu.has(r0.id) ? { ...r0, zuzug: zulassungenAus(r0, zu.get(r0.id)!) } : r0;
      const v0 = vo.get(s0.id), w0 = wo.get(s0.id), m0 = mo.get(s0.id), c0 = cs.get(s0.id);
      const s: Seed = v0 || w0 || m0 || c0 ? { ...s0, ...(v0 ? { votes: v0 } : {}), ...(w0 ? { works: w0 } : {}), ...(m0 ? { moves: m0 } : {}), ...(c0 ? { civic: civicSitesAt(c0) } : {}) } : s0;
      const bl = by.get(s.id), bo = buys.get(s.id), ch = charters.find((c) => c.seed_id === s.id), fr0 = firstRoads.filter((f) => f.seed_id === s.id), fr = fr0.length ? fr0 : null, de = decs.get(s.id);
      if (!bl && !bo && !ch && !fr && !de) return s;
      return { ...s, ...(bl ? { blessed: bl.sort((a, b) => a - b) } : {}), ...(bo ? { bought: bo.sort((a, b) => a.at - b.at) } : {}), ...(ch ? { charter: { path: ch.path as CharterPath, at: Date.parse(ch.created_at) } } : {}), ...(fr ? { roads: fr.map((f) => ({ target: f.target_id, at: Date.parse(f.created_at) })).sort((a, b) => a.at - b.at) } : {}), ...(de ? { decisions: de.sort((a, b) => a.at - b.at) } : {}) };
    }).map((s, i) => {
      s = { ...s, civicRoads: ownRoads && ownRoads.seed === s.id ? withArchivedRoads(civic[i]!, ownRoads.roads) : civic[i]! };
      const lt = letters.filter((g) => g.from_seed === s.id).map((g) => ({ id: g.id, to: g.to_seed, at: Date.parse(g.created_at) }));
      return lt.length ? { ...s, letters: lt } : s;
    }).map((s) => {
      const sent = gifts.filter((g) => g.from_seed === s.id).map((g) => ({ id: g.id, to: g.to_seed, kind: g.kind as GiftKind, at: Date.parse(g.created_at) }));
      const aid = gifts.filter((g) => g.to_seed === s.id && g.kind === "aid").map((g) => Date.parse(g.created_at));
      return sent.length || aid.length ? { ...s, ...(sent.length ? { sent } : {}), ...(aid.length ? { aid } : {}) } : s;
    });
  }, [rawSeeds, blessings, purchases, charters, firstRoads, encounters, votes, works, gifts, letters, moves, civicSites, ownRoads, zulassungen]);
  // what finds its own place (unplaced Steingrube, carp pond) never finds a castle's tiles; the same list when nothing does
  const seeds = useMemo(() => mitZwillingen(mitBurgen(seedsOhneBurgen, sitzRows), twinSiteRows), [seedsOhneBurgen, sitzRows, twinSiteRows]);
  useEffect(() => { setSignposts(signs); }, [signs]);
  const [plantings, setPlantings] = useState<Planting[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const earlyRef = useRef<(seed: string) => void>(() => {}); // useTreasurySync early(), for the map load
  /** the player's own village, wherever it stands — one account plants exactly one seed */
  const [home, setHome] = useState<Seed | null>(null);
  const [lang, setLang] = useState<Lang>("de");
  const t = DICT[lang];
  const book = BOOK[lang];
  const tRef = useRef(t);
  tRef.current = t;
  const [inviteOpen, setInviteOpen] = useState(false);
  // secret, unguessable invite code of the own village (DB referral_code, owner only)
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  useEffect(() => {
    if (!inviteOpen || !home || inviteCode) return;
    let live = true;
    void supabase.rpc("referral_code", { _seed: home.id }).then(({ data }) => { if (live && typeof data === "string") setInviteCode(data); });
    return () => { live = false; };
  }, [inviteOpen, home, inviteCode]);
  useEffect(() => { document.title = t.docTitle; }, [t]);
  useEffect(() => {
    document.documentElement.lang = lang;
    setCourtLabel(COURT[lang].name);
    setMarkLabel(MARK_TEXT[lang].name);
    document.documentElement.dir = RTL[lang] ? "rtl" : "ltr";
  }, [lang]);
  const mine = seeds.find((s) => userId && s.user_id === userId)?.id ?? null;
  const [auth, setAuth] = useState({ email: "", password: "", signup: false });
  const [mode, setMode] = useState<Mode>("look");
  const [placing, setPlacing] = useState<string | null>(null);
  // true while `placing` picks a new spot for an already bought building (Umsetzen) instead of buying one
  const [moving, setMoving] = useState(false);
  useEffect(() => { if (!placing) setMoving(false); }, [placing]);
  // faint hint of every good spot while placing — computed once per pick, not per frame
  useEffect(() => {
    const own = placing ? seeds.find((x) => x.id === mine) : undefined;
    if (!placing || !own) { st.current.spots = []; return; }
    const now = clock();
    const trees = new Map(plantings.map((p) => [`${p.x},${p.y}`, p]));
    st.current.spots = goodSpots(placing, own, seeds, now, (x, y) => placeErr(placing, moving, trees, x, y, own, seeds, now) === null, placing === SITZ ? SITZ_REACH : undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placing, moving, mine, seeds]);
  const [hover, setHover] = useState<[number, number] | null>(null);
  const tileInfoRef = useRef<HTMLDivElement>(null);
  const tileInfoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const openCard = useRef(false);
  // tile facts are written straight into the fixed bottom-left strip, so pointer moves never re-render the HUD
  const showTileInfo = (nt: [number, number], fade?: number) => {
    const box = tileInfoRef.current; if (!box || openCard.current) return;
    const f = tileFacts(nt[0], nt[1], st.current.seeds, clock(), isPlantedRare(st.current.plantings, nt[0], nt[1])), ti = TILEINFO[lang];
    const seat = sitzAt(nt[0], nt[1]);
    if (seat) { f.kind = null; f.animals = []; f.effects = []; f.rebuild = null; } // the field under the castle is not shown
    const head = seat ? SITZ_UI[lang].of(st.current.seeds.find((x) => x.id === seat.seed_id)?.name ?? "?") : f.kind ? `${buildingName(lang, f.kind)}${f.seed ? ` (${f.seed})` : ""}` : t.terrain[f.terrain];
    const deco = decorOn(nt[0], nt[1], st.current.seeds, clock());
    const parts = [...(deco ? [SUPPORT[lang].names[deco]] : []), head, ...(f.kind ? [t.terrain[f.terrain]] : []), ...f.animals.map((a) => ti.animals[a])];
    // a rebuild after fire or flood takes far longer than an ordinary site: say so, with the time left
    const eta = (ms: number) => (ms >= 3.6e6 ? t.etaH(Math.ceil(ms / 3.6e6)) : t.etaM(Math.max(1, Math.ceil(ms / 6e4))));
    const fx = [...(f.rebuild ? [`${ti.rebuild[f.rebuild.kind]} · ${eta(f.rebuild.left)}`] : []), ...f.effects.map((k) => ti.fx[k])];
    box.textContent = parts.join(" · ") + (fx.length ? ` — ${fx.join(", ")}` : "");
    box.style.display = "";
    if (tileInfoTimer.current) clearTimeout(tileInfoTimer.current);
    tileInfoTimer.current = fade ? setTimeout(() => { if (tileInfoRef.current) tileInfoRef.current.style.display = "none"; }, fade) : null;
  };
  const hideTileInfo = () => { if (tileInfoTimer.current) clearTimeout(tileInfoTimer.current); tileInfoTimer.current = null; if (tileInfoRef.current) tileInfoRef.current.style.display = "none"; };
  // touch placement: the preview sits on its own tile until the player confirms
  const [ghost, setGhost] = useState<[number, number] | null>(null);
  const hotkey = useRef<(e: KeyboardEvent) => void>(() => {});
  /** soft camera glide target (screen-iso coords) for the Space key; any drag or pan key cancels it */
  const glide = useRef<{ x: number; y: number } | null>(null);
  const [coarse, setCoarse] = useState(false);
  // hybrid input (iPad + trackpad, touch laptops): start from the media query, then follow the device actually used —
  // a mouse/trackpad switches to fine mode (no joystick), the next finger switches back; state only flips on change
  useEffect(() => {
    const m = window.matchMedia("(pointer: coarse)"); let cur = m.matches; setCoarse(cur);
    const set = (v: boolean) => { if (v !== cur) { cur = v; setCoarse(v); } };
    const onMq = () => set(m.matches);
    const onPtr = (e: PointerEvent) => { if (e.pointerType === "mouse") set(false); else if (e.pointerType === "touch" || e.pointerType === "pen") set(true); };
    m.addEventListener("change", onMq);
    window.addEventListener("pointerdown", onPtr, { capture: true, passive: true });
    window.addEventListener("pointermove", onPtr, { capture: true, passive: true });
    return () => { m.removeEventListener("change", onMq); window.removeEventListener("pointerdown", onPtr, true); window.removeEventListener("pointermove", onPtr, true); };
  }, []);
  const [form, setForm] = useState({ name: "", owner: "", gender: "d" });
  // a ready-made cozy name lowers the founding hurdle (set after hydration, so SSR stays stable)
  // suggestion skips names already on this map; re-rolls while still untouched if seeds load later
  const autoName = useRef("");
  useEffect(() => {
    setForm((f) => {
      const taken = seeds.map((s) => s.name);
      if (f.name && f.name !== autoName.current) return f;
      if (f.name && !taken.some((n) => n.trim().toLowerCase() === f.name.toLowerCase())) return f;
      const name = suggestTownName(taken);
      autoName.current = name;
      return { ...f, name };
    });
  }, [seeds]);
  const rerollName = () => { const name = suggestTownName(seeds.map((s) => s.name), Math.random, form.name); autoName.current = name; setForm((f) => ({ ...f, name })); };
  const [msg, setMsg] = useState<string | null>(null);
  type Tab = "build" | "rituals" | "signs" | "towns" | "plant";
  const [tab, setTab] = useState<Tab | null>(null);
  const [walk, setWalk] = useState(false);
  const walkWas = useRef(false);
  useEffect(() => { if (walkWas.current && !walk) try { localStorage.removeItem(STROLL_KEY); } catch { /* ignore */ } walkWas.current = walk; }, [walk]);
  const [authOpen, setAuthOpen] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [acct, setAcct] = useState<null | "recovery" | "pw" | "mail">(null);
  const [settings, setSettings] = useState(false);
  // UI 2 (new interface, Modell C): off unless this browser opted in (?ui=2 or the admin switch) — the HUD below stays the default
  const [ui2, setUi2] = useState(true); // on by default; readUi2 turns it off for a browser that chose ?ui=1
  const [area, setArea] = useState<Area | null>(null);
  // UI 2 › Bauen: the five sections; the existing blocks of the build drawer are shown in the section they belong to
  type BTab = "baubar" | "bestand" | "spaeter" | "projekte" | "aufstieg";
  const [btab, setBtab] = useState<BTab>("baubar");
  const bsec = (g: BTab) => !ui2 || (tab === "build" && btab === g);
  // UI 2 › Welt: overview first (decision of 2026-12-05); roads, trade and signposts are shown under Handel & Wege
  type WTab = "uebersicht" | "orte" | "handel" | "gipfel" | "hof";
  const [wtab, setWtab] = useState<WTab>("uebersicht");
  const wsec = (g: WTab) => !ui2 || (tab === "towns" && wtab === g);
  const [dtab, setDtab] = useState<"lage" | "bauten">("lage");
  type DTab = "lage" | "heute" | "bauten" | "leute" | "chronik";
  // one row of Dorf tabs: Lage and Bauten are UI 2 views, Heute is the existing Zuwendung content in the new window, Leute and Chronik open their existing windows
  const dorfTab = (k: DTab) => {
    if (k === "lage" || k === "bauten") { setTab(null); setRollOpen(false); setChronOpen(false); setDtab(k); setArea("dorf"); }
    else if (k === "heute") { setArea(null); setRollOpen(false); setChronOpen(false); setTab("rituals"); }
    else if (k === "leute") { setTab(null); setArea(null); setChronOpen(false); setRollOpen(true); }
    else { setTab(null); setArea(null); setRollOpen(false); openChron(); }
  };
  // UI 2: windows one looks things up in are docked beside the map; Leute and Chronik sit under the Dorf head with its tabs
  const dock = (o?: { dorf?: DTab; width?: number }): DockValue | null => !ui2 ? null : o?.dorf && my
    ? { barH, title: UI2[lang].dorf, sub: my.name, width: 900, tabs: <Tabs2 items={dorfTabs()} active={o.dorf} onPick={(k: DTab) => { setRollOpen(false); setChronOpen(false); dorfTab(k); }} /> }
    : { barH, width: o?.width ?? 640 };
  const dorfTabs = (): { k: DTab; label: string }[] => [{ k: "lage", label: UI2[lang].lageTab }, { k: "heute", label: UI2[lang].today }, { k: "bauten", label: UI2[lang].bauten },
    ...(owner && myTown ? [{ k: "leute" as const, label: UI2[lang].people }] : []), ...(owner ? [{ k: "chronik" as const, label: UI2[lang].chronicle }] : [])];
  useEffect(() => { const on = readUi2(); setUi2(on); if (on) ensureUi2Fonts(); }, []);
  useEffect(() => { if (tab) setArea(null); }, [tab]); // one window at a time: a drawer replaces the Dorf panel
  const [imprint, setImprint] = useState(false);
  const [thanks, setThanks] = useState(false);
  // feast-day parchment: once per feast and game year (receipt in this browser), derived from the realm clock
  // One-time notice about the Wirtschaftsumbau (economy-notice.ts): shown once per account, receipt only after it was closed.
  const [econNotice, setEconNotice] = useState<"auto" | "again" | null>(null);
  const noticeOpen = useRef(false); noticeOpen.current = econNotice !== null;
  // which notice is shown: the Dec-1 prices ("d15"), the public start of the new economy ("p6") newcomers and food ("zuzug") or the Geldpaket ("geld")
  const [econKind, setEconKind] = useState<"d15" | "p6" | "zuzug" | "geld">("d15");
  // FT4 E1: bookings on the map of the own village decide whether its rule is shown
  const zuzugZahl = useRef(0); zuzugZahl.current = zulassungen.length;
  // M1: both receipt checks (this notice and the feast parchment below) ask only while the tab is visible — at once
  // for a new village or account, then every NOTICE_EVERY_MS. An answer for another village or account is dropped.
  const noticeFor = useRef({ mine, userId });
  noticeFor.current = { mine, userId };
  const checkEconNotice = async () => {
    const { mine, userId } = noticeFor.current;
    if (!mine || !userId) return;
    const still = () => noticeFor.current.mine === mine && noticeFor.current.userId === userId;
    if (!ECONOMY_NOTICE_ENABLED) return;   // held back until released (economy-notice.ts)
    const my = seeds.find((x) => x.id === mine); if (!my) return;
    // one at a time, the older one first: the next check brings the other
    const kind = economyNoticeKind(my.realm, my.created_at, clock());
    for (const [was, key] of [...(kind ? [[kind, kind === "p6" ? ECONOMY_NOTICE_P6_KEY : ECONOMY_NOTICE_KEY] as const] : []), ...(zuzugNoticeDue(my.realm, my.created_at, zuzugZahl.current) ? [["zuzug", ZUZUG_NOTICE_KEY] as const] : []), ...(geldpaketNoticeDue(my.realm, my.created_at, clock()) ? [["geld", GELDPAKET_NOTICE_KEY] as const] : [])]) {
      const k = `samenland:notice:${userId}:${key}`;
      try { if (localStorage.getItem(k)) continue; } catch { /* private mode */ }
      const { data, error } = await supabase.from("feast_reads").select("feast").eq("user_id", userId).eq("feast", key).maybeSingle();
      if (!still() || error) return;   // unknown receipt state: rather ask again later than show twice
      if (data) { try { localStorage.setItem(k, "1"); } catch { /* private mode */ } continue; }
      if (noticeOpen.current) return;   // never swap the text of an open notice
      setEconKind(was);
      setEconNotice((v) => v ?? "auto");
      return;
    }
  };
  useVisiblePoll({ enabled: !!mine && !!userId, key: [mine, userId], every: NOTICE_EVERY_MS, onDue: () => { void checkEconNotice(); } });
  const closeEconNotice = () => {
    if (econNotice === "auto" && userId) {
      // the newer notice names the older rules too (they stand in the guide): closing it settles both receipts
      for (const key of econKind === "zuzug" ? [ZUZUG_NOTICE_KEY] : econKind === "geld" ? [GELDPAKET_NOTICE_KEY] : econKind === "p6" ? [ECONOMY_NOTICE_P6_KEY, ECONOMY_NOTICE_KEY] : [ECONOMY_NOTICE_KEY]) {
        try { localStorage.setItem(`samenland:notice:${userId}:${key}`, "1"); } catch { /* private mode */ }
        void supabase.from("feast_reads").upsert({ user_id: userId, feast: key }, { onConflict: "user_id,feast", ignoreDuplicates: true }).then(({ error }) => { if (error) console.warn("Notice receipt could not sync", error.code); });
      }
    }
    setEconNotice(null);
  };
  const [feast, setFeast] = useState<FeastCode | null>(null);
  // receipt per account (feast_reads) merged with this browser's key, so other devices don't replay the parchment
  const checkFeast = async () => {
    const { mine, userId } = noticeFor.current;
    if (!mine || !userId) return;
    const f = feastOn(clock()); if (!f) return;
    const fk = feastKey(f, clock()), k = `samenland:feast:${userId}:${fk}`;
    try { if (localStorage.getItem(k)) return; } catch { /* private mode */ }
    const { data } = await supabase.from("feast_reads").select("feast").eq("user_id", userId).eq("feast", fk).maybeSingle();
    if (noticeFor.current.mine !== mine || noticeFor.current.userId !== userId) return;
    if (data) { try { localStorage.setItem(k, "1"); } catch { /* private mode */ } return; }
    setFeast(f);
  };
  useVisiblePoll({ enabled: !!mine && !!userId, key: [mine, userId], every: NOTICE_EVERY_MS, onDue: () => { void checkFeast(); } });
  const closeFeast = () => {
    if (feast && userId) {
      const fk = feastKey(feast, clock());
      try { localStorage.setItem(`samenland:feast:${userId}:${fk}`, "1"); } catch { /* private mode */ }
      void supabase.from("feast_reads").upsert({ user_id: userId, feast: fk }, { onConflict: "user_id,feast", ignoreDuplicates: true }).then(({ error }) => { if (error) console.warn("Feast read receipt could not sync", error.code); });
    }
    setFeast(null);
  };
  const [renameName, setRenameName] = useState("");
  const [renameErr, setRenameErr] = useState("");
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameBusy, setRenameBusy] = useState(false);
  const [renameSkip, setRenameSkip] = useState<string | null>(null);
  useEffect(() => { try { setRenameSkip(localStorage.getItem("samenland:rename-skip")); } catch { setRenameSkip(""); } }, []);
  const mySeed = seeds.find((s) => s.id === mine);
  const dupOf = mySeed && renameSkip !== null && renameSkip !== mySeed.id + ":" + mySeed.name
    ? seeds.find((o) => o.id !== mySeed.id && o.name.trim().toLowerCase() === mySeed.name.trim().toLowerCase() && o.created_at < mySeed.created_at) : undefined;
  const renameDays = renameDaysLeft(renameReadyAt(mySeed?.renamed_at), Date.now());
  const closeRename = () => { setRenameOpen(false); setRenameErr(""); };
  const openRename = () => { if (!mySeed) return; setRenameName(mySeed.name); setRenameErr(""); setRenameOpen(true); setSettings(false); };
  const skipRename = () => { if (!mySeed) return; const k = mySeed.id + ":" + mySeed.name; try { localStorage.setItem("samenland:rename-skip", k); } catch { /* ignore */ } setRenameSkip(k); };
  const saveRename = async () => {
    if (!mySeed || renameBusy) return;
    const n = renameName.trim();
    if (n.length < 2 || n.length > 32) { setRenameErr(RENAME[lang].bad); return; }
    if (n === mySeed.name) { if (dupOf) skipRename(); else closeRename(); return; }
    if (renameDays > 0) { setRenameErr(RENAME[lang].cooldown(renameDays)); return; }
    if (seeds.some((o) => o.id !== mySeed.id && o.name.trim().toLowerCase() === n.toLowerCase())) { setRenameErr(RENAME[lang].taken); return; }
    setRenameBusy(true);
    const { error } = await supabase.rpc("rename_seed", { p_seed: mySeed.id, p_name: n });
    setRenameBusy(false);
    if (error) { setRenameErr(/taken/.test(error.message) ? RENAME[lang].taken : /cooldown/.test(error.message) ? RENAME[lang].cooldown(Math.max(1, renameDays)) : error.message); return; }
    const renamed_at = new Date().toISOString();
    setSeeds((ss) => ss.map((x) => (x.id === mySeed.id ? { ...x, name: n, renamed_at } : x)));
    closeRename();
    toast.success(RENAME[lang].saved(n));
  };
  const [bugOpen, setBugOpen] = useState(false);
  const [deskOpen, setDeskOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [labOpen, setLabOpen] = useState(false);
  // supporter decorations: only granted rows are stored, placement is derived (src/game/supporter.ts)
  const [support, setSupport] = useState<Map<string, Set<string>>>(new Map());
  const [late, setLate] = useState(NOTHING_LATE); // which map's late money rows have arrived (SyncTrigger)
  const [mapGen, setMapGen] = useState(0); // bumps when a map's villages are loaded, so per-map reads follow realm switches
  const loadSupport = useCallback(async () => {
    const env = paymentsEnvOrNull(); if (!env) return;
    const data = await mapRows<{ seed_id: string; reward: string }>(mapIds.current, (c) => supabase.from("supporter_rewards").select("id, seed_id, reward").eq("environment", env).in("seed_id", c));
    const m = new Map<string, Set<string>>();
    for (const r of data) { const v = m.get(r.seed_id) ?? new Set<string>(); v.add(r.reward); m.set(r.seed_id, v); }
    setSupport(m); return m;
  }, []);
  // village dog names (owner-chosen, public); the dog itself is derived in src/game/dog.ts
  const [dogNames, setDogNames] = useState<Map<string, string>>(new Map());
  useEffect(() => { void mapRows<{ seed_id: string; name: string }>(mapIds.current, (c) => supabase.from("village_dogs").select("seed_id, name").in("seed_id", c), "seed_id").then((data) => setDogNames(new Map(data.map((r) => [r.seed_id, r.name])))); }, [mapGen]);
  // preview only: Roggenfeld gets the dog for testing, so the reward can be seen without a payment
  useEffect(() => {
    const host = typeof location !== "undefined" ? location.hostname : "";
    const preview = host.includes("id-preview") || host === "localhost" || host.includes("lovableproject");
    const m = new Map([...support].map(([k, v]) => [k, new Set(v)]));
    if (preview) for (const sd of seeds) if (sd.name === "Roggenfeld") { const v = m.get(sd.id) ?? new Set<string>(); v.add("dog"); m.set(sd.id, v); }
    setSupportOwned(m);
  }, [support, seeds]);
  useEffect(() => {
    void loadSupport();
    if (!mapGen) return;
    const back = typeof location !== "undefined" && new URLSearchParams(location.search).get("support") === "thanks";
    if (!back) return;
    history.replaceState(null, "", location.pathname);
    toast.success(SUPPORT[lang].thanks);
    // the payment confirmation arrives a few seconds later; refresh until it shows
    let n = 0; const id = setInterval(() => { if (++n > 12) clearInterval(id); void loadSupport(); }, 4000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadSupport, mapGen]);
  // relocations (Umsetzen) of the loaded map; reloaded with every map load, live inserts arrive via realtime
  useEffect(() => {
    const ids = mapIds.current; if (!ids.length) { setMoves([]); return; }
    let dead = false;
    void mapRows(ids, (c) => supabase.from("building_moves").select("id, seed_id, item, x, y, cost, created_at").in("seed_id", c)).then((rows) => { if (!dead) { setMoves(rows as MoveRow[]); setLate((l) => ({ ...l, m: realmRef.current })); } });
    return () => { dead = true; };
  }, [mapGen]);
  // Gemeindebau tiles of the loaded map; before migration 0180 the table is missing and the map simply has none
  useEffect(() => {
    const ids = mapIds.current; if (!ids.length) { setCivicSites([]); return; }
    let dead = false;
    void (async () => {
      const out: CivicSiteRow[] = [];
      for (let i = 0; i < ids.length; i += 150) {
        const { data, error } = await (supabase as unknown as { from: (t: string) => { select: (c: string) => { in: (c: string, v: string[]) => Promise<{ data: CivicSiteRow[] | null; error: unknown }> } } }).from("civic_sites").select("seed_id, chain, x, y, created_at, stage, build_from, build_until").in("seed_id", ids.slice(i, i + 150));
        if (error || !data) return;
        out.push(...data);
      }
      if (!dead) setCivicSites(out);
    })();
    return () => { dead = true; };
  }, [mapGen]);
  // Rittersitze of the loaded map; before migration 0232 the table is missing and the map simply has none
  useEffect(() => {
    const ids = mapIds.current; if (!ids.length) { setSitzRows([]); return; }
    let dead = false;
    const on = new Set(ids);
    setSitzRows((old) => (old.every((r) => on.has(r.seed_id)) ? old : [])); // never another map's castles
    void (async () => {
      type Q = { from: (t: string) => { select: (c: string) => { eq: (c: string, v: string) => { order: (c: string) => { range: (a: number, b: number) => Promise<{ data: SitzRow[] | null; error: unknown }> } } } } };
      const out: SitzRow[] = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await (supabase as unknown as Q).from("ritter_sitze").select("seed_id, x, y, created_at").eq("realm", realmRef.current).order("seed_id").range(from, from + 999);
        if (error || !data) return;
        out.push(...data);
        if (data.length < 1000) break;
      }
      if (!dead) setSitzRows((old) => keepSame(old, out.filter((r) => on.has(r.seed_id)))); // same rows keep their array: the baked ground stays
    })();
    return () => { dead = true; };
  }, [mapGen]);
  const [quitOpen, setQuitOpen] = useState(false);
  const [quitName, setQuitName] = useState("");
  const [quitting, setQuitting] = useState(false);
  const [delOpen, setDelOpen] = useState(false);
  const [delWord, setDelWord] = useState("");
  const delFn = useServerFn(deleteAccount);
  const [isAdmin, setIsAdmin] = useState(false);
  const [realm, setRealmState] = useState<Realm>("europe");
  const realmRef = useRef<Realm>("europe");
  // seed ids of the loaded map: every per-village table is read only for these (never world-wide, never cut at 1000 rows)
  const mapIds = useRef<string[]>([]);
  // FT4 E1: a coupled map shows the booked admissions only; other viewers' and background bookings arrive with this re-read
  useEffect(() => {
    if (!istGekoppelt(realm)) return;
    let dead = false;
    const id = setInterval(() => { if (!document.hidden) ladeZuzug(realm).then((z) => { if (!dead && realmRef.current === realm) setZulassungen(z); }, () => { /* the last booked state stays */ }); }, 5 * 60_000);
    return () => { dead = true; clearInterval(id); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [realm, mapGen]);
  // holds realtime events while a map loads (see game/realtime.ts)
  const rtGate = useRef(new LoadGate());
  // tab woke up or realtime joined again: re-read every population input of the loaded map through rtGate (stale after a
  // map switch, events held + replayed). Resolves true when the fresh rows were applied. WHEN it runs is decided by
  // MapRefresher (lib/map-refresh.ts), never by a browser event directly.
  const refreshPop = useRef((): Promise<boolean> => {
    const r = realmRef.current;
    // seeds first: abandon_village deletes the seed row itself, so the map's ids come from a fresh read
    return refreshMap(rtGate.current, async () => {
      const ss = (await allRows<Seed>(() => supabase.from("seeds").select("*").eq("realm", r), "chrono")).data;
      const ids = ss.map((x) => x.id);
      return [ss, ids, await Promise.all([
      mapRows(ids, (c) => supabase.from("encounters").select("*").in("seed_id", c)) as Promise<EncRow[]>,
      mapRows(ids, (c) => supabase.from("charters").select("id, seed_id, path, created_at").in("seed_id", c)),
      mapRows(ids, (c) => supabase.from("first_roads").select("id, seed_id, target_id, created_at").in("seed_id", c)),
      mapRows(ids, (c) => supabase.from("twin_votes").select("id, seed_id, partner_id, pact, created_at").in("seed_id", c)),
      mapRows(ids, (c) => supabase.from("twin_works").select("id, seed_id, partner_id, work, cost, created_at").in("seed_id", c)),
      mapRows(ids, (c) => supabase.from("purchases").select("id, seed_id, item, cost, created_at, x, y").in("seed_id", c)),
      mapRows(ids, (c) => supabase.from("blessings").select("id, seed_id, created_at").in("seed_id", c)),
      ladeZuzug(r).catch(() => null),   // the map must not depend on it: the last booked state stays
      ladeZwillingsplaetze(r),
    ])] as const;
    }, ([ss, ids, [enc, ch, fr, vo, wo, pu, bl, zu, zp]]) => {
      if (realmRef.current !== r) return;
      mapIds.current = ids;
      setSeeds(snapRows(ss, (x) => x.realm === r));
      setHome((h) => (h && h.realm === r && !ids.includes(h.id) ? null : h));
      const keep = (...xs: (string | null | undefined)[]) => onIds(mapIds.current, ...xs);
      setEncounters(snapRows(enc, (x) => keep(x.seed_id))); setCharters(snapRows(ch, (x) => keep(x.seed_id)));
      setFirstRoads(snapRows(fr, (x) => keep(x.seed_id, x.target_id)));
      setVotes(snapRows(vo, (x) => keep(x.seed_id, x.partner_id))); setWorks(snapRows(wo, (x) => keep(x.seed_id, x.partner_id)));
      setPurchases(snapRows(pu as Purchase[], (x) => keep(x.seed_id))); setBlessings(snapRows(bl as typeof blessings, (x) => keep(x.seed_id))); if (zu) setZulassungen(zu); setTwinSiteRows((old) => keepSame(old, zp));
    });
  });
  // swaps the map in place (admin realm switch) — no page reload, no splash
  const loadRealmRef = useRef<((r: Realm) => Promise<void>) | null>(null);
  // one init shares each per-user read (P.3b.1): the start sequence and the userId effects reuse the same promise
  const userReads = useRef(new Map<string, Promise<unknown>>());
  const shared = <T,>(key: string, run: () => PromiseLike<T>): Promise<T> => {
    const m = userReads.current; let p = m.get(key) as Promise<T> | undefined;
    if (!p) { p = Promise.resolve(run()); m.set(key, p); p.catch(() => m.delete(key)); setTimeout(() => m.delete(key), 10000); }
    return p;
  };
  const rolesOf = (uid: string) => shared(`roles:${uid}`, () => supabase.from("user_roles").select("role").eq("user_id", uid));
  const ownSeedOf = (uid: string) => shared(`own:${uid}`, () => supabase.from("seeds").select("*").eq("user_id", uid).limit(1));
  const [view, setView] = useState({ x: MAP / 2, y: MAP / 2, span: 40 });
  const [who, setWho] = useState<Person | null>(null);
  const [editMayor, setEditMayor] = useState(false);
  useEffect(() => setEditMayor(false), [who?.id]);
  const [place, setPlace] = useState<Inspect | null>(null);
  // an open person/house card owns the bottom edge: the tile strip must never cover its buttons
  openCard.current = !!(who || place);
  useEffect(() => { if (who || place) hideTileInfo(); }, [who, place]);
  /** Schaukasten: lens toggle and the opened farmhouse diorama (local only, nothing stored). */
  const [lens, setLens] = useState(false);
  const [stube, setStube] = useState<Inspect | null>(null);
  useModeCursor(canvasRef, lens, walk);
  const [, tick] = useState(0);

  const dpr = useRef(1);
  const [fs, setFs] = useState(false);
  const [sound, setSoundOn] = useState(false);
  const soundRef = useRef(false); soundRef.current = sound;
  // music remembers its own choice; sound off always silences it, sound on restores the last choice
  const [music, setMusicOn] = useState(true);
  const musicRef = useRef(true); musicRef.current = music;
  // Browsers only allow audio after a user gesture; the first one may be a key press, a touch or a click.
  // The listener stays armed until the audio context is really running, and reads the stored choices (refs may be stale).
  useEffect(() => {
    const on = localStorage.getItem("samenland.sound") !== "off";
    const m = localStorage.getItem("samenland.music") !== "off";
    setSoundOn(on); setMusicOn(m); musicRef.current = m;
    if (!on) return;
    const events = ["pointerdown", "keydown", "touchstart"] as const;
    const opts = { capture: true, passive: true } as const;
    const gesture = () => {
      if (localStorage.getItem("samenland.sound") === "off") return;
      setSound(true); unlock();
      setMusic(localStorage.getItem("samenland.music") !== "off");
      if (audioRunning()) events.forEach((e) => window.removeEventListener(e, gesture, opts));
    };
    events.forEach((e) => window.addEventListener(e, gesture, opts));
    return () => events.forEach((e) => window.removeEventListener(e, gesture, opts));
  }, []);
  useEffect(() => () => disposeAudio(), []);
  const toggleSound = () => {
    const on = !sound; setSoundOn(on); setSound(on);
    localStorage.setItem("samenland.sound", on ? "on" : "off");
    setMusic(on && musicRef.current);
  };
  useEffect(() => () => setMusic(false), []);
  const toggleMusic = () => {
    if (!sound) return;
    const m = !music; setMusicOn(m); musicRef.current = m;
    localStorage.setItem("samenland.music", m ? "on" : "off");
    setMusic(m);
  };
  useEffect(() => { prewarmOverview(); }, []);
  useEffect(() => {
    const on = () => setFs(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);
  // start over the settled heartland, never the empty ocean at tile (0,0)
  // a reload resumes the last view of this tab (sessionStorage), so the camera never idles over open sea while towns load
  const bakeInit = useRef(false); // P.5a: hold baking once, only for the provisional default view
  const cam = useRef<Camera>((() => {
    try { const v = JSON.parse(sessionStorage.getItem(VIEW_KEY) ?? "null") as Camera | null; if (v && isFinite(v.x) && isFinite(v.y) && isFinite(v.zoom)) return { x: v.x, y: v.y, zoom: v.zoom }; } catch { /* ignore */ }
    const [x, y] = iso(500, 500); if (!bakeInit.current) { bakeInit.current = true; setBakeHold(true); } return { x, y, zoom: 2.6 };
  })());
  useEffect(() => { const id = setInterval(() => { try { const c = cam.current; sessionStorage.setItem(VIEW_KEY, JSON.stringify({ x: c.x, y: c.y, zoom: c.zoom })); } catch { /* ignore */ } }, 2000); return () => clearInterval(id); }, []);
  const target = useRef({ zoom: cam.current.zoom, ax: 0, ay: 0 });
  // terrain QA only: window.__labCam(tileX, tileY, zoom?) jumps the camera, exists solely while realm "lab" is loaded
  useEffect(() => {
    const w = window as unknown as { __labCam?: (x: number, y: number, z?: number) => boolean };
    w.__labCam = (x, y, z) => {
      if (realmRef.current !== "lab") return false;
      const [px, py] = iso(x, y);
      const zoom = z ?? cam.current.zoom;
      cam.current = { x: px, y: py, zoom };
      target.current = { ...target.current, zoom };
      return true;
    };
    return () => { delete w.__labCam; };
  }, []);
  const sapCache = useRef<{ key: string; spots: [number, number][] }>({ key: "", spots: [] });
  const st = useRef({ seeds, plantings: new Map<string, Planting>(), hover, mode, mine, placing: null as string | null, moving: false, spots: [] as [number, number][], ghost: null as [number, number] | null, walk: false });
  st.current.walk = walk;
  st.current.seeds = seeds;
  st.current.placing = placing; st.current.moving = moving;
  st.current.ghost = ghost;
  st.current.mode = mode;
  st.current.mine = mine;
  st.current.plantings = new Map(plantings.map((p) => [`${p.x},${p.y}`, p]));

  const focus = (x: number, y: number) => {
    const [ix, iy] = iso(x, y);
    cam.current.x = ix;
    cam.current.y = iy;
  };
  /** Event look: glide close (detail zoom); for a moving-in family follow the walking newcomer. */
  /** Programmatic zoom in (never out), anchored at the screen centre: the loop zooms about target.ax/ay, and the
   *  anchor of the last wheel or pinch (or the initial 0,0 corner) would push the view sideways during a glide. */
  const zoomInTo = (zoom: number) => {
    const cv = canvasRef.current;
    target.current = { zoom: Math.max(target.current.zoom, zoom), ax: (cv?.width ?? 0) / 2, ay: (cv?.height ?? 0) / 2 };
  };
  /** Soft camera flight to a tile; zoom only ever moves closer (never pulls a close view back out). */
  /** The ride to the march, and the flight of the view that shows where it lies (mark-ride.ts). */
  const ride = useRef<Ride | null>(null), flight = useRef<Flight | null>(null);
  const [riding, setRiding] = useState(false);
  const lookAlong = (v: { x: number; y: number; zoom: number }) => {
    const [x, y] = iso(v.x, v.y), cv = canvasRef.current;
    cam.current.x = x; cam.current.y = y; target.current = { zoom: v.zoom, ax: (cv?.width ?? 0) / 2, ay: (cv?.height ?? 0) / 2 };
  };
  const glideTo = (x: number, y: number, zoom: number) => {
    const [gx, gy] = iso(x, y);
    camFree.current = true; fling.current = { vx: 0, vy: 0, t: performance.now() }; glide.current = { x: gx, y: gy };
    zoomInTo(zoom);
  };
  /** Zoom per kind of look: people/houses close, big monuments a bit wider, whole towns as overview. */
  const LOOK_PERSON = 5.5, LOOK_BUILDING = 4.4, LOOK_TOWN = 2.8;
  const lookAt = (x: number, y: number, code?: string) => {
    let tx = x, ty = y;
    if (code === "family" && my) {
      const nw = clock(), tw = townOf(my, seeds, nw);
      const p = tw.people.find((q) => q.home[0] === x && q.home[1] === y && q.arrive);
      if (p) { const z = poseOf(p, tw, seeds, nw); if (z.visible) { tx = z.x; ty = z.y; setWho(p); } }
    }
    glideTo(tx, ty, code === "stage" || code === "twin" || code === "road" || code == null ? LOOK_TOWN : code === "built" || code === "bought" ? LOOK_BUILDING : LOOK_PERSON);
  };
  /** Look at a villager: fly close and select; someone indoors shows their house instead. */
  const lookPerson = (p: Person) => {
    const nw = clock(), tw = townOf(p.seed, seeds, nw), q = tw.people.find((x) => x.id === p.id) ?? p, z = poseOf(q, tw, seeds, nw);
    glideTo(z.visible ? z.x : q.home[0], z.visible ? z.y : q.home[1], LOOK_PERSON);
    setWho(q);
    return z;
  };
  const placeBox = useRef<HTMLDivElement | null>(null);
  /** Placement on touch: centre the site in the free map strip above the placement panel, not behind it. */
  const placeFocus = (x: number, y: number) => {
    focus(x, y);
    // screen shift = viewport centre minus centre of the strip between top bar (~120 px) and panel top
    const vh = window.innerHeight, top = placeBox.current?.getBoundingClientRect().top ?? vh * 0.55;
    cam.current.y += Math.max(0, vh / 2 - (120 + top) / 2) / Math.max(0.1, cam.current.zoom);
  };
  /** Entering seed mode: if the view centre is unplantable (mountain, water), glide to the nearest free valley. */
  const startSeedMode = () => {
    if (home) { setMsg(t.alreadyHave); return; }
    setPlantAsk(null);
    setMode("seed");
    const [cx, cy] = toTile(cam.current.x, cam.current.y);
    if (canPlant(cx, cy, seeds) === null) return;
    for (let r = 2; r < 200; r += 2) for (let a = 0; a < 24; a++) {
      const x = Math.round(cx + Math.cos((a / 24) * 6.283) * r), y = Math.round(cy + Math.sin((a / 24) * 6.283) * r);
      if (canPlant(x, y, seeds) === null && canPlant(x + 3, y, seeds) === null && canPlant(x - 3, y, seeds) === null && canPlant(x, y + 3, seeds) === null && canPlant(x, y - 3, seeds) === null) {
        focus(x, y); zoomInTo(1.4); return;
      }
    }
  };
  /** Sapling mode: glide the camera softly to the own village so the glowing meadows are in view. */
  const startSapling = () => {
    setMode("sapling"); setMsg(t.sapling.hint);
    const me = seeds.find((x) => x.id === mine); if (!me) return;
    const [gx, gy] = iso(me.x, me.y);
    camFree.current = true; fling.current = { vx: 0, vy: 0, t: performance.now() }; glide.current = { x: gx, y: gy };
    zoomInTo(1.4);
  };
  const [ptr, setPtr] = useState<[number, number] | null>(null);
  const ptrRef = useRef<[number, number] | null>(null), tipRef = useRef<HTMLDivElement | null>(null);
  const [plantAsk, setPlantAsk] = useState<[number, number] | null>(null);
  const [planting, setPlanting] = useState(false);
  // Gründungswarnung (P5): the road menu's own check for the chosen spot, once per spot and seed list — never blocks founding
  const plantCheck = useMemo(() => (plantAsk ? foundingCheck(plantAsk[0], plantAsk[1], realm, seeds, userId) : null), [plantAsk, realm, seeds, userId]);
  const plantIsolated = plantCheck?.isolated ?? false;
  const plantReach = plantCheck?.reach ?? TRADE_DIST;
  // one seed per account on any map; admins get one per map
  useEffect(() => {
    if (!userId) { setHome(null); return; }
    let live = true;
    setHome(null);
    const q = isAdmin ? supabase.from("seeds").select("*").eq("user_id", userId).eq("realm", realm).limit(1) : ownSeedOf(userId);
    Promise.resolve(q).then(async ({ data }) => {
      if (!live) return;
      if (data?.[0]) {
        const h = data[0] as Seed;
        setHome(h);
        // signed in after the map loaded: swap to the home village's map in place
        if (!isAdmin && !localStorage.getItem("samenland-realm") && h.realm && REALMS.includes(h.realm) && h.realm !== realmRef.current) loadRealmRef.current?.(h.realm);
        return;
      }
      // signed in without a village: guide straight into founding instead of leaving them on the map
      setAuthOpen(false);
      // admins visiting the test map are not pushed into founding there
      if (realm !== "lab") setTab("plant");
      const { data: u } = await supabase.auth.getUser();
      // hand-picked accounts always settle on Europa I, even when Altenland is full
      if (live && !isAdmin && FORCE_EUROPE.has((u.user?.email ?? "").toLowerCase()) && realmRef.current !== "europe") loadRealmRef.current?.("europe");
      const meta = u.user?.user_metadata ?? {};
      const full = String(meta["full_name"] ?? meta["name"] ?? "").split(" ")[0]?.slice(0, 32) ?? "";
      if (live && full) setForm((f) => (f.owner ? f : { ...f, owner: full }));
    });
    return () => { live = false; };
  }, [userId, isAdmin, realm]);
  // letter texts are only readable once signed in: on phones the session often arrives after the map load
  useEffect(() => {
    setBodies({});
    setBodyMiss({});
  }, [userId]);
  useEffect(() => {
    if (!userId || !letters.length) return;
    let live = true;
    const epoch = rtGate.current.epochNow;
    // never throws: a failed read leaves the texts missing, and the guestbook / messenger card fetch theirs again
    void readBodies(
      letters.map((l) => l.id),
      (c) => supabase.from("letter_bodies").select("letter_id, body").in("letter_id", c),
    ).then(({ got }) => {
      if (live && rtGate.current.isCurrent(epoch)) setBodies((old) => ({ ...old, ...got }));
    });
    return () => {
      live = false;
    };
  }, [userId, letters]);
  /** Fetch the texts of the player's own letters on display (guestbook, messenger card) that are not here yet. */
  const ensureBodies = useCallback((ids: string[], retry = false) => {
    if (!userId) return;
    const want = toFetch(ids, bodiesRef.current, bodyMissRef.current, retry);
    if (!want.length) return;
    setBodyMiss((m) => ({ ...m, ...Object.fromEntries(want.map((id) => [id, "loading" as const])) }));
    void readBodies(want, (c) => supabase.from("letter_bodies").select("letter_id, body").in("letter_id", c)).then(({ got, failed }) => {
      setBodies((b) => ({ ...b, ...got }));
      setBodyMiss((m) => {
        const n = { ...m };
        for (const id of want) delete n[id];
        for (const id of failed) n[id] = "failed";
        return n;
      });
    });
  }, [userId]);
  const letterLine = (id: string) => {
    const v = bodyView(id, bodies, bodyMiss);
    return "text" in v ? `„${v.text}“` : v.state === "failed" ? t.post.unreadable : t.post.opening;
  };
  useEffect(() => {
    if (!userId) return;
    // the account's last explicit language choice wins over browser detection
    supabase.auth.getUser().then(({ data }) => {
      const l = data.user?.user_metadata?.["lang"];
      if (typeof l === "string" && (LANGS as string[]).includes(l)) { setLang(l as Lang); localStorage.setItem("samenland-lang", l); }
    });
  }, [userId]);
  // optional letter by email when a bought building is finished (sent by the scheduled build-mail route)
  const [mailOn, setMailOn] = useState(false);
  // optional letter when the village chest is nearly full (sent by the scheduled chest-mail route)
  const [chestMail, setChestMail] = useState(false);
  useEffect(() => {
    if (!userId) { setChestMail(false); return; }
    (supabase as unknown as import("@supabase/supabase-js").SupabaseClient).from("chest_mail").select("enabled").eq("user_id", userId).maybeSingle().then(({ data }) => setChestMail(!!data?.enabled));
  }, [userId]);
  const toggleChestMail = async (on: boolean) => {
    if (!userId) return;
    setChestMail(on);
    const { error } = await (supabase as unknown as import("@supabase/supabase-js").SupabaseClient).from("chest_mail").upsert({ user_id: userId, enabled: on, lang });
    if (error) setChestMail(!on);
  };
  useEffect(() => {
    if (!userId) { setMailOn(false); return; }
    // every visit restarts the 3-month inactivity countdown (see api/public/idle-sweep)
    (supabase as unknown as import("@supabase/supabase-js").SupabaseClient).from("build_mail").select("enabled").eq("user_id", userId).maybeSingle().then(({ data }) => setMailOn(!!data?.enabled));
  }, [userId]);
  // re-touch on language change too, so mails go out in the language the player last chose
  useEffect(() => {
    if (!userId) return;
    (supabase as unknown as import("@supabase/supabase-js").SupabaseClient).rpc("touch_activity", { _lang: lang }).then(() => {});
  }, [userId, lang]);
  // "last seen in town" hints for the towns tab and the profile: whole days only, fetched via village_last_seen;
  // when the function is not there (yet) the hint is simply left out
  const [seenDays, setSeenDays] = useState<Record<string, number>>({});
  const seenKey = useRef("");
  useEffect(() => {
    if (!userId || (tab !== "towns" && !profile) || !seeds.length) return;
    const key = `${realm}|${seeds.length}|${Math.floor(Date.now() / 600000)}`;
    if (seenKey.current === key) return;
    seenKey.current = key;
    (supabase as unknown as import("@supabase/supabase-js").SupabaseClient).rpc("village_last_seen", { _seeds: seeds.slice(0, 300).map((x) => x.id) }).then(({ data, error }) => {
      if (error || !Array.isArray(data)) return;
      const m: Record<string, number> = {};
      for (const r of data as { seed_id: string; days_ago: number }[]) if (typeof r.days_ago === "number") m[r.seed_id] = r.days_ago;
      setSeenDays(m);
    });
  }, [userId, tab, profile, seeds, realm]);
  const toggleMail = async (on: boolean) => {
    if (!userId) return;
    setMailOn(on);
    const { error } = await (supabase as unknown as import("@supabase/supabase-js").SupabaseClient).from("build_mail").upsert({ user_id: userId, enabled: on, lang });
    if (error) setMailOn(!on);
  };
  // admin rights follow the login, even when the session arrives after the first map load
  useEffect(() => {
    if (!userId) { setIsAdmin(false); return; }
    let live = true;
    rolesOf(userId).then(({ data }) => {
      if (!live) return;
      const adm = !!data?.some((x) => x.role === "admin");
      setIsAdmin(adm);
      const o = localStorage.getItem("samenland-realm") as Realm | null;
      // the map was loaded before the login arrived: swap to the admin's map in place
      if (adm && o && (REALMS.includes(o) || o === "lab") && o !== realmRef.current) loadRealmRef.current?.(o);
    });
    return () => { live = false; };
  }, [userId]);

  useEffect(() => {
    const saved = localStorage.getItem("samenland-lang");
    setLang(
      saved && (LANGS as string[]).includes(saved) ? (saved as Lang) : (LANGS.find((l) => navigator.language.toLowerCase().startsWith(l)) ?? "en"),
    );
    const vi = setInterval(() => {
      const cv = canvasRef.current, c = cam.current; if (!cv) return;
      const [x, y] = toTile(c.x, c.y);
      setView({ x, y, span: (cv.clientWidth / c.zoom) / 32 + (cv.clientHeight / c.zoom) / 16 });
    }, 500);
    // one canonical origin, so the stored login is always found
    if (location.hostname === "www.samenland.app") {
      location.replace("https://samenland.app" + location.pathname + location.search + location.hash);
    }
    // friend invite: remember the inviting village until the newcomer plants
    try { const ref = new URLSearchParams(location.search).get("ref"); if (ref && /^[0-9a-f]{24}$/i.test(ref)) localStorage.setItem("samenland-ref", ref); } catch { /* ignore */ }
    // local session first: a slow/offline network (iPhone waking up) must never look like a logout
    supabase.auth.getSession().then(({ data }) => { if (data.session) setUserId(data.session.user.id); });
    // only an explicit sign-out clears the user: in the editor preview the session arrives
    // late over the editor handshake, and an empty INITIAL_SESSION must not look like a logout
    const { data: sub } = supabase.auth.onAuthStateChange((ev, session) => {
      if (ev === "SIGNED_OUT") { setUserId(null); return; }
      if (ev === "PASSWORD_RECOVERY") { setAuthOpen(false); setAcct("recovery"); }
      if (session?.user.id) setUserId(session.user.id);
    });
    // M3: one place decides when the loaded map is read again (lib/map-refresh.ts) — after more than 30 s in the
    // background, after a restore from the back-forward cache, on a plain window focus at most every ten minutes, when
    // the computer slept with the tab in front, and whenever realtime joined again. One load at a time; a reconnect
    // reported during a load is followed by exactly one more.
    const refresher = new MapRefresher({
      load: () => refreshPop.current(),
      ready: () => mapIds.current.length > 0,
      busy: () => rtGate.current.busy,
      visible: () => document.visibilityState === "visible",
    }).start();
    // Safari pauses timers in background tabs: refresh the token as soon as the page is visible again.
    // Token refresh, time sync and session check run on every wake-up event as before, whatever the thresholds say.
    const unwire = wireWake({
      wake: () => {
        supabase.auth.startAutoRefresh();
        void wakeSync(() => getServerTime());
        supabase.auth.getSession().then(({ data }) => { if (data.session) setUserId(data.session.user.id); });
      },
      rest: () => supabase.auth.stopAutoRefresh(),
      refresher,
    });
    (async () => {
      let r = detectRealm();
      let uid: string | null = null;
      let adminPick = false, hasHome = false;
      let sessMail: string | null = null;
      try {
        // guests must never wait on auth: local session only, with a short cap
        const sess = await Promise.race([
          supabase.auth.getSession().then((x) => x.data.session),
          new Promise<null>((res) => setTimeout(() => res(null), 1500)),
        ]);
        uid = sess?.user.id ?? null;
        sessMail = sess?.user.email ?? null;
        if (uid) {
          perfMark("auth");
          // roles and own seed depend only on uid: read both at once, shared with the userId effects
          const [{ data: roles }, { data: mine }] = await Promise.all([rolesOf(uid), ownSeedOf(uid)]);
          perfMark("own-seed");
          const adm = !!roles?.some((x) => x.role === "admin");
          setIsAdmin(adm);
          const o = localStorage.getItem("samenland-realm") as Realm | null;
          if (adm && o && (REALMS.includes(o) || o === "lab")) { r = o; adminPick = true; }
          // the test map always opens in normal time: a stored jump (up to four Hansestädte) froze the tab on entry
          if (r === "lab") { setLabJump(0); localStorage.setItem("samenland-lab-jump", "0"); }
          // an invite only steers newcomers: players with a village keep their own map
          if (mine?.length) {
            hasHome = true;
            localStorage.removeItem("samenland-ref");
            // players always land on their own village's map, whatever the browser time zone
            const hr = mine[0]!.realm as Realm;
            if (!adm && REALMS.includes(hr)) r = hr;
          }
        }
      } catch { /* play as guest */ }
      let refSeed: { id: string } | null = null; // invites never pick the map, so the friend may live elsewhere
      { const refId = localStorage.getItem("samenland-ref"); if (refId && !hasHome) refSeed = { id: refId }; }
      // an invite never picks the map (the bonus works across maps); a full map sends every newcomer on to the next map of its time zone
      if (!adminPick && !hasHome && FORCE_EUROPE.has((sessMail ?? "").toLowerCase())) r = "europe";
      else if (!adminPick && !hasHome) {
        // each map holds REALM_FULL villages, then newcomers move on along the time zone's chain (DB realm_full_guard mirrors it)
        const counts = new Map<string, number>();
        // deliberately across all maps; read completely so a full map is never miscounted
        const rows = await allRows<{ id: string; realm: string }>(() => supabase.from("seeds").select("id, realm").in("realm", REALMS));
        for (const x of rows.data) counts.set(x.realm, (counts.get(x.realm) ?? 0) + 1);
        r = openRealm(r, (q) => counts.get(q) ?? 0);
      }
      const loadRealm = async (r: Realm) => {
      // a map load counts as a load for the refresher: it covers every occasion up to its start
      const loadStart = refresher.begin(); let loaded = false;
      // a newer map load supersedes this one: after that, this load must not touch any state
      const epoch = rtGate.current.begin();
      const live = () => rtGate.current.isCurrent(epoch);
      // the player's own rows (claims, visits, wonder finds, decrees) belong to this map load, not to its epoch: a refresh
      // (tab woke up) moves the epoch but loads no such rows, so it must not make them stale — only another map load does.
      // Until they are read, the finds count as unknown: no counter, no glimmer, no claim (never "0 found").
      const packId = ++ownLoad.current, packLive = () => ownLoad.current === packId;
      wonderReady.current = false; setWonderReady(false); setWondersLoaded(false);
      perfMark("loadRealm");
      try {
      if (!uid) uid = (await supabase.auth.getSession()).data.session?.user.id ?? null;
      if (!live()) return;
      setRealm(r);
      // a chronicle belongs to one village: never leave it open over another map
      if (realmRef.current !== r) { setChronOpen(false); setChron(null); setChronBanner(false); chronDone.current = null; }
      realmRef.current = r;
      setRealmState(r);
      if (r === "lab") { setLabJump(0); localStorage.setItem("samenland-lab-jump", "0"); }
      // charters and roads load together with the seeds, so no settled decision pops up again
      perfMark("seeds-start");
      const a = await allRows(() => supabase.from("seeds").select("*").eq("realm", r), "chrono");
      perfMark("seeds-end");
      if (!live()) return;
      // the chest needs only the village's id: ask now, not after the whole map is read and drawn
      { const me = uid ? a.data.find((x) => x.user_id === uid) : undefined; if (me) earlyRef.current(me.id); }
      const ids = a.data.map((x) => x.id);
      mapIds.current = ids;
      setMapGen((n) => n + 1);
      const [[b, bl, sg, pu, chq, frq], encRows, voteRows, workRows, zuRows, zpRows] = await Promise.all([Promise.all([
        mapRows(ids, (c) => supabase.from("plantings").select("*").in("seed_id", c)),
        mapRows(ids, (c) => supabase.from("blessings").select("id, seed_id, created_at").in("seed_id", c)),
        mapRows(ids, (c) => supabase.from("signposts").select("id, seed_id, target_id, user_id, message").in("seed_id", c)),
        mapRows(ids, (c) => supabase.from("purchases").select("id, seed_id, item, cost, created_at, x, y").in("seed_id", c)),
        mapRows(ids, (c) => supabase.from("charters").select("id, seed_id, path, created_at").in("seed_id", c)),
        mapRows(ids, (c) => supabase.from("first_roads").select("id, seed_id, target_id, created_at").in("seed_id", c)),
      ]).then((xs) => xs.map((data) => ({ data }))) as unknown as Promise<[{ data: Planting[] }, { data: { id: string; seed_id: string; created_at: string }[] }, { data: { id: string; seed_id: string; target_id: string; user_id: string; message: string }[] }, { data: { id: string; seed_id: string; item: string; cost: number; created_at: string; x: number | null; y: number | null }[] }, { data: { id: string; seed_id: string; path: string; created_at: string }[] }, { data: { id: string; seed_id: string; target_id: string; created_at: string }[] }]>,
        // everything population depends on loads before the first full town is published (no 124-then-189)
        mapRows(ids, (c) => supabase.from("encounters").select("*").in("seed_id", c)) as Promise<EncRow[]>,
        mapRows(ids, (c) => supabase.from("twin_votes").select("id, seed_id, partner_id, pact, created_at").in("seed_id", c)),
        mapRows(ids, (c) => supabase.from("twin_works").select("id, seed_id, partner_id, work, cost, created_at").in("seed_id", c)),
        // read again once; still failing, the map opens without the admissions and the five-minute read brings them
        ladeZuzug(r).catch(() => new Promise((f) => setTimeout(f, 1000)).then(() => ladeZuzug(r))).catch(() => []),
        ladeZwillingsplaetze(r),
      ]);
      if (!live()) return;
      setZulassungen(zuRows); setTwinSiteRows((old) => keepSame(old, zpRows));
      const keep = (...xs: (string | null | undefined)[]) => onIds(mapIds.current, ...xs);
      // full snapshots; inserts racing the queries are held by rtGate and replayed after end()
      setCharters(snapRows(chq.data ?? [], (x) => keep(x.seed_id)));
      setFirstRoads(snapRows(frq.data ?? [], (x) => keep(x.seed_id, x.target_id)));
      setEncounters(snapRows(encRows, (x) => keep(x.seed_id)));
      setVotes(snapRows(voteRows, (x) => keep(x.seed_id, x.partner_id))); setWorks(snapRows(workRows, (x) => keep(x.seed_id, x.partner_id)));
      Promise.all([
        mapRows(ids, (c) => supabase.from("gifts").select("id, from_seed, to_seed, kind, amount, note, created_at").in("to_seed", c)),
        mapRows(ids, (c) => supabase.from("gifts").select("id, from_seed, to_seed, kind, amount, note, created_at").in("from_seed", c)),
      ]).then(([x, y]) => { const m = new Map([...x, ...y].map((g) => [g.id, g])); if (live()) { setGifts((o) => mergeRows([...m.values()] as Gift[], o, (g) => keep(g.from_seed, g.to_seed))); setLate((l) => ({ ...l, g: r })); } });
      // letters touching this map (last 60 days) and only their bodies (RLS: sender/recipient)
      setLetters([]); setBodies({});
      { const since = new Date(Date.now() - 60 * 864e5).toISOString();
        allEither<LetterRow>(ids, ["from_seed", "to_seed"], (col, c) => supabase.from("letters").select("id, from_seed, to_seed, created_at").gte("created_at", since).in(col, c)).then(async (ls) => {
          if (!live()) return;
          setLetters((o) => mergeRows(ls, o, (l) => keep(l.from_seed, l.to_seed)));
          const bs = uid ? (await readBodies(ls.map((l) => l.id), (c) => supabase.from("letter_bodies").select("letter_id, body").in("letter_id", c))).got : {};
          if (live()) setBodies((old) => ({ ...old, ...bs }));
        }); }
      const ss = (a.data ?? []) as Seed[];
      const meId = uid ? ss.find((s) => s.user_id === uid)?.id ?? null : null;
      // a failed read is repeated after a pause (lib/retry-load.ts) — it used to be dropped without a word, and the game
      // then showed no finds, no decree and every wonder glimmering again until the page was reloaded
      void loadWithRetry({ isCurrent: packLive, onFail: (n, e) => console.warn(`own rows: read ${n} failed, retrying`, e), read: () => Promise.all([
        // private rows: only the own village (P.2b) — never realm-wide, guests query nothing
        (meId ? allPages(() => supabase.from("quest_claims").select("id, seed_id, quest, reward, created_at").eq("seed_id", meId)) : Promise.resolve([])).then((data) => ({ data: data as { id: string; seed_id: string; quest: string; reward: number; created_at: string }[] })),
        (meId ? allPages(() => supabase.from("market_sales").select("id, seed_id, day, reward, created_at").eq("seed_id", meId)) : Promise.resolve([])).then((data) => ({ data: data as { id: string; seed_id: string; day: string; reward: number; created_at: string }[] })),
        // both sides of an invite in one OR query (partners may live on another map)
        (meId ? allPages(() => supabase.from("referrals").select("id, referrer_seed, referee_seed, reward, created_at").or(`referrer_seed.eq.${meId},referee_seed.eq.${meId}`)) : Promise.resolve([])).then((data) => ({ data: data as { id: string; referrer_seed: string; referee_seed: string; reward: number; created_at: string }[] })),
        // only visits made by the own village count (visitClaims / repeatVisits / decree)
        (meId ? allPages(() => supabase.from("village_visits").select("id, visitor_seed, visited_seed, reward, created_at, last_at").eq("visitor_seed", meId)) : Promise.resolve([])).then((data) => ({ data: data as { id: string; visitor_seed: string; visited_seed: string; reward: number; created_at: string; last_at: string | null }[] })),
        allRows<unknown>(() => supabase.from("wonder_finds").select("id, seed_id, site, realm, first, reward, created_at").eq("realm", r)),
        mapRows<unknown>(ids, (c) => supabase.from("princely_tasks").select("id, seed_id, step, task, reward, accepted_at, done_at").in("seed_id", c)).then((data) => ({ data })),
      ]), apply: ([q, m, rf, vv, wf, pt]) => {
        princelyRows.current = (pt.data ?? []) as PrincelyRow[]; setHeraldRows(princelyRows.current); bumpPrince((n) => n + 1);
        loadErrands(epoch, uid);
        mapRows<{ seed_id: string; created_at: string }>(ids, (c) => supabase.from("knighthoods").select("seed_id, created_at").in("seed_id", c), "seed_id").then((data) => { if (packLive()) { knights.current = new Set(data.map((k) => k.seed_id)); knightAt.current = new Map(data.map((k) => [k.seed_id, Date.parse(k.created_at)])); setKnights(knights.current); if (meId) setChron((c) => (c ? withKnight(c, knightAt.current.get(meId)) : c)); } }).catch(() => { /* knights stay as shown */ });
        // only this player's own visits mark a town as seen — other players' visits must not block the welcome gift
        // (repeat visits are still reported once per session: they count for the prince's "visit" decree, never a second gift)
        // repeat visits persist as last_at — keep them after reload so the "visit" decree stays met (mirrors princely_task_met)
        { const me = ss.find((s) => uid && s.user_id === uid); repeatVisits.current = [...new Set([...repeatVisits.current, ...(vv.data ?? []).filter((x) => me && x.visitor_seed === me.id && x.last_at).map((x) => x.last_at as string)])]; }
        wonderRows.current = (wf.data ?? []) as unknown as WonderFind[];
        syncWonders(meId);
        wonderReady.current = true; setWonderReady(true); setWondersLoaded(true);
        setClaims([...(q.data ?? []), ...visitClaims(vv.data ?? []), ...wonderClaims(wonderRows.current), ...(m.data ?? []).map((x) => ({ id: x.id, seed_id: x.seed_id, quest: `market:${x.day}`, reward: x.reward, created_at: x.created_at }) as QuestClaim), ...referralClaims(rf.data ?? []), ...princelyClaims(princelyRows.current)]);
        setClaimsReady(true); setLate((l) => ({ ...l, c: r }));
        // tell the inviter once when a friend has answered the call
        const mine = ss.find((s) => uid && s.user_id === uid);
        const got = (rf.data ?? []).filter((x) => mine && x.referrer_seed === mine.id);
        const seen = Number(localStorage.getItem("samenland-ref-seen") ?? 0);
        if (got.length > seen) {
          const last = ss.find((s) => s.id === got[got.length - 1]!.referee_seed);
          setMsg(tRef.current.invite.got(last?.name ?? "?"));
          localStorage.setItem("samenland-ref-seen", String(got.length));
        }
      } });
      setBlessings(snapRows(bl.data ?? [], (x) => keep(x.seed_id)));
      setPurchases(snapRows(pu.data ?? [], (x) => keep(x.seed_id)));
      setSigns(snapRows((sg.data ?? []) as Signpost[], (x) => keep(x.seed_id)));
      setSeeds(snapRows(ss, (x) => x.realm === r));
      perfMark("primary");
      setPlantings(snapRows((b.data ?? []) as Planting[], (x) => keep(x.seed_id)));
      // visitors without a village first see the oldest (most grown) town of this map
      const oldest = [...ss].sort((p, q) => Date.parse(p.created_at) - Date.parse(q.created_at))[0];
      const own = ss.find((s) => uid && s.user_id === uid);
      const friend = refSeed ? ss.find((s) => s.id === refSeed!.id) : undefined;
      const my = own ?? friend ?? oldest;
      if (my) focus(my.x, my.y);
      else focus(MAP / 2, MAP / 2);
      setBakeHold(false); // P.5a: final start view known — bake from here on
      // a stroll interrupted by a reload resumes where the mayor stood (local-only, expires after STROLL_TTL)
      if (own) try {
        const sv = JSON.parse(localStorage.getItem(STROLL_KEY) ?? "null") as { sid: string; x: number; y: number; t: number } | null;
        if (sv && sv.sid === own.id && Date.now() - sv.t < STROLL_TTL) {
          const me = townOf(own, ss, clock()).people.find((q) => q.role === "mayor");
          if (me) { restoreDrive(me.id, own.id, sv.x, sv.y); focus(sv.x, sv.y); camFree.current = false; setWalk(true); }
        } else localStorage.removeItem(STROLL_KEY);
      } catch { /* ignore */ }
      // dense test cluster: enter close up so only one town is in view while the cold caches fill
      if (r === "lab") { const zl = Math.max(cam.current.zoom, 2.6); cam.current.zoom = zl; target.current = { ...target.current, zoom: zl }; }
      if (!own && friend) setMsg(tRef.current.invite.welcome(friend.name));
      refSeed = null; // the welcome is only for the first map
      loaded = true;
      } finally { setBakeHold(false); rtGate.current.end(epoch); refresher.end(loadStart, loaded); }
      };
      loadRealmRef.current = loadRealm;
      await loadRealm(r);
    })();
    const onMap = (...xs: (string | null | undefined)[]) => onIds(mapIds.current, ...xs);
    // events arriving while a map loads are held, then judged against the new map's ids
    const held = (fn: (p: any) => void) => (p: any) => rtGate.current.run(() => fn(p)); // eslint-disable-line @typescript-eslint/no-explicit-any
    // Reserved places of joint buildings: only once the Platztausch has an instant. The table comes with its migration, and one
    // subscription to a missing table would disturb the whole channel. The partner's payment has no event of its own and is read with it.
    const mitZwillingskanal = (c: ReturnType<typeof supabase.channel>) => platztauschSince(realmRef.current) === null ? c
      : c.on("postgres_changes", { event: "INSERT", schema: "public", table: "twin_sites" }, held((p) => {
        const n = p.new as ZwillingsplatzRow; if (!onMap(n.a_seed, n.b_seed)) return;
        setTwinSiteRows((s) => (s.some((x) => x.a_seed === n.a_seed && x.b_seed === n.b_seed) ? s : [...s, n]));
        const e = rtGate.current.epochNow;
        supabase.from("twin_works").select("id, seed_id, partner_id, work, cost, created_at").in("seed_id", [n.a_seed, n.b_seed]).then(({ data }) => {
          if (data && rtGate.current.isCurrent(e)) setWorks((w) => [...w, ...(data as typeof w).filter((r) => !w.some((x) => x.id === r.id))]);
        });
      }));
    // M3: the channel is built by a function so it can be built again. realtime-js 2.118.0 ends a channel for good on
    // CLOSED and replays nothing after a reconnect — lib/realtime-supervisor.ts rebuilds it and asks for a re-read.
    const openWorldChannel = (onStatus: (status: string, err?: unknown) => void) => mitZwillingskanal(supabase
      .channel(`world-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "seeds" }, held((p) => {
        const n = p.new as Seed; if ((n as { realm?: string }).realm !== realmRef.current) return;
        if (!mapIds.current.includes(n.id)) mapIds.current = [...mapIds.current, n.id];
        setSeeds((s) => (s.some((x) => x.id === n.id) ? s : [...s, n]));
      }))
      // abandoned village: held like every event, so a DELETE during a refresh replays after its snapshot and wins
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "seeds" }, held((p) => {
        const left = dropSeedId(mapIds.current, p); if (!left) return;
        const id = (p.old as { id: string }).id; mapIds.current = left;
        setSeeds((s) => s.filter((x) => x.id !== id)); setHome((h) => (h && h.id === id ? null : h));
        setEncounters((r) => withoutSeed(r, id, "seed_id")); setCharters((r) => withoutSeed(r, id, "seed_id"));
        setFirstRoads((r) => withoutSeed(r, id, "seed_id", "target_id")); setVotes((r) => withoutSeed(r, id, "seed_id", "partner_id"));
        setTwinSiteRows((r) => withoutSeed(r, id, "a_seed", "b_seed"));
        setWorks((r) => detachSeed(r, id, ["seed_id"], ["partner_id"])); setPurchases((r) => withoutSeed(r, id, "seed_id"));
        setBlessings((r) => withoutSeed(r, id, "seed_id")); setPlantings((r) => withoutSeed(r, id, "seed_id")); setSitzRows((r) => withoutSeed(r, id, "seed_id"));
        setGifts((r) => detachSeed(r, id, [], ["from_seed", "to_seed"])); setSigns((r) => withoutSeed(r, id, "seed_id", "target_id"));
        // abandon_village also deletes letters to/from the village: drop them and their bodies, close views on it
        setLetters((r) => { const gone = r.filter((l) => l.from_seed === id || l.to_seed === id).map((l) => l.id); if (gone.length) setBodies((b) => withoutKeys(b, gone)); return gone.length ? withoutSeed(r, id, "from_seed", "to_seed") : r; });
        setPostTo((x) => (x && x.id === id ? null : x)); setProfile((x) => (x && x.id === id ? null : x));
      }))
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "plantings" }, held((p) => {
        const n = p.new as Planting; if (!onMap(n.seed_id)) return;
        setPlantings((s) => (s.some((x) => x.id === n.id) ? s : [...s, n]));
      }))
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "building_moves" }, held((p) => {
        const n = p.new as MoveRow; if (!onMap(n.seed_id)) return;
        setMoves((s) => (s.some((x) => x.id === n.id) ? s : [...s, n]));
      }))
      .on("postgres_changes", { event: "*", schema: "public", table: "civic_sites" }, held((p) => {
        const n = p.new as CivicSiteRow | undefined; if (!n?.seed_id || !onMap(n.seed_id)) return;
        setCivicSites((s) => [...s.filter((x) => !(x.seed_id === n.seed_id && x.chain === n.chain)), n]);
      }))
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "ritter_sitze" }, held((p) => {
        const n = p.new as SitzRow; if (!onMap(n.seed_id)) return;
        setSitzRows((s) => (s.some((x) => x.seed_id === n.seed_id) ? s : [...s, n]));
      }))
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "purchases" }, held((p) => {
        const n = p.new as Purchase; if (!onMap(n.seed_id)) return;
        setPurchases((s) => (s.some((x) => x.id === n.id) ? s : [...s, n]));
      }))
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "letters" }, held((p) => {
        const n = p.new as LetterRow; if (!onMap(n.from_seed, n.to_seed)) return;
        setLetters((s) => (s.some((x) => x.id === n.id) ? s : [...s, n]));
        const e = rtGate.current.epochNow;
        supabase.from("letter_bodies").select("letter_id, body").eq("letter_id", n.id).maybeSingle().then(({ data }) => { if (data && rtGate.current.isCurrent(e) && onMap(n.from_seed, n.to_seed)) setBodies((b) => ({ ...b, [data.letter_id]: data.body })); });
      }))
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "charters" }, held((p) => {
        const n = p.new as { id: string; seed_id: string; path: string; created_at: string }; if (!onMap(n.seed_id)) return;
        setCharters((s) => (s.some((x) => x.id === n.id) ? s : [...s, n]));
      }))
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "encounters" }, held((p) => {
        const n = p.new as EncRow; if (!onMap(n.seed_id)) return;
        setEncounters((s) => (s.some((x) => x.id === n.id) ? s : [...s, n]));
      }))
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "first_roads" }, held((p) => {
        const n = p.new as { id: string; seed_id: string; target_id: string; created_at: string }; if (!onMap(n.seed_id, n.target_id)) return;
        setFirstRoads((s) => (s.some((x) => x.id === n.id) ? s : [...s, n]));
      }))
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "gifts" }, held((p) => {
        const g = p.new as Gift; if (!onMap(g.from_seed, g.to_seed)) return; setGifts((q) => (q.some((x) => x.id === g.id) ? q : [...q, g]));
      }))
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "blessings" }, held((p) => {
        const n = p.new as { id: string; seed_id: string; created_at: string }; if (!onMap(n.seed_id)) return;
        setBlessings((s) => (s.some((x) => x.id === n.id) ? s : [...s, n]));
      }))
      .on("postgres_changes", { event: "*", schema: "public", table: "signposts" }, held((p) => {
        setSigns((s) => applySign(s, p, mapIds.current));
      }))).subscribe(onStatus);
    const world = superviseChannel({
      open: openWorldChannel,
      close: (c) => supabase.removeChannel(c),
      onReconnect: () => refresher.reconnected(),
      onStatus: (status, generation, err) => { if (status !== "SUBSCRIBED") console.warn(`realtime ${status} (channel ${generation})`, err ?? ""); },
    });
    const iv = setInterval(() => tick((n) => n + 1), isLab() && LAB_SPEED > 1 ? 2000 : 30000);
    return () => {
      world.stop();
      refresher.dispose();
      unwire();
      clearInterval(iv);
      clearInterval(vi);
      sub.subscription.unsubscribe();
    };
  }, []);

  // render loop + input
  useEffect(() => {
    const cv = canvasRef.current!;
    // opaque canvas: the map always paints sky/sea edge to edge, so the compositor can skip alpha blending
    const ctx = cv.getContext("2d", { alpha: false })!;
    let raf = 0;
    const resize = () => {
      // phones: cap pixel density at 2 – DPR 3 screens otherwise push ~2.25x the pixels for no visible gain
      const touch = window.matchMedia("(pointer: coarse)").matches;
      dpr.current = Math.min(window.devicePixelRatio || 1, touch ? 2 : 3);
      cv.width = Math.ceil(cv.clientWidth * dpr.current);
      cv.height = Math.ceil(cv.clientHeight * dpr.current);
    };
    resize();
    window.addEventListener("resize", resize);
    // iOS preview iframes can mount at 0×0 and never fire window.resize: watch the element itself
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => resize()) : null;
    ro?.observe(cv);
    let lastScene = 0;
    // diagnostics only (?perf=1): place the camera at a fixed tile + zoom for reproducible benchmark scenes
    if (perfCamOn()) (window as unknown as { __perfCam: unknown }).__perfCam = (tx: number, ty: number, zoom: number) => {
      const [x, y] = iso(tx, ty); cam.current = { x, y, zoom }; target.current = { zoom, ax: cv.width / 2, ay: cv.height / 2 }; camFree.current = true;
    };
    let panStep = () => {};
    // battery: cap the draw cadence (60 fps active, 30 fps at rest, see frame-rate.ts); input wakes the loop at once
    let lastDraw = -1, lastInput = performance.now();
    const wake = () => { lastInput = performance.now(); };
    const WAKE = ["pointerdown", "pointermove", "wheel", "keydown", "touchstart"] as const;
    for (const e of WAKE) window.addEventListener(e, wake, { capture: true, passive: true });
    const pace = !(perfCamOn() || isLab());
    const loop = () => {
      const tn = performance.now();
      if (pace && !document.hidden && !frameDue(tn, lastDraw, lastInput, Math.abs(target.current.zoom - cam.current.zoom) > 0.0005)) { raf = requestAnimationFrame(loop); return; }
      lastDraw = tn;
      panStep(); // keyboard pan + fling share the draw frame (one rAF loop)
      const c = cam.current,
        tg = target.current;
      if (Math.abs(tg.zoom - c.zoom) > 0.0005) {
        const nz = c.zoom + (tg.zoom - c.zoom) * 0.16;
        const px = (tg.ax - cv.width / 2) / dpr.current,
          py = (tg.ay - cv.height / 2) / dpr.current;
        c.x += px / c.zoom - px / nz;
        c.y += py / c.zoom - py / nz;
        c.zoom = nz;
      }
      // keep the camera over the island, so far panning or fast wheel zoom never leaves the map
      c.x = Math.max(-MAP * 16, Math.min(MAP * 16, c.x)); c.y = Math.max(0, Math.min(MAP * 16, c.y));
      const s = st.current;
      const h = s.hover;
      const ok = h && s.mode === "seed" ? canPlant(h[0], h[1], s.seeds) === null : null;
      const t0 = performance.now();
      // no layout yet (0×0): wait for the next frame instead of drawing into nothing
      if (cv.clientWidth > 0 && (cv.width === 0 || cv.height === 0 || cv.width !== Math.ceil(cv.clientWidth * dpr.current))) resize();
      if (cv.width === 0 || cv.height === 0) { raf = document.hidden ? 0 : requestAnimationFrame(loop); return; }
      pBegin("draw");
      try { draw(ctx, cv.width, cv.height, dpr.current, c, s.seeds, s.plantings, clock(), h, ok); }
      catch (err) { console.error("draw failed", err); } // one bad frame must never stop the loop
      pEnd(); pFrame(performance.now() - t0);
      if (import.meta.env.DEV || isLab()) {
        const ms = performance.now() - t0, p = perf.current;
        p.sum += ms; p.n++; p.max = Math.max(p.max, ms);
        if (t0 - p.t >= 500) {
          const el = perfRef.current;
          if (el) {
            const avg = p.sum / p.n, fps = (p.n * 1000) / (t0 - p.t);
            el.textContent = `${fps.toFixed(0)} fps · render ${avg.toFixed(1)} ms (max ${p.max.toFixed(1)}) · tiles ${renderStats.tiles} · folk ${renderStats.folk} · chunks ${renderStats.chunks} · zoom ${c.zoom.toFixed(2)}`;
            el.style.color = avg > 12 ? "#ff6b5a" : avg > 8 ? "#ffd166" : "#9be59b";
          }
          p.sum = 0; p.n = 0; p.max = 0; p.t = t0;
        }
      }
      drawBubble(ctx, cv, c, dpr.current);
      if (s.mode === "seed") {
        // drawn above the night grade, so the founding marker stays readable at midnight
        const z = c.zoom * dpr.current, k = Math.SQRT2;
        ctx.save();
        ctx.setTransform(z, 0, 0, z, cv.width / 2 - c.x * z, cv.height / 2 - c.y * z);
        const lw = 1.5 / c.zoom;
        for (const o of s.seeds) {
          const [ox, oy] = iso(o.x, o.y), R = MIN_SEED_DISTANCE;
          ctx.beginPath(); ctx.ellipse(ox, oy, R * 16 * k, R * 8 * k, 0, 0, 7);
          ctx.fillStyle = "rgba(170,50,40,0.16)"; ctx.fill();
          ctx.setLineDash([6 / c.zoom, 4 / c.zoom]); ctx.lineWidth = lw; ctx.strokeStyle = "rgba(200,70,55,0.75)"; ctx.stroke(); ctx.setLineDash([]);
        }
        if (h) {
          const [gx, gy] = iso(h[0], h[1]);
          ctx.globalCompositeOperation = "lighter";
          const gr = ctx.createRadialGradient(gx, gy, 0, gx, gy, 90);
          gr.addColorStop(0, "rgba(255,190,110,0.32)"); gr.addColorStop(1, "rgba(255,150,70,0)");
          ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(gx, gy, 90, 50, 0, 0, 7); ctx.fill();
          ctx.globalCompositeOperation = "source-over";
          const col = ok ? "rgba(110,215,110,0.95)" : "rgba(235,85,70,0.95)";
          if (ok) { // first-year village reach
            ctx.beginPath(); ctx.ellipse(gx, gy, 5 * 16 * k, 5 * 8 * k, 0, 0, 7);
            ctx.fillStyle = "rgba(110,215,110,0.12)"; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = "rgba(110,215,110,0.7)"; ctx.stroke();
          }
          ctx.beginPath(); ctx.moveTo(gx, gy - 8); ctx.lineTo(gx + 16, gy); ctx.lineTo(gx, gy + 8); ctx.lineTo(gx - 16, gy); ctx.closePath();
          ctx.fillStyle = ok ? "rgba(110,215,110,0.3)" : "rgba(235,85,70,0.3)"; ctx.fill();
          ctx.lineWidth = 2.2 / c.zoom; ctx.strokeStyle = col; ctx.stroke();
          // founding stake with pennant
          ctx.fillStyle = "rgba(20,14,8,0.35)"; ctx.beginPath(); ctx.ellipse(gx, gy, 3, 1.2, 0, 0, 7); ctx.fill();
          ctx.fillStyle = "#6b4a2b"; ctx.fillRect(gx - 0.7, gy - 20, 1.4, 20);
          const wv = Math.sin(performance.now() / 300) * 1.5;
          ctx.beginPath(); ctx.moveTo(gx + 0.7, gy - 20); ctx.quadraticCurveTo(gx + 6, gy - 19 + wv, gx + 10, gy - 17 + wv); ctx.lineTo(gx + 0.7, gy - 14); ctx.closePath();
          ctx.fillStyle = ok ? "#c9a227" : "#a33a2c"; ctx.fill();
        }
        ctx.restore();
      }
      if (s.mode === "sapling") {
        const me = s.seeds.find((x) => x.id === s.mine);
        if (me) {
          const nowC = clock(), key = `${me.id}|${s.seeds.length}|${s.plantings.size}|${Math.floor(nowC / 5000)}`;
          if (sapCache.current.key !== key) sapCache.current = { key, spots: saplingSpots(me, s.seeds, (px, py) => s.plantings.has(`${px},${py}`), nowC) };
          const z = c.zoom * dpr.current, pulse = 0.75 + Math.sin(performance.now() / 500) * 0.25;
          ctx.save();
          ctx.setTransform(z, 0, 0, z, cv.width / 2 - c.x * z, cv.height / 2 - c.y * z);
          ctx.lineWidth = 1.2 / Math.max(0.5, c.zoom);
          for (const [sx, sy] of sapCache.current.spots) {
            const [gx, gy] = iso(sx, sy);
            ctx.beginPath(); ctx.moveTo(gx, gy - 7); ctx.lineTo(gx + 14, gy); ctx.lineTo(gx, gy + 7); ctx.lineTo(gx - 14, gy); ctx.closePath();
            ctx.fillStyle = `rgba(214,196,92,${0.28 * pulse})`; ctx.fill();
            ctx.strokeStyle = `rgba(120,150,50,${0.85 * pulse})`; ctx.stroke();
          }
          const hv = h ?? null;
          if (hv) {
            const good = sapCache.current.spots.some(([a, b]) => Math.hypot(a - hv[0], b - hv[1]) < 1.6);
            const [gx, gy] = iso(hv[0], hv[1]);
            ctx.globalAlpha = good ? 0.85 : 0.4;
            ctx.fillStyle = "#5e4630"; ctx.fillRect(gx - 0.6, gy - 9, 1.2, 9);
            ctx.fillStyle = good ? "#6f9a3a" : "#a33a2c"; ctx.beginPath(); ctx.arc(gx, gy - 11, 4, 0, 7); ctx.fill();
          }
          ctx.restore();
        }
      }
      const own = s.seeds.find((x) => x.id === s.mine);
      const gh = s.ghost ?? h;
      if (s.placing && gh && own) {
        // SimCity-style ghost: the building floats over the tile, tinted by whether it may stand there
        const good = placeErr(s.placing, s.moving, s.plantings, gh[0], gh[1], own, s.seeds, clock()) === null;
        const z = c.zoom * dpr.current, [gx, gy] = iso(gh[0], gh[1]);
        ctx.save();
        ctx.setTransform(z, 0, 0, z, cv.width / 2 - c.x * z, cv.height / 2 - c.y * z);
        // 2×2 ensembles: show the whole four-tile footprint and draw at the same lifted anchor as the finished building
        const big = s.placing === SITZ || FOOT2.has(placeKind(s.placing)!), ay = big ? gy - 8 : gy, hw = big ? 32 : 16, hh = big ? 16 : 8;
        const diamond = (x: number, y: number) => { const [px, py] = iso(x, y); ctx.beginPath(); ctx.moveTo(px, py - 8); ctx.lineTo(px + 16, py); ctx.lineTo(px, py + 8); ctx.lineTo(px - 16, py); ctx.closePath(); };
        // good spots nearby: a faint green wash so the player sees at a glance where the building may go
        ctx.fillStyle = "rgba(90,190,90,0.16)";
        for (const [sx, sy] of s.spots) { if (sx === gh[0] && sy === gh[1]) continue; diamond(sx, sy); ctx.fill(); }
        const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 320);
        // each covered tile on its own: red marks exactly the tile that blocks the building
        const now0 = clock();
        for (const [fx, fy] of s.placing === SITZ ? sitzTiles(gh[0], gh[1]) : footprint(s.placing, gh[0], gh[1])) {
          const ok = good || footTileFree(fx, fy, s.seeds, now0) && !(fx === gh[0] && fy === gh[1]);
          diamond(fx, fy); ctx.fillStyle = ok && good ? `rgba(90,190,90,${0.3 + 0.15 * pulse})` : ok ? `rgba(230,170,60,${0.3 + 0.15 * pulse})` : `rgba(210,70,60,${0.35 + 0.15 * pulse})`; ctx.fill();
        }
        ctx.beginPath(); ctx.moveTo(gx, ay - hh); ctx.lineTo(gx + hw, ay); ctx.lineTo(gx, ay + hh); ctx.lineTo(gx - hw, ay); ctx.closePath();
        // a bold rim (constant ~2.5 screen px) so the footprint reads even under roofs
        ctx.lineWidth = 2.5 / Math.max(0.5, c.zoom); ctx.strokeStyle = good ? "rgba(30,110,30,0.95)" : "rgba(150,30,25,0.95)"; ctx.stroke();
        if (s.placing === SITZ) { ctx.globalAlpha = good ? 0.75 : 0.4; drawSitzGhost(ctx, gx, gy); ctx.restore(); }
        else {
        const kind = placeKind(s.placing)!, gw = GHOST_WIDTH[kind];
        // a thin prop (the fire rack) is painted almost opaque so its buckets and ladder read over the footprint
        ctx.globalAlpha = gw ? (good ? 0.95 : 0.8) : good ? 0.55 + 0.15 * pulse : 0.4;
        drawBuildingSprite(ctx, kind, gx, ay, 0.5, 1, false, undefined, gw);
        ctx.restore();
        }
      }
      const nowMs = performance.now();
      if (soundRef.current && nowMs - lastScene > 250) {
        lastScene = nowMs;
        const hw = cv.clientWidth / 2 / c.zoom, hh = cv.clientHeight / 2 / c.zoom;
        const [tx, ty] = toTile(c.x, c.y), span = Math.min(200, Math.max(4, (hw / 16 + hh / 8) / 2));
        let forest = 0, water = 0, sea = 0, n = 0;
        for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) {
          const tr = terrain(Math.round(tx + (i * span) / 4), Math.round(ty + (j * span) / 4)); n++;
          if (tr === "forest") forest++; else if (tr === "water") water++; else if (tr === "deep") sea++;
        }
        const zn = Math.min(1, Math.max(0, (Math.log(c.zoom) - Math.log(MIN_ZOOM)) / (Math.log(5) - Math.log(MIN_ZOOM))));
        const talkers = lastPeople.filter((p) => p.q.talk !== null && p.q.talkTurn).length;
        let flood = 0, floodPan = 0;
        for (const q of lastSources) if (q.k === "flood") { const dx = (q.x - c.x) / hw, dy = (q.y - c.y) / hh, nr = Math.max(0, 1 - Math.hypot(dx, dy) * 0.7); if (nr > flood) { flood = nr; floodPan = Math.max(-1, Math.min(1, dx)); } }
        const sources = lastSources.filter((q) => q.k !== "flood").slice(0, 40).map((q) => {
          const dx = (q.x - c.x) / hw, dy = (q.y - c.y) / hh;
          return { k: q.k, pan: dx, near: Math.max(0, 1 - Math.hypot(dx, dy) * 0.8) };
        }).filter((q) => q.near > 0);
        setScene({ zoom: zn, forest: forest / n, water: water / n, sea: sea / n, people: lastPeople.length, talkers, sources, flood, floodPan });
      }
      raf = document.hidden ? 0 : requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    // background tab: stop drawing entirely; resume with a fresh frame on return
    const onHide = () => { if (!document.hidden && !raf) raf = requestAnimationFrame(loop); };
    document.addEventListener("visibilitychange", onHide);
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = cv.getBoundingClientRect();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 100 : 1;
      // every wheel / trackpad two-finger swipe zooms (laptop users pan by dragging); pinch (ctrl) is fine-grained,
      // deltas are capped per tick so one fast spin never slams the zoom
      const dy = Math.max(-80, Math.min(80, e.deltaY * unit)) * (e.ctrlKey ? 4 : 1);
      target.current = {
        zoom: Math.min(maxZoom(st.current.walk), Math.max(MIN_ZOOM, target.current.zoom * Math.exp(-dy * 0.0012))),
        ax: (e.clientX - r.left) * dpr.current,
        ay: (e.clientY - r.top) * dpr.current,
      };
    };
    cv.addEventListener("wheel", onWheel, { passive: false });
    // keyboard panning: WASD + arrow keys, smooth per frame
    const keys = new Set<string>();
    const KEYMAP: Record<string, [number, number]> = { w: [0, -1], arrowup: [0, -1], s: [0, 1], arrowdown: [0, 1], a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0] };
    const typing = (e: KeyboardEvent) => { const el = e.target as HTMLElement | null; return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable); };
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      // form fields keep every key, except Escape: it closes the topmost window from inside a field too. An Escape that
      // something else already used (a field, an open popover, an input method) is left alone (escape-layers.ts)
      if (e.key === "Escape" ? escapeConsumed(e) : typing(e)) return;
      if (!KEYMAP[k]) { hotkey.current(e); return; }
      e.preventDefault(); keys.add(k);
    };
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
    const onBlur = () => keys.clear();
    let lastPan = performance.now(), walkDriven = false, strollSaved = 0;
    panStep = () => {
      const now = performance.now(), dt = Math.min(50, now - lastPan); lastPan = now;
      { const pd = panDelta.current; if (pd.dx || pd.dy) { cam.current.x -= pd.dx / cam.current.zoom; cam.current.y -= pd.dy / cam.current.zoom; pd.dx = 0; pd.dy = 0; } }
      if (st.current.walk) {
        // stroll mode: the keys steer the own mayor and the camera follows him softly
        const S = st.current, my = S.seeds.find((x) => x.id === S.mine);
        if (my) {
          let dx = 0, dy = 0;
          for (const k of keys) { const v = KEYMAP[k]; if (v) { dx += v[0]; dy += v[1]; } }
          const nw = clock(), tw = townOf(my, S.seeds, nw), me = tw.people.find((q) => q.role === "mayor");
          if (me) {
            setMounted(knights.current.has(my.id));
            // the ride to the march (mark-ride.ts): it steers the mayor and, between the two places, the view
            const rd = ride.current;
            if (rd) {
              const f = stepRide(rd, dt, { me, town: tw, seeds: S.seeds, now: nw });
              if (f.view) lookAlong(f.view); camFree.current = !!f.view;
              if (f.done) { ride.current = null; setRiding(false); }
            }
            if (keys.size && !rd) camFree.current = false;
            // steer only while a key is held; one idle call on release stops the stride, so a later
            // click order is never overwritten by a lingering drive (which used to cancel every click)
            if (rd) walkDriven = false;
            else if (keys.size) { driveMayor(me, tw, S.seeds, nw, dx + dy, dy - dx, dt / 1000); walkDriven = true; }
            else if (walkDriven) { driveMayor(me, tw, S.seeds, nw, 0, 0, dt / 1000); walkDriven = false; }
            const q = poseOf(me, tw, S.seeds, nw), [ix, iy] = iso(q.x, q.y), k = 1 - Math.exp(-dt / 220);
            const aw = accoladeWant.current;
            if (aw && aw.seedId === my.id) {
              const cs = courtSite(), kx = cs.x + KNEEL_SPOT[0], ky = cs.y + KNEEL_SPOT[1], real = Date.now();
              if (!aw.started) {
                // he walks the whole way to the spot before the prince; from the order on nobody steers him until the
                // scene is over. The safety limit now follows the real length of this walk.
                if (!aw.walk) { aw.walk = approachStart(me, tw, S.seeds, nw, real, [kx, ky]); camFree.current = false; if (aw.walk.ok) armGuardRef.current(aw, approachBudget(aw.walk, ACCOLADE.end)); }
                const ap = approachStep(aw.walk, me, tw, S.seeds, nw, real, [kx, ky]);
                if (ap === "arrived") {
                  // he stands on the spot: only turn him to the prince (who stands to the screen-left) — the scene begins
                  placeMayor(me, kx, ky, [-1, 0.2]);
                  aw.started = real; startAccolade(aw.female);
                  window.setTimeout(() => { if (accoladeWant.current === aw) jingle("accolade"); }, ACCOLADE.touch1);
                } else if (ap === "failed") {
                  // no way to the spot, or he did not get there: he is never put there — the scene is left out, the
                  // horse and the parchment come where he stands, with the fanfare (accoladeEnd)
                  accoladeEnd.current();
                }
              } else if (real - aw.started >= ACCOLADE.end) accoladeEnd.current();
            }
            if (now - strollSaved > 2000) { strollSaved = now; try { localStorage.setItem(STROLL_KEY, JSON.stringify({ sid: my.id, x: q.x, y: q.y, t: Date.now() })); } catch { /* storage full/blocked */ } }
            // arrival and leaving use one radius per village (visit-reach.ts visitZone): the circle of its plain age or,
            // close by, the circle it has really grown to — the edge used to stay silent
            for (const o of S.seeds) { if (o.id === my.id) continue;
              const zone = visitZone(Math.hypot(q.x - o.x, q.y - o.y), radiusOf((nw - Date.parse(o.created_at)) / 36e5), () => radiusOf(effAge(o, S.seeds, nw)));
              if (visitArrives(visitSeen.current, visitFar.current, o.id, zone)) visitFn.current(o, my); }
            for (const w of wonders()) if (wonderReady.current && !wonderSeen.current.has(w.key) && Math.hypot(q.x - w.x, q.y - w.y) <= WONDER_REACH) { wonderSeen.current.add(w.key); wonderFn.current(w.key, w.kind, my, wonderLook(structureView(w.x, w.y, S.seeds, nw))); }
            // a new knight rides home for the first time: bells and a line of villagers to his seat (homecoming.ts, local display)
            if (homecomingRuns(nw)) { const sf = homeSeat.current; if (sf && Math.hypot(q.x - sf[0], q.y - sf[1]) < 1.5) { homecomingArrived(nw); homeSeat.current = null; } }
            else if (knights.current.has(my.id) && !accoladeWant.current) {
              const rad = radiusOf(effAge(my, S.seeds, nw));
              if (ridesIn(homeAway.current, Math.hypot(q.x - my.x, q.y - my.y), rad) && homecomingOwed(knightAt.current.get(my.id), welcomedHome(my.id), worldHour(nw))) homeFn.current(my, tw, me, [q.x, q.y]);
            }
            ritterApi.current?.tick(q.x, q.y);
            { const near = atCourt(q.x, q.y); if (near !== courtNear.current) { courtNear.current = near; setNearCourt(near); } }
            { const ct = courtTask(my.id); const e = ct ? errandNear(worldHour(nw), nw, q.x, q.y, new Set(errandDone.current.filter((r) => r.task_id === ct.id).map((r) => r.errand))) : null; if (e !== errNear.current) { errNear.current = e; setNearErrand(e); } }
            { const gl = courtGoal.current; if (gl && (gl === "audience" ? courtNear.current : errNear.current === gl)) { courtGoal.current = null; courtArrive.current(gl); } }
            if (drag.current?.moved) camFree.current = true;
            if (camFree.current !== camLooseRef.current) { camLooseRef.current = camFree.current; setCamLoose(camFree.current); }
            if (!camFree.current) { cam.current.x += (ix - cam.current.x) * k; cam.current.y += (iy - 10 - cam.current.y) * k; }
            else {
              // map scrolled freely during the stroll: keep the glide, don't snap back to the mayor
              const f = fling.current;
              if (!drag.current && (f.vx || f.vy)) {
                cam.current.x -= (f.vx * dt) / cam.current.zoom; cam.current.y -= (f.vy * dt) / cam.current.zoom;
                const kk = Math.exp(-dt / 130); f.vx *= kk; f.vy *= kk;
                if (Math.hypot(f.vx, f.vy) < 0.01) { f.vx = 0; f.vy = 0; }
              }
            }
          }
        }
        return;
      }
      walkDriven = false;
      { const f = flight.current;
        if (f && (keys.size || drag.current || glide.current)) flight.current = null;
        else if (f) { f.ms += dt; const v = flightAt(f); lookAlong(v); if (v.done) flight.current = null; } }
      { const g = glide.current;
        if (g && (keys.size || drag.current)) glide.current = null;
        else if (g) { const k = 1 - Math.exp(-dt / 160); cam.current.x += (g.x - cam.current.x) * k; cam.current.y += (g.y - cam.current.y) * k; if (Math.hypot(g.x - cam.current.x, g.y - cam.current.y) < 0.5) glide.current = null; } }
      if (keys.size) {
        let dx = 0, dy = 0;
        for (const k of keys) { const v = KEYMAP[k]; if (v) { dx += v[0]; dy += v[1]; } }
        const sp = (0.6 * dt) / cam.current.zoom; // screen px per ms, independent of zoom
        cam.current.x += dx * sp; cam.current.y += dy * sp;
      }
      const f = fling.current;
      if (!drag.current && (f.vx || f.vy)) {
        cam.current.x -= (f.vx * dt) / cam.current.zoom; cam.current.y -= (f.vy * dt) / cam.current.zoom;
        const k = Math.exp(-dt / 130);
        f.vx *= k; f.vy *= k;
        if (Math.hypot(f.vx, f.vy) < 0.01) { f.vx = 0; f.vy = 0; }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      cancelAnimationFrame(raf); document.removeEventListener("visibilitychange", onHide);
      for (const e of WAKE) window.removeEventListener(e, wake, { capture: true });
      window.removeEventListener("resize", resize);
      ro?.disconnect();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      cv.removeEventListener("wheel", onWheel);
    };
  }, []);

  const tileAt = (e: React.PointerEvent) => {
    const cv = canvasRef.current!,
      r = cv.getBoundingClientRect(),
      c = cam.current;
    const sx = e.clientX - r.left,
      sy = e.clientY - r.top;
    return toTile((sx - r.width / 2) / c.zoom + c.x, (sy - r.height / 2) / c.zoom + c.y) as [
      number,
      number,
    ];
  };
  const drag = useRef<{ x: number; y: number; moved: boolean; t0?: number; touch?: boolean; sx?: number; sy?: number; ghost?: boolean } | null>(null);
  // inertia: screen px/ms of the last drag; decays in the pan loop
  const fling = useRef({ vx: 0, vy: 0, t: 0 });
  /** drag deltas (screen px) gathered between frames; applied once per rAF tick so pointer rate never fights the display rate */
  const panDelta = useRef({ dx: 0, dy: 0 });
  const lastTap = useRef({ t: 0, x: 0, y: 0 });
  const touches = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ dist: number; mx: number; my: number } | null>(null);

  /** Villager under the pointer; hit radius is in screen pixels so it stays easy to tap at any zoom. */
  const personAt = (e: { clientX: number; clientY: number }): Person | null => {
    const r = canvasRef.current!.getBoundingClientRect(), c = cam.current;
    const wx = (e.clientX - r.left - r.width / 2) / c.zoom + c.x, wy = (e.clientY - r.top - r.height / 2) / c.zoom + c.y;
    return personHit(lastPeople, wx, wy, c.zoom, coarse);
  };
  useEffect(() => { peopleFocus.sel = who ? pkey(who) : null; }, [who]);
  // ---- talking: tap a villager, court servant or house for a fitting local speech bubble ----
  const bVars = (town: string) => { const m = seeds.find((x) => x.id === mine); return { mayor: m?.owner ?? "", town }; };
  const isNight = () => { const hr = worldHour(clock()); return hr >= 22 || hr < 6; };
  /** True when the player's own mayor is strolling within MEET_TILES of tile (x, y): only then do strangers address him. */
  const mayorNear = (x: number, y: number) => {
    if (!walk) return false;
    const me = lastPeople.find((o) => o.q.p.role === "mayor" && o.q.p.seed.id === mine);
    return !!me && Math.hypot(me.q.x - x, me.q.y - y) <= MEET_TILES;
  };
  /** Tapping one's own waiting visitor opens the pending encounter at once (no 3-minute wait). */
  const guestTap = (p: Person) => {
    if (p.role !== "guest" || p.guest?.until !== Infinity || p.seed.id !== mine || !userId || p.seed.user_id !== userId) return false;
    const nw = clock();
    if (!pendingAll(p.seed, p.seed.decisions ?? [], nw, effAge(p.seed, seeds, nw), townRank(p.seed, seeds, Math.floor(nw / 5000) * 5000))) return false;
    setSnooze({}); setEncOpen(true); return true;
  };
  /** Innkeeper, smith, miller and baker of another village have more to say than one sentence (game/village-talk.ts); false: nothing new. */
  const openTalk = (p: Person, nw: number) => {
    const trade = tradeOfJob(p.job);
    if (!trade || !walk || wayNode || audience || p.sick || p.seed.id === mine || p.role === "guest" || p.role === "mayor") return false;
    const start = talkStart(readTalk(userId), p.seed.id, trade, p.id, nw) ?? (worthAVisit(readSatchel(userId), { who: trade, place: `${p.seed.id}:${p.id}` }, nw) ? "gast" : null);
    if (!start) return false;
    if (start !== "start" && start !== "gast") keepTalk(userId, p.seed.id, trade, p.id, null, nw);
    setTalk({ village: p.seed.id, trade, who: p.id, sex: p.sex, start }); return true;
  };
  const speak = (p: Person) => {
    if (p.role === "mayor") return;
    const nw = clock(), tw = townOf(p.seed, seeds, nw), q = poseOf(p, tw, seeds, nw);
    const own = p.seed.id === mine;
    // foreign folk stay silent unless our mayor stands before them in person
    if (!own && !mayorNear(q.x, q.y)) return;
    const child = p.role === "child" || p.age < 14, night = isNight() || q.act === "sleep";
    if (!night && openTalk(p, nw)) return;
    const myT = seeds.find((x) => x.id === mine)?.name ?? "";
    const head = (x: string) => ownHead(x, lang, p.seed.mayor_gender as "m" | "w" | "d" | null, townRank(p.seed, seeds, Math.floor(nw / 5000) * 5000));
    const text = head(addr(own ? banter(lang, { who: "own", traits: traitsOf(p.id), child, sick: !!p.sick, night, wedding: q.act === "wedding" || (q.act === "fete" && weddingLive(p.seed, nw) != null) }, bVars(p.seed.name))
      : banter(lang, { who: "foreign", child, night }, bVars(myT))));
    const f = lastPeople.find((o) => o.q.p === p);
    sayAt(text, f?.x ?? 0, f?.y ?? 0, 9, p.id, p.seed.id);
  };
  /** Clicked a court figure in stroll mode: servants count for the Hofdienst, prince/herald grant the audience; too far → walk there first. */
  const courtAct = (role: string, x: number, y: number) => {
    if (!walk || !my || my.user_id !== userId) return;
    const ct = courtTask(my.id);
    const errand = (role === "gardener" || role === "groom") && ct && !errandDone.current.some((r) => r.task_id === ct.id && r.errand === role) ? role as Errand : null;
    const aud = role === "prince" || role === "princess" || role === "herald";
    if (!errand && !aud) return;
    if (errand && errNear.current === errand) { void doErrand(my.id, errand); return; }
    if (aud && courtNear.current) { setAudience(audienceHost(worldHour(clock()))); jingle("fanfare"); return; }
    const nw = clock(), tw = townOf(my, seeds, nw), me = tw.people.find((q) => q.role === "mayor");
    if (!me) return;
    const c = aud ? courtCenter() : { x, y };
    const offs: [number, number][] = [];
    for (let r = 0; r <= (aud ? 8 : 2); r++) for (let ox = -r; ox <= r; ox++) for (let oy = -r; oy <= r; oy++) if (Math.max(Math.abs(ox), Math.abs(oy)) === r) offs.push([ox, oy]);
    for (const [ox, oy] of offs) {
      if (commandMayor(me, tw, seeds, nw, [Math.round(c.x) + ox, Math.round(c.y) + oy])) { courtGoal.current = errand ?? "audience"; camFree.current = false; return; }
    }
  };
  const courtAt = (e: { clientX: number; clientY: number }) => {
    const r = canvasRef.current!.getBoundingClientRect(), c = cam.current;
    const wx = (e.clientX - r.left - r.width / 2) / c.zoom + c.x, wy = (e.clientY - r.top - r.height / 2) / c.zoom + c.y;
    const bd = Math.max(3, (coarse ? 34 : 16) / c.zoom);
    for (const q of courtPoses(worldHour(clock()), clock())) {
      const [ix, iy] = iso(q.x, q.y);
      if (Math.hypot(ix - wx, iy - 2.5 - wy) < bd) { courtAct(q.role, q.x, q.y); if (mayorNear(q.x, q.y)) sayAt(addr(banter(lang, { who: "court", role: q.role, night: isNight() }, bVars(seeds.find((x) => x.id === mine)?.name ?? ""))), ix, iy, 10); return true; }
    }
    return false;
  };
  const knock = (ins: Inspect) => {
    // inn, smithy, mill and bakery of another village: whoever works inside answers
    if (tradeOfHouse(ins.kind) && ins.build === null && ins.seed.id !== mine && mayorNear(ins.x, ins.y) && !isNight()) {
      const nw = clock(), tw = townOf(ins.seed, seeds, nw);
      if (tw.people.some((o) => o.work?.[0] === ins.x && o.work[1] === ins.y && tradeOfJob(o.job) && poseOf(o, tw, seeds, nw).act === "work" && openTalk(o, nw))) return true;
    }
    if (!isHomeKind(ins.kind) || ins.build !== null) return false;
    const nw = clock(), tw = townOf(ins.seed, seeds, nw);
    const home = ins.residents.some((p) => { const a = poseOf(p, tw, seeds, nw).act; return a === "home" || a === "sleep" || a === "sick"; });
    const own = ins.seed.id === mine, [ix, iy] = iso(ins.x, ins.y);
    if (!own && !mayorNear(ins.x, ins.y)) return false;
    sayAt(ownHead(addr(banter(lang, { who: "house", own, home, night: isNight() }, bVars(own ? ins.seed.name : seeds.find((x) => x.id === mine)?.name ?? ""))), lang, ins.seed.mayor_gender as "m" | "w" | "d" | null, townRank(ins.seed, seeds, Math.floor(nw / 5000) * 5000)), ix, iy, 22);
    return true;
  };
  /** Stroll mode: talk to whoever/whatever lies under the tap; true when something answered. */
  const talkTo = (e: React.PointerEvent) => {
    { const [tx, ty] = tileAt(e);
      for (const [sid, d] of dogSpots) if (Math.hypot(d.x - tx, d.y - ty) < 0.9) {
        const dt = DOG[lang], n = dogNames.get(sid) ?? dt.unnamed, ls = dt.lines(n), [wx, wy] = dogIso(d.x, d.y);
        sayAt(isNight() ? dt.sleepy(n) : ls[Math.floor(Math.random() * ls.length)]!, wx, wy, 5); if (isNight()) tap(); else animalCall("dog"); return true;
      } }
    { const r = canvasRef.current!.getBoundingClientRect(), c = cam.current, wx = (e.clientX - r.left - r.width / 2) / c.zoom + c.x, wy = (e.clientY - r.top - r.height / 2) / c.zoom + c.y;
      const hit = storyAt(storySpots, wx, wy, Math.max(3.2, (coarse ? 24 : 16) / c.zoom), WAY_MARK.lift + (8 + WAY_MARK.h / 2) / c.zoom);
      if (hit && ritterApi.current?.tap(hit.id, hit.tile)) { tap(); return true; } }
    const p = personAt(e);
    if (p && p.role === "mayor" && p.seed.id !== mine && p.seed.user_id && userId) { setDmPeer(p.seed.user_id); setTavernOpen(true); return true; }
    if (p && guestTap(p)) { tap(); return true; }
    if (p && p.role !== "mayor") { hm(); speak(p); return true; }
    if (courtAt(e)) { tap(); return true; }
    // knock only when the house itself was clicked; paths and meadows beside it send the mayor there
    const [tx, ty] = tileAt(e), ins = inspectAt(tx, ty, seeds, clock());
    if (ins && ins.x === tx && ins.y === ty && knock(ins)) { tap(); return true; }
    return false;
  };
  useEffect(() => { if (who || place) buzz(); }, [who, place]); // haptic tick when a sheet opens
  const onClick = async (x: number, y: number) => {
    setMsg(null);
    if (mode === "seed") {
      if (!userId) return setMsg(t.signInToPlant);
      if (!form.name.trim() || !form.owner.trim() || !form.gender) return setMsg(t.needNames);
      const err = canPlant(x, y, seeds);
      if (err) return setMsg(plantError(t, err));
      setPlantAsk([x, y]);
    } else if (mode === "sapling") {
      const my = seeds.find((s) => s.id === mine);
      const kind = my ? saplingsOwed(my.decisions ?? [], plantings.filter((p) => p.seed_id === my.id))[0] : undefined;
      if (!my || !kind) return setMode("look");
      // forgiving tap: snap to the nearest highlighted meadow within ~1.5 tiles
      const spots = saplingSpots(my, seeds, (px, py) => plantings.some((p) => p.x === px && p.y === py), clock());
      let pick: [number, number] | null = null, pd = 1.6;
      for (const sp of spots) { const d = Math.hypot(sp[0] - x, sp[1] - y); if (d < pd) { pd = d; pick = sp; } }
      if (!pick) return setMsg(spots.length && Math.hypot(x - my.x, y - my.y) > radiusOf(effAge(my, seeds, clock())) + 3 ? t.nearOnly : t.sapling.bad);
      [x, y] = pick;
      const { data } = await supabase.from("plantings").insert({ seed_id: my.id, kind, x, y }).select().single();
      if (!data) return setMsg(t.sapling.bad);
      setPlantings((p) => [...p, data as Planting]);
      setMode("look"); setMsg(t.sapling.planted); jingle("fanfare");
    } else if (mode === "tree" || mode === "flower" || mode === "lantern") {
      const my = seeds.find((s) => s.id === mine);
      if (!my) return;
      if (Math.hypot(x - my.x, y - my.y) > radiusOf(effAge(my, seeds, clock())) + 3)
        return setMsg(t.nearOnly);
      if (!buildable(terrain(x, y)) || sitzAt(x, y)) return setMsg(t.noGrow);
      const { data, error } = await supabase
        .from("plantings")
        .insert({ seed_id: my.id, kind: mode, x, y })
        .select()
        .single();
      if (data) setPlantings((p) => [...p, data as Planting]);
      else if (/(seat|site) reserved/.test(error?.message ?? "")) setMsg(t.noGrow); // eine eben gebaute Burg (0232)
    }
  };

  /** The database refused this map as full (realm_full): continue the founding on the next map of the chain with room, reusing openRealm and loadRealm. */
  const moveOnFromFullRealm = async () => {
    const from = realmRef.current;
    setMsg(t.realmFull.moving);
    try {
      // same read as the initial map choice; the refused map is skipped even if this count lags behind
      const rows = await allRows<{ id: string; realm: string }>(() => supabase.from("seeds").select("id, realm").in("realm", REALMS));
      const counts = new Map<string, number>();
      for (const x of rows.data) counts.set(x.realm, (counts.get(x.realm) ?? 0) + 1);
      const next = nextOpenRealm(from, (q) => counts.get(q) ?? 0);
      if (!next) { setMode("look"); return setMsg(t.realmFull.none); }
      await loadRealmRef.current?.(next);
      if (realmRef.current !== next) { setMode("look"); return setMsg(t.realmFull.fail); }
      setMode("seed");
    } catch { setMode("look"); setMsg(t.realmFull.fail); }
  };

  /** Planting only after the player confirms the spot on the parchment. */
  const plantNow = async () => {
    if (!plantAsk || !userId) return;
    const [x, y] = plantAsk;
    setPlanting(true);
    // AP3-14 (L1): the trusted server checks the spot (canPlant + long-term building land of every village it touches) and
    // hands out the village id with a founding certificate; the database accepts the insert only with it. A village founded
    // nearby in between makes the certificate stale ('founding stale'): one fresh certificate, one more try.
    const insertWithCert = async () => {
      let cert: { ok: true; id: string } | { ok: false; error: string };
      try { cert = await foundFn({ data: { realm, x, y } }); } catch { return { data: null, error: null, refused: "fail" }; }
      if (!cert.ok) return { data: null, error: null, refused: cert.error };
      const r = await supabase
        .from("seeds")
        .insert({ id: cert.id, name: form.name.trim(), owner: form.owner.trim(), mayor_gender: form.gender || null, x, y, hue: Math.floor(Math.random() * 360), user_id: userId, realm })
        .select()
        .single();
      return { ...r, refused: null as string | null };
    };
    let res = await insertWithCert();
    if (res.error?.message?.includes("founding stale")) res = await insertWithCert();
    if (res.error?.message?.includes("founding stale")) res = { data: null, error: null, refused: "stale" };
    const { data, error } = res;
    setPlanting(false);
    if (res.refused) { setPlantAsk(null); return setMsg(res.refused === "bauplatz" ? ZWILLINGSBAU_GRUENDUNG[lang] : plantError(t, res.refused)); }
    // the chosen spot is map-specific and no longer held; the form (town, mayor, address) is kept
    const full = isRealmFull(error);
    setPlantAsk(null);
    setPtr(null);
    setHover(null); st.current.hover = null;
    // a full map keeps the founder in seed mode so they can place the village on the next map
    setMode(full ? "seed" : "look");
    if (error?.code === "23505") { setTab(null); return setMsg(t.alreadyHave); }
    if (full) return moveOnFromFullRealm();
    if (error || !data) return setMsg(t.plantFail);
    setHome(data as Seed);
    setSeeds((s) => [...s, data as Seed]);
    setTab(null);
    focus(x, y);
    setMsg(t.planted(data.name)); jingle("fanfare");
    if (!localStorage.getItem(`samenland-intro-seen-${data.id}`)) { localStorage.setItem(`samenland-intro-seen-${data.id}`, "1"); setIntroOpen(true); }
    // invited newcomer: both villages receive the friend bonus (checked by the database)
    const ref = localStorage.getItem("samenland-ref");
    if (ref) {
      localStorage.removeItem("samenland-ref");
      const { data: refSeed, error: re } = await supabase.rpc("claim_invite", { _seed: data.id, _code: ref });
      if (!re && refSeed) {
        const now0 = new Date().toISOString();
        setClaims((c) => [...c, ...referralClaims([{ id: `local-${data.id}`, referrer_seed: "", referee_seed: data.id, reward: 50, created_at: now0 }])]);
        setMsg(`${t.planted(data.name)} ${t.quests.got(50)}`); setTimeout(() => jingle("coins"), 900);
      }
    }
  };

  const my = seeds.find((s) => s.id === mine);
  const certifyFn = fresh(useServerFn(certifyMyRank));
  const foundFn = fresh(useServerFn(certifyMyFounding));
  const marketFn = useServerFn(holdMarketSale);
  const nothilfeFn = fresh(useServerFn(callNothilfe));
  const decideFn = fresh(useServerFn(decideEncounter));
  // M2: the sync follows the village's OWN money rows (count and sum per source), not the map-wide lists — another
  // village's purchase, gift or answer and a reload with the same rows leave the signature as it is
  const treasurySig = useMemo(() => treasurySignature(my?.id, { purchases, gifts, encounters, works, moves, claims }), [my?.id, purchases, gifts, encounters, works, moves, claims]);
  const syncTrigger = useRef(new SyncTrigger());
  const { accounting, setAccounting, refreshAccounting, refreshTreasury, spent, early } = useTreasurySync(my, userId, [syncTrigger.current.key(my?.id, my?.realm, treasurySig, late)]);
  earlyRef.current = early;
  useEffect(() => {
    // only a new answer for this village with different roads changes the seed list (a failed sync keeps the last known ones)
    if (!accounting || !my || accounting.seed !== my.id) return;
    const roads = accounting.roadArchive ?? [];
    setOwnRoads((prev) => (sameArchivedRoads(prev && prev.seed === accounting.seed ? prev.roads : [], roads) && (prev === null || prev.seed === accounting.seed) ? prev : { seed: accounting.seed, roads }));
  }, [accounting, my]);
  // the own sync just booked village days of a coupled map: show them at once
  const newDays = accounting?.fortschritt?.tage ?? 0;
  useEffect(() => {
    if (newDays > 0) void ladeZuzug(realmRef.current).then(setZulassungen, () => { /* the last booked state stays */ });
  }, [accounting, newDays]);
  // Wirtschaft Paket 1: wood and stone as the database books them; the quote only shows what the guard will charge
  const { res, refreshResources } = useResources(my, userId, [purchases]);
  // Gemeindebauten (P2): stages and quota as the database books them; refreshed with every resource booking
  const foodLage = useVersorgungslage(my?.id, ui2 && area === "dorf" && dtab === "lage" && !!my?.user_id && my.user_id === userId && zuzugLaeuft(my.realm, zulassungen.length), [purchases, zulassungen]);
  const { civic, quota: civicQuota, refreshCivic } = useCivic(my, userId, [purchases, res]);
  // Stiftungen (P4): overview and the three player actions; asks nothing before stiftSince (only the lab map is active, migration 0169)
  // the overview is read by the Stiftung card alone (build drawer, "Projekte"): while it shows, the hook also reads when
  // it opens, when the tab comes back and at the next known instant — its locks and days left go stale by time alone
  const stiftCardOpen = tab === "build" && (!ui2 || btab === "projekte") && !!res?.active;
  const { stift, refreshStiftung, stiftOpen, stiftDeposit, stiftClose } = useStiftung(my, userId, [purchases, res, civic], stiftCardOpen);
  const quoteIn = (r: typeof res, item: string) => {
    // FT2-1: material of a title follows its price at the moment of purchase (0 Mark → no material from ft21Since)
    const need = r?.active ? materialOf(item, my?.realm, clock()) : null;
    // a finished Waage 1 makes every Kontor price 15 % cheaper, an endowed Waage (P4) another 15 % (DB resource_kontor_at)
    return need == null || !r?.active ? null : kontorQuote(need, { wood: r.wood.stock, stone: r.stone.stock }, r.site ?? null, my ? waageFactor(my, clock()) : false);
  };
  const matQuote = (item: string) => quoteIn(res, item);
  const kontorOf = (item: string) => matQuote(item)?.cost ?? 0;
  /** Paket B (O2): a pending refusal (wedding settlement outstanding) syncs once and retries the action at most once;
   *  nothing else is ever retried here, so an action with an unknown outcome (timeout) is never sent twice. */
  const syncSettlement = () => refreshAccounting();
  const pendingMsg = () => SETTLEMENT_T[lang].pending;
  /** Every money action passes here: it books outstanding tax first and releases the action only with a confirmed,
   *  settled server balance for this village. No answer, a failed sync or an open settlement blocks it (the server guard
   *  still judges the price itself). */
  const prepareSpend = async () => {
    const r = await refreshAccounting();
    if (confirmedBalance(r, my?.id) != null) return true;
    setMsg(r?.pending ? pendingMsg() : t.buyFail); return false;
  };
  // every paid action runs inside `booking`: BookingNote shows from the click on that the server is still at work
  const { busy: isBooking, booking } = useBooking();
  const startWalk = () => { if (!my) return; setTab(null); setWho(null); setPlace(null); setPlacing(null); setWalk(true); };
  const wasWalk = useRef(false);
  // ---- knight story (components/ritter): this file only says where the mayor is and carries out what the story asks for
  const ritterApi = useRef<RitterApi | null>(null);
  const storyEvents = useRef<readonly { at: number; text: string }[]>([]);
  const sendStory = fresh(useServerFn(actInStory));
  const storySend = useRef((q: ActionRequest) => sendStory({ data: { ...q } }));
  const storyNow = () => { const S = st.current, me = S.seeds.find((x) => x.id === S.mine); if (!me) return null; const nw = clock(), tw = townOf(me, S.seeds, nw); return { me, nw, tw, mayor: tw.people.find((q) => q.role === "mayor") }; };
  const story = useRef({
    /** Tiles by the mayor's seat where a visitor of the story can stand (as the prince's messenger does, render.ts). */
    square: () => {
      const s = storyNow(); if (!s) return [];
      const [hx, hy] = seatTile(s.me), out: [number, number][] = [];
      for (const [ox, oy] of [[1, 3], [3, 1], [2, 3], [3, 2], [-1, 3], [3, -1], [0, 4], [4, 0], [3, 3], [-2, 3], [4, 2], [2, 4]] as const) {
        const x = hx + ox, y = hy + oy, k = structureView(x, y, st.current.seeds, s.nw)?.kind;
        if (!isWater(terrain(x, y)) && (!k || ["path", "street", "avenue", "square"].includes(k))) out.push([x, y]);
      }
      return out.length ? out : [[hx, hy + 2]] as [number, number][];
    },
    home: () => { const s = storyNow(); if (!s?.mayor) return true; const q = poseOf(s.mayor, s.tw, st.current.seeds, s.nw); return Math.hypot(q.x - s.me.x, q.y - s.me.y) <= radiusOf(effAge(s.me, st.current.seeds, s.nw)) + 6; },
    hour: () => worldHour(clock()),
    dayStart: () => worldDayStart(clock()),
    measurer: () => { const s = storyNow(), has = (...j: string[]) => !!s?.tw.people.some((q) => j.includes(q.job)); return has("sawyer", "crafter") ? "carpenter" as const : has("smith") ? "smith" as const : "elder" as const; },
    rideTo: (x: number, y: number) => {
      const s = storyNow(); if (!s?.mayor) return;
      setTab(null); setWho(null); setPlace(null); setPlacing(null);
      const w = { me: s.mayor, town: s.tw, seeds: st.current.seeds, now: s.nw }, q = poseOf(w.me, w.town, w.seeds, w.now), [ix, iy] = iso(q.x, q.y);
      if (Math.hypot(ix - cam.current.x, iy - cam.current.y) > 900) { cam.current.x = ix; cam.current.y = iy; }
      flight.current = null; glide.current = null; fling.current = { vx: 0, vy: 0, t: performance.now() };
      ride.current = startRide(w, [x, y], Math.max(LOOK_TOWN, Math.min(LOOK_PERSON, target.current.zoom)), window.matchMedia("(prefers-reduced-motion: reduce)").matches);
      camFree.current = false; setRiding(true); setWalk(true);
    },
    showMark: () => {
      const s = storyNow(), k = markCorner(); if (!s || !k) return;
      const wide = canvasRef.current?.clientWidth ?? 1000, b: [number, number] = [k[0] + MARK_W / 2, k[1] + MARK_H / 2], z1 = Math.min(1.2, Math.max(0.5, wide / 2100));
      setTab(null); setWho(null); setPlace(null); setPlacing(null); camFree.current = true; glide.current = null; fling.current = { vx: 0, vy: 0, t: performance.now() };
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { lookAlong({ x: b[0], y: b[1], zoom: z1 }); return; }
      flight.current = { a: [s.me.x, s.me.y], b, z0: Math.max(MIN_ZOOM, Math.min(LOOK_TOWN, target.current.zoom)), z1, ms: 0 };
    },
    guideTo: (x: number, y: number) => { const s = storyNow(); if (s?.mayor && commandMayor(s.mayor, s.tw, st.current.seeds, s.nw, [x, y])) camFree.current = false; },
    onChronicle: (ev: readonly { at: number; text: string }[]) => { storyEvents.current = ev; },
  });
  useEffect(() => { setOwnMayor(my?.id ?? null); }, [my?.id]);
  const stopRide = () => { if (ride.current) { ride.current = null; dropRide(); setRiding(false); } };
  /** Cuts the ride short: he stands at the fork at once. */
  const skipRide = () => {
    const r = ride.current, s = storyNow(); if (!r || !s?.mayor) return;
    endRide(r, { me: s.mayor, town: s.tw, seeds: st.current.seeds, now: s.nw });
    lookAlong({ x: r.goal[0], y: r.goal[1], zoom: r.zoom });
    camFree.current = false; ride.current = null; setRiding(false);
  };
  useEffect(() => { if (!walk) stopRide(); }, [walk]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { if (ride.current) { ride.current = null; dropRide(); } flight.current = null; }, [realm, my?.id]);
  useEffect(() => { setStrollHold(walk); if (wasWalk.current && !walk) { if (my) { const nw = clock(), tw = townOf(my, seeds, nw), me = tw.people.find((q) => q.role === "mayor"); if (me) parkMayor(me, tw, seeds, nw); } target.current = { ...target.current, zoom: Math.min(maxZoom(false), target.current.zoom) }; } wasWalk.current = walk; }, [walk]);
  const findMayor = () => {
    if (!my) return; const nw = clock(), tw = townOf(my, seeds, nw), me = tw.people.find((q) => q.role === "mayor"); if (!me) return focus(my.x, my.y);
    const z = poseOf(me, tw, seeds, nw);
    // camera far from the mayor: activate him in place, so the player picks a goal without losing the view
    const [ix, iy] = iso(z.x, z.y), c = cam.current, cv = canvasRef.current;
    const off = Math.hypot((ix - c.x) * c.zoom, (iy - c.y) * c.zoom), half = Math.min(cv?.clientWidth ?? 800, cv?.clientHeight ?? 600) * 0.4;
    if (!walk && off > half) { setTab(null); setWho(null); setPlace(null); setPlacing(null); camFree.current = true; setWalk(true); return; }
    camFree.current = false; focus(z.x, z.y); setPlace(null); if (!walk) setWho(me);
  };
  const myCharter = my ? charters.find((c) => c.seed_id === my.id)?.path : undefined;
  const sealCharter = async () => {
    if (!my || !userId || !charterPick) return;
    const { data, error } = await supabase.from("charters").insert({ seed_id: my.id, user_id: userId, path: charterPick }).select("id, seed_id, path, created_at").single();
    if (error || !data) {
      // already sealed (e.g. on another device): refresh and close instead of a silent dead button
      if (error?.code === "23505") {
        setCharters(await mapRows(mapIds.current, (c) => supabase.from("charters").select("id, seed_id, path, created_at").in("seed_id", c)));
        setCharterOpen(false);
        return;
      }
      toast.error(t.charter.fail);
      return setMsg(t.charter.fail);
    }
    setCharters((s) => (s.some((x) => x.id === data.id) ? s : [...s, data]));
    bell(0); setCharterOpen(false); setMsg(t.charter.sealed(t.charter.paths[charterPick]![0]));
  };
  const myRoad = my ? firstRoads.find((f) => f.seed_id === my.id) : undefined;
  const openRoad = () => { const cs = my ? roadCandidates(my, seeds) : []; setRoadPick(cs.length === 1 ? cs[0]!.id : null); setTab(null); setRoadOpen(true); };
  const joinRoad = async (target: string) => {
    if (!my || !userId) return;
    const { data, error } = await supabase.from("first_roads").insert({ seed_id: my.id, user_id: userId, target_id: target }).select("id, seed_id, target_id, created_at").single();
    if (error || !data) return setMsg(error?.message?.includes("under construction") ? t.road.busyFail : t.road.fail);
    setFirstRoads((s) => (s.some((x) => x.id === data.id) ? s : [...s, data]));
    bell(0); setMsg(t.road.joined(seeds.find((s) => s.id === target)?.name ?? ""));
  };
  const sealRoad = async () => {
    if (!my || !userId || !roadPick) return;
    bell(0); setRoadOpen(false);
    const { data, error } = await supabase.from("first_roads").insert({ seed_id: my.id, user_id: userId, target_id: roadPick }).select("id, seed_id, target_id, created_at").single();
    if (error || !data) return setMsg(error?.message?.includes("under construction") ? t.road.busyFail : t.road.fail);
    setFirstRoads((s) => (s.some((x) => x.id === data.id) ? s : [...s, data]));
    setMsg(t.road.sealed(seeds.find((s) => s.id === roadPick)?.name ?? ""));
  };
  const decide = async (event: string, choice: string, cost: number) => {
    if (!my || !userId || encSaving.current) return;
    encSaving.current = true;
    // a paid answer needs a confirmed, settled chest first (prepareSpend); free and gaining answers never wait for it
    if (paysFromChest(cost) && !await prepareSpend()) { encSaving.current = false; setEncOpen(true); return; }
    // instant feedback: bell and close at once; the server confirms (or we reopen on a money refusal)
    bell(0); setEncOpen(false);
    // book outstanding tax first, but let the server guard judge the price — free choices must never be blocked here
    if (!paysFromChest(cost)) await refreshTreasury().catch(() => false);
    // the trusted server recomputes the open encounter and books the answer (M1: clients never insert encounters)
    // a thrown call (timeout, network) is never retried: its outcome is unknown; only a pending answer is
    // an auth refusal alone is retried once with a refreshed session (fresh): it is refused before anything is booked
    let fault: CallFault | null = null;
    const r = await retryOnPending(() => decideFn({ data: { seed: my.id, event, choice, client: CLIENT_PROTOCOL } }).catch((e: unknown) => { fault = callFault(e); return null; }), codePending, syncSettlement);
    encSaving.current = false;
    if (!r || !r.ok) {
      // already answered elsewhere or the question changed: reload instead of leaving a stale question open
      { const ids = mapIds.current; refreshMap(rtGate.current, () => mapRows(ids, (c) => supabase.from("encounters").select("*").in("seed_id", c)) as Promise<EncRow[]>,
        (rows) => setEncounters(snapRows(rows, (x) => onIds(mapIds.current, x.seed_id)))); }
      // poor or still pending: the question stays open for a later answer
      if (r?.code === "poor" || r?.code === "pending" || r?.code === "full" || r?.code === "pause" || r?.code === "store") setEncOpen(true);
      // the short code tells the cases apart for support: auth / net / server (the call threw) or the server's refusal code
      { const pt = ENCOUNTER_PACK[lang];
        if (r?.code === "full") return setMsg(pt.full);
        if (r?.code === "store") return setMsg(pt.storeFull);
        if (r?.code === "pause") { const u = pauseBis(event, choice, my.decisions ?? [], my.realm, clock()); return setMsg(pt.pause(u ? Math.max(1, Math.ceil((u - clock()) / 864e5)) : RES_PAUSE_DAYS)); } }
      return setMsg(r?.code === "pending" ? pendingMsg() : r?.code === "poor" ? t.poor : `${t.enc.fail} (${r?.code ?? fault ?? "server"})`);
    }
    const data = r.row;
    setEncounters((s) => (s.some((x) => x.id === data.id) ? s : [...s, data])); spent(data.cost);
    // Begegnungspaket, Dorffragen: a resource answer was booked into the store by the database
    if (resOf({ event, choice, cost: data.cost, at: Date.parse(data.created_at) }, my.realm)) void refreshResources();
    if (event === "nursery" && choice !== "pass") { startSapling(); } else setMsg(t.enc.done);
  };
  const twinsOfMine = my ? twinLinks(my, seeds, clock()).map((l) => (l.a.id === my.id ? l.b : l.a)) : [];
  const pactPartner = twinsOfMine.find((o) => pactPending(my!, o, seeds, clock()) === "vote") ?? null;
  const sealPact = async () => {
    if (!my || !userId || !pactPartner || !pactPick) return;
    const { data, error } = await supabase.from("twin_votes").insert({ seed_id: my.id, partner_id: pactPartner.id, user_id: userId, pact: pactPick }).select("id, seed_id, partner_id, pact, created_at").single();
    if (error || !data) return setMsg(t.twin.fail);
    setVotes((v) => [...v, data]); bell(0); setPactOpen(false);
  };
  // reserved tiles and planted trees decide whether there is a place at all (preview; the server decides)
  const baumfelder = useMemo(() => new Set(plantings.map((p) => p.y * MAP + p.x)), [plantings]);
  const twinPayFn = fresh(useServerFn(payMyTwinWork));
  const twinPayBusy = useRef(false);
  const payWorkOnce = async (o: Seed, work: WorkKind) => {
    if (!my || !userId || twinPayBusy.current) return;
    twinPayBusy.current = true;
    try { await payWork(o, work); } finally { twinPayBusy.current = false; }
  };
  const payWork = booking(async (o: Seed, work: WorkKind) => {
    if (!my || !userId) return;
    if (!await prepareSpend()) return;
    const since = platztauschSince(my.realm);
    if (since !== null) {
      // "Sperre zuerst": the server reserves the place and books the half in one transaction, or does neither (zwilling.server.ts)
      const stand = zwillingsbauZahlbar(my, o, seeds, clock(), baumfelder);
      if (stand === "voll") return setMsg(ZWILLINGSBAU_KEIN_PLATZ[lang]);
      if (stand === "frueh") return setMsg(ZWILLINGSBAU_FRUEH[lang](new Date(since).toLocaleDateString(lang)));
      let r: Awaited<ReturnType<typeof twinPayFn>>;
      try { r = await retryOnPending(() => twinPayFn({ data: { seed: my.id, partner: o.id, work } }), (q) => !q.ok && q.error === "pending", syncSettlement); } catch { return setMsg(t.twin.fail); }
      if (!r.ok) return setMsg(r.error === "pending" ? pendingMsg() : r.error === "poor" ? t.twin.poor : r.error === "noplace" ? ZWILLINGSBAU_KEIN_PLATZ[lang] : r.error === "early" ? ZWILLINGSBAU_FRUEH[lang](new Date(since).toLocaleDateString(lang)) : t.twin.fail);
      const { row, site } = r;
      setTwinSiteRows((s) => (s.some((q) => q.a_seed === site.a_seed && q.b_seed === site.b_seed) ? s : [...s, site]));
      setWorks((w) => (w.some((q) => q.id === row.id) ? w : [...w, row])); if (!works.some((q) => q.id === row.id)) spent(row.cost); tap();
      return;
    }
    const { data, error } = await retryOnPending(() => supabase.from("twin_works").insert({ seed_id: my.id, partner_id: o.id, user_id: userId, work }).select("id, seed_id, partner_id, work, cost, created_at").single(), dbPending, syncSettlement);
    if (error || !data) { const m = error?.message ?? ""; return setMsg(isSettlementPending(m) ? pendingMsg() : m.includes("not enough money") ? t.twin.poor : t.twin.fail); }
    setWorks((w) => [...w, data]); spent(data.cost); tap();
  });
  const myStats = my ? townStats(my, seeds, clock()) : null;
  const switchLang = (l: Lang) => {
    setLang(l);
    localStorage.setItem("samenland-lang", l);
    // signed-in players keep their choice on every device
    if (userId) void supabase.auth.updateUser({ data: { lang: l } });
  };
  const emailAuth = async () => {
    setMsg(null);
    const { email, password, signup } = auth;
    if (signup) {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: authReturn(window.location.origin, lang) },
      });
      if (error) return setMsg(error.message);
      if (!data.session) setMsg(t.checkMail);
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setMsg(t.authFail);
    }
  };
  const oauth = async (p: "google" | "apple") => {
    const r = await lovable.auth.signInWithOAuth(p, { redirect_uri: window.location.origin });
    if (r?.error) setMsg(t.authFail);
  };

  const now = !live && serverTime ? serverTime : clock();
  const owner = !!my && !!userId && my.user_id === userId;
  const decision = pickDecision({
    // newcomers first get their bearings: the road question waits for the first claimed task
    road: owner && !myRoad && claims.some((c) => c.seed_id === my!.id) && !links(seeds).some((l) => l.a.id === my!.id || l.b.id === my!.id) && roadCandidates(my!, seeds).length > 0,
    charter: owner && !myCharter && charterReady(my!.created_at, now),
    pact: owner && !!pactPartner,
    // visitors only come while someone watches: the tab must have been open and visible for a few minutes
    encounter: owner && (watching || encOpen) && !!pendingAll(my!, my!.decisions ?? [], now, effAge(my!, seeds, now), townRank(my!, seeds, Math.floor(now / 5000) * 5000)),
  }, (k) => (snooze[k] ?? 0) > now);
  const anyOpen = roadOpen || charterOpen || encOpen || pactOpen;
  const sealShown = !anyOpen && !decision.open && decision.due.length > 0;
  // "show on map" only steps aside briefly; the wax seal stays and reopens at once
  function later(k: DecisionKind, ms = 3.6e6) {
    setSnooze((m) => ({ ...m, [k]: Date.now() + ms }));
    if (k === "road") setRoadOpen(false); else if (k === "charter") setCharterOpen(false); else if (k === "pact") setPactOpen(false); else setEncOpen(false);
  }
  function reopen() { instantOpen.current = true; setSnooze({}); }
  // Village chronicle: derived from time since the last visit (per village, per device)
  const [chron, setChron] = useState<Chronicle | null>(null);
  const [chronOpen, setChronOpen] = useState(false);
  // top-right feather only appears while something new waits (chronicle news since last reading, unread gifts)
  const [chronRead, setChronRead] = useState<number | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [introOpen, setIntroOpen] = useState(false);
  const [welcome, setWelcome] = useState(false);
  const [tavernOpen, setTavernOpen] = useState(false);
  const [dmPeer, setDmPeer] = useState<string | null>(null);
  useEffect(() => { setTavernMusic(tavernOpen); }, [tavernOpen]);
  useEffect(() => () => setTavernMusic(false), []);
  const [chatUnread, setChatUnread] = useState(0);
  const [rollOpen, setRollOpen] = useState(false);
  // any window/drawer that floating banners must not cover
  const menuOpen = !!tab || settings || guideOpen || tavernOpen || rollOpen;
  // the tutorial parchment greets every visitor on their very first page load,
  // signed in or not, as soon as the loading screen has stepped aside
  const openGuide = () => {
    if (localStorage.getItem("samenland-guide-seen") || isLab()) return;
    localStorage.setItem("samenland-guide-seen", "1");
    setWelcome(true);
  };
  useEffect(() => { if (splashDone()) openGuide(); }, []);
  const [chronBanner, setChronBanner] = useState(false);
  const chronDone = useRef<string | null>(null);
  const myCharterPath = (s: typeof my) => s?.charter?.path;
  const titleOfPath = (s: typeof my, k: number) => { const path = myCharterPath(s); const male = path ? t.office.names[path]?.[k] : undefined; return male && path ? titleForm(lang, s?.mayor_gender as "m" | "w" | "d" | null, path, k, male) : male; };
  const titleName = (k: number) => titleOfPath(my, k) ?? t.office.title;
  /** Highest honorary title of a village head, or "" (display only). */
  const honour = (s: typeof my) => { const n = s ? titleOfSeed(s) : 0; return n > 0 ? titleOfPath(s, n - 1) ?? "" : ""; };
  /** Address the player's own head by gender and real settlement rank (display only). */
  const addr = (x: string) => addressMayor(x, lang, my?.mayor_gender as "m" | "w" | "d" | null, rankRef.current);
  const rankRef = useRef(0);
  const itemName = (item: string) => { if (item === SITZ) return SITZ_UI[lang].name; if (item === STEINGRUBE) return RESOURCE_T[lang].quarry; if (isCivicChain(item)) return CIVIC_T[lang].stages[civicPending.current?.stage ?? civicStagesOf(item)[0]!][0]; if (isCivicStage(item)) return CIVIC_T[lang].stages[item][0]; if (/^title[1-3]$/.test(item)) return titleName(+item.slice(5) - 1); const mk = monumentOf(item); return t.items[item]?.[0] ?? (mk ? t.items[`${mk}1`]![0] : item); };
  /** List price of a placeable purchase (bought building, monument step or Steingrube), without Kontor material. */
  /** D15: full price of a monument step for this village and what its instalments (`<step>:r<n>`) have already paid. */
  const monPrice = (step: string) => monumentStepPrice(step, my?.bought, my?.realm, clock());
  /** P2-B07: begonnen (Stufe oder erste Rate bezahlt) – der Rang sperrt das Monument danach nicht mehr */
  const monBegun = (key: string) => purchases.some((p) => p.seed_id === my?.id && (p.item === `${key}1` || p.item === `${key}1:r1`));
  const monPaid = (step: string) => monumentPaid(purchases.filter((p) => p.seed_id === my?.id), step);
  const monRest = (step: string) => Math.max(0, monPrice(step) - monPaid(step).paid);
  const placePrice = (item: string) => isCivicChain(item) || item === SITZ ? 0 : item === STEINGRUBE ? STEINGRUBE_PRICE : (MONUMENT_PRICE[item] != null ? monRest(item) : ITEMS[item as Item]);
  const fireName = (e: ChronEvent) => e.code === "fire" && e.kind ? " " + FIRE_HIT[lang][e.guarded ? "saved" : "hit"](t.kind[e.kind] ?? (t.kinds as Record<string, string>)[e.kind] ?? e.kind) : "";
  const chronLine = (e: ChronEvent) => e.code === "story" ? e.text : e.code === "knight" ? KNIGHT_HOME[lang].chron(PRINCELY[lang].sir((my as { mayor_gender?: string | null } | undefined)?.mayor_gender === "w"), my?.owner || my?.name || "") : e.code === "stage" ? t.chron.stage(t.stages[e.stage] ?? "") : e.code === "built" ? t.chron.built(t.kind[e.kind] ?? e.kind) : e.code === "bought" ? t.chron.built(itemName(e.item)) : e.code === "road" ? t.chron.road(e.other) : e.code === "twin" ? t.chron.twin(e.other) : e.code === "house" ? t.chron.house(t.kind[e.kind] ?? e.kind) : e.code === "family" ? t.chron.family : e.code === "houses" ? t.chron.houses(e.n) : e.code === "families" ? t.chron.families(e.n) : e.code === "wedding" ? t.chron.wedding(e.a, e.b) : e.code === "fire" ? (e.guarded ? t.chron.fireOut : t.chron.fire(e.dead)) + fireName(e) : e.code === "flood" ? t.chron.flood : e.code === "raid" ? (e.caught ? t.chron.caught : t.chron.raid(e.loss)) : e.code === "journeyman" ? t.chron.journeyman(e.name, t.job[e.craft]?.[e.sex === "f" ? 0 : 1] ?? e.craft, e.other) : e.code === "journeymen" ? t.chron.journeymen(e.n) : e.code === "bride" ? t.chron.bride(e.name, e.other, e.away) : e.code === "moved" ? t.chron.moved(e.name, e.other, e.away) : e.code === "letter" ? t.chron.letter(e.other) : e.code === "orphan" ? ORPHAN_FAREWELL[lang][e.choice === "adopt" ? 0 : 1] : t.chron.season(t.seasons[e.season]);
  useEffect(() => {
    if (!owner || !my || seeds.length === 0 || chronDone.current === my.id) return;
    chronDone.current = my.id;
    const k = `samenland-seen-${my.id}`, now = clock(), last = Number(localStorage.getItem(k) ?? 0);
    localStorage.setItem(k, String(now));
    const save = () => localStorage.setItem(k, String(clock()));
    window.addEventListener("pagehide", save);
    if (!last) return;
    const gap = now - last;
    if (gap < CHRON_BANNER) return;
    const c = withStory(withKnight(chronicle(my, seeds, last, now), knightAt.current.get(my.id)), storyEvents.current);
    setChron(c);
    if (gap >= CHRON_LETTER) setChronOpen(true);
    else setChronBanner(true);
  }, [owner, my?.id, seeds.length]);
  // Live celebrations: while the player watches, newly derived milestones open an illustrated parchment.
  const [fest, setFest] = useState<ChronEvent[]>([]);
  // mayor visits: the first walk into a neighbour town brings a welcome gift scaled by its size
  const visitSeen = useRef(new Set<string>());
  const visitFar = useRef(new Set<string>()); // villages that answered "too far": asked again when the mayor comes back
  const repeatVisits = useRef<string[]>([]);
  const visitFn = useRef<(o: Seed, my: Seed) => void>(() => {});
  const [visitNote, setVisitNote] = useState<string | null>(null);
  // audience at the prince's seat: offered while the strolling mayor stands on the estate
  const courtNear = useRef(false);
  /** Court figure the mayor was sent to by a click; acted on when he arrives. */
  const courtGoal = useRef<Errand | "audience" | null>(null);
  const courtArrive = useRef<(g: Errand | "audience") => void>(() => {});
  /** Stroll mode: the player scrolled the map away; the camera stops following until the mayor is sent off again. */
  const camFree = useRef(false);
  /** Mirrors camFree for the HUD: shows the "follow mayor" button while the camera roams freely. */
  const [camLoose, setCamLoose] = useState(false);
  const camLooseRef = useRef(false);
  const [nearCourt, setNearCourt] = useState(false);
  const [audience, setAudience] = useState<AudienceHost | null>(null);
  const princelyRows = useRef<PrincelyRow[]>([]);
  // the rows live in a ref (shared with the renderer); this bump re-renders the HUD decree card whenever they change
  const [, bumpPrince] = useState(0);
  // Hofdienst: errands done for the open "court" decree (owner-only rows, mirrors DB princely_errand)
  const errandDone = useRef<{ task_id: string; errand: string }[]>([]);
  const errNear = useRef<Errand | null>(null);
  const [nearErrand, setNearErrand] = useState<Errand | null>(null);
  const [errandNote, setErrandNote] = useState<string | null>(null);
  const [, bumpErrand] = useState(0);
  const courtTask = (seedId: string) => { const o = openTaskOf(princelyRows.current, seedId); return o && o.task === "court" ? o : null; };
  // epoch of the map load that asked: a superseded load never writes late errands. Only a signed-in player is asked (the rows are
  // owner-only: a guest has none, and without a read right the request would fail); a failed read keeps what is shown and never
  // touches the map load (loadErrandRows resolves always).
  const loadErrands = (epoch: number, uid: string | null) => {
    void loadErrandRows<ErrandRow>({
      uid, ids: mapIds.current, read: (ids) => mapRows<ErrandRow>(ids, (c) => errandQuery(supabase, c)),
      isCurrent: () => rtGate.current.isCurrent(epoch),
      apply: (data) => { errandDone.current = data; errNear.current = null; bumpErrand((n) => n + 1); },
    });
  };
  const doErrand = async (seedId: string, e: Errand) => {
    const P = PRINCELY[lang], ct = courtTask(seedId);
    if (!ct) return;
    const rpc = supabase.rpc.bind(supabase) as unknown as (f: string, a: Record<string, string>) => PromiseLike<{ data: number | null; error: unknown }>;
    const { data, error } = await rpc("princely_errand", { _seed: seedId, _errand: e });
    if (error || data == null || data < 0) { setErrandNote(P.fail); return; }
    if (!errandDone.current.some((r) => r.task_id === ct.id && r.errand === e)) errandDone.current = [...errandDone.current, { task_id: ct.id, errand: e }];
    errNear.current = null; setNearErrand(null); bumpErrand((n) => n + 1);
    setErrandNote(P.errand[e][1] + (data >= ERRANDS.length ? " " + P.errandReady : ""));
    jingle(data >= ERRANDS.length ? "fanfare" : "coins");
  };
  courtArrive.current = (gl) => { if (!my) return; if (gl === "audience") { setAudience(audienceHost(worldHour(clock()))); jingle("fanfare"); } else void doErrand(my.id, gl); };
  const knights = useRef<Set<string>>(new Set());
  /** When each knighted village received the accolade (DB knighthoods.created_at): chronicle entry and homecoming. */
  const knightAt = useRef<Map<string, number>>(new Map());
  const [, bumpKnight] = useState(0);
  const kneel = async (seedId: string, female: boolean) => {
    const P = PRINCELY[lang];
    const rpc = supabase.rpc.bind(supabase) as unknown as (f: string, a: Record<string, string>) => PromiseLike<{ data: string | null; error: unknown }>;
    // princely_knight changes the game for good: the gate shuts with the first click, before the request leaves, so a
    // second click (or a slow answer) never sends a second one. It opens again only when the call failed.
    const r = await knightOnce(knightDoor.current, () => rpc("princely_knight", { _seed: seedId }));
    if (!r) return;
    const { data, error } = r;
    if (error || !data) { setDecree(P.fail); return; }
    if (data === "not_yet") { setDecree(P.notYet); return; }
    setDecree(P.dubbed(P.sir(female)));
    const mount = () => { knights.current = new Set([...knights.current, seedId]); if (!knightAt.current.has(seedId)) knightAt.current.set(seedId, clock()); setKnights(knights.current); bumpKnight((n) => n + 1); };
    // 'already' (knighted in another browser) confirms the horse without a second ceremony
    if (data !== "knighted") { mount(); jingle("fanfare"); return; }
    // the accolade is a feast of its own: the audience window makes way for the scene at court (accolade.ts) — the mayor
    // walks up to the prince, kneels, is dubbed — and only then for the horse and the parchment. The knighthood is
    // already booked; the scene only delays what is shown.
    setAudience(null);
    const want: AccoladeWant = { seedId, female, started: 0, walk: null };
    // the parchment is owed from now on, also across a reload during the walk or the scene (knight-fest-pending.ts)
    noteKnightFest({ seedId, female });
    // an end before the scene began (stroll left during the walk, no way to the prince) still gets its fanfare
    accoladeEnd.current = () => { window.clearTimeout(accoladeGuard.current); if (!want.started) jingle("stage"); accoladeWant.current = null; setAccolading(false); holdMayor(false); endAccolade(); mount(); setKnightFest({ seedId, female }); };
    accoladeWant.current = want; setAccolading(true);
    // whatever happens to the stroll loop: the horse and the parchment come, and the mayor is never left held. This first
    // limit only covers the loop never taking the scene up; once the walk is ordered the limit follows its real length.
    armAccoladeGuard(want, 8000);
  };
  useEffect(() => () => { window.clearTimeout(accoladeGuard.current); holdMayor(false); endAccolade(); }, []);
  /** The accolade scene in progress: wanted since (walking up), started at (0 = not yet). Driven by the stroll loop. */
  type AccoladeWant = { seedId: string; female: boolean; started: number; walk: Approach | null };
  const accoladeWant = useRef<AccoladeWant | null>(null);
  const accoladeGuard = useRef<number | undefined>(undefined);
  /** Homecoming of the new knight (homecoming.ts): has he been away from the village, and where his seat is while the line stands. */
  const homeAway = useRef({ away: false });
  /** The line shown when the bells ring for the new knight — a note of its own with a bell, not the gift note with its coin. */
  const [homeNote, setHomeNote] = useState<string | null>(null);
  useEffect(() => { if (!homeNote) return; const h = setTimeout(() => setHomeNote(null), 12000); return () => clearTimeout(h); }, [homeNote]);
  const homeSeat = useRef<[number, number] | null>(null);
  const homeFn = useRef<(s: Seed, tw: ReturnType<typeof townOf>, me: Person, from: [number, number]) => void>(() => {});
  homeFn.current = (s, tw, me, from) => {
    const nw = clock();
    noteWelcomedHome(s.id); // once — also when the village is too small for a line
    const plan = planHomecoming(s, tw, seeds, nw, from, (p) => poseOf(p, tw, seeds, nw));
    if (plan) { startHomecoming(plan, nw); homeSeat.current = seatFront(s, tw, seeds); }
    festivePeal();
    setHomeNote(KNIGHT_HOME[lang].home(s.name, PRINCELY[lang].sir((s as { mayor_gender?: string | null }).mayor_gender === "w"), s.owner || s.name));
    void me;
  };
  /** "Return home" as a new knight: instead of ending the stroll he rides in from the village's edge to his seat. False: nothing owed, go home as usual. */
  const rideHome = (): boolean => {
    if (!my || !knights.current.has(my.id)) return false;
    const nw = clock();
    if (!homecomingOwed(knightAt.current.get(my.id), welcomedHome(my.id), worldHour(nw))) return false;
    const tw = townOf(my, seeds, nw), me = tw.people.find((q) => q.role === "mayor"); if (!me) return false;
    const q = poseOf(me, tw, seeds, nw), rad = radiusOf(effAge(my, seeds, nw));
    const gate = entryTile(my, tw, seeds, rad, [q.x, q.y]); if (!gate) return false;
    const seat = seatFront(my, tw, seeds);
    setMounted(true); holdMayor(false);
    placeMayor(me, gate[0], gate[1], [my.x - gate[0] || 0.01, my.y - gate[1]]);
    if (!commandMayor(me, tw, seeds, nw, seat)) return false;
    camFree.current = false; homeAway.current.away = false;
    homeFn.current(my, tw, me, gate);
    return true;
  };
  useEffect(() => () => endHomecoming(), []);
  const armAccoladeGuard = (want: AccoladeWant, ms: number) => { window.clearTimeout(accoladeGuard.current); accoladeGuard.current = window.setTimeout(() => { if (accoladeWant.current === want) accoladeEnd.current(); }, ms); };
  const armGuardRef = useRef(armAccoladeGuard); armGuardRef.current = armAccoladeGuard;
  const knightDoor = useRef(knightGate());
  const accoladeEnd = useRef<() => void>(() => {});
  const [knightFest, setKnightFest] = useState<{ seedId: string; female: boolean } | null>(null);
  /** True from the knighting until the scene has ended: the audience button stays away meanwhile. */
  const [accolading, setAccolading] = useState(false);
  const closeKnightFest = () => { noteKnightFest(null); setKnightFest(null); };
  // a reload during the walk or the scene: the parchment that was owed opens now
  useEffect(() => { const owed = owedKnightFest(my?.user_id === userId ? my?.id : null); if (owed && !accoladeWant.current) setKnightFest((v) => v ?? owed); }, [my?.id, my?.user_id, userId]);
  const [decree, setDecree] = useState<string | null>(null);
  /** Courier: the prince's messenger rides into the own village, so decrees no longer need a trip to court (DB princely_audience has no location check). */
  const [herald, setHerald] = useState(false);
  const [, bumpHerald] = useState(0);
  /** Is the messenger in the village (riding in or waiting)? Derived by heraldVisit, the same visit the map draws. */
  /** "Let the decrees rest": local only (presentation), cleared by asking at court. */
  const [quiet, setQuiet] = useState<string[]>([]);
  useEffect(() => { try { setQuiet(JSON.parse(localStorage.getItem("samenland-herald-quiet") ?? "[]")); } catch { /* ignore */ } }, []);
  useEffect(() => { setHeraldQuiet(new Set(quiet)); }, [quiet]);
  const setQuietFor = (seedId: string, on: boolean) => setQuiet((q) => { const n = on ? [...new Set([...q, seedId])] : q.filter((x) => x !== seedId); try { localStorage.setItem("samenland-herald-quiet", JSON.stringify(n)); } catch { /* ignore */ } return n; });
  const heraldDue = (seedId: string) => { if (quiet.includes(seedId)) return false; const v = heraldVisit(princelyRows.current, seedId, clock()); return !!v && v.phase !== "leave"; };
  const openHerald = () => { setDecree(null); setHerald(true); jingle("fanfare"); };
  /** Tap on the own village's messenger (screen spot from the last frame). */
  const heraldHit = (e: { clientX: number; clientY: number }) => {
    const me = my && my.user_id === userId ? heraldSpots.get(my.id) : undefined; if (!me || !canvasRef.current) return false;
    const r = canvasRef.current.getBoundingClientRect(), c = cam.current;
    const wx = (e.clientX - r.left - r.width / 2) / c.zoom + c.x, wy = (e.clientY - r.top - r.height / 2) / c.zoom + c.y;
    return Math.hypot(me.x - wx, me.y - 6 - wy) < Math.max(7, 18 / c.zoom);
  };
  const askDecree = async (seedId: string) => {
    const P = PRINCELY[lang];
    setQuietFor(seedId, false);
    const rpc = supabase.rpc.bind(supabase) as unknown as (f: string, a: Record<string, string>) => PromiseLike<{ data: string | null; error: unknown }>;
    const { data, error } = await rpc("princely_audience", { _seed: seedId });
    if (error || !data) { setDecree(P.fail); return; }
    const sel = (supabase as unknown as { from: (t: string) => { select: (c: string) => { eq: (k: string, v: string) => PromiseLike<{ data: unknown[] | null }> } } }).from("princely_tasks").select("id, seed_id, step, task, reward, accepted_at, done_at").eq("seed_id", seedId);
    const rows = ((await sel).data ?? []) as PrincelyRow[];
    const prevDone = new Set(princelyRows.current.filter((r) => r.done_at).map((r) => r.id));
    princelyRows.current = [...princelyRows.current.filter((r) => r.seed_id !== seedId), ...rows]; setHeraldRows(princelyRows.current); bumpPrince((n) => n + 1);
    const fresh = rows.filter((r) => r.done_at && !prevDone.has(r.id));
    if (fresh.length) { setClaims((c) => [...c, ...princelyClaims(fresh)]); jingle("coins"); }
    const open = openTaskOf(rows, seedId), last = [...rows].sort((a, b) => b.step - a.step)[0];
    const txt = (k: string) => (open && k === open.task && k !== "court" ? edictText(lang, open.step) : null) ?? P.task[k as PrincelyKind] ?? k;
    const me = st.current.seeds.find((x) => x.id === seedId), reach = open?.task === "visit" && me ? ` ${reachLine(me)}` : "";
    setDecree(data === "done" ? P.done(last?.reward ?? 0) : data === "new" && open ? P.newTask(txt(open.task), open.reward) + reach : data === "open" && open ? P.open(txt(open.task)) + reach : data === "all" ? (knights.current.has(seedId) ? P.knighted : audience === "herald" ? KNIGHT_HOURS_TEXT[lang](PRINCE_HOURS[0], PRINCE_HOURS[1]) : P.all) : P.rest);
    if (data === "done" || data === "new") bumpHerald((n) => n + 1);
  };
  const swapDecree = async (seedId: string) => {
    const P = PRINCELY[lang];
    const rpc = supabase.rpc.bind(supabase) as unknown as (f: string, a: Record<string, string>) => PromiseLike<{ data: string | null; error: unknown }>;
    const { data, error } = await rpc("princely_swap", { _seed: seedId });
    if (error || !data) { setDecree(P.fail); return; }
    if (data === "swapped") { princelyRows.current = princelyRows.current.map((r) => r.seed_id === seedId && !r.done_at ? { ...r, task: "court", accepted_at: new Date().toISOString() } : r); errNear.current = null; bumpErrand((n) => n + 1); setHeraldRows(princelyRows.current); bumpPrince((n) => n + 1); }
    setDecree(data === "swapped" ? P.swapped : data === "wait" ? P.wait : P.open(P.task.court));
  };
  useEffect(() => { if (!audience && !herald) setDecree(null); }, [audience, herald]);
  // ---- wayside encounters on the stroll: rare, derived placement; only "met" marks are kept in this browser ----
  const [way, setWay] = useState<Wayside | null>(null);
  const [wayNode, setWayNode] = useState<string | null>(null);
  const [talk, setTalk] = useState<{ village: string; trade: Trade; who: number; sex: "m" | "f"; start: TalkNode | "gast" } | null>(null);
  useEffect(() => { if (!walk) setTalk(null); }, [walk]);
  useStrollMemory(userId, walk);
  const wayRef = useRef<Wayside | null>(null);
  const wayPath = useRef<string[]>([]); // the answers given in the open conversation
  /** "Something stirs by the wayside": shown once for each encounter that comes into sight during the stroll. */
  const [wayHint, setWayHint] = useState(false);
  const wayHinted = useRef<string | null>(null);
  useEffect(() => {
    const id = wayHintDue(wayHinted.current, walk ? way : null, !!wayNode);
    if (id) { wayHinted.current = id; setWayHint(true); const h = setTimeout(() => setWayHint(false), WAY_HINT_MS); return () => clearTimeout(h); }
    if (!walk || !way || wayNode) setWayHint(false);
    return undefined;
  }, [walk, way, wayNode]);
  /** Tapped the hint: the mayor walks over to the encounter (it may be off the screen). */
  const wayGo = () => {
    const w = wayRef.current, my = seeds.find((x) => x.id === mine); setWayHint(false);
    if (!w || !my) return;
    const nw = clock(), tw = townOf(my, seeds, nw), mp = tw.people.find((q) => q.role === "mayor");
    if (mp && commandMayor(mp, tw, seeds, nw, [w.x + 1, w.y])) camFree.current = false;
  };
  useEffect(() => {
    if (!walk) { wayRef.current = null; setWay(null); setWayNode(null); setWayside(null); return; }
    const tick = () => {
      if (wayNode) return;
      // where the mayor really is — from his pose, not from the figures last painted: zoomed out to the whole map
      // no figures are painted, and the encounters used to stop appearing there
      const sd = st.current.seeds, own = sd.find((x) => x.id === mine); if (!own) return;
      const nw = clock(), tw = townOf(own, sd, nw), mp = tw.people.find((q) => q.role === "mayor"); if (!mp) return;
      const mq = poseOf(mp, tw, sd, nw);
      // chance encounters stay out of the march: its people have their own scenes
      const mem = readWayMem(userId), w = hutNear(mq.x, mq.y, nw, mem, sd) ?? waysideNear(mq.x, mq.y, nw, mem, (x, y) => !inMark(x, y) && freeLand(x, y, sd, nw));
      if (w?.id !== wayRef.current?.id || w?.key !== wayRef.current?.key) {
        wayRef.current = w; setWay(w);
        setWayside(w ? { x: w.x, y: w.y, fig: WAYSIDE[w.key].fig, carry: (WAYSIDE[w.key] as { carry?: string }).carry, prop: WAY_PROP[w.key], sd: Math.abs((w.x * 977 + w.y * 131) | 0) } : null);
      }
    };
    tick(); const h = setInterval(tick, 2000); return () => clearInterval(h);
  }, [walk, mine, userId, wayNode]);
  const wayLeave = () => { const w = wayRef.current; if (w) markMet(userId, w.key, clock(), wayPath.current, w.place); wayRef.current = null; setWay(null); setWayNode(null); setWayside(null); };
  /** Tapped the wayside figure: talk when the mayor stands close, otherwise walk over first. */
  const wayTap = (e: React.PointerEvent) => {
    const w = wayRef.current, f = lastWayside[0]; if (!w || !f) return false;
    const r = canvasRef.current!.getBoundingClientRect(), c = cam.current;
    const wx = (e.clientX - r.left - r.width / 2) / c.zoom + c.x, wy = (e.clientY - r.top - r.height / 2) / c.zoom + c.y;
    if (Math.hypot(f.x - wx, f.y - 3 - wy) > Math.max(w.key === "huette" ? 12 : 6, 22 / c.zoom)) return false;
    const me = lastPeople.find((o) => o.q.p.role === "mayor" && o.q.p.seed.id === mine);
    if (me && Math.hypot(me.q.x - w.x, me.q.y - w.y) <= 3.5) { wayPath.current = []; setWayNode(wayStart(w.key, readWayMem(userId), w.place)); return true; }
    const my = seeds.find((x) => x.id === mine);
    if (my) { const nw = clock(), tw = townOf(my, seeds, nw), mp = tw.people.find((q) => q.role === "mayor"); if (mp) commandMayor(mp, tw, seeds, nw, [w.x + 1, w.y]); }
    setMsg(w.key === "huette" ? HUT_UI[lang].far : WAYSIDE_TEXT[lang].ui.far);
    return true;
  };
  useEffect(() => { if (!walk) { courtGoal.current = null; courtNear.current = false; setNearCourt(false); setAudience(null); errNear.current = null; setNearErrand(null); if (accoladeWant.current) accoladeEnd.current(); } }, [walk]);
  useEffect(() => { if (!errandNote) return; const h = setTimeout(() => setErrandNote(null), 9000); return () => clearTimeout(h); }, [errandNote]);
  useEffect(() => { if (!visitNote) return; const h = setTimeout(() => setVisitNote(null), 9000); return () => clearTimeout(h); }, [visitNote]);
  // the Prince's "visit" decree: players cannot see tile distances, so every place that shows the decree names the
  // villages a visit counts in (visit-reach.ts)
  const visitDecree = (sid: string) => openTaskOf(princelyRows.current, sid)?.task === "visit";
  /** How the open decree `o` of village `sid` is met right now (princely.ts decreeMetBy), from the rows the client holds. */
  const decreeWay = (o: PrincelyRow, sid: string) => {
    const mineC = claims.filter((c) => c.seed_id === sid);
    return decreeMetBy(o.task, o.accepted_at, {
      purchases: purchases.filter((x) => x.seed_id === sid && countsAsBuilding(x.item, x.cost)).map((x) => x.created_at),
      letters: letters.filter((x) => x.from_seed === sid).map((x) => x.created_at),
      visits: [...mineC.filter((c) => c.quest.startsWith("visit:")).map((c) => c.created_at), ...repeatVisits.current],
      gifts: gifts.filter((x) => x.from_seed === sid).map((x) => x.created_at),
      wonders: mineC.filter((c) => c.quest.startsWith("wonder:")).map((c) => c.created_at),
      roadsOwn: firstRoads.filter((x) => x.seed_id === sid).map((x) => x.created_at),
      roadsAll: firstRoads.filter((x) => x.seed_id === sid || x.target_id === sid).length,
      errands: new Set(errandDone.current.filter((e) => e.task_id === o.id).map((e) => e.errand)).size,
    });
  };
  /** The line that says why a decree already counts although nothing was done since (only for build, wonder, road). */
  const standingLine = (o: PrincelyRow, sid: string) => (!o.done_at && o.task in DECREE_STANDING && decreeWay(o, sid) === "standing" ? DECREE_STANDING_TEXT[lang][o.task as StandingKind](DECREE_STANDING[o.task as StandingKind]) : undefined);
  const reachLine = (my: Seed) => { const l = visitList(my, seeds); return l ? VISIT_REACH_TEXT[lang].inReach(l) : VISIT_REACH_TEXT[lang].none; };
  visitFn.current = (o, my) => {
    if (!owner || my.user_id !== userId) { visitSeen.current.delete(o.id); return; }
    // claim_visit only books within VISIT_REACH tiles of the own village — say so instead of staying silent, and with
    // an open "visit" decree say that it does not count and where a visit would; shown again on every arrival
    if (Math.hypot(my.x - o.x, my.y - o.y) > VISIT_REACH) {
      visitFar.current.add(o.id);
      const l = visitDecree(my.id) ? visitList(my, st.current.seeds) : null;
      setVisitNote(l === null ? t.visit.far(o.name) : l ? VISIT_REACH_TEXT[lang].far(o.name, l) : VISIT_REACH_TEXT[lang].farNone(o.name));
      return;
    }
    supabase.rpc("claim_visit", { _seed: my.id, _visited: o.id }).then(({ data, error }) => {
      if (error) return;
      if (!data) {
        const op = openTaskOf(princelyRows.current, my.id);
        if (op && op.task === "visit" && Date.parse(op.accepted_at) < clock()) { repeatVisits.current.push(new Date().toISOString()); jingle("fanfare"); setVisitNote(PRINCELY[lang].visited(o.name)); }
        return;
      }
      const now0 = new Date().toISOString();
      setClaims((c) => [...c, ...visitClaims([{ id: `local-v-${o.id}`, visitor_seed: my.id, visited_seed: o.id, reward: data, created_at: now0 }])]);
      jingle("fanfare"); setTimeout(() => jingle("coins"), 700);
      // shown as its own parchment so it stays visible during the stroll (normal HUD is hidden there)
      setVisitNote(t.visit.got(o.name, data));
    });
  };
  // wonders in the wild: the first village on a map is named in the summit book, every later one still gets its own find
  const wonderRows = useRef<WonderFind[]>([]);
  // false until the own rows of this map are read (see loadRealm): the finds are unknown then, not empty
  const wonderReady = useRef(false), ownLoad = useRef(0);
  const [wondersLoaded, setWondersLoaded] = useState(false);
  const wonderSeen = useRef(new Set<string>());
  // `look`: what stood on the wonder's tile at the moment of the discovery — the note is written later, when the
  // database has answered, and must not describe a tile that changed in between
  const wonderFn = useRef<(key: string, kind: string, my: Seed, look: WonderLook) => void>(() => {});
  // the own village's discoveries: the explorer map shows no golden glimmer on these any more (survives reload)
  const ownFound = useRef(new Set<string>());
  // claims still waiting for the DB, and sites the DB already knew ("seen" though the loaded rows lacked them, e.g. a
  // reload that raced the insert): a rebuild from wonderRows must neither fire a second claim nor bring the glimmer back
  const wonderBusy = useRef(new Set<string>());
  const wonderKnown = useRef(new Set<string>()); // `${seedId}|${site}`
  const syncWonders = (seedId?: string | null) => {
    const id = seedId !== undefined ? seedId : st.current.seeds.find((s) => userId && s.user_id === userId)?.id ?? null;
    const own = ownSites(wonderRows.current, id);
    for (const k of wonderKnown.current) { const [sid, site] = k.split("|"); if (sid === id && site) own.add(site); }
    ownFound.current = own; wonderSeen.current = new Set([...own, ...wonderBusy.current]); setWonderFound(new Set(own));
  };
  useEffect(() => { syncWonders(); }, [my?.id, userId]);
  wonderFn.current = (key, kind, my, look) => {
    if (!owner || my.user_id !== userId) { wonderSeen.current.delete(key); return; }
    wonderBusy.current.add(key);
    (supabase.rpc.bind(supabase) as unknown as (f: string, a: Record<string, string>) => PromiseLike<{ data: number | null; error: unknown }>)("claim_wonder", { _seed: my.id, _site: key }).then(({ data, error }) => {
      wonderBusy.current.delete(key);
      if (error || !data) {
        const P = PRINCELY[lang], o = openTaskOf(princelyRows.current, my.id);
        if (error) {
          wonderSeen.current.delete(key);
          if (/too many/.test(String((error as { message?: string }).message ?? ""))) {
            // daily limit: keep the site quiet until reload so the note isn't repeated every frame
            wonderSeen.current.add(key);
            setVisitNote(o && o.task === "wonder" ? `${P.tired} ${P.ready}` : P.tired);
          }
        } else {
          // reward 0: this village already logged the site — say so, and stop the glimmer here too
          wonderKnown.current.add(`${my.id}|${key}`); ownFound.current.add(key); setWonderFound(new Set(ownFound.current));
          setVisitNote(P.seen);
        }
        return;
      }
      const realm = my.realm ?? "europe", before = firstFinder(wonderRows.current, key, realm);
      const row: WonderFind = { id: `local-w-${key}`, seed_id: my.id, site: key, realm, first: !before, reward: data, created_at: new Date().toISOString() };
      wonderRows.current = [...wonderRows.current, row]; wonderKnown.current.add(`${my.id}|${key}`); syncWonders();
      setClaims((c) => [...c, ...wonderClaims([row])]);
      jingle("fanfare"); setTimeout(() => jingle("coins"), 700);
      const name = wonderName(t.wonder, kind, look);
      const fs = before ? st.current.seeds.find((s) => s.id === before.seed_id) : null;
      const by = fs ? `${fs.owner} (${fs.name})` : "?";
      const o = openTaskOf(princelyRows.current, my.id);
      const base = before ? t.wonder.later(name, data, by, daysSince(before.created_at, clock())) : t.wonder.first(name, data);
      setVisitNote(o && o.task === "wonder" ? `${base} ${PRINCELY[lang].ready}` : base);
    });
  };
  const [seenGifts, setSeenGifts] = useState<string[]>([]);
  const [giftReadsReady, setGiftReadsReady] = useState(false);
  useEffect(() => {
    let cancelled = false;
    setGiftReadsReady(false);
    setSeenGifts([]);
    if (!userId) return;
    let local: string[] = [];
    try { local = mergeGiftReads(parseGiftReads(localStorage.getItem(giftReadKey(userId))), parseGiftReads(localStorage.getItem("samenland-gifts-seen"))); } catch { /* storage unavailable */ }
    const sync = async () => {
      const { data } = await supabase.from("gift_reads").select("gift_id").eq("user_id", userId);
      if (cancelled) return;
      const read = mergeGiftReads(local, (data ?? []).map((r) => r.gift_id));
      setSeenGifts(read);
      setGiftReadsReady(true);
      try { localStorage.setItem(giftReadKey(userId), JSON.stringify(read)); } catch { /* account receipts still persist */ }
      // Import old browser receipts only for gifts addressed to this account.
      if (local.length) {
        const { data: owned } = await supabase.from("seeds").select("id").eq("user_id", userId);
        if (cancelled || !owned?.length) return;
        const { data: received } = await supabase.from("gifts").select("id").in("to_seed", owned.map((s) => s.id)).in("id", local);
        if (cancelled || !received?.length) return;
        await supabase.from("gift_reads").upsert(received.map((g) => ({ user_id: userId, gift_id: g.id })), { onConflict: "user_id,gift_id", ignoreDuplicates: true });
      }
    };
    void sync();
    return () => { cancelled = true; };
  }, [userId]);
  const liveFrom = useRef(0), lastSmall = useRef(0);
  useEffect(() => {
    if (!owner || !my || seeds.length === 0) return;
    liveFrom.current = clock();
    const id = window.setInterval(() => {
      if (document.hidden) return;
      const now = clock(), c = chronicleEvents(my, seeds, liveFrom.current, now);
      liveFrom.current = now;
      localStorage.setItem(`samenland-seen-${my.id}`, String(now));
      let big = c.events.filter((e) => e.code !== "season" && e.code !== "houses" && e.code !== "families" && !(e.code === "wedding" && !e.grand));
      // Small moments (one house + its family) at most every few minutes, so big towns don't flood the screen.
      const small = big.filter((e) => e.code === "house" || e.code === "family");
      big = big.filter((e) => e.code !== "house" && e.code !== "family");
      if (small.length && Date.now() - lastSmall.current > FEST_GAP) { const h = small.find((e) => e.code === "house") ?? small[0]!; big.push(h, ...small.filter((e) => e.code === "family" && "x" in h && e.x === h.x && e.y === h.y)); lastSmall.current = Date.now(); }
      if (big.length) setFest((q) => [...q, ...big].slice(-6));
    }, 15000);
    return () => window.clearInterval(id);
  }, [owner, my?.id, seeds]);
  // test map: the control desk makes the village nearest the camera the "watched" one — its event opens the parchment and the camera glides there
  const [labTown, setLabTown] = useState<Seed | null>(null);
  const labTrigger = (code: string) => {
    const [cx, cy] = toTile(cam.current.x, cam.current.y);
    const lab = seeds.filter((s) => s.realm === "lab");
    const s = lab.sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy))[0];
    if (!s) return;
    const now = clock();
    liveFrom.current = now + 1;
    const ev = chronicleEvents(s, seeds, now - 2000, now + 1000).events.filter((e) => e.code === code).pop();
    // a wedding is followed where it happens right now (bride's door, portal, new home)
    const wf = ev?.code === "wedding" ? weddingFocus(townOf(s, seeds, now), ev.at, seeds, now) : null;
    const x = wf ? wf[0] : ev && "x" in ev ? ev.x : s.x, y = wf ? wf[1] : ev && "y" in ev ? ev.y : s.y;
    const [gx, gy] = iso(x, y);
    // via the zoom target: setting cam.zoom directly sprang back to the old target, about a stale anchor
    zoomInTo(5);
    camFree.current = true; fling.current = { vx: 0, vy: 0, t: performance.now() }; glide.current = { x: gx, y: gy };
    setDeskOpen(false); setSettings(false); setWelcome(false); setTab(null);
    if (ev) { setLabTown(s); setFest((q) => [...q, ev].slice(-6)); }
  };
  const festNow = !anyOpen && !decision.open && !chronOpen ? fest[0] : undefined;
  const festLetter = festNow?.code === "letter" ? festNow.id : null;
  useEffect(() => { if (festLetter) ensureBodies([festLetter]); }, [festLetter, ensureBodies]);
  const festSeed = my ?? labTown ?? undefined;
  const festSounded = useRef<ChronEvent | null>(null), giftSounded = useRef<string | null>(null);
  useEffect(() => {
    if (!festNow || festSounded.current === festNow) return;
    festSounded.current = festNow;
    const e = festNow;
    jingle(e.code === "wedding" ? "wedding" : e.code === "stage" ? "stage" : e.code === "road" ? "road" : e.code === "twin" ? "twin" : e.code === "letter" ? "letter" : e.code === "family" ? "welcome" : e.code === "built" && SEAT_KINDS.includes(e.kind) ? (["built", "fanfare", "stage", "stage"] as const)[SEAT_KINDS.indexOf(e.kind)]! : e.code === "house" || e.code === "built" || e.code === "bought" ? "built" : e.code === "fire" ? (e.guarded ? "relief" : "woe") : e.code === "flood" ? "woe" : e.code === "raid" ? (e.caught ? "relief" : "woe") : "fanfare");
  }, [festNow]);
  const festArt = (e: ChronEvent) => e.code === "fire" ? ART["fire"] : e.code === "flood" ? ART["flood"] : e.code === "raid" ? ART["robber"] : e.code === "wedding" ? ART["wedding"] : e.code === "house" ? ART["topping"] : e.code === "family" ? ART["newcomers"] : e.code === "road" ? ART["roadopen"] : e.code === "twin" || (e.code === "bought" && /^title[1-3]$/.test(e.item)) ? ART["charter"] : ART["fair"];
  const festText = (e: ChronEvent): [string, string] => {
    const n = festSeed?.name ?? "";
    if (e.code === "fire") return e.guarded ? [t.woe.fireGuarded[0], t.woe.fireGuarded[1](n) + fireName(e)] : [t.woe.fire[0], t.woe.fire[1](n, e.water, e.dead) + (e.order ? ` ${t.woe.fireOrder}` : "") + fireName(e)];
    if (e.code === "flood") return [t.woe.flood[0], t.woe.flood[1](n)];
    if (e.code === "raid") return e.caught ? [t.woe.caught[0], t.woe.caught[1](n)] : [t.woe.raid[0], t.woe.raid[1](n, e.loss)];
    if (e.code === "wedding") return [t.fest.wedding, t.fest.wedBody(e.a, e.b, e.dowry) + (e.alliance ? " " + t.fest.wedAlliance : "")];
    if (e.code === "house") return [t.fest.topping[0], t.fest.topping[1](t.kind[e.kind] ?? e.kind, n)];
    if (e.code === "family") return [t.fest.newcomers[0], t.fest.newcomers[1](n)];
    if (e.code === "road") return [t.fest.road[0], t.fest.road[1](e.other)];
    if (e.code === "twin") return [t.fest.twin[0], t.fest.twin[1](e.other)];
    if (e.code === "letter") return [t.post.arrived(e.other), letterLine(e.id)];
    if (e.code === "bought" && /^title[1-3]$/.test(e.item)) return [t.office.fest, t.office.festBody(my?.owner ?? n, itemName(e.item))];
    if (e.code === "stage") return [t.fest.stage[0], t.fest.stage[1](t.stages[e.stage] ?? "")];
    if (e.code === "built" && SEAT_KINDS.includes(e.kind)) { const p = t.fest.seat[SEAT_KINDS.indexOf(e.kind)]; if (p) return p; }
    // moves, brides, journeymen: plain news, never a "finished – everyone gathers" inauguration
    if (e.code !== "built" && e.code !== "bought") return [e.code === "moved" ? (e.away ? t.chron.farewell : t.fest.newcomers[0]) : t.chron.title, chronLine(e)];
    const name = e.code === "built" ? (t.kind[e.kind] ?? e.kind) : itemName(e.item);
    // only promise a gathering while the inauguration is actually running
    const live = (e.code === "built" || e.code === "bought") && clock() - e.at < FETE_SECS * 1000;
    return [t.fest.built[0], !live ? t.fest.builtPast(name) : t.fest.built[1](name)];
  };
  function openChron() {
    if (!my) return;
    const now = clock();
    setChron((c) => c ?? { ...withStory(withKnight(chronicle(my, seeds, now - 7 * 864e5, now), knightAt.current.get(my.id)), storyEvents.current), manual: true });
    setChronBanner(false); setChronOpen(true);
    localStorage.setItem(`samenland-chron-read-${my.id}`, String(now)); setChronRead(now);
  }
  // heavy derivations refresh every 5 s of world time, not on every pointer move
  const slow = Math.floor(now / 5000) * 5000;
  // Dörfer-Liste: Rang + Bonus je Dorf teuer (townRank) – im Leerlauf häppchenweise berechnen und 5 min cachen
  const townsTick = Math.floor(now / 300000);
  useEffect(() => { if (my) setChronRead(Number(localStorage.getItem(`samenland-chron-read-${my.id}`) ?? clock())); }, [my?.id]);
  // a chronicle belongs to one village: drop the cached one when the own village changes (abandon + refound in the same tab)
  const chronOf = useRef<string | null>(null);
  useEffect(() => {
    const prev = chronOf.current; chronOf.current = my?.id ?? null;
    if (prev && prev !== my?.id) { setChron(null); setChronOpen(false); setChronBanner(false); }
  }, [my?.id]);
  const chronNews = useMemo(() => {
    if (!owner || !my || chronRead == null || seeds.length === 0) return false;
    const c = chronicleEvents(my, seeds, chronRead, slow);
    return c.events.some((e) => e.code !== "season");
  }, [owner, my?.id, chronRead, seeds, slow]);
  const townsCache = useRef(new Map<string, { k: string; rank: number; parts: ReturnType<typeof speedParts>; citizens: number; homes: number }>());
  const [, setTownsVer] = useState(0);
  // content fingerprint of every input (decisions, blessings, purchases, roads, twins, gifts) — never mere row counts
  const townsData = seedsKey(seeds);
  const townsKey = (s: Seed) => `${s.id}|${townsTick}|${townsData}`;
  useEffect(() => {
    if (tab !== "towns") return;
    let dead = false, timer = 0;
    const step = () => {
      if (dead) return;
      const t0 = performance.now();
      let did = false;
      for (const s of seeds) {
        const c = townsCache.current.get(s.id);
        if (c && c.k === townsKey(s)) continue;
        const t = clock();
        const cz = citizensOf(townOf(s, seeds, t));
        townsCache.current.set(s.id, { k: townsKey(s), rank: townRank(s, seeds, Math.floor(t / 5000) * 5000), parts: speedParts(s, seeds, t), citizens: cz.length, homes: new Set(cz.map((p) => p.hh ?? `${p.home[0]},${p.home[1]}`)).size });
        did = true;
        if (performance.now() - t0 > 30) break;
      }
      if (did) { setTownsVer((v) => v + 1); timer = window.setTimeout(step, 16); }
    };
    timer = window.setTimeout(step, 30);
    return () => { dead = true; clearTimeout(timer); };
  }, [tab, seeds, townsTick]);
  const { cash, myRank, myStage, myTown, at, pop, residents, season, nbs, rankHint, rankBars, rankProg, care } = useMemo(() => {
    // accounting.balance (DB village_balance) is the only spendable money; without a settled, confirmed answer it is 0
    // (never a local forecast), so every purchase control stays disabled until the server has answered
    const cash = my ? (confirmedBalance(accounting, my.id) ?? 0) : 0;
    const myRank = my ? townRank(my, seeds, slow) : 0;
    // shop/monuments: the earned rank alone — the server re-counts it before every rank-gated purchase
    const myStage = myRank;
    rankRef.current = myRank;
    const myTown = my ? townOf(my, seeds, slow) : null;
    const at = my ? attributes(my, seeds, purchases, slow, myTown!.weddings.filter((w) => w.alliance).length) : null;
    const pop = my ? (accounting?.seed === my.id && accounting.active ? accounting.daily : dailyTax(my, ageHours(my, slow), seeds)) : 0;
    const residents = myTown ? citizensOf(myTown).length : 0;
    const sw = seasonAt(slow);
    const season = (Object.keys(sw) as (keyof typeof sw)[]).reduce((a, b) => (sw[b] > sw[a] ? b : a));
    const nbs = my ? links(seeds).filter((l) => l.a.id === my.id || l.b.id === my.id).map((l) => (l.a.id === my.id ? l.b : l.a)) : [];
    // what is still missing for the next rank, e.g. "Bis Dorf fehlen noch: 12 Bürger, 3 Häuser"
    const rin = my ? rankInput(my, seeds, slow) : null;
    const need = rin ? nextRankNeed(rin) : null;
    // UI 2: stage progress and the growth brake, from the very functions the outlook uses (rankInput, RANK_NEED, careMissing)
    const want = RANK_NEED[myRank];
    const rankBars = rin && want ? [{ k: "cit" as const, have: rin.citizens, want: want[0] }, { k: "homes" as const, have: rin.homes, want: want[1] }, { k: "roads" as const, have: rin.roads, want: want[2] }].filter((b) => b.want > 0) : [];
    const rankProg = rankBars.length ? Math.min(...rankBars.map((b) => Math.min(1, b.have / b.want))) : null;
    const cm = my ? careMissing(my, slow) : null;
    const care = cm && cm.stage <= myRank + 1 && (cm.food > 0 || cm.health > 0) ? cm : null;
    const parts = need ? [need.citizens > 0 ? t.needCitizens(need.citizens) : "", need.homes > 0 ? t.needHomes(need.homes) : "", need.roads > 0 ? t.needRoads(need.roads) : ""].filter(Boolean) : [];
    const rankHint = need && parts.length ? t.nextRank(t.stages[myRank + 1] ?? "", parts) : "";
    return { cash, myRank, myStage, myTown, at, pop, residents, season, nbs, rankHint, rankBars, rankProg, care };
  }, [my, seeds, purchases, slow, accounting, t]);
  // no confirmed answer yet (just loaded, a failed sync): the chest is unknown. `cash` stays 0 so nothing can be bought, but no
  // display may call that an empty chest or money that is missing
  const chestKnown = !!my && confirmedBalance(accounting, my.id) != null;
  const cashText = chestKnown ? Math.max(0, cash).toLocaleString(LOCALE[lang]) : "…";
  // Truhenbuch: recounted from rows this tab already holds, and only while the book is open (no request of its own)
  const [bookOpen, setBookOpen] = useState(false);
  const chestLedger = useMemo(() => (bookOpen && my && accounting?.seed === my.id && accounting.receipts ? chestBook(my, purchases, clock(), gifts, claims, CAP_ALL_SINCE, seeds, accounting.receipts) : null), [bookOpen, my, accounting, purchases, gifts, claims, seeds]);
  // "come back later": purse too thin for anything new while builders still work — say so once per session
  const [waitShut, setWaitShut] = useState(false);
  const waitDone = (() => {
    if (!owner || !my || !at || !chestKnown) return null;
    const cheapest = Math.min(...(Object.keys(ITEMS) as Item[]).filter((it) => canBuy(it, myCharter) && canBuyWay(it, my ? wayOf(my) : undefined) && !at.has(it) && (ITEM_RANK[it] ?? 0) <= myStage).map((it) => ITEMS[it]));
    if (cash >= cheapest) return null;
    const ends = [...specialSites(my).values()].map((s) => specialDone(my, seeds, s.at, s.kind)).filter((e) => e > slow);
    return ends.length ? Math.min(...ends) : null;
  })();
  // the "come back later" band stays shut for this build site: remembered per finishing building
  useEffect(() => {
    if (!waitDone) return;
    try { if (localStorage.getItem("samenland-wait-shut") === String(waitDone)) setWaitShut(true); } catch { /* ignore */ }
  }, [waitDone]);
  const shutWait = () => {
    setWaitShut(true);
    try { localStorage.setItem("samenland-wait-shut", String(waitDone)); } catch { /* ignore */ }
  };

  const [questOpen, setQuestOpen] = useState(false);
  const [signEdit, setSignEdit] = useState<string | null>(null);
  const [questFold, setQuestFold] = useState(false);
  // the fold choice sticks until the player opens it again; phones start folded
  useEffect(() => { let v: string | null = null; try { v = localStorage.getItem("questFold"); } catch { /* storage off */ } setQuestFold(v != null ? v === "1" : coarse && window.innerWidth < 768); }, [coarse]);
  const foldQuest = (f: boolean) => { setQuestFold(f); try { localStorage.setItem("questFold", f ? "1" : "0"); } catch { /* storage off */ } };
  const [questTrack, setQuestTrack] = useState<number | null>(null);
  const heads = my ? questHeads(claims, my.id, {
    blessings: blessings.filter((b) => b.seed_id === my.id).length,
    purchases: purchases.filter((p) => p.seed_id === my.id && countsAsBuilding(p.item, p.cost)).length,
    signposts: signs.filter((s) => s.seed_id === my.id).length,
    encounters: encounters.filter((e) => e.seed_id === my.id).length,
    giftsSent: gifts.filter((g) => g.from_seed === my.id).length,
    residents, stage: myRank,
    // a road counts for both towns, whoever decided it first
    roads: new Set(firstRoads.filter((f) => f.seed_id === my.id || f.target_id === my.id).map((f) => (f.seed_id === my.id ? f.target_id : f.seed_id))).size,
    reach: seeds.filter((o) => o.id !== my.id && (o.realm ?? "europe") === (my.realm ?? "europe") && Math.hypot(o.x - my.x, o.y - my.y) <= TRADE_DIST).length,
    waySmall: purchases.some((p) => p.seed_id === my.id && WAY_SMALL.includes(p.item)),
    wayBig: purchases.some((p) => p.seed_id === my.id && WAY_BIG.includes(p.item)),
  }) : [];
  // the chosen track tab, else a ready one, else the earliest open quest
  const quest = heads.find((h) => h.track === questTrack) ?? [...heads].sort((a, b) => a.index - b.index).find((h) => h.ready) ?? [...heads].sort((a, b) => a.index - b.index)[0] ?? null;
  const questText = quest && my ? (t.quests.list[questKey(quest.quest, wayOf(my))] ?? t.quests.list[quest.quest]!).map((x) => addr(x)) as typeof t.quests.list[string] : null;
  const petition = quest && my ? petitionOf(quest.quest, lang, questKey(quest.quest, wayOf(my)) !== quest.quest, myTown?.people, addr) : null;
  // only quests with a menu that actually helps get a "show me how" button; others would just repeat the card text
  const QUEST_TAB: Partial<Record<Quest, Tab>> = { bless: "rituals", bless7: "rituals", build: "build", buy3: "build", buy6: "build", metro: "build", sign: "signs", gift: "towns", gifts5: "towns", road: "build", roads2: "build" };
  const questTab = quest ? QUEST_TAB[quest.quest] : undefined;
  const questHow = () => { if (questTab) setTab(questTab); };
  const claimQuest = async () => {
    if (!my || !userId || !quest?.ready) return;
    setQuestOpen(false); jingle("fanfare");
    // rank and resident milestones are checked by the server against a fresh rank certificate
    if (["ten", "fifty", "hundred", "hamlet", "village", "town", "merchant", "metro"].includes(quest.quest)) {
      try { await certifyFn({ data: { seed: my.id } }); } catch { return setMsg(t.quests.fail); }
    }
    const { data, error } = await supabase.from("quest_claims").insert({ seed_id: my.id, user_id: userId, quest: quest.quest }).select("id, seed_id, quest, reward, created_at").single();
    if (error || !data) return setMsg(t.quests.fail);
    setClaims((c) => [...c, data]);
    // show the reward in the chest at once; the next treasury refresh reconciles with the server
    setAccounting((a) => (a && a.seed === my.id && a.active ? { ...a, balance: a.balance + data.reward } : a));
    jingle("coins"); setMsg(t.quests.got(data.reward));
  };
  const sendLetter = async () => {
    if (!my || !postTo) return;
    const body = postText.trim(), to = postTo;
    const { data, error } = await supabase.rpc("send_letter", { _from: my.id, _to: to.id, _body: body });
    setPostTo(null);
    if (error || !data) return setMsg(t.post.fail);
    const row = { id: data as string, from_seed: my.id, to_seed: to.id, created_at: new Date().toISOString() };
    setLetters((s) => (s.some((x) => x.id === row.id) ? s : [...s, row]));
    setBodies((b) => ({ ...b, [row.id]: body }));
    setMsg(t.post.sent(Math.round(rideTime(my, to) / 6e4)));
  };
  // FT2-2 (Markttag Variante G): the server decides the size of the sale; the client sends no size any more
  const holdMarket = async () => {
    if (!my || !userId) return;
    const res = await marketFn({ data: { seed: my.id } }).catch(() => null);
    if (!res || !res.ok) return setMsg(res?.code === "today" ? t.goods.marketDone : t.goods.marketFail);
    const data = res.row;
    setClaims((c) => [...c, { id: data.id, seed_id: data.seed_id, quest: `market:${data.day}`, reward: data.reward, created_at: data.created_at } as QuestClaim]);
    jingle("coins"); setMsg(t.goods.marketGot(data.reward));
  };
  const ring = async (kind: "bell" | "well") => {
    if (!my) return;
    if (kind === "bell") bell(); else tap();
    const { data, error } = await supabase.from("blessings").insert({ seed_id: my.id, user_id: userId!, kind }).select("id, seed_id, created_at").single();
    if (error || !data) return setMsg(t.blessFail);
    setBlessings((s) => [...s, data]);
    setMsg(t.blessed(my.name));
  };
  const sendGift = booking(async (to: Seed, kind: GiftKind, note: number = 0) => {
    if (!my || !userId) return;
    tap();
    if (!await prepareSpend()) return;
    const { data, error } = await retryOnPending(() => supabase.from("gifts").insert({ from_seed: my.id, to_seed: to.id, user_id: userId, kind, note }).select("id, from_seed, to_seed, kind, amount, note, created_at").single(), dbPending, syncSettlement);
    if (error || !data) return setMsg(dbPending({ error }) ? pendingMsg() : t.gifts.fail);
    setGifts((q) => (q.some((x) => x.id === data.id) ? q : [...q, data as Gift])); spent(data.amount);
    setMsg(kind === "thanks" ? t.gifts.thanked(to.name) : t.gifts.sent(to.name));
  });
  const saveSign = async (to: Seed) => {
    if (!my) return;
    const cur = signs.find((x) => x.seed_id === my.id && x.target_id === to.id);
    const text = (signDraft[to.id] ?? cur?.message ?? "").trim().slice(0, 80);
    if (!text) return setMsg(t.signPlaceholder);
    if (cur && cur.message === text) return setMsg(t.signSaved);
    const { data, error } = await supabase.from("signposts").upsert({ seed_id: my.id, target_id: to.id, user_id: userId!, message: text }, { onConflict: "seed_id,target_id" }).select("id, seed_id, target_id, user_id, message").single();
    if (error || !data) return setMsg(t.blessFail);
    setSigns((s) => [...s.filter((x) => x.id !== data.id), data as Signpost]);
    setMsg(t.signSaved);
  };
  const buy = booking(async (item: string, x?: number, y?: number) => {
    if (!my) return;
    if (x != null && y != null) {
      const err = treeGuard(canPlaceSpecial, plantings)(item, x, y, my, seeds, clock());
      if (err) return setMsg(t.place[err as "far" | "ground" | "taken" | "shore" | "road" | "ring"]);
    }
    // instant feedback: sound, close placement and show the site right away; the server confirms or we roll back
    tap(); setPlacing(null);
    const price = item === STEINGRUBE ? STEINGRUBE_PRICE : (ITEMS as Record<string, number>)[item];
    const tmpId = `pending-${item}-${Date.now()}`;
    if (price != null && x != null && y != null) {
      setPurchases((s) => [...s, { id: tmpId, seed_id: my.id, item, cost: price, created_at: new Date(clock()).toISOString(), x, y } as (typeof s)[number]]);
    }
    const rollback = (m: string) => { setPurchases((s) => s.filter((p) => p.id !== tmpId)); setMsg(m); };
    if (!await prepareSpend()) return rollback(t.buyFail);
    // rank-gated items: the server counts citizens, homes and roads itself before the guard accepts the row
    const needRank = needRankOf(item, { realm: my.realm, at: clock() });
    if (needRank > 0) { try { await certifyFn({ data: { seed: my.id } }); } catch { return rollback(t.buyFail); } }
    // the Kontor price depends on the certified location: without it, reload (which certifies) before quoting
    const quote = quoteIn(res?.active && res.site == null && materialOf(item, my.realm, clock()) ? await refreshResources() : res, item);
    const { data, error } = await retryOnPending(() => supabase.from("purchases").insert({ seed_id: my.id, user_id: userId!, item, x: x ?? null, y: y ?? null, ...(quote ? { kontor_max: quote.cost } : {}) }).select("id, seed_id, item, cost, created_at, x, y").single(), dbPending, syncSettlement);
    if (error || !data) {
      const m = error?.message ?? "";
      if (isSettlementPending(m)) { void refreshResources(); return rollback(pendingMsg()); }
      if (m.includes("material short")) { void refreshResources(); return rollback(RESOURCE_T[lang].short); }
      if (m.includes("item retired")) return rollback(FT2_1_TEXT[lang].retiredMsg);
      if (m.includes("item not yet")) return rollback(FT2_4_TEXT[lang].notYet(ft24Date(lang))); // FT2-4 (0212): Speicher 3 before T
      if (isAusbau(item)) {
        const at = AUSBAU[lang];
        if (m.includes("step already paid")) return rollback(at.bought);
        if (m.includes("previous step open")) return rollback(item.endsWith("2") ? at.needBase : at.needPrevious);
        if (m.includes("rank too low")) return rollback(t.needStage(t.stages[AUSBAU_RANK[item]!] ?? ""));
      }
      return rollback(/(seat|site) reserved/.test(m) ? t.place.taken : m.includes("not enough money") ? t.poor : t.buyFail);
    }
    setPurchases((s) => [...s.filter((x) => x.id !== data.id && x.id !== tmpId), data]);
    const left = spent(data.cost);
    if (item === STEINGRUBE) { jingle("coins"); setMsg(RESOURCE_T[lang].paid); } else if (isFreimarkt(item)) { jingle("fanfare"); setMsg(FREIMARKT[lang].paidMsg); } else if (isAusbau(item)) {
      const at = AUSBAU[lang], base = AUSBAU_BASES.find((b) => AUSBAU_STEPS[b].includes(item)) ?? "backhaus";
      const balance = left ?? Math.max(0, cash - data.cost);
      jingle("coins"); setMsg(at.paidMsg(at.names[base], at.steps[item]![0], ausbauStepText(item, lang, my.realm, clock()) ?? "", t.taler(data.cost), t.taler(balance)));
    } else if (vorhabenOf(item)) { jingle("coins"); setMsg(VORHABEN_T[lang].paid(VORHABEN_T[lang].items[vorhabenOf(item)!].title)); } else if (isFountain(item)) { jingle("fanfare"); setMsg(FOUNTAIN[lang].paidMsg(FOUNTAIN[lang].steps[FOUNTAIN_STEPS.indexOf(item)]!)); } else if (/^chest[2-4]$/.test(item)) { jingle("coins"); setMsg(`${CHEST[lang].title}: ${CHEST[lang].levels[+item.slice(5) - 1]}`); } else if (/^title[1-3]$/.test(item)) { jingle("stage"); bell(0); setMsg(t.office.fest); } else if (item === "rank2" || item === "rank3") { jingle("fanfare"); bell(0); setMsg(t.rank.sealed(t.rank.ranks[item === "rank2" ? 1 : 2]!)); } else { const mk = monumentOf(item); jingle(mk ? "fanfare" : "coins"); setMsg(mk ? `${t.monuments[mk]!.title} · ${t.monument.step(+item.slice(mk.length), monumentSteps(mk).length)}` : t.bought(t.items[item]![0])); }
  });
  /** Gemeindebauten (P2, civic.ts): open a stage with a Kontor budget, then pay it in instalments; the database
   *  checks rank, site, budget, order and money and books the daily material pull itself. */
  const civicBusy = useRef(false);
  // the player's own choices: the Kontor answer before opening (none / full / own amount — nothing preselected),
  // instalment amount while funding (never "all the cash")
  const [civicChoice, setCivicChoice] = useState<Partial<Record<CivicStage, KontorChoiceKind>>>({});
  const [civicOwn, setCivicOwn] = useState<Partial<Record<CivicStage, string>>>({});
  const [civicRate, setCivicRate] = useState("");
  const [monRate, setMonRate] = useState<Record<string, string>>({});
  const [civicRaise, setCivicRaise] = useState("");
  const civicErr = (m: string) => { const ct = CIVIC_T[lang].errors; if (isSettlementPending(m)) return setMsg(pendingMsg()); setMsg(m.includes("place missing") || m.includes("place expired") || m.includes("place taken") || m.includes("seat reserved") ? ct.place : m.includes("rank too low") ? ct.rank : m.includes("previous stage open") ? ct.after : m.includes("site busy") ? ct.busy : m.includes("not enough money") ? ct.money : m.includes("bad budget") ? ct.budget : m.includes("material complete") ? ct.done : ct.fail); };
  /** Raise the Kontor limit of the open stage (DB civic_raise_budget books the open days with the old limit first). */
  const civicRaiseBudget = booking(async (stage: CivicStage, budget: number) => {
    if (!my || civicBusy.current) return;
    civicBusy.current = true;
    try {
      tap();
      if (!await prepareSpend()) return;
      const { error } = await retryOnPending(() => (supabase.rpc.bind(supabase) as unknown as (f: string, a: object) => Promise<{ error: { message?: string } | null }>)("civic_raise_budget_v2", { _seed: my.id, _item: stage, _budget: budget, _client: CLIENT_PROTOCOL }), dbPending, syncSettlement);
      if (error) return civicErr(error.message ?? "");
      setCivicRaise(""); jingle("coins"); await refreshResources(); await refreshCivic();
    } finally { civicBusy.current = false; }
  });
  const civicOpen = booking(async (stage: CivicStage, budget: number) => {
    if (!my || civicBusy.current) return;
    civicBusy.current = true;
    try {
      tap();
      if (!await prepareSpend()) return;
      try { await certifyFn({ data: { seed: my.id } }); } catch { return civicErr(""); }
      const { error } = await (supabase.rpc.bind(supabase) as unknown as (f: string, a: object) => Promise<{ error: { message?: string } | null }>)("civic_open", { _seed: my.id, _item: stage, _budget: budget });
      if (error) return civicErr(error.message ?? "");
      jingle("coins"); await refreshCivic();
    } finally { civicBusy.current = false; }
  });
  /** G0: a chain stands on a tile the player chooses. Opening a stage of a chain without a tile first asks for it on
   *  the map; the server certifies the tile (civic-place.server.ts) and civic_open / civic_place redeem the certificate. */
  const civicPlaceFn = fresh(useServerFn(certifyMyCivicPlace));
  const refreshCivicSites = async () => {
    if (!my) return;
    const { data, error } = await (supabase as unknown as { from: (t: string) => { select: (c: string) => { eq: (c: string, v: string) => Promise<{ data: CivicSiteRow[] | null; error: unknown }> } } }).from("civic_sites").select("seed_id, chain, x, y, created_at, stage, build_from, build_until").eq("seed_id", my.id);
    if (error || !data) return;
    setCivicSites((s) => [...s.filter((x) => x.seed_id !== my.id), ...data]);
  };
  const civicPickSite = (chain: CivicChain, pending: { stage: CivicStage; budget: number } | null) => {
    if (!my) return;
    civicPending.current = pending;
    setPlacing(chain); setTab(null); setMsg(t.place.pick(CIVIC_T[lang].stages[pending?.stage ?? civicStagesOf(chain)[0]!][0])); focus(my.x, my.y);
  };
  /** Start opening a stage: with a tile already claimed for its chain straight away, otherwise via the map. */
  const civicStart = (stage: CivicStage, budget: number) => {
    if (!my) return;
    const chain = civicChainOf(stage);
    if (civicSiteOf(my, chain)) return void civicOpen(stage, budget);
    civicPickSite(chain, { stage, budget });
  };
  const sitzFn = fresh(useServerFn(buildMySitz));
  const sitzErr = (e: string | null) => e === null ? null : (SITZ_UI[lang].err as Record<string, string>)[e] ?? SITZ_UI[lang].err.ground;
  /** Knight's seat: choose the place; it is free, once per village and cannot be moved, so building asks once more. */
  const sitzStart = () => { if (!my) return; setWalk(false); setPlacing(SITZ); setTab(null); setMsg(t.place.pick(SITZ_UI[lang].name)); focus(my.x, my.y); };
  const sitzPick = (x: number, y: number) => {
    if (!my) return;
    const local = placeErr(SITZ, false, plantings, x, y, my, seeds, clock());
    if (local) return setMsg(sitzErr(local));
    setMsg(null); setSitzAsk([x, y]);
  };
  const sitzBuild = async () => {
    if (!my || !sitzAsk || sitzBusy.current) return;
    sitzBusy.current = true;
    const keep = (row: SitzRow) => setSitzRows((s) => (s.some((r) => r.seed_id === row.seed_id) ? s : [...s, row]));
    try {
      tap();
      const res = await sitzFn({ data: { seed: my.id, x: sitzAsk[0], y: sitzAsk[1] } });
      setSitzAsk(null);
      if (res.ok) { keep(res.row); setPlacing(null); setMsg(SITZ_UI[lang].done); jingle("fanfare"); focus(res.row.x, res.row.y); return; }
      if (res.row) { keep(res.row); setPlacing(null); }
      setMsg(sitzErr(res.error));
    } catch { setSitzAsk(null); setMsg(SITZ_UI[lang].failed); } finally { sitzBusy.current = false; }
  };
  const civicPlaceAt = booking(async (chain: CivicChain, x: number, y: number) => {
    if (!my || civicBusy.current) return;
    const local = placeErr(chain, false, plantings, x, y, my, seeds, clock());
    if (local) return setMsg((t.place as unknown as Record<string, string>)[local] ?? t.place.ground);
    civicBusy.current = true;
    try {
      if (!await prepareSpend()) return;
      tap(); setPlacing(null);
      const pend = civicPending.current; civicPending.current = null;
      let cert: Awaited<ReturnType<typeof civicPlaceFn>>;
      try { cert = await civicPlaceFn({ data: { seed: my.id, chain, x, y } }); } catch { return civicErr(""); }
      if (!cert.ok) return setMsg((t.place as unknown as Record<string, string>)[cert.error === "placed" ? "taken" : cert.error] ?? t.place.ground);
      const rpc = supabase.rpc.bind(supabase) as unknown as (f: string, a: object) => Promise<{ error: { message?: string } | null }>;
      // a chain opened before G0 already has stages: the tile is stored on its own; a first stage stores it while opening
      if (civic.some((r) => civicChainOf(r.item) === chain)) {
        let error: { message?: string } | null;
        try { ({ error } = await rpc("civic_place", { _seed: my.id, _chain: chain })); } catch { return civicErr(""); }
        if (error) return civicErr(error.message ?? "");
      }
      if (pend) {
        try { await certifyFn({ data: { seed: my.id } }); } catch { return civicErr(""); }
        let error: { message?: string } | null;
        try { ({ error } = await rpc("civic_open", { _seed: my.id, _item: pend.stage, _budget: pend.budget })); } catch { await refreshCivicSites(); return civicErr(""); }
        if (error) { await refreshCivicSites(); return civicErr(error.message ?? ""); }
      }
      setMsg(null); jingle("coins"); await refreshCivic(); await refreshCivicSites();
    } finally { civicBusy.current = false; }
  });
  const civicPay = booking(async (stage: CivicStage, amount: number) => {
    if (!my || civicBusy.current || amount < 1) return;
    civicBusy.current = true;
    try {
      tap();
      if (!await prepareSpend()) return;
      const n = purchases.filter((p) => p.seed_id === my.id && isCivicInstalment(stage, p.item)).length + 1;
      const { data, error } = await retryOnPending(() => supabase.from("purchases").insert({ seed_id: my.id, user_id: userId!, item: civicDeposit(stage, n), cost: amount, x: null, y: null }).select("id, seed_id, item, cost, created_at, x, y").single(), dbPending, syncSettlement);
      if (error || !data) return civicErr(error?.message ?? "");
      setPurchases((s) => [...s.filter((x) => x.id !== data.id), data]); spent(data.cost);
      setCivicRate(""); jingle("coins"); await refreshCivic();
    } finally { civicBusy.current = false; }
  });
  /** D15: one instalment towards a monument step — a deliberate click, any amount up to the rest (DB monument_deposit_price). */
  const monPay = booking(async (step: string, amount: number) => {
    if (!my || civicBusy.current || amount < 1) return;
    civicBusy.current = true;
    try {
      tap();
      if (!await prepareSpend()) return;
      // the first instalment of step 1 needs the settlement rank like the purchase itself: the server certifies it before the guard reads it
      if (needRankOf(step) > 0) { try { await certifyFn({ data: { seed: my.id } }); } catch { return setMsg(t.buyFail); } }
      const n = monPaid(step).n + 1;
      const { data, error } = await retryOnPending(() => supabase.from("purchases").insert({ seed_id: my.id, user_id: userId!, item: monumentDeposit(step, n), cost: amount, x: null, y: null }).select("id, seed_id, item, cost, created_at, x, y").single(), dbPending, syncSettlement);
      if (error || !data) { const m = error?.message ?? ""; return setMsg(isSettlementPending(m) ? pendingMsg() : m.includes("rank too low") ? t.needStage(t.stages[needRankOf(step, { realm: my.realm, at: clock() })] ?? "") : m.includes("not enough money") ? t.poor : t.buyFail); }
      setPurchases((s) => [...s.filter((x) => x.id !== data.id), data]); spent(data.cost);
      setMonRate((r) => ({ ...r, [step]: "" })); jingle("coins");
    } finally { civicBusy.current = false; }
  });
  /** Stiftungen (P4): every payment is this deliberate click — the database books nothing on its own (stift_deposit, stift_close). */
  const stiftErr = (m: string) => setMsg(isSettlementPending(m) ? pendingMsg() : stiftErrorText(STIFT_T[lang], m));
  const stiftDo = booking(async (run: () => Promise<boolean>) => {
    if (!my || civicBusy.current) return;
    civicBusy.current = true;
    // read the card again after a refusal too (stiftAttempt): resources first — that books the open days — then the overview
    try { tap(); await stiftAttempt(run, () => jingle("coins"), async () => { await refreshResources(); await refreshCivic(); await refreshStiftung(); }); } finally { civicBusy.current = false; }
  });
  const stiftOpenNow = (bau: StiftBau) => stiftDo(async () => {
    if (!await prepareSpend()) return false;
    const { error } = await stiftOpen(bau);
    if (error) { stiftErr(error.message ?? ""); return false; }
    return true;
  });
  const stiftPay = (bau: StiftBau, n: number, amount: number) => stiftDo(async () => {
    if (amount < 1 || !await prepareSpend()) return false;
    // a pending answer stored nothing; the same deposit number makes a repeated request book once
    const { data, error } = await retryOnPending(() => stiftDeposit(bau, n, amount), dbPending, syncSettlement);
    if (error || !data) { stiftErr(error?.message ?? ""); return false; }
    setPurchases((s) => [...s.filter((x) => x.id !== data.row.id), data.row]); spent(data.row.cost);
    return true;
  });
  const stiftCloseNow = (bau: StiftBau, max: number) => stiftDo(async () => {
    if (!await prepareSpend()) return false;
    const { data, error } = await retryOnPending(() => stiftClose(bau, max), dbPending, syncSettlement);
    if (error || !data) { stiftErr(error?.message ?? ""); return false; }
    setPurchases((s) => [...s.filter((x) => !data.rows.some((r) => r.id === x.id)), ...data.rows]); spent(data.rows.reduce((a, r) => a + r.cost, 0));
    setMsg(STIFT_T[lang].done(Math.ceil((Date.parse(data.until) - Date.parse(data.done)) / 864e5)));
    return true;
  });
  /** Zimmerleute-Nothilfe: the server recomputes the ruin and books it; nothing is trusted from the client. */
  const aidBusy = useRef(false);
  const callAid = booking(async (kind: "f" | "w", at: number) => {
    if (!my || aidBusy.current) return;
    aidBusy.current = true; tap();
    try {
      const nt = NOTHILFE[lang];
      if (!await prepareSpend()) return setMsg(t.buyFail);
      // a thrown call (timeout, network) is never retried: its outcome is unknown; only a pending answer is
      const r = await retryOnPending(() => nothilfeFn({ data: { seed: my.id, kind, at, client: CLIENT_PROTOCOL } }).catch(() => null), codePending, syncSettlement);
      if (!r) return setMsg(t.buyFail);
      if (!r.ok) return setMsg(r.code === "pending" ? pendingMsg() : r.code === "poor" ? t.poor : r.code === "already" ? nt.already : r.code === "noRuin" ? nt.noRuin : r.code === "rank" ? t.needStage(t.stages[NOTHILFE_RANK] ?? "") : t.buyFail);
      setPurchases((s) => [...s.filter((x) => x.id !== r.row.id), r.row]);
      const balance = spent(r.row.cost) ?? Math.max(0, cash - r.row.cost);
      jingle("coins"); setMsg(nt.ok(r.row.cost, Math.max(1, Math.ceil(r.left / 3.6e6)), t.taler(balance)));
    } finally { aidBusy.current = false; }
  });
  /** Umsetzen: pay the carters, then the building is rebuilt on the chosen spot (the old one is cleared at once). */
  const relocate = booking(async (item: string, x: number, y: number) => {
    if (!my) return;
    const err = treeGuard(canMoveTo, plantings)(item, x, y, my, seeds, clock());
    if (err) return setMsg(t.place[err as "far" | "ground" | "taken" | "shore" | "road" | "ring"]);
    const block = moveBlock(my, item, clock());
    if (block) return setMsg(RELOCATE[lang][block]);
    tap(); setPlacing(null);
    const tmpId = `pending-move-${item}-${Date.now()}`;
    setMoves((s) => [...s, { id: tmpId, seed_id: my.id, item, x, y, cost: moveCost(item) ?? 0, created_at: new Date(clock()).toISOString() }]);
    const rollback = (m: string) => { setMoves((s) => s.filter((p) => p.id !== tmpId)); setMsg(m); };
    if (!await prepareSpend()) return rollback(t.buyFail);
    const { data, error } = await retryOnPending(() => supabase.from("building_moves").insert({ seed_id: my.id, user_id: userId!, item, x, y }).select("id, seed_id, item, x, y, cost, created_at").single(), dbPending, syncSettlement);
    if (error || !data) {
      const m = error?.message ?? "";
      return rollback(isSettlementPending(m) ? pendingMsg() : /(seat|site) reserved/.test(m) ? t.place.taken : m.includes("not enough money") ? t.poor : m.includes("move cooldown") ? RELOCATE[lang].cooldown : m.includes("move busy") ? RELOCATE[lang].busy : t.buyFail);
    }
    setMoves((s) => [...s.filter((p) => p.id !== data.id && p.id !== tmpId), data as MoveRow]); spent(data.cost);
    void refreshTreasury();
    jingle("coins"); setMsg(RELOCATE[lang].done(t.items[item]![0]));
  });
  useEffect(() => {
    if (!placing || !coarse) { setGhost(null); return; }
    const own = seeds.find((x) => x.id === mine); if (!own) return;
    const near = (a: [number, number]) => Math.hypot(a[0] - own.x, a[1] - own.y);
    const g = placing === SITZ ? [...st.current.spots].sort((a, b) => near(a) - near(b))[0] ?? [own.x, own.y] as [number, number] : firstFreeSite(placing, own, seeds, clock()) ?? [own.x, own.y];
    // close enough to read the building, far enough to see its neighbours
    const z = Math.min(Math.max(target.current.zoom, 2.5), 3.5);
    target.current = { ...target.current, zoom: z }; cam.current.zoom = z;
    setGhost(g); placeFocus(g[0], g[1]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placing, coarse]);
  const zoomBy = (f: number) => {
    const cv = canvasRef.current!;
    target.current = { zoom: Math.min(maxZoom(st.current.walk), Math.max(MIN_ZOOM, target.current.zoom * f)), ax: cv.width / 2, ay: cv.height / 2 };
  };
  const [moreOpen, setMoreOpen] = useState(false);
  const pick = (k: Tab) => setTab(tab === k ? null : k);
  // one rule for the floating windows (F8, window-rule.ts): the settings menu never shares the screen with a person or
  // place card, and below 1024 px not with the drawer either — whichever opens last closes the other
  const [roomy, setRoomy] = useState(true);
  useEffect(() => { const m = window.matchMedia(SIDE_BY_SIDE_QUERY), f = () => setRoomy(m.matches); f(); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, []);
  useEffect(() => { if (settingsMustClose({ drawer: !!tab, card: !!(who || place) }, roomy)) setSettings(false); }, [tab, who, place, roomy]);
  // tavern and Stube take part in the Escape order like every Parchment (escape-layers.ts)
  useEffect(() => (tavernOpen ? pushEscapeLayer(() => setTavernOpen(false), ESC_LEVEL.window) : undefined), [tavernOpen]);
  const stubeOpen = !!stube;
  useEffect(() => (stubeOpen ? pushEscapeLayer(() => setStube(null), ESC_LEVEL.over) : undefined), [stubeOpen]);
  // desktop hotkeys (read fresh every render via the ref; the key listener lives in the canvas effect and skips form fields)
  const overview = useRef<number | null>(null);
  hotkey.current = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase(), done = () => e.preventDefault();
    if (k === "escape") {
      // 1. topmost window, 2. mode / placement / inspection, 3. stroll
      // windows that registered themselves (every Parchment, account dialogs, tavern, Stube): one per key event, topmost first
      if (closeTopEscapeLayer(e)) return;
      if (labOpen) return setLabOpen(false);
      if (supportOpen) return setSupportOpen(false);
      if (bugOpen) return setBugOpen(false);
      if (wayNode) return wayLeave();
      if (talk) return setTalk(null);
      if (herald) return setHerald(false); if (thanks) return setThanks(false);
      if (imprint) return setImprint(false);
      if (inviteOpen) return setInviteOpen(false);
      if (authOpen) return setAuthOpen(false);
      if (tavernOpen) return setTavernOpen(false);
      if (rollOpen) return setRollOpen(false);
      if (chronOpen) return setChronOpen(false);
      if (guideOpen) return setGuideOpen(false);
      if (settings) return setSettings(false);
      if (moreOpen) return setMoreOpen(false);
      if (editMayor) return setEditMayor(false);
      if (placing) { setPlacing(null); setMsg(null); return; }
      if (mode !== "look") return setMode("look");
      if (who || place) { setWho(null); setPlace(null); return; }
      if (area) return setArea(null);
      if (tab) return setTab(null);
      if (walk) setWalk(false);
      return;
    }
    if (k === " " || k === "spacebar") { done(); if (walk) camFree.current = false; else if (my) { const [gx, gy] = iso(my.x, my.y); fling.current = { vx: 0, vy: 0, t: performance.now() }; glide.current = { x: gx, y: gy }; } return; }
    if (k === "+" || k === "=" || k === "e") { done(); return zoomBy(1.6); }
    if (k === "-" || k === "_" || k === "q") { done(); return zoomBy(1 / 1.6); }
    if (walk) return;
    if (k === "b") { done(); return pick(my ? "build" : "plant"); }
    if (k === "p" && (import.meta.env.DEV || location.search.includes("figs"))) { done(); return setLabOpen((v) => !v); }
    if (k === "t" && userId) { done(); return setTavernOpen((v) => !v); }
    if (k === "m") {
      // map overview: zoom far out over the island, the second press returns to the earlier zoom
      done(); const cv = canvasRef.current; if (!cv) return;
      const back = overview.current;
      overview.current = back == null ? target.current.zoom : null;
      target.current = { zoom: back ?? Math.max(MIN_ZOOM, 0.08), ax: cv.width / 2, ay: cv.height / 2 };
    }
  };
  const tabs: { k: Tab; icon: typeof Hammer; label: string }[] = [
    ...(my ? [
      { k: "build" as Tab, icon: Hammer, label: t.hud.build },
      { k: "rituals" as Tab, icon: Bell, label: t.hud.rituals },
      { k: "signs" as Tab, icon: SignIcon, label: t.hud.signs },
    ] : [{ k: "plant" as Tab, icon: Sprout, label: t.hud.plant }]),
    { k: "towns", icon: MapIcon, label: t.hud.towns },
  ];
  const Head = ({ children }: { children: React.ReactNode }) => <div className="font-display text-2xl leading-none text-wood">{children}</div>;

  const guestbook = my && owner ? (() => {
    const now2 = clock(); const got = seeds.flatMap((o) => (o.letters ?? []).filter((g) => g.to === my.id && letterArrives(o, my, g.at) <= now2).map((g) => ({ ...g, o }))).sort((a, b) => b.at - a.at).slice(0, 20);
    return (
      <div className="mt-2 border-t border-border pt-2 text-xs">
        <div className="font-display text-sm text-foreground">{t.post.book}</div>
        <EnsureBodies ids={got.map((g) => g.id)} ensure={ensureBodies} />
        {got.length === 0 ? <div className="text-muted-foreground">{t.post.empty}</div> : (
          <ul className="max-h-40 space-y-1 overflow-y-auto overflow-x-hidden">{got.map((g) => (
            <li key={g.id}><button type="button" className="w-full rounded px-1 py-0.5 text-left hover:bg-accent" onClick={() => { if (bodyMiss[g.id] === "failed") return ensureBodies([g.id], true); setRollOpen(false); setTab(null); setFest((q) => [{ at: letterArrives(g.o, my, g.at), code: "letter", id: g.id, other: g.o.name }, ...q]); }}>
              <span className="italic text-foreground">{letterLine(g.id)}</span> <span className="text-muted-foreground">{t.post.from(g.o.name)}</span>
            </button></li>
          ))}</ul>)}
      </div>
    );
  })() : null;
  // UI 2: one prepared list of the village's buildings for Dorf › Bauten and Bauen › Bestand. Built only while one of the two
  // is on screen, from what the game already knows: purchase rows (owned items), their derived sites and the town's own tiles.
  const stockOpen = ui2 && !!my && ((tab === "build" && btab === "bestand") || (area === "dorf" && dtab === "bauten"));
  const stock = useMemo(() => {
    if (!stockOpen || !my || !at) return null;
    const show = (x: number, y: number) => () => { setTab(null); setArea(null); focus(x, y); };
    const sites = [...specialSites(my)].filter(([, v]) => !(v.until != null && slow >= v.until));
    const siteOf = (kind: string | undefined) => { const hit = kind ? sites.find(([, v]) => v.kind === kind) : undefined; return hit ? show(hit[0] % MAP, Math.floor(hit[0] / MAP)) : undefined; };
    const kinds = t.kind as Record<string, string>;
    const bought: StockRow[] = (Object.keys(ITEMS) as Item[]).filter((it) => at.has(it)).map((it) => ({ id: it, name: t.items[it]?.[0] ?? it, img: spriteUrl(SPECIAL_KIND[it]!) || undefined, onShow: siteOf(SPECIAL_KIND[it]) }));
    if (purchases.some((p) => p.seed_id === my.id && p.item === STEINGRUBE)) bought.push({ id: STEINGRUBE, name: kinds["quarry"] ?? STEINGRUBE, img: spriteUrl("quarry") || undefined, onShow: siteOf("quarry") });
    const special = new Set<string>([...Object.values(SPECIAL_KIND), ...sites.map(([, v]) => v.kind)]);
    const tt = townTiles(my, seeds, slow);
    const grown: StockRow[] = [...tt.byKind].filter(([k]) => !FLAT.has(k) && k !== "hay" && !special.has(k) && !!kinds[k]).sort((a, b) => b[1].length - a[1].length)
      .map(([k, tiles]) => ({ id: k, name: `${kinds[k] ?? k}${tiles.length > 1 ? ` ×${tiles.length}` : ""}`, onShow: show(tiles[0]![0], tiles[0]![1]) }));
    // Ausbaustufen, Brunnen, Gemeindebauten, Prestigebauten: the same purchase rows the build blocks read
    const paid = purchases.filter((p) => p.seed_id === my.id).map((p) => p.item), works: StockRow[] = [];
    for (const b of AUSBAU_BASES) { const i = AUSBAU_STEPS[b].reduce((a, k, j) => (paid.includes(k) ? j : a), -1); if (i >= 0) works.push({ id: `ausbau-${b}`, name: `${AUSBAU[lang].names[b]} · ${AUSBAU[lang].stage(i + 2)}`, sub: AUSBAU[lang].steps[AUSBAU_STEPS[b][i]!]![0] }); }
    const fount = FOUNTAIN_STEPS.filter((k) => paid.includes(k)).length;
    if (fount > 0) works.push({ id: "fountain", name: FOUNTAIN[lang].title, sub: UI2[lang].hCount(fount, FOUNTAIN_STEPS.length) });
    for (const r of civic) if (civicPhase(r, slow) === "done") works.push({ id: `civic-${r.item}`, name: CIVIC_T[lang].stages[r.item][0] });
    for (const key of MONUMENT_KEYS) { const steps = monumentSteps(key), n = steps.filter((k) => paid.includes(k)).length; if (n > 0) works.push({ id: `mon-${key}`, name: t.monuments[key]!.title, sub: UI2[lang].hCount(n, steps.length), img: spriteUrl(MONUMENT_DEFS[key].kind) || undefined }); }
    return { bought, works, grown, building: tt.sites.length };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stockOpen, my, seeds, slow, purchases, at, lang, civic]);
  const stockView = stock && <Stock bought={stock.bought} works={stock.works} grown={stock.grown} labels={{ all: UI2[lang].all, works: UI2[lang].works, bought: UI2[lang].bought, grown: UI2[lang].grown, show: UI2[lang].show, none: UI2[lang].noneBought, building: stock.building > 0 ? UI2[lang].building(stock.building) : undefined }} />;
  // FT5 (docs/ft5-nahrung-sichtbar.md): what a purchase does for the food – only where the coupling runs
  const foodNote = (item: string) => (my && zuzugLaeuft(my.realm, zulassungen.length) ? nahrungsnotiz(item, lang, (n) => n.toLocaleString(LOCALE[lang])) : null);
  // Geldpaket (geldpaket.ts): the point of prosperity, shown from its instant on
  const kaufNote = (item: string) => (my && geldpaketActive(my.realm, now) && kaufHebtWohlstand(item, myCharter) ? GELDPAKET_T[lang].kauf : null);
  // P2-B10 (meister.ts): from its instant on the Meister has his own line under every charter
  const rangNote = (step: RankStep) => (my && step === "rank3" && meisterActive(my.realm, now) ? MEISTER_T[lang].kauf : kaufNote(step));
  const buildEntries = (): BuildEntry[] => !my || !at ? [] : (Object.keys(ITEMS) as Item[]).filter((it) => canBuy(it, myCharter) && canBuyWay(it, wayOf(my)) && !at.has(it))
    .sort((a, b) => (ITEM_RANK[a] ?? 0) - (ITEM_RANK[b] ?? 0) || ITEMS[a] - ITEMS[b])
    .map((it) => {
      const rank = ITEM_RANK[it] ?? 0, locked = rank > myStage, gap = ITEMS[it] + kontorOf(it) - cash;
      return {
        id: it, name: t.items[it]![0], img: spriteUrl(SPECIAL_KIND[it]!) || undefined, price: t.taler(ITEMS[it]), desc: handelsText(it, lang, my.realm, now) ?? t.items[it]![1],
        badges: [GUILD[it] ? t.charter.guild : "", WAY_ITEM[it] ? TOWN_CHARACTER[lang].names[WAY_ITEM[it]!] : ""].filter(Boolean),
        notes: [GEMEINWESEN_ALL.includes(it) && gemeinwesenActive(my.realm, now) ? GEMEINWESEN_T[lang] : "", it === "badestube" && gemeinwesenActive(my.realm, now) ? BADESTUBE_WINTER_T[lang] : "", foodNote(it) ?? "", kaufNote(it) ?? ""].filter(Boolean),
        material: <MaterialLine q={matQuote(it)} lang={lang} taler={t.taler} />,
        state: locked ? "locked" as const : gap > 0 ? "short" as const : "ok" as const,
        shortText: gap > 0 ? (chestKnown ? UI2[lang].missing(t.taler(gap)) : "…") : undefined,
        lockText: locked ? t.needStage(t.stages[rank] ?? "") : undefined, group: locked ? t.needStage(t.stages[rank] ?? "") : undefined,
        onBuild: () => { if (!SPECIAL_KIND[it]) { void buy(it); return; } setPlacing(it); setTab(null); setMsg(t.place.pick(t.items[it]![0])); focus(my.x, my.y); },
      };
    });
  const drawer = tab && (
    <div className="space-y-3 p-3 pt-0 text-sm">
      <div className="sticky top-0 z-10 -mx-3 flex items-center justify-between bg-card/95 px-3 pb-2 pt-3 backdrop-blur-[1px]">
        <Head>{tabs.find((x) => x.k === tab)?.label}</Head>
        <button type="button" aria-label={t.hud.close} onClick={() => setTab(null)} className="hit relative text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
      </div>
      {(tab === "build" || (ui2 && tab === "towns" && wtab === "handel")) && my && at && (
        <div className="space-y-2">
          {bsec("aufstieg") && <Outlook t={t} lang={lang} my={my} seeds={seeds} now={slow} rank={myRank} charter={myCharter} way={wayOf(my)} />}
          {bsec("aufstieg") && my.user_id && (() => {
            const ct = CHEST[lang], lvl = chestLevel(my.id, purchases), cap = chestCap(my.id, purchases, slow), blk = chestBlock(my, purchases, myStage);
            const step = CHEST_STEPS[Math.min(lvl - 1, 2)]!, fill = Math.min(1, Math.max(0, cash) / cap);
            return (
              <div className="rounded-md border border-brass/60 bg-brass/10 p-2 text-xs">
                <div className="flex items-center justify-between font-semibold"><span>🧰 {ct.title} · {ct.levels[lvl - 1]}</span><span>{cashText} / {cap}</span></div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink/10"><div className={`h-full ${fill >= 1 ? "bg-destructive" : "bg-brass"}`} style={{ width: `${fill * 100}%` }} /></div>
                <div className="mt-1 text-muted-foreground">{fill >= 1 ? ct.full : ct.intro}</div>
                {blk === "max" ? <div className="mt-1 font-semibold text-primary">{ct.max}</div>
                  : blk ? <div className="mt-1 text-muted-foreground">{ct.levels[lvl]}: {ct.need(t.stages[[2, 3, 4][lvl - 1] ?? 4] ?? "")}</div>
                  : <>
                    <div className="mt-1.5 flex items-baseline justify-between gap-2"><span className="font-semibold">{ct.levels[lvl]}</span><span className="shrink-0 text-muted-foreground">{t.taler(chestSize(CHEST_STEPS.indexOf(step) + 2, slow))}</span></div>
                    <Button size="sm" className="mt-1 h-7 w-full" disabled={cash < CHEST_PRICE[step]} onClick={() => void buy(step)}>{ct.expand} · {t.taler(CHEST_PRICE[step])}</Button>
                  </>}
              </div>
            );
          })()}
          {wsec("handel") && (() => {
            const b = roadBuilding(my, now, seeds), inc = b ? null : roadIncoming(my, seeds, now), cs = roadCandidates(my, seeds), to = b ? seeds.find((s) => s.id === b.target) : null;
            return (
              <div className="rounded-md border border-border bg-secondary/60 p-2">
                <div className="flex items-center gap-2">
                  {ART["road"] && <img src={ART["road"]} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded object-cover" />}
                  <span className="flex-1 font-semibold">{t.road.menu}</span>
                </div>
                <div className="mt-1 text-xs text-muted-foreground">{t.road.menuHint}</div>
                {b ? <div className="mt-2 space-y-1"><div className="text-xs font-semibold text-wood">{t.road.busy(to?.name ?? "", Math.max(1, Math.ceil((b.done - now) / 3.6e6)))}</div><div className="h-1.5 w-full overflow-hidden rounded-full bg-ink/10"><div className="h-full rounded-full bg-brass" style={{ width: `${Math.round(Math.max(0, Math.min(1, (now - b.at) / Math.max(1, b.done - b.at))) * 100)}%` }} /></div></div>
                  : inc ? <div className="mt-2 space-y-1"><div className="text-xs font-semibold text-wood">{t.road.incoming(inc.from.name, Math.max(1, Math.ceil((inc.done - now) / 3.6e6)))}</div><Button size="sm" className="w-full" onClick={() => joinRoad(inc.from.id)}>{t.road.join}</Button></div>
                  : cs.length === 0 ? <div className="mt-2 text-xs">{t.road.none}</div>
                  : <Button size="sm" className="mt-2 w-full" onClick={openRoad}>{t.road.btn}</Button>}
              </div>
            );
          })()}
          {bsec("aufstieg") && myCharter && (
            <div className="rounded-md border border-brass/60 bg-brass/15 p-2 text-xs">
              <b>{PATH_ICON[myCharter]} {t.charter.paths[myCharter]![0]}:</b> {t.charter.bonus[myCharter]}
              {my && (() => {
                const r = rankOf(my, purchases), step: RankStep = r === 1 ? "rank2" : "rank3", rPrice = rankPrice(step, my.realm, now);
                const roads = roadsFor(my, seeds, now);
                const blk = rankBlock(my, purchases, myStage, roads);
                const why = blk === "age" ? t.rank.need.age(t.stages[step === "rank2" ? 2 : 4] ?? "") : blk === "guild" ? t.rank.need.guild : blk === "belfry" ? t.rank.need.belfry : blk === "roads" ? t.rank.need.roads(RANK_ROADS) : "";
                return (
                  <div className="mt-2 border-t border-brass/40 pt-2">
                    <div className="font-semibold">{t.rank.title}</div>
                    <div className="mt-1 flex gap-1">
                      {t.rank.ranks.map((n, k) => <span key={k} className={`rounded-full px-2 py-0.5 text-[10px] ${k < r ? "bg-brass/60 font-semibold text-wood" : "bg-ink/10 opacity-60"}`}>{k < r ? "✦" : "○"} {n}</span>)}
                    </div>
                    <ul className="mt-1 space-y-0.5">
                      {t.rank.perks[myCharter]!.map((p, k) => <li key={k} className={k + 2 <= r ? "text-primary" : "opacity-70"}>{k + 2 <= r ? "✓" : "·"} <b>{t.rank.ranks[k + 1]}:</b> {p}{k === 1 && meisterActive(my.realm, now) ? ` · ${MEISTER_T[lang].punkt}` : ""}</li>)}
                    </ul>
                    {step === "rank2" && myCharter === "farm" && foodNote("rank2") && <div className="mt-1">{foodNote("rank2")}</div>}
                    {blk !== "max" && rangNote(step) && <div className="mt-1">{rangNote(step)}</div>}
                    {blk === "max" ? <div className="mt-1 font-semibold text-primary">{t.rank.need.max}</div>
                      : blk ? <div className="mt-1 text-muted-foreground">{t.rank.exam[r]}: {why}</div>
                      : <><MaterialLine q={matQuote(step)} lang={lang} taler={t.taler} /><Button size="sm" className="mt-1.5 h-7 w-full" disabled={cash < rPrice + kontorOf(step)} onClick={() => void buy(step)}>{t.rank.exam[r]} · {t.taler(rPrice)}</Button></>}
                  </div>
                );
              })()}
              {my && (() => {
                const n = titleOf(my, purchases), blk = titleBlock(my, purchases, myStage), step = TITLE_STEPS[Math.min(n, 2)]!;
                // FT2-1 (ft2-1.ts): from ft21Since(realm) an appointment costs 0 Mark and no material; before it unchanged
                const ft21 = ft21Active(my.realm, now), tPrice = titlePrice(step, my.realm, now);
                const why = blk === "age" ? t.office.need.age(t.stages[[3, 4, 5][n] ?? 5] ?? "") : blk === "rank" ? t.office.need.rank(t.rank.ranks[TITLE_RANK[step] - 1] ?? "") : blk === "charter" ? t.office.need.charter : "";
                // wealth bonuses only raise civicWealth (dowry, wedding rhythm), never the HUD Wohlstand — say so, without a number
                const fmt = (b: Partial<Record<string, number>>) => Object.entries(b).map(([k, v]) => (k === "wealth" ? t.office.dowry : `+${v} ${t.office.stat[k] ?? k}`)).join(", ");
                return (
                  <div className="mt-2 border-t border-brass/40 pt-2">
                    <div className="font-semibold">📜 {t.office.title}</div>
                    <div className="mt-0.5 text-muted-foreground">{ft21 ? FT2_1_TEXT[lang].officeIntro : t.office.intro}</div>
                    <ul className="mt-1 space-y-0.5">
                      {TITLE_STEPS.map((st, k) => <li key={st} className={k < n ? "text-primary" : "opacity-70"}>{k < n ? "✓" : "·"} <b>{titleName(k)}</b> · {fmt(TITLE_BONUS[myCharter as CharterPath][k] ?? {})} · {t.office.garb[k]}</li>)}
                    </ul>
                    {blk !== "max" && kaufNote(step) && <div className="mt-1">{kaufNote(step)}</div>}
                    {blk === "max" ? <div className="mt-1 font-semibold text-primary">{t.office.need.max}</div>
                      : blk ? <div className="mt-1 text-muted-foreground">{titleName(n)}: {why}</div>
                      : <><MaterialLine q={matQuote(step)} lang={lang} taler={t.taler} /><Button size="sm" className="mt-1.5 h-7 w-full" disabled={cash < tPrice + kontorOf(step)} onClick={() => void buy(step)}>{t.office.appoint}: {titleName(n)} · {tPrice === 0 ? FT2_1_TEXT[lang].free : t.taler(tPrice)}</Button></>}
                  </div>
                );
              })()}
            </div>
          )}
          {bsec("baubar") && my && res?.active && (() => {
            // Steingrube (Paket 2): 150 Mark + 20 wood, offered from the first day, at most one per village
            const rt = RESOURCE_T[lang], site = res.site ?? "grain", owned = purchases.some((p) => p.seed_id === my.id && p.item === STEINGRUBE);
            const fmt = (n: number) => n.toLocaleString(LOCALE[lang]);
            if (owned) return <div key="steingrube" className="rounded-md border border-border bg-secondary/60 p-2 text-xs text-primary" data-steingrube="running">⛏ {res.site ? rt.running(fmt(SITE_STONE[res.site])) : rt.quarry}</div>;
            return (
              <div key="steingrube" className="rounded-md border border-brass/60 bg-brass/10 p-2" data-steingrube="offer">
                <div className="flex items-center gap-2">
                  <span className="flex-1 font-semibold">⛏ {rt.quarry}</span>
                  <span className="text-xs text-muted-foreground">{t.taler(STEINGRUBE_PRICE)}</span>
                </div>
                <div className="text-xs text-muted-foreground">{rt.quarryText}</div>
                {site === "gateway" && <div className="text-[11px] text-muted-foreground">{rt.coast}</div>}
                <MaterialLine q={matQuote(STEINGRUBE)} lang={lang} taler={t.taler} />
                <Button size="sm" className="mt-1.5 h-7 w-full" disabled={cash < STEINGRUBE_PRICE + kontorOf(STEINGRUBE)} onClick={() => { setPlacing(STEINGRUBE); setTab(null); setMsg(t.place.pick(rt.quarry)); focus(my.x, my.y); }}>{rt.build} · {t.taler(STEINGRUBE_PRICE + kontorOf(STEINGRUBE))}</Button>
              </div>
            );
          })()}
          {!ui2 && (Object.keys(ITEMS) as Item[]).filter((it) => canBuy(it, myCharter) && canBuyWay(it, my ? wayOf(my) : undefined) && !at.has(it))
            .sort((a, b) => ((ITEM_RANK[a] ?? 0) > myStage ? 1 : 0) - ((ITEM_RANK[b] ?? 0) > myStage ? 1 : 0) || (ITEM_RANK[a] ?? 0) - (ITEM_RANK[b] ?? 0) || ITEMS[a] - ITEMS[b])
            .map((it) => {
            const lockedIt = (ITEM_RANK[it] ?? 0) > myStage;
            return (
              <div key={it} className={`rounded-md border border-border bg-secondary/60 p-2 ${lockedIt ? "opacity-60" : ""}`}>
                <div className="flex items-center gap-2">
                  {spriteUrl(SPECIAL_KIND[it]!) && <img src={spriteUrl(SPECIAL_KIND[it]!)} alt="" loading="lazy" className="h-12 w-12 shrink-0 object-contain drop-shadow" />}
                  <span className="flex-1 font-semibold">{t.items[it]![0]}{GUILD[it] && <span className="ml-1 rounded-full bg-brass/30 px-1.5 py-0.5 text-[10px] text-wood">{t.charter.guild}</span>}{WAY_ITEM[it] && <span className="ml-1 rounded-full bg-brass/30 px-1.5 py-0.5 text-[10px] text-wood">{CHAR_ICON[WAY_ITEM[it]!]} {TOWN_CHARACTER[lang].names[WAY_ITEM[it]!]}</span>}</span>
                  <span className="text-xs text-muted-foreground">{t.taler(ITEMS[it])}</span>
                </div>
                <div className="text-xs text-muted-foreground">{handelsText(it, lang, my.realm, now) ?? t.items[it]![1]}</div>
                {GEMEINWESEN_ALL.includes(it) && gemeinwesenActive(my?.realm, now) && <div className="text-xs text-wood">{GEMEINWESEN_T[lang]}</div>}
                {it === "badestube" && gemeinwesenActive(my?.realm, now) && <div className="text-xs text-wood">{BADESTUBE_WINTER_T[lang]}</div>}
                {foodNote(it) && <div className="text-xs text-wood">{foodNote(it)}</div>}
                {kaufNote(it) && <div className="text-xs text-wood">{kaufNote(it)}</div>}
                {!at.has(it) && <MaterialLine q={matQuote(it)} lang={lang} taler={t.taler} />}
                <div className="mt-1.5">
                  {at.has(it) ? <span className="text-xs font-semibold text-primary">{t.owned}</span> : (
                    (ITEM_RANK[it] ?? 0) > myStage ? <span className="text-xs text-muted-foreground">🔒 {t.needStage(t.stages[ITEM_RANK[it]!] ?? "")}{RANK_NEED[ITEM_RANK[it]! - 1] ? ` (${RANK_NEED[ITEM_RANK[it]! - 1]![0]} ${OUTLOOK[lang].cit}, ${RANK_NEED[ITEM_RANK[it]! - 1]![1]} ${OUTLOOK[lang].homes}${RANK_NEED[ITEM_RANK[it]! - 1]![2] ? `, ${RANK_NEED[ITEM_RANK[it]! - 1]![2]} ${OUTLOOK[lang].roads}` : ""})` : ""}</span> :
                    <Button size="sm" className="h-7 w-full" disabled={cash < ITEMS[it] + kontorOf(it)} onClick={() => { if (!SPECIAL_KIND[it]) { void buy(it); return; } setPlacing(it); setTab(null); setMsg(t.place.pick(t.items[it]![0])); if (my) focus(my.x, my.y); }}>{t.hud.build}</Button>
                  )}
                </div>
              </div>
            );
          })}
          {bsec("bestand") && my && (() => {
            const at = AUSBAU[lang], paid = purchases.filter((p) => p.seed_id === my.id).map((p) => p.item);
            return (
              <div key="ausbau" className="rounded-md border border-brass/60 bg-brass/10 p-2">
                <div className="font-semibold">🔨 {at.title}</div>
                <div className="text-xs text-muted-foreground">{at.intro}</div>
                <div className="mt-2 space-y-2">
                  {AUSBAU_BASES.map((b) => AUSBAU_STEPS[b].map((k, i) => {
                    const status = ausbauStatus(b, k, paid, myStage, cash - kontorOf(k), my.realm, now), price = AUSBAU_PRICE[k]!;
                    return (
                      <div key={k} data-ausbau-step={k} className="rounded border border-brass/35 bg-card/45 p-2 text-xs">
                        <div className="flex items-start gap-2">
                          <span className="flex-1 font-semibold">{at.names[b]} · {at.stage(i + 2)}</span>
                          <span className="shrink-0 text-muted-foreground">{t.taler(price)}</span>
                        </div>
                        <div className="mt-0.5 font-semibold">{at.steps[k]![0]}</div>
                        {ausbauStepText(k, lang, my.realm, now) != null && <div className="mt-0.5">{ausbauStepText(k, lang, my.realm, now)}</div>}
                        {foodNote(k) && <div className="mt-0.5">{foodNote(k)}</div>}
                        {(k === "backhaus2" || k === "backhaus3") && ft1Active(my.realm, now) && <div className="mt-0.5">{FT1_PLUS[lang][k]}</div>}
                        <div className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{at.baseReq(at.names[b])}<br />{t.needStage(t.stages[AUSBAU_RANK[k]!] ?? "")}</div>
                        {status !== "bought" && status !== "retired" && status !== "notYet" && <MaterialLine q={matQuote(k)} lang={lang} taler={t.taler} />}
                        <div className="mt-1.5">
                          {status === "bought" ? <span className="font-semibold text-primary">✓ {at.bought}</span>
                            : status === "retired" ? <span className="text-muted-foreground">{FT2_1_TEXT[lang].retired}</span>
                            : status === "notYet" ? <span className="text-muted-foreground">🔒 {FT2_4_TEXT[lang].notYet(ft24Date(lang))}</span>
                            : status === "needBase" ? <span className="text-muted-foreground">🔒 {at.needBase}</span>
                            : status === "needPrevious" ? <span className="text-muted-foreground">🔒 {at.needPrevious}</span>
                            : status === "needRank" ? <span className="text-muted-foreground">🔒 {t.needStage(t.stages[AUSBAU_RANK[k]!] ?? "")}</span>
                            : <>
                              {status === "poor" && <div className="mb-1 text-muted-foreground">{t.poor}</div>}
                              <Button size="sm" className="h-8 w-full" disabled={status === "poor"} onClick={() => void buy(k)}>{status === "available" ? `${at.available} · ` : ""}{at.pay} · {t.taler(price)}</Button>
                            </>}
                        </div>
                      </div>
                    );
                  }))}
                </div>
                <div className="mt-2 text-[10px] text-muted-foreground">{at.voluntary}</div>
              </div>
            );
          })()}
          {bsec("projekte") && my && (() => {
            const ft = FOUNTAIN[lang], locked = myStage < FOUNTAIN_RANK;
            const paid = purchases.filter((p) => p.seed_id === my.id && isFountain(p.item)).map((p) => p.item);
            const next = nextFountainStep(paid), chain = fountainChain(my), total = FOUNTAIN_STEPS.reduce((a, k) => a + FOUNTAIN_PRICE[k], 0);
            const paidSum = FOUNTAIN_STEPS.filter((k) => paid.includes(k)).reduce((a, k) => a + FOUNTAIN_PRICE[k], 0);
            const busy = chain.find((c) => c.done > now);
            return (
              <div key="fountain" className={`rounded-md border border-brass/60 bg-brass/10 p-2 ${locked ? "opacity-60" : ""}`}>
                <div className="flex items-center gap-2"><span className="flex-1 font-semibold">⛲ {ft.title}</span>{next && !locked && <span className="text-xs text-muted-foreground">{t.taler(FOUNTAIN_PRICE[next])}</span>}</div>
                <div className="text-xs text-muted-foreground">{ft.intro}</div>
                <div className="mt-1 text-xs">{ft.benefit}</div>
                {monumentEffects(my.realm, now) && <div className="mt-0.5 text-xs">{BUILDING_PLUS[lang].fountain}</div>}
                {locked ? <div className="mt-1 text-xs text-muted-foreground">🔒 {t.needStage(t.stages[FOUNTAIN_RANK] ?? "")}</div> : <>
                  <ol className="mt-1 space-y-0.5 text-xs">
                    {FOUNTAIN_STEPS.map((k, i) => { const c = chain[i]; const st = !c ? "" : c.done <= now ? ` · ✓ ${ft.ready}` : now >= c.start ? ` · ${ft.building(Math.ceil((c.done - now) / 864e5))}` : "";
                      return <li key={k} className={c ? "text-primary" : k === next ? "font-semibold" : "opacity-60"}>{c ? "✓" : `${i + 1}.`} {ft.steps[i]} · {t.taler(FOUNTAIN_PRICE[k])} · {ft.days(FOUNTAIN_DAYS[k])}{st}</li>; })}
                  </ol>
                  <div className="mt-1 h-1.5 overflow-hidden rounded bg-ink/15"><div className="h-full bg-brass" style={{ width: `${(100 * paidSum) / total}%` }} /></div>
                  <div className="mt-0.5 text-xs text-muted-foreground">{ft.funded(paidSum, total)} · {ft.rest(total - paidSum)}</div>
                  <div className="mt-1.5">
                    {!next ? <span className="text-xs font-semibold text-primary">{busy ? ft.building(Math.ceil((chain.at(-1)!.done - now) / 864e5)) : ft.done}</span>
                      : <><MaterialLine q={matQuote(next)} lang={lang} taler={t.taler} /><Button size="sm" className="mt-1 h-7 w-full" disabled={cash < FOUNTAIN_PRICE[next] + kontorOf(next)} onClick={() => void buy(next)}>{ft.pay(ft.steps[FOUNTAIN_STEPS.indexOf(next)]!)} · {t.taler(FOUNTAIN_PRICE[next])}</Button></>}
                    <div className="mt-0.5 text-[10px] text-muted-foreground">{ft.voluntary}</div>
                  </div>
                </>}
              </div>
            );
          })()}
          {bsec("projekte") && my && res?.active && (() => {
            // Gemeindebauten (P2 + P3a): only where resources run (lab); one site at a time, effects from the marker on;
            // a later stage opens from its rank once the previous stage stands (civicLock ↔ DB civic_open)
            const ct = CIVIC_T[lang], locked = myStage < CIVIC_MIN_RANK, waage = waageFactor(my, now);
            const active = civic.find((r) => civicPhase(r, now) !== "done");
            const paidOf = (stage: CivicStage) => purchases.filter((p) => p.seed_id === my.id && isCivicInstalment(stage, p.item)).reduce((a, p) => a + p.cost, 0);
            return (
              <div key="civic" className={`rounded-md border border-brass/60 bg-brass/10 p-2 ${locked ? "opacity-60" : ""}`}>
                <div className="font-semibold">🏛 {ct.title}</div>
                <div className="text-xs text-muted-foreground">{ct.intro}</div>
                {(["spital", "waage"] as const).filter((ch) => civic.some((r) => civicChainOf(r.item) === ch) && !civicSiteOf(my, ch)).map((ch) => (
                  // a chain opened before G0 has no tile yet: the owner chooses it now (DB civic_place)
                  <div key={ch} className="mt-1 rounded border border-ink/15 p-1.5 text-xs">
                    <div className="font-semibold">{ct.stages[civicStagesOf(ch)[0]!][0]}</div>
                    <div className="text-muted-foreground">{ct.siteHint}</div>
                    <Button size="sm" className="mt-1 h-7 w-full" onClick={() => civicPickSite(ch, null)}>{ct.site}</Button>
                  </div>
                ))}
                {locked ? <div className="mt-1 text-xs text-muted-foreground">🔒 {t.needStage(t.stages[CIVIC_MIN_RANK] ?? "")}</div> : (
                  <ul className="mt-1 space-y-1.5">
                    {CIVIC_STAGES.map((stage) => {
                      const row = civic.find((r) => r.item === stage), [name, effect] = ct.stages[stage];
                      const phase = row ? civicPhase(row, now) : null, need = civicNeed(stage);
                      const max = civicBudgetMax(stage, res.site ?? null, waage), lock = row ? null : civicLock(my, stage, myStage, now);
                      const total = row ? row.price : 0, paid = row ? paidOf(stage) : 0, rest = total - paid;
                      // a later raise of the Kontor limit: only upwards, at most the full Kontor price (civicRaiseRange ↔ DB civic_raise_budget)
                      const span = row ? civicRaiseRange(row, res.site ?? null, waage) : null;
                      const raiseTo = Math.floor(+civicRaise || 0), raiseOk = !!span && raiseTo >= span.min && raiseTo <= span.max;
                      // the answer to "buy at the Kontor?": null until one of the three is chosen (and a valid amount typed)
                      const startBudget = kontorChoiceBudget(civicChoice[stage], Math.floor(+(civicOwn[stage] ?? "") || 0), max);
                      // spent / limit, quota and — only when certain — why the Kontor delivers nothing right now (display only)
                      const kontorUi = row ? <KontorStatus lang={lang} row={row} site={res.site ?? null} waage={waage} quota={civicQuota} cash={cash} store={{ wood: res.wood.stock, stone: res.stone.stock }} taler={t.taler} /> : null;
                      const raiseUi = span ? (
                        <div className="mt-1 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1">
                            <Input type="number" inputMode="numeric" className="h-7 min-w-[7rem] flex-1 text-xs" min={span.min} max={span.max} placeholder={`${span.min}–${span.max}`} aria-label={ct.raise(t.taler(span.max))} value={civicRaise} onChange={(e) => setCivicRaise(e.target.value.replace(/[^0-9]/g, ""))} />
                            <Button size="sm" variant="outline" className="h-7" disabled={!raiseOk} onClick={() => void civicRaiseBudget(stage, raiseTo)}>{ct.raise(t.taler(raiseOk ? raiseTo : span.max))}</Button>
                          </div>
                          <div className="text-[10px] text-muted-foreground">{ct.raiseHint}</div>
                        </div>
                      ) : null;
                      return (
                        <li key={stage} className="rounded border border-ink/15 p-1.5 text-xs">
                          <div className="flex items-center gap-2"><span className="flex-1 font-semibold">{name}</span><span className="text-muted-foreground">{ct.price(t.taler(CIVIC[stage].price))}</span></div>
                          <div>{effect}</div>
                          {geldpaketActive(my.realm, now) && <div>{GEMEINDEBAU_T[lang]}</div>}
                          <div className="text-muted-foreground">{need.wood} 🪵 · {need.stone} 🪨 · {FOUNTAIN[lang].days(CIVIC[stage].days)}</div>
                          {!row && lock ? <div className="mt-1 text-muted-foreground">🔒 {"after" in lock ? ct.after(ct.stages[lock.after][0]) : t.needStage(t.stages[lock.rank] ?? "")}</div> : !row ? (active ? <div className="mt-1 text-muted-foreground">{ct.busy}</div> : (
                            <div className="mt-1 space-y-1">
                              <KontorChoice lang={lang} id={stage} max={max} taler={t.taler} choice={civicChoice[stage] ?? null} own={civicOwn[stage] ?? ""}
                                onChoice={(c) => setCivicChoice({ ...civicChoice, [stage]: c })} onOwn={(v) => setCivicOwn({ ...civicOwn, [stage]: v })} />
                              <Button size="sm" className="h-7 w-full" disabled={startBudget === null} onClick={() => { if (startBudget !== null) civicStart(stage, startBudget); }}>{ct.open(name)}</Button>
                            </div>
                          )) : phase === "funding" ? (() => {
                            const amount = Math.floor(+civicRate || 0), ok = amount >= 1 && amount <= rest && amount <= cash;
                            // the most that can be paid right now and why (chest or open rest) — said in words, with a button that fills it in
                            const most = civicPayMax(rest, cash);
                            return (
                              <div className="mt-1 space-y-1">
                                <div className="h-1.5 overflow-hidden rounded bg-ink/15"><div className="h-full bg-brass" style={{ width: `${(100 * paid) / Math.max(1, total)}%` }} /></div>
                                <div className="text-muted-foreground">{ct.paid(t.taler(paid), t.taler(total))}</div>
                                {kontorUi}
                                <div className="text-muted-foreground">{ct.payHow} {ct.payThen(CIVIC[stage].days)}</div>
                                <div>{most.by === "none" ? ct.payMax.none : ct.payMax[most.by](t.taler(most.max))}</div>
                                <div className="flex flex-wrap items-center gap-1">
                                  <Input type="number" inputMode="numeric" className="h-7 min-w-[7rem] flex-1 text-xs" min={1} max={Math.min(rest, Math.max(0, cash))} placeholder={ct.rate} aria-label={ct.rate} value={civicRate} onChange={(e) => setCivicRate(e.target.value.replace(/[^0-9]/g, ""))} />
                                  <Button size="sm" variant="outline" className="h-7" disabled={most.max < 1 || amount === most.max} onClick={() => setCivicRate(String(most.max))}>{ct.maxBtn}</Button>
                                  <Button size="sm" className="h-7" disabled={!ok} onClick={() => void civicPay(stage, amount)}>{ct.pay(t.taler(ok ? amount : 0))}</Button>
                                </div>
                                {raiseUi}
                              </div>
                            );
                          })() : phase === "material" ? (
                            <div className="mt-1 space-y-0.5"><div className="text-muted-foreground">{ct.material(row.wood_got, row.need_wood, row.stone_got, row.need_stone)}</div>{kontorUi}{raiseUi}</div>
                          ) : phase === "building" ? (
                            <div className="mt-1 font-semibold">{ct.building(Math.ceil((Date.parse(row.done_at!) - now) / 864e5))}</div>
                          ) : <div className="mt-1 font-semibold text-primary">✓ {ct.ready}</div>}
                        </li>
                      );
                    })}
                  </ul>
                )}
                <div className="mt-1 text-[10px] text-muted-foreground">{ct.voluntary} {ct.oneSite}</div>
              </div>
            );
          })()}
          {bsec("projekte") && my && res?.active && stift?.active && (
            // Stiftungen (P4): only where the switch is set (nowhere yet); one card per Bau, every lock with its amount or date
            <StiftungCard key="stift" lang={lang} stift={stift} stageName={(item) => (isCivicStage(item) ? CIVIC_T[lang].stages[item][0] : item)} taler={t.taler} cash={cash}
              pending={!!res.pending} onOpen={(bau) => void stiftOpenNow(bau)} onDeposit={(bau, n, amount) => void stiftPay(bau, n, amount)} onClose={(bau, max) => void stiftCloseNow(bau, max)} />
          )}
          {bsec("projekte") && my && MONUMENT_KEYS.filter((k) => myStage < monumentRank(k, my.realm, now) && !monBegun(k) && (!MONUMENTS[k].way || MONUMENTS[k].way === wayOf(my))).sort((a, b) => monumentRank(a, my.realm, now) - monumentRank(b, my.realm, now)).map((key) => (
            <div key={`lock-${key}`} className="rounded-md border border-brass/40 bg-brass/5 p-2 opacity-60">
              <div className="flex items-center gap-2">
                {spriteUrl(MONUMENT_DEFS[key].kind) && <img src={spriteUrl(MONUMENT_DEFS[key].kind)} alt="" loading="lazy" className="h-12 w-10 shrink-0 object-contain grayscale" />}
                <span className="flex-1 font-semibold">{t.monuments[key]!.title}</span>
              </div>
              <div className="text-xs text-muted-foreground">{handelsText(`${key}1`, lang, my.realm, now) ?? t.items[`${key}1`]![1]}</div>
              {(MONUMENT_PLUS[lang] as Record<string, string>)[key] && monumentEffects(my.realm, now) && <div className="mt-0.5 text-xs text-muted-foreground">{(MONUMENT_PLUS[lang] as Record<string, string>)[key]}</div>}
              {key === "harvest" && ft1Active(my.realm, now) && <div className="mt-0.5 text-xs text-muted-foreground">{FT1_PLUS[lang].harvest}</div>}
              {foodNote(key === "harvest" ? "harvest3" : `${key}1`) && <div className="mt-0.5 text-xs text-muted-foreground">{foodNote(key === "harvest" ? "harvest3" : `${key}1`)}</div>}
              <div className="mt-1 text-xs text-muted-foreground">🔒 {t.needStage(t.stages[monumentRank(key, my.realm, now)] ?? "")}</div>
            </div>
          ))}
          {bsec("projekte") && my && MONUMENT_KEYS.filter((k) => (myStage >= monumentRank(k, my.realm, now) || monBegun(k)) && (!MONUMENTS[k].way || MONUMENTS[k].way === wayOf(my))).map((key) => {
            const steps = monumentSteps(key), mt = t.monuments[key]!;
            const paid = purchases.filter((p) => p.seed_id === my.id && steps.includes(p.item));
            const next = nextMonumentStep(paid.map((p) => p.item), key);
            const prog = monumentProgress(my, now, key), n = steps.length, i = paid.length;
            const kind = MONUMENT_DEFS[key].kind, first = `${key}1`;
            const plus = (MONUMENT_PLUS[lang] as Record<string, string>)[key];
            // D15: instalments in free amounts; the step itself then costs the rest (DB monument_step_price − paid)
            const total = next ? monPrice(next) : 0, got = next ? monPaid(next).paid : 0, rest = total - got;
            const amount = next ? Math.floor(+(monRate[next] ?? "") || 0) : 0, rateOk = amount >= 1 && amount <= rest && amount <= cash;
            return (
              <div key={key} className="rounded-md border border-brass/60 bg-brass/10 p-2">
                <div className="flex items-center gap-2">
                  {spriteUrl(kind) && <img src={spriteUrl(kind)} alt="" loading="lazy" className="h-14 w-12 shrink-0 object-contain drop-shadow" />}
                  <span className="flex-1 font-semibold">{mt.title}</span>
                  {next && <span className="text-xs text-muted-foreground">{t.taler(monPrice(next))}</span>}
                </div>
                <div className="text-xs text-muted-foreground">{handelsText(first, lang, my.realm, now) ?? t.items[first]![1]}</div>
                {plus && monumentEffects(my.realm, now) && <div className="mt-0.5 text-xs text-muted-foreground">{plus}</div>}
                {key === "harvest" && ft1Active(my.realm, now) && <div className="mt-0.5 text-xs text-muted-foreground">{FT1_PLUS[lang].harvest}</div>}
              {foodNote(key === "harvest" ? "harvest3" : `${key}1`) && <div className="mt-0.5 text-xs text-muted-foreground">{foodNote(key === "harvest" ? "harvest3" : `${key}1`)}</div>}
                <div className="mt-1 h-1.5 overflow-hidden rounded bg-ink/15"><div className="h-full bg-brass" style={{ width: `${100 * prog}%` }} /></div>
                <ol className="mt-1 space-y-0.5 text-xs">
                  {mt.steps.map((name, k) => <li key={k} className={k < i ? "text-primary" : k === i ? "font-semibold" : "opacity-60"}>{k < i ? "✓" : `${k + 1}.`} {name}</li>)}
                </ol>
                {next && <MaterialLine q={matQuote(next)} lang={lang} taler={t.taler} />}
                {next && monumentInstalments(my.realm, now) && (
                  <div className="mt-1 space-y-1 text-xs">
                    {got > 0 && <div className="text-muted-foreground">{CIVIC_T[lang].paid(t.taler(got), t.taler(total))}</div>}
                    {rest > 0 && (
                      <div className="flex flex-wrap items-center gap-1">
                        <Input type="number" inputMode="numeric" className="h-7 min-w-[7rem] flex-1 text-xs" min={1} max={Math.min(rest, Math.max(0, cash))} placeholder={CIVIC_T[lang].rate} aria-label={CIVIC_T[lang].rate} value={monRate[next] ?? ""} onChange={(e) => setMonRate((r) => ({ ...r, [next]: e.target.value.replace(/[^0-9]/g, "") }))} />
                        <Button size="sm" variant="outline" className="h-7" disabled={!rateOk} onClick={() => void monPay(next, amount)}>{CIVIC_T[lang].pay(t.taler(rateOk ? amount : 0))}</Button>
                      </div>
                    )}
                  </div>
                )}
                <div className="mt-1.5">
                  {!next ? <span className="text-xs font-semibold text-primary">{prog >= 1 ? mt.done : t.monument.building}</span>
                    : <Button size="sm" className="h-7 w-full" disabled={cash < rest + kontorOf(next)} onClick={() => {
                        if (next === first) { setPlacing(first); setTab(null); setMsg(t.place.pick(t.items[first]![0])); focus(my.x, my.y); }
                        else void buy(next);
                      }}>{t.monument.step(i + 1, n)} · {t.monument.pay}</Button>}
                </div>
              </div>
            );
          })}
        </div>
      )}
      {tab === "rituals" && my && (() => {
        const live = isBlessed(my, now), last = Math.max(0, ...(my.blessed ?? [])), cd = blessCooldown(my, now);
        return (
          <div className="space-y-2">
            {(() => {
              // FT2-3: the booking day of the database (market_guard) — the map's calendar day, never the device's
              const today = my ? marketDate(my.realm as Realm, clock()) : "";
              const done = !!my && claims.some((c) => c.seed_id === my.id && c.quest === `market:${today}`);
              // FT2-2: the same rule as the server (markttag.ts) — a finished mill, water mill or bakery, never the larder
              const big = !!my && marketBig(my, seeds, slow);
              return (
                <div data-testid="market-card" className="rounded-md border border-brass/60 bg-brass/10 p-2">
                  <button type="button" disabled={done} onClick={() => holdMarket()}
                    className="rounded border border-border bg-primary px-3 py-1 text-sm text-primary-foreground disabled:opacity-50">{big ? t.goods.market : t.goods.smallMarket}</button>
                  <p className="mt-1 text-xs text-muted-foreground">{done ? t.goods.marketDone : !big ? t.goods.marketNeed : ""}</p>
                </div>
              );
            })()}
            {!ui2 && <div className="text-xs text-muted-foreground">{UI2[lang].attrNote}</div>}
            <div className="text-xs text-muted-foreground">{t.ritual}</div>
            {live && (() => { const pct = Math.round(speedParts(my, seeds, now).bless * 100); return (
              <div className="flex items-center gap-3 rounded-md border border-primary/30 bg-primary/10 p-3">
                <Sprout aria-hidden className="h-8 w-8 shrink-0 text-primary" />
                <div className="text-xs">
                  <div className="font-display text-base text-primary">{t.festive(Math.ceil((last + BLESS_MS - now) / 3.6e6))}</div>
                  {pct > 0 && <div className="text-foreground">{t.blessBonus(pct)}</div>}
                  <div className="mt-1 h-1.5 overflow-hidden rounded bg-muted"><div className="h-full rounded bg-primary" style={{ width: `${Math.max(0, Math.min(100, ((last + BLESS_MS - now) / BLESS_MS) * 100))}%` }} /></div>
                </div>
              </div>); })()}
            {cd > 0 ? <div className="text-xs text-muted-foreground">{t.blessAgain(Math.ceil(cd / 3.6e6))}</div> : (
              <div className="grid gap-2">
                <Button size="sm" variant="secondary" onClick={() => ring("bell")}>{t.ringBell}</Button>
                <Button size="sm" variant="secondary" onClick={() => ring("well")}>{t.decorateWell}</Button>
              </div>
            )}
            {(() => {
              const nt = NOTHILFE[lang], locked = myStage < NOTHILFE_RANK, ruins = activeRuins(my, now, seeds);
              const paidOf = (k: "f" | "w", at: number) => purchases.some((p) => p.seed_id === my.id && p.item === nothilfeItem(k, at));
              const hrs = (ms: number) => Math.max(1, Math.ceil(ms / 3.6e6));
              return (
                <div key="nothilfe" data-testid="nothilfe-card" className={`rounded-md border border-border bg-card/60 p-2 ${locked ? "opacity-60" : ""}`}>
                  <div className="flex items-center gap-2"><span className="flex-1 font-semibold">🪚 {nt.title}</span><span className="text-xs text-muted-foreground">{t.taler(NOTHILFE_PRICE)}</span></div>
                  <div className="text-xs text-muted-foreground">{nt.intro}</div>
                  {locked ? <div className="mt-1.5 text-xs text-muted-foreground">🔒 {t.needStage(t.stages[NOTHILFE_RANK] ?? "")}</div>
                    : ruins.length === 0 ? <div className="mt-1.5 text-xs text-muted-foreground">{nt.none}</div>
                    : <div className="mt-1.5 grid gap-1.5">{ruins.map((r) => { const done = paidOf(r.kind, r.at); return (
                      <div key={`${r.kind}${Math.floor(r.at)}`} className="rounded border border-border p-1.5 text-xs">
                        <div className="font-semibold">{r.kind === "f" ? "🔥 " + nt.fire : "🌊 " + nt.flood}</div>
                        <div>{nt.left(hrs(r.left))}</div>
                        {done ? <div className="font-semibold text-primary">{nt.paid}</div> : <>
                          <div className="text-muted-foreground">{nt.effect(hrs(r.left / 2))}</div>
                          <Button size="sm" className="mt-1 h-7 w-full" disabled={cash < NOTHILFE_PRICE} onClick={() => void callAid(r.kind, Math.floor(r.at))}>{nt.call} · {t.taler(NOTHILFE_PRICE)}</Button>
                        </>}
                      </div>); })}</div>}
                  <div className="mt-0.5 text-[10px] text-muted-foreground">{nt.voluntary}</div>
                </div>
              );
            })()}
            {(() => {
              const fm = FREIMARKT[lang], locked = myStage < FREIMARKT_RANK;
              const mine = purchases.filter((p) => p.seed_id === my.id && isFreimarkt(p.item));
              const rows = { bought: mine.map((p) => ({ item: p.item, at: Date.parse(p.created_at) })) };
              const last = rows.bought.reduce((m, b) => Math.max(m, b.at), -Infinity);
              const ready = freimarktReady(rows), openLeft = last + FREIMARKT_LEN - now;
              return (
                <div key="freimarkt" className={`rounded-md border border-brass/60 bg-brass/10 p-2 ${locked ? "opacity-60" : ""}`}>
                  <div className="flex items-center gap-2"><span className="flex-1 font-semibold">🎪 {fm.title}</span><span className="text-xs text-muted-foreground">{t.taler(FREIMARKT_PRICE)}</span></div>
                  <div className="text-xs text-muted-foreground">{fm.intro}</div>
                  <div className="mt-1 text-xs">{fm.benefit}</div>
                  <div className="mt-1.5">
                    {locked ? <span className="text-xs text-muted-foreground">🔒 {t.needStage(t.stages[FREIMARKT_RANK] ?? "")}</span>
                      : openLeft > 0 ? <span className="text-xs font-semibold text-primary">{fm.open(Math.ceil(openLeft / 3.6e6))}</span>
                      : now < ready ? <span className="text-xs text-muted-foreground">{fm.wait(Math.ceil((ready - now) / 864e5))}</span>
                      : <Button size="sm" className="h-7 w-full" disabled={cash < FREIMARKT_PRICE} onClick={() => void buy(nextFreimarkt(mine.map((p) => p.item)))}>{fm.call} · {t.taler(FREIMARKT_PRICE)}</Button>}
                    <div className="mt-0.5 text-[10px] text-muted-foreground">{fm.voluntary}</div>
                  </div>
                </div>
              );
            })()}
            {(() => {
              const vt = VORHABEN_T[lang], dayTax = lastDayTax(accounting?.seed === my.id ? accounting.receipts : undefined);
              const rowsOf = (k: string) => purchases.filter((p) => p.seed_id === my.id && vorhabenOf(p.item) === k);
              const mineAll = { bought: purchases.filter((p) => p.seed_id === my.id && vorhabenOf(p.item)).map((p) => ({ item: p.item, at: Date.parse(p.created_at) })) };
              return (
                <div key="vorhaben" className="grid gap-2">
                  <div className="text-xs font-semibold text-muted-foreground">{vt.head}</div>
                  {VORHABEN_KEYS.map((k) => {
                    const it = vt.items[k], def = VORHABEN[k], locked = myStage < def.rank, price = vorhabenPrice(k, myStage, dayTax);
                    const rows = rowsOf(k), last = rows.reduce((m, p) => Math.max(m, Date.parse(p.created_at)), -Infinity);
                    const ready = vorhabenReady(mineAll, k), openLeft = last + def.len - now;
                    return (
                      <div key={k} className={`rounded-md border border-border bg-card/60 p-2 ${locked ? "opacity-60" : ""}`}>
                        <div className="flex items-center gap-2"><span className="flex-1 font-semibold">{it.title}</span>{!locked && <span className="text-xs text-muted-foreground">{t.taler(price)}</span>}</div>
                        <div className="text-xs text-muted-foreground">{it.intro}</div>
                        <div className="mt-1 text-xs">{it.benefit}</div>
                        <div className="mt-1.5">
                          {locked ? <span className="text-xs text-muted-foreground">🔒 {t.needStage(t.stages[def.rank] ?? "")}</span>
                            : openLeft > 0 ? <span className="text-xs font-semibold text-primary">{vt.open(Math.ceil(openLeft / 3.6e6))}</span>
                            : now < ready ? <span className="text-xs text-muted-foreground">{vt.wait(Math.ceil((ready - now) / 864e5))}</span>
                            : <Button size="sm" className="h-7 w-full" disabled={cash < price} onClick={() => void buy(nextVorhaben(k, rows.map((p) => p.item)))}>{it.call} · {t.taler(price)}</Button>}
                        </div>
                      </div>
                    );
                  })}
                  <div className="text-[10px] text-muted-foreground">{vt.voluntary}</div>
                </div>
              );
            })()}
          </div>
        );
      })()}
      {(tab === "signs" || (ui2 && tab === "towns" && wtab === "handel")) && my && (() => {
        const mine = (o: Seed) => signs.find((x) => x.seed_id === my.id && x.target_id === o.id);
        const placed = nbs.filter((o) => mine(o)), open = nbs.filter((o) => !mine(o));
        const form = (o: Seed) => (
          <form className="flex flex-col gap-1.5 sm:flex-row" onSubmit={(e) => { e.preventDefault(); saveSign(o); setSignEdit(null); }}>
            <Input className="h-9 min-w-0 flex-1 text-sm sm:h-8 sm:text-xs" maxLength={80} placeholder={t.signPlaceholder} value={signDraft[o.id] ?? mine(o)?.message ?? ""} onChange={(e) => setSignDraft({ ...signDraft, [o.id]: e.target.value })} />
            <Button type="submit" size="sm" variant="secondary" className="shrink-0">{t.signSave}</Button>
          </form>
        );
        const theirs = (o: Seed) => signs.find((x) => x.seed_id === o.id && x.target_id === my.id);
        return (
          <div className="space-y-3">
            {nbs.length === 0 && <div className="text-xs text-muted-foreground">{t.noNeighbours}</div>}
            {placed.length > 0 && (
              <div className="space-y-2">
                <div className="font-display text-sm">{t.signUi.placed}</div>
                {placed.map((o) => { const th = theirs(o), tl = signTile(seeds, my.id, o.id); return (
                  <div key={o.id} className="space-y-1 rounded border border-border p-2 text-xs">
                    <div><span className="font-medium text-foreground">✓ {t.signTo(o.name)}</span> <span className="text-muted-foreground">· {t.signUi.stands}</span></div>
                    {signEdit === o.id ? form(o) : <div className="italic text-foreground">„{mine(o)!.message}“</div>}
                    {th && <div className="text-muted-foreground">{t.signUi.theirs(o.name)}: <span className="italic">„{th.message}“</span></div>}
                    <div className="flex flex-wrap gap-1">
                      <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => setSignEdit(signEdit === o.id ? null : o.id)}>{signEdit === o.id ? t.signUi.cancel : t.signUi.edit}</Button>
                      <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => { glideTo(o.x, o.y, LOOK_TOWN); setTab(null); }}>{t.signUi.town}</Button>
                      {tl && <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => { const cv = canvasRef.current; const [ix, iy] = iso(tl[0], tl[1]); cam.current.zoom = 6; cam.current.x = ix + 5; cam.current.y = iy + 18; target.current = { zoom: 6, ax: (cv?.width ?? 0) / 2, ay: (cv?.height ?? 0) / 2 }; signFocus.k = tl[1] * MAP + tl[0]; signFocus.until = Date.now() + 10000; setMsg(`${t.signTo(o.name)}: „${mine(o)!.message}“`); setTab(null); }}>{t.signUi.look}</Button>}
                    </div>
                  </div>
                ); })}
              </div>
            )}
            {open.length > 0 && (
              <div className="space-y-2">
                <div className="font-display text-sm">{t.signUi.open}</div>
                {open.map((o) => { const th = theirs(o); return (
                  <div key={o.id} className="space-y-1.5 rounded border border-dashed border-border p-2 text-xs">
                    <div className="font-medium text-foreground">{t.signTo(o.name)}</div>
                    {th && <div className="text-muted-foreground">{t.signUi.theirs(o.name)}: <span className="italic">„{th.message}“</span></div>}
                    {form(o)}
                  </div>
                ); })}
              </div>
            )}
          </div>
        );
      })()}
      {tab === "plant" && (!userId ? (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">{t.hud.login}</p>
          <Button size="sm" className="w-full" onClick={() => setAuthOpen(true)}>{t.signIn}</Button>
        </div>
      ) : home ? (
        <div className="space-y-2">
          <p className="text-xs">{t.hasTown.at(home.name, t.realms[home.realm ?? "europe"])}</p>
          <p className="text-xs text-muted-foreground">{t.hasTown.one}</p>
          {home.realm === realm && <Button size="sm" variant="secondary" className="w-full" onClick={() => glideTo(home.x, home.y, LOOK_TOWN)}>{t.hasTown.look}</Button>}
        </div>
      ) : (
        <form className="space-y-2" onSubmit={(e) => {
          e.preventDefault();
          startSeedMode();
          // the panel has done its job: close it so the map is free for choosing the spot. Name, mayor and address stay
          // in the form; the banner on the map says what to do next and offers the way back (no "X" needed to go on).
          if (!home) setTab(null);
        }}>
          <label className="block space-y-1">
            <span className="block text-xs font-semibold text-foreground">{t.townName}</span>
            <span className="flex items-center gap-1.5">
              <Input placeholder={t.townName} maxLength={32} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <button type="button" onClick={rerollName} aria-label={t.townName} title={t.townName} className="hit relative shrink-0 rounded-md border border-border p-2 text-muted-foreground hover:text-foreground"><Dices className="h-4 w-4" /></button>
            </span>
            <span className="block text-[11px] leading-snug text-muted-foreground">{t.townHint}</span>
          </label>
          <label className="block space-y-1">
            <span className="block text-xs font-semibold text-foreground">{t.yourName}</span>
            <Input placeholder={t.yourName} maxLength={32} value={form.owner} onChange={(e) => setForm({ ...form, owner: e.target.value })} />
            <span className="block text-[11px] leading-snug text-muted-foreground">{t.ownerHint}</span>
          </label>
          <div className="space-y-1">
            <span className="block text-xs font-semibold text-foreground">{t.gender.label}</span>
            <div className="flex gap-1" role="radiogroup" aria-label={t.gender.label}>
              {(["m", "w", "d"] as const).map((g) => <Button key={g} type="button" size="sm" className="flex-1 gap-1 px-1" variant={form.gender === g ? "default" : "outline"} aria-pressed={form.gender === g} onClick={() => setForm({ ...form, gender: g })}><GenderMark g={g} />{t.gender[g]}</Button>)}
            </div>
            <span className="block text-[11px] leading-snug text-muted-foreground">{t.gender.hint}</span>
          </div>
          <p className="text-xs text-muted-foreground">{mode === "seed" ? t.clickLand : t.needNames}</p>
          {mode === "seed" ? <Button type="button" size="sm" variant="ghost" onClick={() => { setMode("look"); setPlantAsk(null); setPtr(null); }}>{t.cancel}</Button>
            : <Button type="submit" size="sm" className="w-full" disabled={!form.name.trim() || !form.owner.trim() || !form.gender}>{t.plant}</Button>}
        </form>
      ))}
      {(ui2 ? tab === "towns" && wtab === "handel" : tab === "build") && my && (() => {
        const g = (xs: string[]) => xs.map((x) => t.trade.goods[x] ?? x).join(", ");
        const prof = tradeProfile(my, now), parts = tradePartners(my, seeds, now), hints = tradeHints(my, seeds, now);
        return (
          <div className="mt-3 space-y-1 border-t border-border pt-2 text-xs text-muted-foreground">
            <div className="font-display text-sm text-foreground">{t.trade.title}</div>
            <div>{t.trade.exports}: {g(prof.exports)}</div>
            <div>{t.trade.imports}: {g(prof.imports)}</div>
            <div className="text-foreground">{t.trade.partners}</div>
            {parts.length === 0 && <div>{t.trade.none}</div>}
            {parts.map((p) => (
              <div key={p.seed.id}>{t.trade.partner(p.seed.name, Math.round(p.bonus * 100), t.trade.fit(p.factor))}<span className="block">{t.trade.flow(g(p.buy), g(p.sell))}</span></div>
            ))}
            {hints.map((h) => <div key={h.good} className="italic">{t.trade.hint(t.trade.goods[h.good] ?? h.good, h.from?.name ?? null)}</div>)}
            {twinLinks(my, seeds, now).map((l) => {
              const o = l.a.id === my.id ? l.b : l.a, p = pactOf(my, o, seeds, now), pend = pactPending(my, o, seeds, now), w = workOf(my, o, now);
              const mine = (my.votes ?? []).filter((v) => v.partner === o.id).sort((a, b) => b.at - a.at)[0];
              const strasse = strasseVon(my, o, seeds), steht = strasse ? werkSteht(strasse, seeds, w.done) : w.done, zahlbar = p && w.done === null ? zwillingsbauZahlbar(my, o, seeds, now, baumfelder) : "frei";
              return (
                <div key={o.id} className="mt-2 space-y-1 rounded border border-border p-2">
                  <div className="font-display text-sm text-foreground">{t.twin.title(my.name, o.name)}</div>
                  <div>{t.twin.bonus}</div>
                  {p ? <div className="text-foreground">{t.twin.agreed(t.twin.pacts[p.kind]![0])}</div>
                    : pend === "wait" && mine ? <div>{t.twin.waiting(Math.max(1, Math.ceil((mine.at + PACT_WAIT - now) / 864e5)))}</div>
                    : owner ? <Button size="sm" variant="secondary" onClick={() => { setPactPick(null); setPactOpen(true); }}>{t.twin.seal}</Button> : null}
                  {marketDay(l, now) && <div>{t.twin.market}</div>}
                  <div>{t.twin.festival(festivalDate(l))}</div>
                  {p && (
                    <div className="space-y-1">
                      <div className="text-foreground">{t.twin.workTitle}</div>
                      {w.done !== null ? <div>{steht !== null && now >= steht ? `${t.twin.built(t.twin.works[w.work!]!)}${strasse && neueRegel(strasse) ? ` · ${ZWILLINGSBAU_WIRKUNG[lang].punkt}` : ""}` : t.twin.building}</div>
                        : zahlbar === "voll" ? <div>{ZWILLINGSBAU_KEIN_PLATZ[lang]}</div>
                        : zahlbar === "frueh" ? <div>{ZWILLINGSBAU_FRUEH[lang](new Date(platztauschSince(my.realm)!).toLocaleDateString(lang))}</div>
                        : w.mine ? <div>{t.twin.paid}</div>
                        : <>
                            <div>{(platztauschSince(my.realm) ?? Infinity) <= now ? ZWILLINGSBAU_WIRKUNG[lang].intro : t.twin.workIntro}</div>
                            {(Object.keys(TWIN_WORKS) as WorkKind[]).filter((k) => !w.work || w.work === k).map((k) => (
                              <Button key={k} size="sm" variant="secondary" className="mr-1" disabled={!owner || cash < TWIN_WORKS[k]} onClick={() => payWorkOnce(o, k)}>{t.twin.works[k]} · {t.twin.pay(TWIN_WORKS[k])}</Button>
                            ))}
                          </>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        );
      })()}
      {tab === "towns" && (!ui2 || !my || wtab === "orte") && (() => {
        const nw = clock(), lk = links(seeds), rb = my ? roadBuilding(my, nw, seeds) : null;
        const rows: RegisterRow[] = seeds.map((s) => { const tc = townsCache.current.get(s.id), mine = !!my && s.id === my.id;
          const road = !!my && !mine && lk.some((l) => nw >= l.since && ((l.a.id === my.id && l.b.id === s.id) || (l.b.id === my.id && l.a.id === s.id)));
          return { seed: s, ready: !!tc, rank: tc ? t.stages[tc.rank] ?? "" : "", way: TOWN_CHARACTER[lang].names[wayOf(s)], wayKey: wayOf(s), citizens: tc?.citizens ?? 0, homes: tc?.homes ?? 0,
            link: road ? "road" : rb?.target === s.id ? "building" : null, rideMin: my && !mine ? Math.round(rideTime(my, s) / 60000) : null, dist: my ? Math.hypot(my.x - s.x, my.y - s.y) : null, mine, seenDays: seenDays[s.id] ?? null, visit: !!my && visitDecree(my.id) && visitCounts(my, s) };
        });
        return <IslandRegister lang={lang} island={ISLAND[realm] ?? ISLAND.europe} rows={rows} visitMark={VISIT_REACH_TEXT[lang].mark} wayNames={TOWN_CHARACTER[lang].names as Record<string, string>}
          onGo={(s) => { setTab(null); glideTo(s.x, s.y, LOOK_TOWN); }}
          details={(s) => { const tc = townsCache.current.get(s.id); if (!tc) return <span className="text-xs text-muted-foreground">…</span>; const rk = tc.rank; return (<>
              <button className="w-full rounded px-2 py-1 text-left hover:bg-accent" onClick={() => { setProfile(s); setTab(null); }}>
                <span className="text-foreground">{s.name}</span>
                <span className="block text-xs text-muted-foreground">
                  {TOWN_CHARACTER[lang].names[wayOf(s)]} · {t.stages[rk]} · {(() => { const f = s.mayor_gender === "w" ? true : s.mayor_gender === "m" ? false : hash(s.x, s.y, 880) < 0.5; return <>{s.mayor_gender === "d" || rk >= 3 ? mayorWord(lang, (s.mayor_gender ?? (f ? "w" : "m")) as "m" | "w" | "d", rk) : t.roll.role["mayor"]![f ? 0 : 1]}{honour(s) && ` · ${honour(s)}`}: {s.owner}{support.get(s.id)?.has("seal") && <span title={SUPPORT[lang].seal} className="ms-1 text-primary">⚜️</span>}</>; })()} · {t.age(ageHours(s, now))}
                  {(() => { const p = tc.parts; const chips = [
                    p.bless > 0.005 && t.blessBonus(Math.round(p.bless * 100)),
                    p.trade > 0.005 && t.tradeBonus(tradeShown(p.trade, p.cap, lang)) + (p.raw - p.trade > 0.005 ? ` (${t.tradeCap(Math.round(p.raw * 100), Math.round(p.cap * 100))})` : ""),
                    p.farm > 0.005 && t.farmBonus(Math.round(p.farm * 100)),
                  ].filter(Boolean) as string[]; return chips.length > 0 && (
                    <span className="mt-1 flex flex-wrap gap-1">{chips.map((c) => <span key={c} className="rounded-full border border-primary/30 bg-primary/10 px-1.5 py-px text-[11px] text-primary">{c}</span>)}</span>
                  ); })()}
                  {mentoring(s, seeds, now) && mentorOf(s, seeds, now) && <span className="block">{t.mentorBy(mentorOf(s, seeds, now)!.name)}</span>}
                  {my && s.id !== my.id && links(seeds).some((l) => now >= l.since && ((l.a.id === my.id && l.b.id === s.id) || (l.b.id === my.id && l.a.id === s.id))) && <span className="block">{marketHours(now) ? t.market.open : t.market.next(s.name)}</span>}
                </span>
              </button>
              {owner && my && s.id !== my.id && <Button size="sm" variant="secondary" className="ml-2 mb-1" onClick={() => { setPostText(""); setPostTo(s); }}>{t.post.send}</Button>}
              {owner && my && nbs.some((o) => o.id === s.id) && (() => { const used = sentToday(my.id, gifts, now), hurt = tileHits(s, now).size > 0; return (<>
                <Button size="sm" variant="secondary" className="ml-2 mb-1" disabled={used || cash < GIFT_TALER} onClick={() => sendGift(s, "gift")}>{t.gifts.give(GIFT_TALER)}</Button>
                {hurt && <Button size="sm" className="ml-2 mb-1" disabled={used || cash < AID_TALER} onClick={() => sendGift(s, "aid")}>{t.gifts.aid(AID_TALER)}</Button>}
                {(used || (chestKnown && cash < GIFT_TALER)) && <span className="mb-1 ml-2 block text-[11px] italic text-muted-foreground">{used ? t.gifts.once : t.gifts.poor}</span>}
              </>); })()}
</>); }} />;
      })()}
    </div>
  );

  const dueKey = decision.due.join(",");
  useEffect(() => {
    // close a popup whose decision is no longer due (e.g. answered on another device)
    if (roadOpen && !decision.due.includes("road")) setRoadOpen(false);
    if (charterOpen && !decision.due.includes("charter")) setCharterOpen(false);
    if (encOpen && !decision.due.includes("encounter")) setEncOpen(false);
    if (pactOpen && !decision.due.includes("pact")) setPactOpen(false);
  }, [dueKey]);
  useEffect(() => {
    if (anyOpen || !decision.open) return;
    const k = decision.open;
    // let all village records arrive before asking, so nothing pops up that is already settled
    const id = setTimeout(() => {
      if (k === "road") openRoad();
      else if (k === "charter") { setCharterPick(null); setCharterOpen(true); }
      else if (k === "pact") { setPactPick(null); setPactOpen(true); }
      else if (!encSaving.current) setEncOpen(true);
    }, instantOpen.current ? 0 : 2500);
    instantOpen.current = false;
    return () => clearTimeout(id);
  }, [decision.open, anyOpen]);

  // panels that sit over the map's top-right corner: the chronicle button, the quest
  // card and the wax seal must step aside while any of them is open
  const panelOpen =
    settings || !!tab || authOpen ||
    guideOpen || introOpen ||
    supportOpen || bugOpen || inviteOpen || quitOpen || delOpen ||
    tavernOpen || rollOpen || bookOpen || questOpen ||
    !!plantAsk || !!postTo || anyOpen || chronOpen;
  /** Own knighted village on a map with a march: only then the knight story is loaded at all. */
  const ritterVillage = owner && claimsReady && !!my && my.user_id === userId && knights.current.has(my.id) && !!MARK_NW[realm as Realm];
  const ritterGender = ((my as { mayor_gender?: string | null } | undefined)?.mayor_gender ?? null) as "m" | "w" | "d" | null, ritterRank = rankRef.current;
  const ritterAnrede = useMemo(() => ({ name: my?.owner || my?.name || "", dorf: my?.name ?? "", schulze: mayorWord(lang, ritterGender, ritterRank), gender: ritterGender }), [my?.owner, my?.name, lang, ritterGender, ritterRank]);
  const heraldBtn = owner && !!my && my.user_id === userId && claimsReady && !panelOpen && !walk && !herald && heraldDue(my.id);

  return (


    <div data-strolling={walk || undefined} className={`relative h-[100dvh] w-full overflow-hidden bg-background ${ui2 ? "ui2-on " : ""}${walk ? "[&>*:not(canvas):not([data-walk])]:hidden" : ""}`}>
      {sitzAsk && (
        <Parchment title={SITZ_UI[lang].name} later={SITZ_UI[lang].no} onLater={() => setSitzAsk(null)}>
          <div data-testid="sitz-ask" className="space-y-3 text-sm">
            <p>{SITZ_UI[lang].ask}</p>
            <p className="text-ink/70">{SITZ_UI[lang].status}</p>
            <Button type="button" className="w-full" onClick={() => void sitzBuild()}>{SITZ_UI[lang].yes}</Button>
          </div>
        </Parchment>
      )}
      {ritterVillage && my && (
        <Suspense fallback={null}>
          <RitterStory key={my.id} lang={lang} locale={LOCALE[lang]} village={my.id} anrede={ritterAnrede} api={ritterApi} walk={walk} covered={panelOpen || !!wayNode || !!talk || !!audience || accolading || !!knightFest || (ui2 && !!area)}
            barH={barH} atCourt={nearCourt} square={story.current.square} home={story.current.home} hour={story.current.hour} dayStart={story.current.dayStart} measurer={story.current.measurer}
            send={storySend.current} startWalk={startWalk} rideTo={story.current.rideTo} guideTo={story.current.guideTo} showMark={story.current.showMark} onChronicle={story.current.onChronicle} onEvent={() => tap()} sitz={sitzRows.some((r) => r.seed_id === my.id)} onSitz={sitzStart} />
        </Suspense>
      )}
      {walk && wayHint && way && !wayNode && (
        <button type="button" data-walk data-testid="way-hint" onClick={wayGo} className="pointer-events-auto absolute inset-x-0 top-[6%] z-40 mx-auto flex w-fit max-w-[88vw] items-center gap-3 rounded-md border-2 border-wood bg-card px-4 py-2 text-sm font-semibold text-foreground shadow-[var(--shadow-panel)] animate-in fade-in zoom-in-95">
          <span aria-hidden>💬</span><span>{way.key === "huette" ? HUT_UI[lang].near : WAYSIDE_HINT[lang].near}</span><span className="rounded bg-foreground/10 px-2 py-0.5 text-xs">{WAYSIDE_HINT[lang].go}</span>
        </button>
      )}
      {homeNote && (
        <div data-walk role="status" data-testid="home-note" className="pointer-events-auto absolute inset-x-0 top-[22%] z-50 mx-auto w-fit max-w-[88vw] rounded-md border-2 border-wood bg-card px-5 py-4 text-center font-semibold text-foreground shadow-[var(--shadow-panel)] animate-in fade-in zoom-in-95" onClick={() => setHomeNote(null)}>
          <div className="text-2xl" aria-hidden>🔔</div>
          {homeNote}
        </div>
      )}
      {visitNote && (
        <div data-walk role="status" className="pointer-events-auto absolute inset-x-0 top-[22%] z-50 mx-auto w-fit max-w-[88vw] rounded-md border-2 border-wood bg-card px-5 py-4 text-center font-semibold text-foreground shadow-[var(--shadow-panel)] animate-in fade-in zoom-in-95" onClick={() => setVisitNote(null)}>
          <div className="text-2xl" aria-hidden>🪙</div>
          {visitNote}
        </div>
      )}
      {walk && my && courtTask(my.id) && !audience && (() => {
        const P = PRINCELY[lang], ct = courtTask(my.id)!, done = new Set(errandDone.current.filter((r) => r.task_id === ct.id).map((r) => r.errand));
        return (
          <div data-walk className="absolute left-2 top-2 z-40 w-[min(16rem,70vw)] rounded-md border-2 border-wood bg-card/95 px-3 py-2 text-xs text-foreground shadow-[var(--shadow-panel)]">
            <div className="font-display text-sm font-bold">👑 {P.errandTitle} · {done.size}/{ERRANDS.length}</div>
            <ul className="mt-1 space-y-0.5">{ERRANDS.map((e) => <li key={e} className={done.has(e) ? "text-muted-foreground line-through" : ""}>{done.has(e) ? "✓" : "○"} {P.errandWho[e]}</li>)}</ul>
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{done.size >= ERRANDS.length ? P.errandReady : P.errandHint}</p>
          </div>
        );
      })()}
      {walk && my && nearErrand && !audience && (
        <div data-walk className="absolute inset-x-0 top-[22%] z-40 flex justify-center">
          <WoodButton label={PRINCELY[lang].errand[nearErrand][0]} onClick={() => void doErrand(my.id, nearErrand)} className="h-11 px-4"><span className="text-sm font-semibold">{nearErrand === "gardener" ? "🌹" : "🐎"} {PRINCELY[lang].errand[nearErrand][0]}</span></WoodButton>
        </div>
      )}
      {walk && errandNote && (
        <div data-walk role="status" className="pointer-events-auto absolute inset-x-0 top-[30%] z-50 mx-auto w-fit max-w-[88vw] rounded-md border-2 border-wood bg-card px-5 py-3 text-center text-sm italic text-foreground shadow-[var(--shadow-panel)] animate-in fade-in zoom-in-95" onClick={() => setErrandNote(null)}>{errandNote}</div>
      )}
      {walk && nearCourt && !audience && !accolading && (
        <div data-walk className="absolute inset-x-0 top-[14%] z-40 flex justify-center">
          <WoodButton label={COURT[lang].ask} onClick={() => { setAudience(audienceHost(worldHour(clock()))); jingle("fanfare"); }} className="h-11 px-4"><span className="text-sm font-semibold">👑 {COURT[lang].ask}</span></WoodButton>
        </div>
      )}
      {walk && talk && <VillageTalk key={`${talk.village}:${talk.trade}`} uid={userId} place={`${talk.village}:${talk.who}`} lang={lang} trade={talk.trade} sex={talk.sex} start={talk.start} onAnswer={(a: Answer) => keepTalk(userId, talk.village, talk.trade, talk.who, a, clock())} onLeave={() => setTalk(null)} />}
      {walk && way && wayNode && <WaysideTalk key={way.id} uid={userId} lang={lang} way={way} node={wayNode} path={wayPath.current} onNode={(k) => { wayPath.current.push(k); setWayNode(k); }} onLeave={wayLeave} />}
      {knightFest && (() => { const v = seeds.find((x) => x.id === knightFest.seedId); const K = KNIGHT_FEST[lang]; return (
        <KnightFest walk={walk} image={ART[knightFest.female ? "accolade-f" : "accolade"]} title={K.title} later={t.fest.close} onLater={closeKnightFest}>
          <p className="text-center font-display text-xl leading-snug text-ink">{K.body(v?.owner || v?.name || "", v?.name ?? "", PRINCELY[lang].sir(knightFest.female))}</p>
          <p className="mt-3 text-center text-sm text-ink/80">🐎 {K.horse}</p>
        </KnightFest>
      ); })()}
      {walk && audience && (
        <div data-walk role="dialog" aria-label={COURT[lang].ask} className="absolute inset-x-0 top-[12%] z-50 mx-auto w-[min(26rem,90vw)] max-h-[80dvh] overflow-y-auto rounded-md border-2 border-wood bg-card px-5 py-4 text-foreground shadow-[var(--shadow-panel)] animate-in fade-in zoom-in-95">
          <div className="text-center font-display text-lg font-bold">{COURT[lang][audience]}</div>
          <p className="mt-2 text-sm italic leading-relaxed">{audience === "prince" ? addr(COURT[lang].princeSays([honour(my), my?.owner ?? ""].filter(Boolean).join(" "))) : audience === "herald" ? addr(COURT[lang].heraldSays([honour(my), my?.owner ?? ""].filter(Boolean).join(" "))) : COURT[lang].closedSays}</p>
          {audience !== "closed" && my && my.user_id === userId && (<>
            {decree && <p className="mt-3 text-sm italic leading-relaxed">{decree}</p>}
            {decree && (() => { const o = openTaskOf(princelyRows.current, my.id), lore = o && edictLore(lang, o); return lore ? <div data-testid="edict-lore" className="mt-3 rounded-md border border-brass/50 bg-brass/10 p-2 text-sm"><div className="text-xs font-semibold text-wood">{LORE_HEAD[lang]}</div>{lore}</div> : null; })()}
            {!decree && <Button type="button" size="sm" className="mt-3 w-full" onClick={() => askDecree(my.id)}>📜 {PRINCELY[lang].ask}</Button>}
            {(() => { const o = openTaskOf(princelyRows.current, my.id); return o && o.task !== "court" && decree && decree !== PRINCELY[lang].swapped && decree !== PRINCELY[lang].wait ? <Button type="button" size="sm" variant="outline" className="mt-2 w-full" onClick={() => swapDecree(my.id)}>🔄 {PRINCELY[lang].swap}</Button> : null; })()}
            {audience === "prince" && !knights.current.has(my.id) && favourOf(princelyRows.current, my.id) >= PRINCELY_COUNT && <Button type="button" size="sm" className="mt-2 w-full" onClick={() => kneel(my.id, (my as { mayor_gender?: string | null }).mayor_gender === "w")}>⚔️ {PRINCELY[lang].kneel}</Button>}
            {knights.current.has(my.id) && <p className="mt-2 text-center text-xs font-semibold">🐎 {PRINCELY[lang].sir((my as { mayor_gender?: string | null }).mayor_gender === "w")}</p>}
            <p className="mt-2 text-xs text-muted-foreground">{PRINCELY[lang].favour(favourOf(princelyRows.current, my.id), PRINCELY_COUNT)}</p>
          </>)}
          <Button type="button" size="sm" variant="outline" className="mt-3 w-full" onClick={() => setAudience(null)}>{COURT[lang].bow}</Button>
        </div>
      )}
      {walk && (
        <div data-walk className="pointer-events-none absolute inset-x-0 bottom-[var(--dock-bottom)] z-40 flex flex-col items-center gap-2">
          {/* no joystick on touch screens (Stephan, 6.12.2026): tapping the ground is the way to walk there too */}
          <span data-testid="walk-hint" className="rounded border border-wood/40 bg-card/95 px-2 py-0.5 text-[11px] text-foreground shadow-[var(--shadow-cozy)]">{coarse ? t.hud.walkTap : t.hud.walkHint}</span>
          <WoodButton label={t.hud.walkExit} onClick={() => setWalk(false)} className="pointer-events-auto h-11 gap-1.5 px-4">
            <X className="h-4 w-4" /><span className="text-xs">{t.hud.walkExit}</span>
          </WoodButton>
          {riding ? <WoodButton label={MARK_TEXT[lang].skip} onClick={skipRide} className="pointer-events-auto h-11 px-4"><span className="text-xs">🐎 {MARK_TEXT[lang].skip}</span></WoodButton> : <>
          {camLoose && <WoodButton label={t.hud.walkFollow} onClick={() => { fling.current = { vx: 0, vy: 0, t: performance.now() }; camFree.current = false; }} className="pointer-events-auto h-9 gap-1.5 px-3"><Crown className="h-4 w-4" /><span className="text-xs">{t.hud.walkFollow}</span></WoodButton>}
          <SatchelBag uid={userId} lang={lang} />
          {mayorAway() && <WoodButton label={t.hud.walkHome} onClick={() => { if (rideHome()) return; clearMayorOrder(); setWalk(false); }} className="pointer-events-auto h-9 px-3"><span className="text-xs">🏠 {t.hud.walkHome}</span></WoodButton>}
          </>}
        </div>
      )}
      <LoadingScreen title="Samenland" lines={t.loading} onDone={openGuide} />
      {(import.meta.env.DEV || realm === "lab") && <div ref={perfRef} className="pointer-events-none absolute left-1 top-1 z-50 rounded bg-black/70 px-1.5 py-0.5 font-mono text-[10px] leading-tight" />}
      <canvas
        ref={canvasRef}
        dir="ltr"
        style={{ touchAction: "none" }}
        className="absolute inset-0 h-full w-full cursor-grab touch-none active:cursor-grabbing"
        onContextMenu={(e) => e.preventDefault()}
        onLostPointerCapture={(e) => { touches.current.delete(e.pointerId); if (touches.current.size < 2) pinch.current = null; }}
        onPointerDown={(e) => {
          // a mouse is always a single pointer; drop any finger left over from a missed release
          if (e.pointerType === "mouse" || e.isPrimary) touches.current.clear();
          touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          try { (e.target as Element).setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
          if (touches.current.size >= 2) { pinch.current = null; if (drag.current) drag.current.moved = true; return; }
          fling.current = { vx: 0, vy: 0, t: performance.now() };
          drag.current = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false, t0: performance.now(), touch: e.pointerType !== "mouse" };
          { const g = st.current.ghost; if (st.current.placing && g && e.pointerType !== "mouse") { const [tx, ty] = tileAt(e); if (Math.abs(tx - g[0]) <= 1 && Math.abs(ty - g[1]) <= 1) drag.current.ghost = true; } }
        }}
        onPointerMove={(e) => {
          const tp = touches.current;
          if (tp.has(e.pointerId)) tp.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (tp.size >= 2 && tp.has(e.pointerId)) {
            // two-finger pinch: zoom around the midpoint and pan with it
            const [a, b] = [...tp.values()];
            const dist = Math.hypot(a!.x - b!.x, a!.y - b!.y), mx = (a!.x + b!.x) / 2, my = (a!.y + b!.y) / 2;
            const r = canvasRef.current!.getBoundingClientRect(), c = cam.current;
            const p = pinch.current;
            if (p && p.dist > 0) {
              const nz = Math.min(maxZoom(st.current.walk), Math.max(MIN_ZOOM, c.zoom * (dist / p.dist)));
              const ox = p.mx - r.left - r.width / 2, oy = p.my - r.top - r.height / 2;
              const wx = ox / c.zoom + c.x, wy = oy / c.zoom + c.y;
              const nx = mx - r.left - r.width / 2, ny = my - r.top - r.height / 2;
              c.zoom = nz; c.x = wx - nx / nz; c.y = wy - ny / nz;
              target.current = { zoom: nz, ax: (mx - r.left) * dpr.current, ay: (my - r.top) * dpr.current };
            }
            pinch.current = { dist, mx, my };
            if (drag.current) drag.current.moved = true;
            return;
          }
          const d = drag.current;
          if (d && (e.buttons || e.pointerType !== "mouse") && tp.size < 2) {
            const dx = e.clientX - d.x,
              dy = e.clientY - d.y;
            const lim = d.touch ? 10 : 3;
            if (!d.moved && Math.abs(e.clientX - (d.sx ?? d.x)) + Math.abs(e.clientY - (d.sy ?? d.y)) > lim) d.moved = true;
            if (d.moved && d.ghost) {
              const nt = tileAt(e), g = st.current.ghost;
              if (!g || g[0] !== nt[0] || g[1] !== nt[1]) { st.current.ghost = nt; setGhost(nt); }
              d.x = e.clientX; d.y = e.clientY;
            } else if (d.moved) {
              panDelta.current.dx += dx;
              panDelta.current.dy += dy;
              const nowT = performance.now(), f = fling.current, el = Math.max(1, nowT - f.t);
              const a = Math.min(1, el / 50); // smoothed release velocity over the last ~80 ms
              f.vx = f.vx * (1 - a) + (dx / el) * a; f.vy = f.vy * (1 - a) + (dy / el) * a; f.t = nowT;
              d.x = e.clientX;
              d.y = e.clientY;
            }
          }
          if (!drag.current?.moved) {
            const nt = tileAt(e), ph = st.current.hover;
            // the canvas reads the ref every frame; React state only feeds the seed/placing tooltip, so plain mouse moves never re-render the HUD
            if (!ph || ph[0] !== nt[0] || ph[1] !== nt[1]) {
              st.current.hover = e.pointerType === "mouse" || mode === "seed" || placing ? nt : null; if (mode === "seed" || placing) setHover(nt);
              // tile facts are written straight into the info strip, so mouse moves never re-render the HUD
              if (e.pointerType === "mouse") showTileInfo(nt);
            }
          }
          if (mode === "seed" || placing) {
            ptrRef.current = [e.clientX, e.clientY];
            if (tipRef.current) { tipRef.current.style.left = `${e.clientX + 18}px`; tipRef.current.style.top = `${e.clientY + 18}px`; }
            if (!ptr) setPtr(ptrRef.current);
          }
          const hp = mode === "look" && !placing && !drag.current?.moved ? personAt(e) : null;
          peopleFocus.hover = hp ? pkey(hp) : null;
          let hb = false;
          if (!hp && !walk && mode === "look" && !placing && !drag.current?.moved && e.pointerType === "mouse") {
            const [bx, by] = tileAt(e), bi = inspectAt(bx, by, seeds, clock());
            hb = !!bi && bi.kind !== "pasture" && bi.kind !== "field";
          }
          (e.target as HTMLElement).style.cursor = hp || hb ? "pointer" : "";
        }}
        onPointerCancel={(e) => { touches.current.delete(e.pointerId); pinch.current = null; drag.current = null; }}
        onPointerUp={(e) => {
          touches.current.delete(e.pointerId);
          if (touches.current.size > 0) {
            // one finger left after a pinch: continue as a drag from there, no click
            pinch.current = null;
            const [rest] = [...touches.current.values()];
            drag.current = { x: rest!.x, y: rest!.y, moved: true, touch: true };
            fling.current = { vx: 0, vy: 0, t: performance.now() };
            return;
          }
          pinch.current = null;
          const d = drag.current;
          drag.current = null;
          const nowT = performance.now();
          if (d?.ghost) { fling.current = { vx: 0, vy: 0, t: nowT }; if (d.moved) return; }
          if (d?.moved && nowT - fling.current.t > 80) fling.current = { vx: 0, vy: 0, t: nowT }; // held still before release: no glide
          if (d && !d.moved && placing && placeTap(!!d.touch) === "move") { const g = tileAt(e); st.current.ghost = g; setGhost(g); return; }
          if (d && !d.moved && d.touch && d.t0 != null && nowT - d.t0 > 350) { if (placing || mode !== "look") return; const p = personAt(e); if (p) { setPlace(null); return setWho(p); } const [lx, ly] = tileAt(e); const li = inspectAt(lx, ly, seeds, clock()); if (li) { setWho(null); setPlace(li); } return; } // long press opens what lies under the finger
          if (d && !d.moved && d.touch && !placing && mode === "look") {
            showTileInfo(tileAt(e), 4000);
            const lt = lastTap.current;
            if (nowT - lt.t < 300 && Math.hypot(e.clientX - lt.x, e.clientY - lt.y) < 30) {
              lastTap.current = { t: 0, x: 0, y: 0 };
              setWho(null); setPlace(null); // a zooming double tap never leaves a card open from its first tap
              const r = canvasRef.current!.getBoundingClientRect();
              target.current = { zoom: Math.min(maxZoom(st.current.walk), target.current.zoom * 1.6), ax: (e.clientX - r.left) * dpr.current, ay: (e.clientY - r.top) * dpr.current };
              return;
            }
            lastTap.current = { t: nowT, x: e.clientX, y: e.clientY };
          }
          if (d && !d.moved) {
            if (placing) { const [px, py] = tileAt(e); return placing === SITZ ? sitzPick(px, py) : isCivicChain(placing) ? civicPlaceAt(placing, px, py) : moving ? relocate(placing, px, py) : buy(placing, px, py); }
            if (walk) {
              // stroll mode: tapping a person or house talks to them; elsewhere the mayor walks there
              if (heraldHit(e)) { openHerald(); return; }
              if (wayTap(e)) return;
              if (talkTo(e)) return;
              const [tx, ty] = tileAt(e), my = seeds.find((x) => x.id === mine);
              if (my) { const nw = clock(), tw = townOf(my, seeds, nw), me = tw.people.find((q) => q.role === "mayor"); if (me && commandMayor(me, tw, seeds, nw, [tx, ty])) tap((e.clientX / window.innerWidth) * 2 - 1); }
              return;
            }
            if (mode === "look" && lens) {
              const [lx, ly] = tileAt(e), li = inspectAt(lx, ly, seeds, clock());
              setWho(null); setPlace(null);
              const pk = li ? paintedKind(li, seeds, clock()) : null;
              if (li && pk && STUBE_KINDS.has(pk) && li.build === null) { tap((e.clientX / window.innerWidth) * 2 - 1); setStube({ ...li, kind: pk }); }
              else setMsg(STUBE[lang].onlyFarm);
              return;
            }
            if (mode === "look") {
              const best = personAt(e);
              const pan = (e.clientX / window.innerWidth) * 2 - 1;
              if (best && best.role === "mayor" && best.seed.id !== mine && best.seed.user_id && userId) { tap(pan); setWho(null); setPlace(null); setDmPeer(best.seed.user_id); setTavernOpen(true); return; }
              if (heraldHit(e)) { openHerald(); return; }
              if (best && guestTap(best)) { tap(pan); setWho(null); setPlace(null); return; }
              if (best) { hm(pan); setPlace(null); speak(best); return setWho(best); }
              if (courtAt(e)) { tap(pan); setWho(null); setPlace(null); return; }
              { const r = canvasRef.current!.getBoundingClientRect(), c = cam.current;
                const wx = (e.clientX - r.left - r.width / 2) / c.zoom + c.x, wy = (e.clientY - r.top - r.height / 2) / c.zoom + c.y;
                const tr = lastTraders.find((f) => Math.hypot(f.x - wx, f.y - 3 - wy) < Math.max(4, 16 / c.zoom));
                if (tr) { tap(pan); setWho(null); setPlace(null); if (tr.stall && tr.free) return setMsg(FREIMARKT[lang].stall(tr.to)); if (tr.stall) return setMsg(t.market.stall(tr.from, tr.good ? t.trade.goods[tr.good] ?? tr.good : "–", tr.to)); if (tr.walker) { const w = tr.walker; return setMsg(t.walker(w.kind, w.name, w.kind === "bridal" ? w.sex : t.job[w.craft]?.[w.sex === "f" ? 0 : 1] ?? w.craft, tr.from, tr.to)); } return setMsg(t.trade.trader(tr.cart, tr.good ? t.trade.goods[tr.good] ?? tr.good : "–", tr.from, tr.to)); } }
              // the crown of an apple tree stands over the tile behind it: a tap on it means its garden
              if (who?.role !== "mayor") {
                const r = canvasRef.current!.getBoundingClientRect(), c = cam.current;
                const wx = (e.clientX - r.left - r.width / 2) / c.zoom + c.x, wy = (e.clientY - r.top - r.height / 2) / c.zoom + c.y;
                const tree = [...lastApples].reverse().find((a) => Math.hypot(a.x - wx, a.y - APPLE_H * 0.6 - wy) < APPLE_H * 0.4);
                const garden = tree && inspectAt(tree.tx, tree.ty, seeds, clock());
                if (garden?.kind === "garden") { tap(pan); setWho(null); return setPlace(garden); }
              }
              const [tx, ty] = tileAt(e);
              { const g = twinGateAt(tx, ty, seeds, clock());
                if (g) { tap(pan); setWho(null); setPlace(null); const p = pactOf(g.a, g.b, seeds, clock());
                  return setMsg(`${t.twin.gate(g.a.name, g.b.name)}${p ? ` · ${t.twin.pacts[p.kind]![0]}` : ""}${marketDay(g, clock()) ? ` · ${t.twin.market}` : ""}`); } }
              const sm = signpostMap(seeds);
              for (const [dx, dy] of [[0, 0], [1, 1], [1, 0], [0, 1], [-1, 0], [0, -1]] as const) {
                const sp = sm.get((ty + dy) * MAP + tx + dx);
                if (sp) { tap(pan); setWho(null); setPlace(null); return setMsg(`${t.signFrom(seeds.find((x) => x.id === sp.seed_id)?.name ?? "?")}: „${sp.message}“`); }
              }
              // the village dog barks when clicked
              for (const d of dogSpots.values()) if (Math.hypot(d.x - tx, d.y - ty) < 0.9 && !isNight()) { animalCall("dog", pan); setWho(null); setPlace(null); return; }
              // every animal standing here answers with its own call (cow moos, sheep bleat, hens cluck …)
              { const r = canvasRef.current!.getBoundingClientRect(), c = cam.current;
                const seat = sitzHit((e.clientX - r.left - r.width / 2) / c.zoom + c.x, (e.clientY - r.top - r.height / 2) / c.zoom + c.y) ?? sitzAt(tx, ty);
                if (seat) { tap(pan); setWho(null); setPlace(null); return setMsg(SITZ_UI[lang].of(seeds.find((x) => x.id === seat.seed_id)?.name ?? "?")); } }
              const beasts = tileFacts(tx, ty, seeds, clock(), isPlantedRare(st.current.plantings, tx, ty)).animals;
              // a click on a pasture means the herd, never a house whose roof rises over it
              // …unless a 2×2 ensemble's wide sprite is painted over this pasture
              { const here = structureView(tx, ty, seeds, clock());
                if (here?.kind === "pasture" && here.build === undefined && !ensembleOver(tx, ty, seeds, clock())) { animalCall(beasts.includes("cow") ? "cow" : "sheep", pan); setWho(null); setPlace(null); return; } }
              const beast = beasts[0];
              // send your mayor to a walkable tile of your own village; when he is selected this wins over nearby roofs
              const sendMayor = () => { const my = seeds.find((x) => x.id === mine); if (!my) return false;
                const nw = clock(), tw = townOf(my, seeds, nw), me = tw.people.find((q) => q.role === "mayor");
                if (!me || tx < tw.x0 || tx > tw.x1 || ty < tw.y0 || ty > tw.y1 || !commandMayor(me, tw, seeds, nw, [tx, ty])) return false;
                tap(pan); setWho(null); setPlace(null); return true; };
              if (who?.role === "mayor" && who.seed.id === mine && sendMayor()) return;
              const ins0 = inspectAt(tx, ty, seeds, clock());
              const ins = ins0 && isPlantedRare(st.current.plantings, ins0.x, ins0.y) ? null : ins0;
              if (ins) { if (beast && !FOOT2.has(ins.kind)) animalCall(beast, pan); else tap(pan); setWho(null); knock(ins); return setPlace(ins); }
              const hadCard = !!who || !!place;
              setPlace(null); setWho(null);
              if (!hadCard && sendMayor()) return;
            }
            const [x, y] = tileAt(e);
            onClick(x, y);
          }
        }}
        onPointerLeave={(e) => { st.current.hover = null; setHover(null); if (e.pointerType === "mouse" && tileInfoRef.current) tileInfoRef.current.style.display = "none"; }}
      />
      {/* top bar. What it shows depends on the bar's own width (container queries, @[…]:), not on the window: when it
          gets tight the least important parts drop out one by one — big attribute bars, chest limit, date, daily tax,
          resident count — instead of wrapping into several lines or squeezing the village name and the buttons. */}
      <div ref={barRef} className="@container pointer-events-none absolute left-[var(--safe-l)] right-[var(--safe-r)] top-[max(0.5rem,env(safe-area-inset-top))] z-30 md:left-[max(0.75rem,env(safe-area-inset-left))] md:right-[max(0.75rem,env(safe-area-inset-right))] md:top-[max(0.75rem,env(safe-area-inset-top))]" style={{ "--bar-h": `${barH + 8}px` } as import("react").CSSProperties}>
        {!ui2 && (<Panel inner="flex items-center gap-1.5 px-1.5 py-1 md:gap-5 md:px-3 md:py-1.5 @max-[30rem]:flex-wrap @max-[30rem]:gap-y-0.5">
          {my && <CharacterBadge seed={my} lang={lang} />}
          {/* F2: on a phone-wide bar the fixed parts (chest, wood, stone, bars, four buttons) alone fill the row and left the
              name one letter. Below 30rem the name takes the first row to itself and the rest wraps below it. */}
          <div className="min-w-0 shrink @max-[30rem]:grow @max-[30rem]:basis-[calc(100%-2.5rem)] @[44rem]:min-w-[5.5rem]">
            <div title={my ? TOWN_CHARACTER[lang].land[wayOf(my)] : undefined} className="-my-[0.34em] truncate py-[0.34em] ps-0.5 pe-1 font-display text-lg leading-none text-wood md:pe-3 md:text-2xl">{my ? my.name : "Samenland"}{my && <span className="ms-1.5 hidden text-sm text-muted-foreground @max-[30rem]:inline sm:inline md:text-base">{onIsland(lang, realm)}</span>}</div>
            {my && <div className="truncate ps-0.5 text-[10px] leading-tight text-muted-foreground @max-[30rem]:hidden sm:hidden">{onIsland(lang, realm)}</div>}
            {/* F9: when the row is full this line is the only part that gives way. It used to lose its end — rank, the way to
                the next rank, buildings. Now the landscape and charter names shorten first (they are also behind the crest)
                and the rank part stays; the full line is in the tooltip. */}
            {(() => { const lead = my && myStats ? `${CHAR_ICON[wayOf(my)]} ${TOWN_CHARACTER[lang].names[wayOf(my)]}${myCharter ? ` · ${PATH_ICON[myCharter]} ${t.charter.paths[myCharter]![0]}` : ""}` : null, rest = my && myStats ? ` · ${t.stages[myRank]}${rankHint ? ` · ${rankHint}` : ""} · ${myStats.buildings} ${t.buildings}` : "";
              return (
            <div data-testid="bar-subline" title={lead ? lead + rest : undefined} className="hidden min-w-0 overflow-hidden text-xs text-muted-foreground sm:flex">
              {lead ? <><span className="min-w-0 truncate">{lead}</span><span className="shrink-0 whitespace-pre">{rest}</span></> : <span className="truncate">{t.taglineShort}</span>}
            </div>); })()}
          </div>
          {my && at ? (
            <>
              <div className="flex shrink-0 items-center gap-1.5 text-xs font-semibold tabular-nums md:gap-2 md:text-sm">
                {(() => { const cap = chestCap(my.id, purchases, now), full = cash >= cap; return (
                <span className={`flex items-center gap-1 md:gap-1.5 ${full ? "text-destructive" : ""}`} title={`${CHEST[lang].title} · ${CHEST[lang].levels[chestLevel(my.id, purchases) - 1]}: ${cashText} / ${t.taler(cap)}${full ? ` – ${CHEST[lang].full}` : ""}`}>
                  <span aria-hidden className="hidden h-5 w-5 place-items-center rounded-full border border-wood bg-[radial-gradient(circle_at_35%_30%,var(--color-coin-shine),var(--color-brass)_55%,var(--color-coin-edge))] text-wood shadow-[inset_0_-1px_0_var(--color-coin-edge)] @[69rem]:grid">
                    {/* stylised Lübeck mark: the double-headed eagle */}
                    <svg viewBox="0 0 20 20" className="h-[78%] w-[78%]" fill="currentColor">
                      <circle cx="6.6" cy="4.6" r="1.6" /><circle cx="13.4" cy="4.6" r="1.6" />
                      <path d="M5.2 5.6 3.4 4.4M14.8 5.6l1.8-1.2M6.6 4.6 8.8 7M13.4 4.6 11.2 7" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
                      <path d="M8 6.2h4l.6 2.4 5.6-1.8-1.2 2.6 1 .4-2.2 1.6.6.6-3.2.8-.8 2.4 1.6 2.6h-1.6L10 15.8l-1.4 2H7l1.6-2.6-.8-2.4-3.2-.8.6-.6-2.2-1.6 1-.4-1.2-2.6 5.6 1.8z" />
                    </svg>
                  </span>
                  {cashText}<span className="font-normal text-muted-foreground"><span className="@[69rem]:hidden"> {t.talerShort}</span><span className="hidden @[69rem]:inline">/</span><span className="hidden @[69rem]:inline"> {t.taler(cap)}</span></span>
                </span>); })()}
                <ResourceBar res={res} lang={lang} timeZone={REALM_TZ[realm]} taler={t.taler} />
                <span className="hidden whitespace-nowrap text-xs font-normal text-primary @[55rem]:inline" title={(() => { const c = Date.parse(my.created_at), next = c + Math.max(1, Math.ceil((now - c) / 864e5)) * 864e5, m = Math.max(0, Math.round((next - now) / 6e4)); return t.nextTax(new Date(next).toLocaleTimeString(LOCALE[lang], { hour: "2-digit", minute: "2-digit", timeZone: REALM_TZ[realm] }), `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")} h`); })()}>{t.perDay(pop)}</span>
              </div>
              <div className="hidden whitespace-nowrap text-sm @[50rem]:block">{t.people(residents)}</div>
              <button type="button" title={UI2[lang].attrNote} aria-label={`${t.attrs.food} ${at.food} · ${t.attrs.health} ${at.health} · ${t.attrs.wealth} ${at.wealth}`} onClick={() => setTab("rituals")} className="pointer-events-auto flex shrink-0 items-end gap-1 rounded px-0.5 py-1 hover:bg-muted md:px-1 @[86rem]:hidden">
                {(["food", "health", "wealth"] as const).map((k) => {
                  const Icon = k === "food" ? Wheat : k === "health" ? Heart : Coins;
                  return (
                    <span key={k} className="flex flex-col items-center gap-0.5">
                      <span className="relative h-4 w-1.5 overflow-hidden rounded bg-muted"><span className={`absolute inset-x-0 bottom-0 rounded bg-primary`} style={{ height: `${Math.min(100, at[k])}%` }} /></span>
                      <Icon aria-hidden className="h-2.5 w-2.5 text-muted-foreground" />
                    </span>
                  );
                })}
              </button>
              {my && weddingJoy(my, now) && <JoyRing title={t.fest.joy} text={t.fest.joyText} lang={lang} className="@[86rem]:hidden" />}
              <div className="hidden shrink-0 gap-3 @[86rem]:flex">
                {/* F1: on a wide bar the three big bars open Heute, like the small ones on a narrow bar (this bar is the old interface) */}
                <button type="button" data-testid="attrs-wide" title={UI2[lang].attrNote} onClick={() => setTab("rituals")} className="pointer-events-auto -mx-1 flex gap-3 rounded px-1 text-start hover:bg-muted">
                {(["food", "health", "wealth"] as const).map((k) => (
                  <span key={k} className="block w-24 text-xs">
                    <span className="flex justify-between gap-1"><span className="truncate">{t.attrs[k]}</span><span>{at[k]}</span></span>
                    <span className="block h-1.5 rounded bg-muted"><span className="block h-full rounded bg-primary" style={{ width: `${Math.min(100, at[k])}%` }} /></span>
                  </span>
                ))}
                </button>
                {my && weddingJoy(my, now) && <JoyRing title={t.fest.joy} text={t.fest.joyText} lang={lang} />}
              </div>
            </>
          ) : !userId ? (
            <Button size="sm" onClick={() => setAuthOpen(true)}><LogIn className="mr-1 h-4 w-4" />{t.signIn}</Button>
          ) : null}
          <div className="ms-auto hidden shrink-0 whitespace-nowrap text-end text-xs text-muted-foreground @[60rem]:block">
            <div>{gameDate(now, LOCALE[lang])}</div>
            <div>{t.seasons[season]} · {new Date(now).toLocaleTimeString(LOCALE[lang], { hour: "2-digit", minute: "2-digit", timeZone: REALM_TZ[realm] })}</div>
          </div>
          <div className="ms-auto flex shrink-0 items-center gap-1 @[60rem]:ms-0">
            <button type="button" aria-label={sound ? t.soundOff : t.soundOn} title={sound ? t.soundOff : t.soundOn} onClick={toggleSound} className="hit relative grid h-7 w-7 place-items-center rounded-md hover:bg-accent md:h-8 md:w-8">
              {sound ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
            <button type="button" aria-pressed={sound && music} disabled={!sound} aria-label={!sound ? MUSIC[lang].muted : music ? MUSIC[lang].off : MUSIC[lang].on} title={!sound ? MUSIC[lang].muted : music ? MUSIC[lang].off : MUSIC[lang].on} onClick={toggleMusic} className="hit relative grid h-7 w-7 place-items-center rounded-md hover:bg-accent disabled:opacity-40 disabled:hover:bg-transparent md:h-8 md:w-8">
              <Music className={`h-4 w-4 ${sound && music ? "" : "opacity-50"}`} />
              {!(sound && music) && <span aria-hidden className="pointer-events-none absolute h-[1.5px] w-5 rotate-45 rounded bg-current" />}
            </button>
            <button type="button" aria-label={fs ? t.exitFullscreen : t.fullscreen} title={fs ? t.exitFullscreen : t.fullscreen} onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())} className="hidden h-8 w-8 place-items-center rounded-md hover:bg-accent md:grid">
              {fs ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>
            <button type="button" aria-label={t.guide.menu} title={t.guide.menu} onClick={() => setGuideOpen(true)} className="hit relative grid h-7 w-7 place-items-center rounded-md hover:bg-accent md:hidden">
              <BookOpen className="h-4 w-4" />
            </button>
            <button type="button" aria-label={t.hud.settings} title={t.hud.settings} aria-expanded={settings} onClick={() => { if (!settings) { setWho(null); setPlace(null); if (drawerMustClose(roomy)) { setTab(null); setMoreOpen(false); } } setSettings(!settings); }} className="hit relative grid h-7 w-7 place-items-center rounded-md hover:bg-accent md:h-8 md:w-8">
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </Panel>)}
        {ui2 && (
          <TopBar
            guest={!my} title={my ? my.name : "Samenland"} crest={my ? <CharacterShield seed={my} /> : undefined}
            sub={my ? `${t.stages[myRank] ?? ""} · ${TOWN_CHARACTER[lang].names[wayOf(my)]}` : t.taglineShort}
            progress={my ? rankProg : null} progressLabel={my && t.stages[myRank + 1] ? OUTLOOK[lang].next(t.stages[myRank + 1]!) : ""}
            chest={my ? (() => { const cap = chestCap(my.id, purchases, now), full = cash >= cap; return { cash: cashText, cap: t.taler(cap), full, title: `${CHEST[lang].title} · ${CHEST[lang].levels[chestLevel(my.id, purchases) - 1]}${full ? ` – ${CHEST[lang].full}` : ""}` }; })() : undefined}
            resources={my ? <ResourceBar res={res} lang={lang} timeZone={REALM_TZ[realm]} taler={t.taler} /> : undefined}
            warn={my && care ? { label: UI2[lang].stalled, onClick: () => { setTab(null); setArea("dorf"); } } : undefined}
            date={[gameDate(now, LOCALE[lang]), `${t.seasons[season]} · ${new Date(now).toLocaleTimeString(LOCALE[lang], { hour: "2-digit", minute: "2-digit", timeZone: REALM_TZ[realm] })}`]}
            onIdentity={() => { setTab(null); setArea(area === "dorf" ? null : "dorf"); }} identityLabel={UI2[lang].openDorf}
            onSignIn={userId ? undefined : () => setAuthOpen(true)} signIn={t.signIn}
            extra={my && weddingJoy(my, now) ? <JoyRing title={t.fest.joy} text={t.fest.joyText} lang={lang} /> : undefined}
            onHelp={() => setGuideOpen(true)} help={t.guide.menu}
            onSettings={() => { if (!settings) { setWho(null); setPlace(null); } setSettings(!settings); }} settings={t.hud.settings} settingsOpen={settings}
          />
        )}
        {deskOpen && isAdmin && realm === "lab" && <LabDesk lang={lang} onChange={() => tick((n) => n + 1)} onClose={() => setDeskOpen(false)} onTrigger={labTrigger} />}
        {settings && <div className="fixed inset-0 -z-10" aria-hidden onClick={() => setSettings(false)} />}
        {settings && (
          <Panel className="absolute end-0 top-full mt-2 w-64" inner="space-y-2 px-3 pb-3 text-sm overflow-y-auto overscroll-contain max-h-[calc(100dvh-var(--bar-h,6rem)-var(--dock-bottom)-5rem)] md:max-h-[calc(100dvh-var(--bar-h,6rem)-14.5rem)]">
            {/* its own close button: tapping the gear again also closes the menu, but not everyone finds that */}
            <div className="sticky top-0 z-10 -mx-3 flex items-center justify-between gap-2 bg-card px-3 pb-1 pt-3">
              <span className="font-display text-sm text-foreground">{t.hud.settings}</span>
              <button type="button" data-testid="settings-close" aria-label={t.hud.close} title={t.hud.close} onClick={() => setSettings(false)} className="hit relative text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
            </div>
            {ui2 && <div className="pt-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">{UI2[lang].set.spiel}</div>}
            {ui2 && (<>
              <Button size="sm" variant="secondary" className="w-full" aria-pressed={sound} onClick={toggleSound}>{sound ? t.soundOff : t.soundOn}</Button>
              <Button size="sm" variant="secondary" className="w-full" aria-pressed={sound && music} disabled={!sound} onClick={toggleMusic}>{!sound ? MUSIC[lang].muted : music ? MUSIC[lang].off : MUSIC[lang].on}</Button>
              <Button size="sm" variant="secondary" className="w-full max-md:hidden" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())}>{fs ? t.exitFullscreen : t.fullscreen}</Button>
            </>)}
            <label className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
              {t.hud.language}
              <select value={lang} aria-label={t.hud.language} onChange={(e) => switchLang(e.target.value as Lang)}
                className="h-8 flex-1 rounded-md border border-border bg-card px-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring">
                {LANGS.map((l) => <option key={l} value={l} lang={l}>{LANG_LABEL[l]} · {LANG_NAME[l]}</option>)}
              </select>
            </label>
            {isAdmin && (<>
              <div className="text-xs text-muted-foreground">{t.hud.realm}</div>
              <select value={realm} onChange={(e) => { const r = e.target.value as Realm; if (r === realm) return; localStorage.setItem("samenland-realm", r); loadRealmRef.current?.(r); }}
                className="h-8 w-full rounded-md border border-border bg-card px-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring">
                {[...REALMS, "lab" as Realm].map((r) => <option key={r} value={r}>{ISLAND[r]} · {t.realms[r]}</option>)}
              </select>
              {realm === "lab" && (<>
                <div className="text-xs text-muted-foreground">{t.lab.title(LAB_SPEED)}</div>
                <div className="grid grid-cols-3 gap-1">
                  {[0, 24, 168, 2160, 4380, 8760].map((h, i) => (
                    <button key={h} className={`rounded px-1 py-1 text-[10px] ${labJump() === h ? "bg-accent text-foreground" : "hover:bg-accent/50"}`} onClick={() => { localStorage.setItem("samenland-lab-jump", String(h)); setLabJump(h); tick((n) => n + 1); }}>{t.stages[i]}</button>
                  ))}
                </div>
                <div className="text-[10px] text-muted-foreground">{t.lab.note}</div>
                <Button size="sm" variant="secondary" className="w-full" onClick={() => { setDeskOpen(true); setSettings(false); }}>🎛 {lang === "de" ? "Steuerungspult" : "Control desk"}</Button>
              </>)}
            </>)}
            <label className="flex cursor-pointer items-center gap-2 text-xs">
              <input type="checkbox" defaultChecked={isAlwaysDay()} onChange={(e) => setAlwaysDay(e.target.checked)} className="accent-primary" />
              ☀ {ALWAYS_DAY[lang]}
            </label>
            {userId && home && (
              <label className="flex cursor-pointer items-center gap-2 text-xs">
                <input type="checkbox" checked={mailOn} onChange={(e) => toggleMail(e.target.checked)} className="accent-primary" />
                ✉ {t.guide.notify.label}
              </label>
            )}
            {(() => {
              // the same entries in both interfaces; UI 2 only groups them (Dorf, Konto, Hilfe und Unterstützen, Gefahrenzone)
              const head = (k: keyof (typeof UI2)["de"]["set"]) => <div className="pt-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">{UI2[lang].set[k]}</div>;
              const support = (<>
                <Button asChild size="sm" variant="secondary" className="w-full"><a href={UKRAINE_URL[lang]} target="_blank" rel="noopener noreferrer" onClick={() => setSettings(false)}>🇺🇦 {SUPPORT[lang].ukraine}</a></Button>
                <Button size="sm" variant="secondary" className="w-full" onClick={() => { setSettings(false); if (userId) setSupportOpen(true); else setAuthOpen(true); }}>🌱 {SUPPORT[lang].button}</Button>
              </>);
              const dorf = (<>
                {userId && home && <Button size="sm" variant="secondary" className="w-full" onClick={() => { setInviteOpen(true); setSettings(false); }}>✉ {t.invite.button}</Button>}
                {userId && home && <Button size="sm" variant="secondary" className="w-full" onClick={openRename}>✎ {RENAME[lang].change}</Button>}
              </>);
              const quit = userId && home && <button type="button" className="w-full rounded border border-destructive/40 px-2 py-1 text-xs text-destructive hover:bg-destructive/10" onClick={() => { setQuitOpen(true); setSettings(false); }}>{t.quit.button}</button>;
              const konto = (<>
                {userId && <Button size="sm" variant="secondary" className="w-full" onClick={() => { setAcct("pw"); setSettings(false); }}>🔑 {t.account.changePw}</Button>}
                {userId && <Button size="sm" variant="secondary" className="w-full" onClick={() => { setAcct("mail"); setSettings(false); }}>✉ {t.account.changeMail}</Button>}
              </>);
              const del = userId && <button type="button" className="w-full rounded border border-destructive/40 px-2 py-1 text-xs text-destructive hover:bg-destructive/10" onClick={() => { setDelOpen(true); setSettings(false); }}>{t.delAcc.button}</button>;
              const sign = (<>
                {userId ? <Button size="sm" variant="secondary" className="w-full" onClick={() => { supabase.auth.signOut(); setSettings(false); }}>{t.signOut}</Button>
                : <Button size="sm" className="w-full" onClick={() => { setAuthOpen(true); setSettings(false); }}>{t.signIn}</Button>}
              </>);
              const help = (<>
                {isAdmin && <Button size="sm" variant="secondary" className="w-full" onClick={() => { const on = !ui2; writeUi2(on); setUi2(on); if (on) ensureUi2Fonts(); setArea(null); setSettings(false); }}>{UI2[lang].adminSwitch}{ui2 ? " ✓" : ""}</Button>}
                {userId && <Button size="sm" variant="secondary" className="w-full" onClick={() => { setBugOpen(true); setSettings(false); }}>📜 {BUGS[lang].button}</Button>}
              </>);
              if (!ui2) return <>{support}{dorf}{quit}{konto}{del}{sign}{help}</>;
              return (<>
                {userId && home && head("dorf")}{dorf}
                {head("konto")}{konto}{sign}
                {head("hilfe")}{support}{help}
                {userId && head("gefahr")}{quit}{del}
              </>);
            })()}
            <div className="flex flex-wrap justify-center gap-x-2 gap-y-1 border-t border-border/60 pt-2 text-[10px] uppercase tracking-wider text-muted-foreground">
              <a href="https://lovable.dev/invite/LN0I260" target="_blank" rel="noopener noreferrer" className="hover:text-foreground">♥ {t.imprint.built}</a>
              <button type="button" onClick={() => { setThanks(true); setImprint(false); setSettings(false); }} className="uppercase hover:text-foreground">{THANKS[lang].title}</button>
              <button type="button" onClick={() => { setImprint(true); setThanks(false); setSettings(false); }} className="uppercase hover:text-foreground">{t.imprint.title}</button>
            </div>
          </Panel>
        )}
      </div>

      {/* build rail: left on desktop, bottom on phones */}
      {!ui2 && (<div className="pointer-events-none absolute left-[var(--safe-l)] right-[var(--safe-r)] bottom-[var(--dock-bottom)] z-30 md:bottom-auto ltr:md:right-auto ltr:md:left-[max(0.75rem,env(safe-area-inset-left))] rtl:md:left-auto rtl:md:right-[max(0.75rem,env(safe-area-inset-right))] md:top-[var(--bar-h,6rem)]" style={{ "--bar-h": `${barH + 8}px` } as import("react").CSSProperties}>
        <Panel className="md:max-h-[calc(100dvh-var(--bar-h,6rem)-2.5rem)] md:overflow-y-auto md:[scrollbar-width:none]" inner="!bg-wood !border-0 flex gap-1 p-1 md:flex-col">
          {tabs.map(({ k, icon: I, label }) => (
            <WoodButton key={k} label={label} active={tab === k} onClick={() => { setMoreOpen(false); pick(k); }} className={`h-11 flex-1 flex-col gap-0.5 md:flex md:h-14 md:w-14 [@media(min-width:768px)_and_(max-height:760px)]:md:h-11 [@media(min-width:768px)_and_(max-height:760px)]:md:mt-0 md:flex-none ${k === "rituals" || k === "signs" ? "max-md:hidden" : ""}`}>
              <I className="h-5 w-5" /><span className="text-[10px] leading-none">{label}</span>
            </WoodButton>
          ))}
          {owner && myTown && (
            <WoodButton label={t.roll.title} active={rollOpen} onClick={() => setRollOpen(true)} className="h-11 flex-1 flex-col gap-0.5 md:mt-2 md:h-14 md:w-14 [@media(min-width:768px)_and_(max-height:760px)]:md:h-11 [@media(min-width:768px)_and_(max-height:760px)]:md:mt-0 md:flex-none">
              <ScrollText className="h-5 w-5" /><span className="text-[10px] leading-none">{t.roll.menu}</span>
            </WoodButton>
          )}
          {owner && (
            <WoodButton label={t.chron.title} active={chronOpen} onClick={openChron} className="max-md:hidden h-11 flex-1 flex-col gap-0.5 md:mt-2 md:h-14 md:w-14 [@media(min-width:768px)_and_(max-height:760px)]:md:h-11 [@media(min-width:768px)_and_(max-height:760px)]:md:mt-0 md:flex-none">
              <Feather className="h-5 w-5" /><span className="text-[10px] leading-none">{t.chron.open}</span>
            </WoodButton>
          )}
          {userId && (
            <WoodButton label={t.tavern.menu} active={tavernOpen} onClick={() => setTavernOpen(true)} className="relative h-11 flex-1 flex-col gap-0.5 md:mt-2 md:h-14 md:w-14 [@media(min-width:768px)_and_(max-height:760px)]:md:h-11 [@media(min-width:768px)_and_(max-height:760px)]:md:mt-0 md:flex-none">
              <Beer className="h-5 w-5" /><span className="text-[10px] leading-none">{t.tavern.menu}</span>
              {chatUnread > 0 && <span className="absolute end-1 top-1 h-2.5 w-2.5 rounded-full bg-destructive" />}
            </WoodButton>
          )}
          {my && (
            <WoodButton label={t.mayorFind} onClick={findMayor} className="max-md:hidden h-11 flex-1 flex-col gap-0.5 md:mt-2 md:h-14 md:w-14 [@media(min-width:768px)_and_(max-height:760px)]:md:h-11 [@media(min-width:768px)_and_(max-height:760px)]:md:mt-0 md:flex-none">
              <Crown className="h-5 w-5" /><span className="text-[10px] leading-none">{t.roll.role["mayor"]![1]}</span>
            </WoodButton>
          )}
          <WoodButton label={t.guide.menu} active={guideOpen} onClick={() => setGuideOpen(true)} className="max-md:hidden h-11 flex-1 flex-col gap-0.5 md:mt-2 md:h-14 md:w-14 [@media(min-width:768px)_and_(max-height:760px)]:md:h-11 [@media(min-width:768px)_and_(max-height:760px)]:md:mt-0 md:flex-none">
            <BookOpen className="h-5 w-5" /><span className="text-[10px] leading-none">{t.guide.menu}</span>
          </WoodButton>
          {my && (
            <WoodButton label={t.hud.menu} active={moreOpen || tab === "rituals" || tab === "signs"} onClick={() => setMoreOpen(!moreOpen)} className="h-11 flex-1 flex-col gap-0.5 md:hidden">
              <MoreHorizontal className="h-5 w-5" /><span className="text-[10px] leading-none">{t.hud.menu}</span>
            </WoodButton>
          )}
        </Panel>
        {moreOpen && my && (
          <>
            <div className="pointer-events-auto fixed inset-0 -z-10 md:hidden" aria-hidden onClick={() => setMoreOpen(false)} />
            <Panel className="absolute bottom-full end-0 mb-2 w-56 md:hidden" inner="!bg-wood !border-0 grid grid-cols-3 gap-1 p-1">
              <WoodButton label={t.hud.rituals} active={tab === "rituals"} onClick={() => { setMoreOpen(false); pick("rituals"); }} className="h-14 flex-col gap-0.5"><Bell className="h-5 w-5" /><span className="text-[10px] leading-none">{t.hud.rituals}</span></WoodButton>
              <WoodButton label={t.hud.signs} active={tab === "signs"} onClick={() => { setMoreOpen(false); pick("signs"); }} className="h-14 flex-col gap-0.5"><SignIcon className="h-5 w-5" /><span className="text-[10px] leading-none">{t.hud.signs}</span></WoodButton>
              {owner && <WoodButton label={t.chron.title} onClick={() => { setMoreOpen(false); openChron(); }} className="h-14 flex-col gap-0.5"><Feather className="h-5 w-5" /><span className="text-[10px] leading-none">{t.chron.open}</span></WoodButton>}
              <WoodButton label={t.mayorFind} onClick={() => { setMoreOpen(false); findMayor(); }} className="h-14 flex-col gap-0.5"><Crown className="h-5 w-5" /><span className="text-[10px] leading-none">{t.roll.role["mayor"]![1]}</span></WoodButton>
            </Panel>
          </>
        )}
      </div>)}
      {ui2 && (
        <Nav
          active={area === "dorf" || tab === "rituals" ? "dorf" : tab === "build" || tab === "plant" ? "bauen" : tab === "towns" || tab === "signs" ? "welt" : tavernOpen ? "taverne" : null}
          labels={{ dorf: UI2[lang].dorf, bauen: my ? t.hud.build : t.hud.plant, welt: UI2[lang].welt, taverne: t.tavern.menu }}
          dots={{ taverne: chatUnread > 0 }}
          style={{ "--bar-h": `${barH + 8}px` } as import("react").CSSProperties}
          onPick={(a) => {
            setMoreOpen(false);
            if (a === "dorf" && my) { setTab(null); setArea(area === "dorf" ? null : "dorf"); return; }
            setArea(null);
            if (a === "dorf" || a === "bauen") pick(my ? "build" : "plant");
            else if (a === "welt") pick("towns");
            else if (userId) setTavernOpen(true);
            else setAuthOpen(true);
          }}
        />
      )}
      {ui2 && area === "dorf" && my && at && !bookOpen && (/* the chest book takes the window's place while it is open, it does not lie on top of it */
        <div className="contents" style={{ "--bar-h": `${barH + 8}px` } as import("react").CSSProperties}>
          <div data-testid="sheet-catcher-dorf" className="ui2 u-catch" style={{ top: barH }} aria-hidden onClick={() => setArea(null)} />
          <DorfPanel swipe={sheetSwipe(() => setArea(null))}
            lang={lang} name={my.name} stages={t.stages} rank={myRank} rankHint={rankHint}
            bars={rankBars.map((b) => ({ label: OUTLOOK[lang][b.k], have: b.have, want: b.want }))}
            stalled={care ? { title: UI2[lang].stalled, lines: [care.food > 0 ? OUTLOOK[lang].food(care.food) : "", care.health > 0 ? OUTLOOK[lang].health(care.health) : ""].filter(Boolean), action: { label: t.hud.build, onClick: () => { setArea(null); pick("build"); } } } : undefined}
            attrs={{ food: at.food, health: at.health, wealth: at.wealth }} attrLabels={t.attrs}
            residents={residents} cash={chestKnown ? cash : null} cap={chestCap(my.id, purchases, now)} daily={pop} levy={handelsabgabeActive(my.realm, now) ? { label: STIFT_ABGABE_T[lang].row, mark: abgabeMark(my, now, residents) } : null} money={t.taler} fmt={(n) => n.toLocaleString(LOCALE[lang])}
            attrNote={UI2[lang].attrNote} food={foodLage && <FoodCard lang={lang} lage={foodLage} fmt={(n) => n.toLocaleString(LOCALE[lang])} />}
            book={{ label: CHEST_BOOK[lang].title, onClick: () => setBookOpen(true) }}
            tabs={dorfTabs()} tab={dtab} onTab={dorfTab} stock={stockView}
            closeLabel={t.hud.close} onClose={() => setArea(null)}
          />
        </div>
      )}
      {tab && ui2 && (
        <div className="contents" style={{ "--bar-h": `${barH + 8}px` } as import("react").CSSProperties}>
          {/* until Bauen and Welt have their own UI 2 views, the existing drawer content is shown inside the new window */}
          <div data-testid="sheet-catcher-ui2" className="ui2 u-catch" style={{ top: barH }} aria-hidden onClick={() => setTab(null)} />
          <Panel2 key={tab} swipe={sheetSwipe(() => setTab(null))} title={tab === "towns" ? UI2[lang].welt : tab === "rituals" ? UI2[lang].dorf : tabs.find((x) => x.k === tab)?.label ?? ""} width={my && (tab === "build" || tab === "towns" || tab === "rituals") ? 900 : 560 /* one width per area: a tab changes the content, not the window */} onClose={() => setTab(null)} closeLabel={t.hud.close}
            tabs={tab === "build" && my ? <Tabs2 items={(["baubar", "bestand", "spaeter", "projekte", "aufstieg"] as const).map((k) => ({ k, label: k === "bestand" ? UI2[lang].bauten : UI2[lang].bt[k] }))} active={btab} onPick={setBtab} />
              : tab === "towns" && my ? <Tabs2 items={(["uebersicht", "orte", "handel", "gipfel", "hof"] as const).map((k) => ({ k, label: UI2[lang].wt[k] }))} active={wtab} onPick={setWtab} />
              : tab === "rituals" && my ? <Tabs2 items={dorfTabs()} active={"heute" as DTab} onPick={dorfTab} /> : undefined}>
            {tab === "build" && my && btab === "baubar" && <BuildList entries={buildEntries().filter((x) => x.state !== "locked")} buildLabel={t.hud.build} empty={UI2[lang].noneBuildable} />}
            {tab === "build" && my && btab === "spaeter" && <BuildList entries={buildEntries().filter((x) => x.state === "locked")} buildLabel={t.hud.build} empty={UI2[lang].noneLater} />}
            {tab === "build" && my && btab === "bestand" && stockView}
            {tab === "towns" && my && wtab === "uebersicht" && (() => {
              const mine = wonderRows.current.filter((r) => r.seed_id === my.id).length, o = openTaskOf(princelyRows.current, my.id), fav = favourOf(princelyRows.current, my.id);
              const go = (k: WTab) => () => setWtab(k), U = UI2[lang];
              return <WorldOverview cards={[
                { k: "orte", title: U.wt.orte, line: U.places(seeds.length), open: U.open, onOpen: go("orte") },
                { k: "handel", title: U.wt.handel, line: U.roads(nbs.length), open: U.open, onOpen: go("handel") },
                { k: "gipfel", title: U.wt.gipfel, line: wondersLoaded ? U.gCount(mine, wonders().length) : U.gLoading, open: U.open, onOpen: go("gipfel") },
                { k: "hof", title: U.wt.hof, line: o ? ((o.task !== "court" ? edictText(lang, o.step) : null) ?? PRINCELY[lang].task[o.task as PrincelyKind] ?? "") : U.hNone, sub: U.hCount(o ? o.step : fav, PRINCELY_COUNT), open: U.open, onOpen: go("hof") },
              ]} />;
            })()}
            {tab === "towns" && my && wtab === "gipfel" && (() => {
              const U = UI2[lang], names = t.wonder.names as Record<string, string>, total = wonders().length;
              // only the village's own rows, and of a site only its kind — never its place (the row's site key holds coordinates)
              const found = wonderRows.current.filter((r) => r.seed_id === my.id).sort((a2, b2) => a2.created_at.localeCompare(b2.created_at))
                .map((r) => ({ id: r.id, name: names[r.site.split(":")[0] ?? ""] ?? "", when: U.gWhen(new Date(r.created_at).toLocaleDateString(LOCALE[lang])), first: r.first, reward: t.taler(r.reward) }));
              return <Gipfelbuch found={found} total={total} text={{ count: U.gCount(found.length, total), rest: U.gRest(Math.max(0, total - found.length)), none: U.gNone, yours: U.gYours, first: U.gFirst }} loading={wondersLoaded ? undefined : U.gLoading} />;
            })()}
            {tab === "towns" && my && wtab === "hof" && (() => {
              const U = UI2[lang], rows = princelyRows.current.filter((r) => r.seed_id === my.id);
              const line = (r: PrincelyRow) => ({ step: r.step, text: (r.task !== "court" ? edictText(lang, r.step) : null) ?? PRINCELY[lang].task[r.task as PrincelyKind] ?? r.task, reward: U.reward(t.taler(r.reward)), lore: edictLore(lang, r), hint: r.task === "visit" && !r.done_at ? reachLine(my) : standingLine(r, my.id) });
              const o = rows.find((r) => !r.done_at);
              return <Hof open={o ? line(o) : null} done={rows.filter((r) => r.done_at).sort((a2, b2) => b2.step - a2.step).map(line)} total={PRINCELY_COUNT} text={{ now: U.hNow, none: U.hNone, past: U.hPast, count: U.hCount, fulfilled: U.hDone, lore: LORE_HEAD[lang] }} />;
            })()}
            <div className="u-legacy">{drawer}</div>
          </Panel2>
        </div>
      )}
      {tab && !ui2 && (
        <div className="pointer-events-none absolute left-[var(--safe-l)] right-[var(--safe-r)] bottom-[calc(var(--dock-bottom)+4.5rem)] z-30 md:bottom-auto ltr:md:right-auto ltr:md:left-[calc(max(0.75rem,env(safe-area-inset-left))+5rem)] rtl:md:left-auto rtl:md:right-[calc(max(0.75rem,env(safe-area-inset-right))+5rem)] md:top-[var(--bar-h,6rem)] md:w-72" style={{ "--bar-h": `${barH + 8}px` } as import("react").CSSProperties}>
          {/* F3: the tap catcher covers the map only — not the top bar and not the bottom rail, so a tap on another
              navigation target reaches it at once instead of merely closing this sheet */}
          <div data-testid="sheet-catcher" className="pointer-events-auto fixed inset-x-0 -z-10 md:hidden" style={{ top: barH, bottom: "calc(var(--dock-bottom) + 4rem)" }} aria-hidden onClick={() => pick(tab)} />
          <div {...sheetSwipe(() => pick(tab))}>{/* F4: key — every tab gets its own scroll box, starting at the top */}<Panel key={tab} className="flex flex-col max-h-[min(70dvh,calc(100dvh-var(--dock-bottom)-11rem))] md:max-h-[calc(100dvh-var(--bar-h,6rem)-2.5rem)] max-md:rounded-t-2xl" inner="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden [overflow-wrap:anywhere] overscroll-contain pb-6">{drawer}</Panel></div>
        </div>
      )}

      {!tab && (
        <div className="pointer-events-auto absolute end-[calc(var(--safe-r)+0.5rem)] bottom-[calc(var(--dock-bottom)+5.5rem)] z-20 flex flex-col gap-1.5 md:hidden">
          <Button size="sm" variant={lens ? "default" : "secondary"} className="hit h-9 w-9 rounded-full p-0 opacity-85 shadow" aria-label={STUBE[lang].lens} aria-pressed={lens} title={STUBE[lang].lens} onClick={() => { const on = !lens; setLens(on); setMsg(on ? STUBE[lang].lensOn : null); }}><Search className="h-4 w-4" /></Button>
          <Button size="sm" variant="secondary" className="hit h-9 w-9 rounded-full p-0 opacity-85 shadow" aria-label={t.hud.zoomIn} onClick={() => zoomBy(1.6)}><Plus className="h-4 w-4" /></Button>
          {/* UI 2 on a phone: the old "Mehr" menu with "Dorfschulze suchen" is gone and the minimap with its crown button is hidden, so the way to the mayor (and his walk) sits here */}
          {ui2 && my && <Button size="sm" variant="secondary" className="hit h-9 w-9 rounded-full p-0 opacity-85 shadow" aria-label={t.mayorFind} title={t.mayorFind} onClick={findMayor}><Crown className="h-4 w-4" /></Button>}
          <Button size="sm" variant="secondary" className="hit h-9 w-9 rounded-full p-0 opacity-85 shadow" aria-label={t.hud.zoomOut} onClick={() => zoomBy(1 / 1.6)}><Minus className="h-4 w-4" /></Button>
        </div>
      )}
      {/* minimap + zoom. Stays during the mayor's stroll (data-walk) as a map of the neighbourhood; a click does not jump then */}
      <div data-walk className={`pointer-events-none absolute bottom-[max(0.75rem,env(safe-area-inset-bottom))] end-[max(0.75rem,env(safe-area-inset-right))] z-20 hidden md:block${ui2 ? ` ui2-lift${tab || area ? " ui2-sheet" : ""}` : ""}`}>
        <Panel inner="p-1.5">
          <div dir="ltr"><Minimap key={realm} realm={realm} seeds={seeds} mine={mine} view={view} near={walk} onJump={walk ? undefined : (x, y) => focus(x, y)} marks={my && visitDecree(my.id) ? new Set(seeds.filter((o) => visitCounts(my, o)).map((o) => o.id)) : undefined} /></div>
          <div className="mt-1.5 flex gap-1">
            <Button size="sm" variant="secondary" className="h-7 flex-1 px-0" aria-label={t.hud.zoomOut} onClick={() => zoomBy(1 / 1.6)}><Minus className="h-4 w-4" /></Button>
            <Button size="sm" variant="secondary" className="h-7 flex-1 px-0" aria-label={t.hud.zoomIn} onClick={() => zoomBy(1.6)}><Plus className="h-4 w-4" /></Button>
            {/* the magnifier, "to my village" and "find the mayor" move the camera or open houses — not during the stroll (its own buttons end it, follow him, send him home) */}
            {!walk && <Button size="sm" variant={lens ? "default" : "secondary"} className="h-7 flex-1 px-0" aria-label={STUBE[lang].lens} aria-pressed={lens} title={STUBE[lang].lens} onClick={() => { const on = !lens; setLens(on); setMsg(on ? STUBE[lang].lensOn : null); }}><Search className="h-4 w-4" /></Button>}
            {!walk && my && <Button size="sm" variant="secondary" className="h-7 flex-1 px-0" aria-label={t.toMine} title={t.toMine} onClick={() => glideTo(my.x, my.y, LOOK_TOWN)}><Home className="h-4 w-4" /></Button>}
            {!walk && my && <Button size="sm" variant="secondary" className="h-7 flex-1 px-0" aria-label={t.mayorFind} title={t.mayorFind} onClick={findMayor}><Crown className="h-4 w-4" /></Button>}
          </div>
        </Panel>
      </div>
      <Survey userId={userId} lang={lang} />
      {stube && <Stube kind={(STUBE_KINDS.has(stube.kind) ? stube.kind : "farmhouse") as StubeKind} seed={stube.seed} seeds={seeds} residents={stube.residents} family={stube.residents.find((p) => p.role === "head")?.last ?? stube.residents[0]?.last ?? stube.seed.name} lang={lang} onClose={() => closeViaRule(window.event, () => setStube(null))} />}

      {plantAsk && (() => {
        const [px, py] = plantAsk;
        const c = wayOf({ x: px, y: py });
        let near: Seed | null = null, nd = Infinity;
        for (const s of seeds) { const d = Math.hypot(px - s.x, py - s.y); if (d < nd) { nd = d; near = s; } }
        // isolated = the road menu's check (founding-roads.ts): no village reachable by a trade road from this spot
        const isolated = plantIsolated;
        return (
          <Parchment image={ART["surveyor"]} title={t.plantAsk.title} later={isolated ? t.plantAsk.elsewhere : t.cancel} onLater={() => setPlantAsk(null)} action={<Button type="button" size="sm" disabled={planting} onClick={plantNow}>{planting ? t.plantAsk.wait : isolated ? t.plantAsk.okAnyway : t.plantAsk.ok}</Button>}>
            <p className="mt-2 text-center font-display text-xl leading-snug">{t.plantAsk.intro(form.name.trim())}</p>
            {isolated && <p role="alert" data-testid="found-isolated" className="mt-3 rounded-md border-2 border-brass bg-brass/20 p-2.5 text-sm leading-snug text-ink">{t.plantAsk.farOff(plantReach, t.stages[3]!, t.stages[4]!)}</p>}
            {remoteIsle(px, py) && <p role="alert" className="mt-3 rounded-md border border-accent bg-accent/20 p-2 text-xs leading-snug">⚓ {t.plantAsk.isle}</p>}
            <div className="mt-4 space-y-1 text-sm">
              <div className="flex items-baseline justify-between gap-3"><span className="text-muted-foreground">{t.plantAsk.land}</span><span className="text-right font-semibold">{CHAR_ICON[c]} {TOWN_CHARACTER[lang].names[c]}</span></div>
              <div className="flex items-baseline justify-between gap-3"><span className="text-muted-foreground">{form.gender === "d" ? MAYOR[lang].d : form.gender === "w" ? MAYOR[lang].w : t.plantAsk.owner}</span><span className="text-right font-semibold">{form.owner.trim()}</span></div>
              <div className="flex items-baseline justify-between gap-3"><span className="text-muted-foreground">{t.plantAsk.spread}</span><span className="text-right">{t.plantAsk.first(Math.round(radiusOf(8760)))}</span></div>
              <div className="flex items-baseline justify-between gap-3"><span className="text-muted-foreground">{t.plantAsk.nearest}</span><span className="text-right">{near ? t.plantAsk.near(near.name, Math.round(nd)) : t.plantAsk.none}</span></div>
            </div>
            <p className="mt-3 text-center text-xs text-muted-foreground">{TOWN_CHARACTER[lang].land[c]}</p>
            <div className="mt-3 space-y-1 rounded-md border border-border bg-muted/40 p-2 text-xs">
              <div className="flex items-baseline justify-between gap-3"><span className="text-muted-foreground">{FOUNDING[lang].builds}</span><span className="text-right font-semibold">{WAY_BUILDS[c].map((k) => t.kind[k]).join(", ")}</span></div>
              <div className="flex items-baseline justify-between gap-3"><span className="text-muted-foreground">{FOUNDING[lang].style}</span><span className="text-right">{FOUNDING[lang].look[c]}</span></div>
              {near && nd < 120 && (() => { const nw = wayOf(near); const nn = TOWN_CHARACTER[lang].names[nw]; return <div className="flex items-baseline justify-between gap-3"><span className="text-muted-foreground">{FOUNDING[lang].neighbour}</span><span className="text-right">{CHAR_ICON[nw]} {nw !== c ? FOUNDING[lang].fits(near.name, nn) : FOUNDING[lang].same(near.name, nn)}</span></div>; })()}
              <p className="pt-1 text-center font-semibold text-primary">{FOUNDING[lang].fair}</p>
            </div>
            <div className="mt-3 border-t border-border pt-3"><CharacterDetails seed={{ x: px, y: py }} lang={lang} /></div>
          </Parchment>
        );
      })()}
      {bookOpen && my && (
        <Dock value={dock({ width: 640 })}><Parchment title={CHEST_BOOK[lang].title} later={t.close} onLater={() => setBookOpen(false)}>
          {chestLedger ? <ChestBook text={CHEST_BOOK[lang]} lines={chestLedger.lines} start={chestLedger.start} recount={chestLedger.balance} chest={Math.max(0, cash)} now={clock()} since={CAP_ALL_SINCE}
            dayOf={worldDayStart} date={(d) => gameDate(d, LOCALE[lang], "short")} fmt={(n) => n.toLocaleString(LOCALE[lang])}
            label={(l) => bookLabel(lang, l, { village: (id) => seeds.find((s) => s.id === id)?.name, title: titleName })} />
            : <p className="text-sm text-muted-foreground">{CHEST_BOOK[lang].wait}</p>}
        </Parchment></Dock>
      )}
      {econNotice && !introOpen && !feast && (() => {
        const et = ECONOMY[lang], rm = seeds.find((x) => x.id === mine)?.realm ?? realm;
        if (econKind === "zuzug") return (
          <Parchment wide image={ART["guide"]} title={ZUZUG_NAHRUNG[lang].notice.title} later={et.notice.ok} onLater={closeEconNotice}>
            {ZUZUG_NAHRUNG[lang].notice.text.map((x) => <p key={x} className="mt-2 text-sm">{x}</p>)}
            <p className="mt-3 text-sm text-muted-foreground">{ZUZUG_NAHRUNG[lang].notice.more}</p>
          </Parchment>
        );
        return (
          <Parchment wide image={ART["guide"]} title={econKind === "geld" ? GELDPAKET_T[lang].notice.title : econKind === "p6" ? et.notice2.title : et.notice.title} later={et.notice.ok} onLater={closeEconNotice}>
            <p className="text-sm">{econKind === "geld" ? GELDPAKET_T[lang].notice.intro : econKind === "p6" ? et.notice2.intro : et.notice.intro}</p>
            <ul className="mt-2 space-y-1.5 text-sm">
              {(econKind === "geld" ? geldpaketNotice(lang, rm, now) : econKind === "p6" ? economyNoticeP6(lang, rm, now) : economyNotice(lang, rm, now)).map(([b, d]) => <li key={b}><b className="text-ink">{b}:</b> {d}</li>)}
            </ul>
            <p className="mt-3 text-sm text-muted-foreground">{et.notice.guide}</p>
          </Parchment>
        );
      })()}
      {feast && (() => {
        const ft = FEAST_TEXT[lang], [title, text] = ft.days[feast];
        const show = () => {
          const my = seeds.find((x) => x.id === mine); closeFeast(); if (!my) return;
          const tw = townOf(my, seeds, clock()), at = tw.bonfire ?? tw.maypole ?? tw.church ?? tw.meet, [gx, gy] = iso(at[0], at[1]);
          camFree.current = true; glide.current = { x: gx, y: gy };
        };
        return (
          <Parchment image={ART[FEAST_ART[feast]]} title={title} later={ft.later} onLater={closeFeast}>
            <p className="text-center font-display text-lg text-ink/70">{ft.today}</p>
            <p className="mt-2 text-ink">{text}</p>
            <div className="mt-4 flex justify-center"><Button variant="outline" onClick={show}>{ft.show}</Button></div>
          </Parchment>
        );
      })()}
      {thanks && (
        <Parchment wide title={THANKS[lang].title} later={t.close} onLater={() => setThanks(false)}>
          <ul className="list-disc space-y-2 ps-5 text-ink">
            <li>{THANKS[lang].settlers}</li>
            <li>{THANKS[lang].anno}</li>
            <li>{THANKS[lang].simcity}</li>
            <li>{THANKS[lang].oss}</li>
          </ul>
          <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 ps-5 text-sm text-ink/80" dir="ltr">
            {OSS.map(([n, u]) => <a key={n} href={u} target="_blank" rel="noopener noreferrer" className="underline decoration-ink/30 underline-offset-2 hover:text-ink">{n}</a>)}
          </div>
        </Parchment>
      )}
      {(dupOf || renameOpen) && mySeed && (
        <Dock value={dupOf ? null : dock()}><Parchment title={dupOf ? RENAME[lang].title : RENAME[lang].manualTitle} later={dupOf ? RENAME[lang].later : t.cancel} onLater={dupOf ? skipRename : closeRename}>
          <div className="space-y-3 text-center text-ink">
            <p>{dupOf ? RENAME[lang].body(mySeed.name) : RENAME[lang].manualBody}</p>
            {renameDays > 0 && <p className="text-sm text-ink/70">{RENAME[lang].cooldown(renameDays)}</p>}
            <div className="flex items-center gap-2">
              <Input maxLength={32} value={renameName} placeholder={t.townName} onChange={(e) => { setRenameName(e.target.value); setRenameErr(""); }} />
              <button type="button" onClick={() => { setRenameName(suggestTownName(seeds.map((s) => s.name), Math.random, renameName)); setRenameErr(""); }} aria-label={t.townName} title={t.townName} className="hit relative shrink-0 rounded-md border border-border p-2 text-muted-foreground hover:text-foreground"><Dices className="h-4 w-4" /></button>
            </div>
            {renameErr && <p className="text-sm text-destructive">{renameErr}</p>}
            <Button disabled={renameBusy || renameDays > 0} onClick={() => void saveRename()}>{RENAME[lang].save}</Button>
          </div>
        </Parchment></Dock>
      )}
      {imprint && (
        <Dock value={dock()}><Parchment title={t.imprint.title} later={t.close} onLater={() => setImprint(false)}>
          <div className="space-y-3 text-center text-ink">
            <div>Stephan Dörner<br />Bornholmer Str. 89<br />10439 Berlin</div>
            <div>{t.imprint.contact}: <a href="mailto:stephan.doerner@posteo.de" className="underline decoration-ink/30 underline-offset-2">stephan.doerner@posteo.de</a></div>
            <p className="text-sm italic text-ink/80">{t.imprint.note}</p>
          </div>
        </Parchment></Dock>
      )}
      {supportOpen && (
        <Dock value={dock()}><Parchment title={SUPPORT[lang].title} later={t.cancel} onLater={() => { setSupportOpen(false); void loadSupport(); }}>
          <SupportBox lang={lang} showLabel={UI2[lang].show} placeOf={(k) => { const at = () => (home ? decorPlace(home.id, k, st.current.seeds, clock()) : null); return at() ? () => { const p = at(); if (!p) return; setSupportOpen(false); setTab(null); setArea(null); focus(p[0], p[1]); } : undefined; }} seedId={home?.id ?? null} owned={home ? support.get(home.id) ?? new Set() : new Set()} signedIn={!!userId} hasDog={!!home && (support.get(home.id)?.has("dog") || (home.name === "Roggenfeld" && /id-preview|localhost|lovableproject/.test(location.hostname)))} dogName={home ? dogNames.get(home.id) ?? "" : ""} onDogName={async (n) => { if (!home) return false; const { error } = await supabase.from("village_dogs").upsert({ seed_id: home.id, name: n, updated_at: new Date().toISOString() }); if (!error) setDogNames((m) => new Map(m).set(home.id, n)); return !error; }} />
        </Parchment></Dock>
      )}
      {bugOpen && userId && (
        <Dock value={dock()}><Parchment title={BUGS[lang].button} later={t.cancel} onLater={() => setBugOpen(false)}>
          <BugReport lang={lang} userId={userId} context={{ realm, lang, town: home?.name ?? null, url: typeof location !== "undefined" ? location.href : "", ua: typeof navigator !== "undefined" ? navigator.userAgent : "", screen: typeof window !== "undefined" ? `${window.innerWidth}x${window.innerHeight}@${window.devicePixelRatio}` : "" }} onClose={() => setBugOpen(false)} />
        </Parchment></Dock>
      )}
      {inviteOpen && home && (() => {
        const ok = clock() - Date.parse(home.created_at) >= 24 * 3600e3 && !!inviteCode;
        const link = inviteCode ? `https://samenland.app/?ref=${inviteCode}` : "";
        const n = claims.filter((c) => c.seed_id === home.id && c.quest.startsWith("ref:")).length;
        return (
          <Dock value={dock()}><Parchment image={ART["surveyor"]} title={t.invite.title} later={t.cancel} onLater={() => setInviteOpen(false)}>
            {ok ? (<>
              <p className="mt-2 text-center text-sm leading-snug">{t.invite.body}</p>
              <Input className="mt-3 text-xs" readOnly value={link} onFocus={(e) => e.currentTarget.select()} />
              <div className="mt-3 flex justify-center">
                <Button type="button" size="sm" onClick={async () => {
                  const text = `${t.invite.share} ${link}`;
                  try { if (navigator.share) await navigator.share({ text: t.invite.share, url: link }); else await navigator.clipboard.writeText(text); setMsg(t.invite.copied); }
                  catch { try { await navigator.clipboard.writeText(text); setMsg(t.invite.copied); } catch { /* user cancelled */ } }
                }}>{t.invite.copy}</Button>
              </div>
              {(() => {
                const post = encodeURIComponent(`${t.invite.post} ${link}`);
                const items: [string, string][] = [
                  [`✉ ${t.invite.mail}`, `mailto:?subject=${encodeURIComponent(t.invite.mailSubject)}&body=${encodeURIComponent(t.invite.mailBody(link))}`],
                  ["Mastodon", `https://toot.kytta.dev/?text=${post}`],
                  ["Bluesky", `https://bsky.app/intent/compose?text=${post}`],
                  ["X", `https://x.com/intent/tweet?text=${post}`],
                ];
                return (
                  <div className="mt-3 flex flex-wrap justify-center gap-2" aria-label={t.invite.shareOn}>
                    {items.map(([label, href]) => (
                      <Button key={label} asChild size="sm" variant="secondary">
                        <a href={href} target={href.startsWith("mailto:") ? undefined : "_blank"} rel="noopener noreferrer">{label}</a>
                      </Button>
                    ))}
                  </div>
                );
              })()}
              {n > 0 && <p className="mt-2 text-center text-xs text-muted-foreground">{t.invite.count(n)}</p>}
            </>) : <p className="mt-2 text-center text-sm">{t.invite.locked}</p>}
          </Parchment></Dock>
        );
      })()}
      {quitOpen && home && (
        <Parchment image={ART["surveyor"]} title={t.quit.title(home.name)} later={t.cancel} onLater={() => { setQuitOpen(false); setQuitName(""); }}>
          <p className="mt-2 text-center text-sm leading-snug">{t.quit.warn}</p>
          <p className="mt-3 text-center text-xs text-muted-foreground">{t.quit.type(home.name)}</p>
          <Input className="mt-2" value={quitName} onChange={(e) => setQuitName(e.target.value)} placeholder={home.name} />
          <div className="mt-4 flex justify-center">
            <Button type="button" size="sm" variant="destructive" disabled={quitting || quitName.trim() !== home.name} onClick={async () => {
              setQuitting(true);
              const { error } = await supabase.rpc("abandon_village", { _seed: home.id });
              setQuitting(false);
              if (error) { toast.error(t.quit.fail); return; }
              const id = home.id;
              setSeeds((s) => s.filter((x) => x.id !== id));
              setHome(null); setQuitOpen(false); setQuitName("");
              toast.success(t.quit.done);
            }}>{quitting ? t.plantAsk.wait : t.quit.ok}</Button>
          </div>
        </Parchment>
      )}
      {delOpen && userId && (
        <Parchment image={ART["surveyor"]} title={t.delAcc.title} later={t.cancel} onLater={() => { setDelOpen(false); setDelWord(""); }}>
          <p className="mt-2 text-center text-sm leading-snug">{t.delAcc.warn}</p>
          <p className="mt-3 text-center text-xs text-muted-foreground">{t.delAcc.type}</p>
          <Input className="mt-2" value={delWord} onChange={(e) => setDelWord(e.target.value)} placeholder={t.delAcc.word} />
          <div className="mt-4 flex justify-center">
            <Button type="button" size="sm" variant="destructive" disabled={quitting || delWord.trim().toUpperCase() !== t.delAcc.word.toUpperCase()} onClick={async () => {
              setQuitting(true);
              let ok = false;
              try { ok = (await delFn()).ok; } catch { ok = false; }
              setQuitting(false);
              if (!ok) { toast.error(t.delAcc.fail); return; }
              const uid = userId;
              setSeeds((s) => s.filter((x) => x.user_id !== uid));
              setHome(null); setDelOpen(false); setDelWord("");
              await supabase.auth.signOut();
              toast.success(t.delAcc.done);
            }}>{quitting ? t.plantAsk.wait : t.delAcc.ok}</Button>
          </div>
        </Parchment>
      )}
      {encOpen && my && <EncounterDialog t={t} lang={lang} my={my} seeds={seeds} slow={slow} cash={cash} store={res?.active ? { wood: Math.floor(res.wood.cap - res.wood.stock), stone: Math.floor(res.stone.cap - res.stone.stock) } : null} later={later} decide={decide} focus={(x, y) => glideTo(x, y, LOOK_PERSON)} setWho={setWho} />}
      {roadOpen && my && <RoadDialog t={t} lang={lang} my={my} seeds={seeds} now={now} charters={charters} pick={roadPick} setPick={setRoadPick} later={later} focus={(x, y) => glideTo(x, y, LOOK_TOWN)} seal={sealRoad} />}

      {pactOpen && my && pactPartner && <PactDialog t={t} my={my} partner={pactPartner} pick={pactPick} setPick={setPactPick} later={later} seal={sealPact} />}
      {charterOpen && my && <CharterDialog t={t} my={my} now={now} pick={charterPick} setPick={setCharterPick} later={later} seal={sealCharter} />}

      {profile && (
        <Dock value={dock()}><TownProfile t={t} lang={lang} town={seeds.find((x) => x.id === profile.id) ?? profile} me={my ?? null} seeds={seeds} now={clock()} seenDays={seenDays[profile.id] ?? null} onClose={() => setProfile(null)} onLook={() => { glideTo(profile.x, profile.y, LOOK_TOWN); setProfile(null); }} /></Dock>
      )}
      {rollOpen && my && myTown && (
        <Dock value={dock({ dorf: "leute" })}><VillageRoll t={t} lang={lang} town={myTown} hue={my.hue} character={<><CharacterDetails seed={my} lang={lang} /><div className="mt-2"><Outlook t={t} lang={lang} my={my} seeds={seeds} now={slow} rank={myRank} charter={myCharter} way={wayOf(my)} /></div>{guestbook}</>} onClose={() => setRollOpen(false)} onPick={(p) => {
          setRollOpen(false);
          const z = lookPerson(p);
          setMsg(z.visible ? null : `${p.first} ${z.act === "sleep" || z.act === "home" || z.act === "sick" ? t.roll.home : t.roll.inside}`);
        }} /></Dock>
      )}
      {labOpen && <FigureLab onClose={() => setLabOpen(false)} />}
      <Tavern t={t} open={tavernOpen} onClose={() => { setTavernOpen(false); setDmPeer(null); }} peer={dmPeer} userId={userId} my={my} seeds={seeds} realm={realm} lang={lang} onUnread={setChatUnread} overview={ui2} pickText={UI2[lang].tavPick} />
      {waitDone && !waitShut && !anyOpen && !decision.open && !menuOpen && (
        <div className="pointer-events-none absolute inset-x-2 z-20 flex justify-center" style={{ top: barH + 56 }}>
          <Panel className="w-full max-w-md" inner="relative p-3 text-center">
            <button type="button" aria-label={t.hud.close} onClick={shutWait} className="pointer-events-auto absolute end-0 top-0 p-2.5 text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>

            <p className="px-4 font-display text-lg leading-snug text-wood">🔨 {t.guide.wait.title}</p>
            <p className="mt-1 text-sm text-muted-foreground">{t.guide.wait.body(Math.max(1, Math.ceil((waitDone - now) / 3.6e6)))}</p>
            {mailOn ? <p className="mt-2 text-xs text-primary">{t.guide.notify.on}</p>
              : <Button size="sm" variant="secondary" className="pointer-events-auto mt-2" onClick={() => toggleMail(true)}>✉ {t.guide.notify.label}</Button>}
          </Panel>
        </div>
      )}
      {welcome && !my && !guideOpen && !(ui2 && (tab || settings)) && (
        <div className={`pointer-events-none absolute inset-x-2 z-30 flex justify-center ${ui2 ? "" : "top-20 md:top-24"}`} style={ui2 ? { top: barH + 8 } : undefined}>{/* UI 2: below the bar however tall it is, and out of the way of an open window */}
          <Panel className="w-full max-w-md" inner="relative p-3 text-center">
            <button type="button" aria-label={t.hud.close} onClick={() => setWelcome(false)} className="pointer-events-auto absolute right-0 top-0 p-2.5 text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
            <p className="px-4 font-display text-lg leading-snug text-wood">{t.guide.welcome.pitch}</p>
            <div className="mt-2 flex justify-center gap-2">
              <Button size="sm" onClick={() => { setWelcome(false); if (userId) setTab("plant"); else setAuthOpen(true); }}><Sprout className="mr-1 h-4 w-4" />{t.guide.welcome.plant}</Button>
              <Button size="sm" variant="secondary" onClick={() => { setWelcome(false); setGuideOpen(true); }}>{t.guide.welcome.more}</Button>
            </div>
          </Panel>
        </div>
      )}
      {introOpen && (
        <Parchment image={ART["guide"]} title={book.first.title} later={book.first.go} onLater={() => setIntroOpen(false)}>
          <ol className="list-decimal space-y-2 ps-5 text-sm">
            {firstRules(book, (my ?? home)?.mayor_gender).map(([b, r]) => <li key={b}><b className="text-ink">{b}</b> {r}</li>)}
          </ol>
          <div className="mt-4 flex justify-center">
            <Button size="sm" variant="secondary" onClick={() => { setIntroOpen(false); setGuideOpen(true); }}>{book.first.more}</Button>
          </div>
        </Parchment>
      )}
      {guideOpen && (
        <Parchment wide image={ART["guide"]} title={book.title} later={t.guide.close} onLater={() => setGuideOpen(false)}>
          <ol className="list-decimal space-y-1 ps-5 text-sm">
            {firstRules(book, (my ?? home)?.mayor_gender).map(([b, r]) => <li key={b}><b className="text-ink">{b}</b> {r}</li>)}
          </ol>
          {ui2 && (
            <nav aria-label={UI2[lang].chapters} className="mt-3 flex flex-wrap gap-1.5">
              {[...bookChapters(lang, now, undefined, seeds.find((x) => x.id === mine)?.realm ?? realm, zuzugLaeuft(realm, zulassungen.length)), economyChapter(lang, seeds.find((x) => x.id === mine)?.realm ?? realm, now)].map(([h], ci) => (
                <button key={h} type="button" className="hit relative rounded border border-ink/25 px-2 py-1 text-xs text-ink hover:bg-ink/10" onClick={() => document.getElementById(`guide-ch-${ci}`)?.scrollIntoView({ block: "start", behavior: "smooth" })}>{h}</button>
              ))}
            </nav>
          )}
          {[...bookChapters(lang, now, undefined, seeds.find((x) => x.id === mine)?.realm ?? realm, zuzugLaeuft(realm, zulassungen.length)), economyChapter(lang, seeds.find((x) => x.id === mine)?.realm ?? realm, now)].map(([h, items], ci) => (
            <section key={h} id={`guide-ch-${ci}`} className="mt-4 scroll-mt-2">
              <h3 className="font-display text-lg text-ink">{h}</h3>
              <ul className="mt-1 space-y-1.5 text-sm">
                {(ci === 5 ? [...items, [CHEST[lang].title, `${CHEST[lang].intro} ${CHEST[lang].levels.map((l, i) => `${l}: ${t.taler(chestSize(i + 1, now))}`).join(" · ")}. ${CHEST[lang].notify}.`] as [string, string]] : items).map(([b, d], i) => <li key={i}>{b && <b className="text-ink">{b}: </b>}{d}</li>)}
              </ul>
            </section>
          ))}
          {economyNotice(lang, seeds.find((x) => x.id === mine)?.realm ?? realm, now).length > 0 && (
            <div className="mt-4 flex justify-center">
              <Button size="sm" variant="secondary" onClick={() => { const rm = seeds.find((x) => x.id === mine)?.realm ?? realm; setEconKind(rm !== "lab" && economyActive(rm, clock()).works ? "p6" : "d15"); setGuideOpen(false); setEconNotice("again"); }}>{ECONOMY[lang].notice.again}</Button>
            </div>
          )}
        </Parchment>
      )}

      {heraldBtn && my && !(ui2 && (tab || area)) && (/* UI 2: not on top of an open window */
        <div className="absolute inset-x-0 z-30 max-md:mt-12 flex justify-center pointer-events-none" style={{ top: barH + 8 }}>
          <WoodButton label={HERALD[lang].button} onClick={() => { const hs = heraldSpots.get(my.id); if (hs) { cam.current.x = hs.x; cam.current.y = hs.y - 6; } openHerald(); }} className="pointer-events-auto h-10 px-3 animate-in fade-in"><span className="text-sm font-semibold">📜 {HERALD[lang].button}</span></WoodButton>
        </div>
      )}
      {herald && my && (
        <Parchment title={HERALD[lang].title} later={HERALD[lang].leave} onLater={() => setHerald(false)}>
          <p className="text-sm italic leading-relaxed text-ink">{addr(HERALD[lang].arrive)}{honour(my) && <> · {honour(my)} {my?.owner}</>}</p>
          {decree ? <p className="mt-3 text-sm italic leading-relaxed text-ink">{decree}</p>
            : <>
              <Button type="button" size="sm" className="mt-3 w-full" onClick={() => askDecree(my.id)}>📜 {HERALD[lang].ask}</Button>
              <Button type="button" size="sm" variant="outline" className="mt-2 w-full" onClick={() => { setQuietFor(my.id, true); setDecree(HERALD[lang].paused); }}>🌙 {HERALD[lang].pause}</Button>
            </>}
          {decree && decree !== HERALD[lang].paused && (() => { const o = openTaskOf(princelyRows.current, my.id), lore = o && edictLore(lang, o); return lore ? <div data-testid="edict-lore" className="mt-3 rounded-md border border-brass/50 bg-brass/10 p-2 text-sm"><div className="text-xs font-semibold text-wood">{LORE_HEAD[lang]}</div>{lore}</div> : null; })()}
          {decree && decree !== HERALD[lang].paused && openTaskOf(princelyRows.current, my.id) && <p className="mt-2 text-xs italic text-muted-foreground">{HERALD[lang].read}</p>}
          <p className="mt-2 text-xs text-muted-foreground">{PRINCELY[lang].favour(favourOf(princelyRows.current, my.id), PRINCELY_COUNT)}</p>
        </Parchment>
      )}
      {owner && quest && claimsReady && !panelOpen && questFold && (
        <button type="button" aria-expanded={false} aria-label={petition!.header} title={petition!.header} onClick={() => foldQuest(false)}
          className={`parchment hit absolute right-16 z-30 grid h-10 w-10 place-items-center rounded-full text-lg shadow ${heads.some((h) => h.ready) ? "ring-2 ring-brass ring-offset-1 ring-offset-transparent" : "opacity-80"}`} style={{ top: barH + 8 }}>
          <span aria-hidden>📜</span>
          {heads.some((h) => h.ready) && <span aria-hidden className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border border-background bg-brass" />}
        </button>
      )}
      {owner && quest && claimsReady && !panelOpen && !questFold && (
        <div className={`absolute right-16 z-30 ${waitDone && !waitShut && !anyOpen && !decision.open && !menuOpen ? "max-md:hidden" : ""} max-w-[calc(100vw-5rem)] w-60 md:w-64`} style={{ top: barH + 8 }}>
          <div className="parchment px-3 py-2 text-sm text-ink shadow">
            <div className="flex w-full items-start gap-1">
              <button type="button" aria-expanded={!questFold} onClick={() => foldQuest(true)} className="flex min-w-0 flex-1 items-start justify-between gap-2 text-start">
                <span className="font-display text-base leading-tight">{petition!.header}</span>
                <ChevronDown className={`mt-0.5 h-4 w-4 shrink-0 opacity-60 transition-transform ${questFold ? "" : "rotate-180"}`} />
              </button>
              {petition!.person && <button type="button" aria-label={petition!.find} title={petition!.find} className="hit relative shrink-0 rounded p-0.5 text-wood hover:bg-ink/10" onClick={() => { const nw = clock(), tw = townOf(my!, seeds, nw), p = tw.people.find((q) => q.id === petition!.person!.id); if (p) lookPerson(p); }}><MapPin className="h-4 w-4" /></button>}
            </div>
            {!questFold && heads.length > 1 && (
              <div role="tablist" className="mt-1 flex gap-1">
                {heads.map((h) => (
                  <button key={h.track} type="button" role="tab" aria-selected={h.track === quest.track} aria-label={TRACK_NAMES[lang][h.track]} title={TRACK_NAMES[lang][h.track]}
                    onClick={() => setQuestTrack(h.track)}
                    className={`hit relative grid h-7 w-8 place-items-center rounded border text-sm ${h.track === quest.track ? "border-wood bg-ink/10" : "border-transparent opacity-60 hover:opacity-100"}`}>
                    <span aria-hidden>{TRACK_ICONS[h.track]}</span>
                    {h.ready && <span aria-hidden className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border border-background bg-brass" />}
                  </button>
                ))}
              </div>
            )}
            {!questFold && (
              <div className="mt-1 space-y-1">
                <div className="font-semibold">{questText![0]}</div>
                <div className={`text-xs opacity-80 ${petition!.plea ? "italic" : ""}`}>{petition!.plea ?? questText![1]}</div>
                {quest.need > 1 && <div className="flex items-center gap-2"><div className="h-1 flex-1 overflow-hidden rounded bg-ink/10"><div className="h-full bg-brass/70" style={{ width: `${(100 * quest.have) / quest.need}%` }} /></div><span dir="ltr" className="shrink-0 text-xs tabular-nums opacity-80">{quest.have} / {quest.need}</span></div>}
                <div className="text-end text-xs opacity-70">{t.quests.reward(quest.reward)}</div>
                {quest.ready
                  ? <Button size="sm" className="h-7 w-full" onClick={() => setQuestOpen(true)}>{t.quests.claim}</Button>
                  : questTab ? <Button size="sm" variant="outline" className="h-7 w-full" onClick={questHow}>{t.quests.how}</Button> : null}
              </div>
            )}
            {!questFold && my && (() => {
              const o = openTaskOf(princelyRows.current, my.id); if (!o || quiet.includes(my.id)) return null;
              const P = PRINCELY[lang], k = o.task as PrincelyKind;
              const flavour = k !== "court" ? edictText(lang, o.step) : null;
              return (
                <div className="mt-2 space-y-0.5 border-t border-ink/20 pt-1.5">
                  <div className="font-display text-sm leading-tight">👑 {DECREE_HEAD[lang]} <span dir="ltr" className="text-xs opacity-60">· {o.step}/{PRINCELY_COUNT}</span></div>
                  {flavour && <div className="text-xs italic opacity-80">{flavour}</div>}
                  <div className="text-xs font-semibold">{P.task[k] ?? k}</div>
                  {k === "visit" && <div data-testid="visit-reach" className="text-xs">{reachLine(my)}</div>}
                  {(() => {
                    const met = decreeWay(o, my.id);
                    if (!met) return null;
                    const S = DECREE_STATUS[lang], left = heraldArrives(o) - clock();
                    return (<>
                      <div className="text-xs font-bold text-primary">{S.done}</div>
                      {met === "standing" && standingLine(o, my.id) && <div data-testid="decree-standing" className="text-xs">{standingLine(o, my.id)}</div>}
                      <div className="text-xs italic opacity-80">{left > 0 ? S.coming(Math.max(1, Math.ceil(left / 3600e3))) : S.waiting}</div>
                    </>);
                  })()}
                  <div className="text-end text-xs opacity-70">{t.quests.reward(o.reward)}</div>
                </div>
              );
            })()}
          </div>
        </div>
      )}
      {owner && my && quest?.ready && questOpen && (
        <Parchment image={ART["quest"]} title={petition!.milestone ? feastTitle(lang) : petition!.who!} later={t.quests.later} onLater={() => setQuestOpen(false)}>
          <p className="text-center font-semibold">{questText![0]}</p>
          {petition!.thanks && <p className="mt-2 text-center italic">{petition!.thanks}</p>}
          {!petition!.thanks && <p className="mt-2 text-center italic">{petition!.milestone ? "" : `${t.quests.says(my.owner)} `}„{questText![2]}“</p>}
          {quest.quest === "metro" && <p className="mt-1 text-center text-sm">{t.quests.end}</p>}
          <div className="mt-4 flex justify-center"><Button onClick={claimQuest}>{t.quests.claim} · {t.taler(quest.reward)}</Button></div>
        </Parchment>
      )}
      {chronBanner && !panelOpen && (
        <button type="button" onClick={openChron} className="parchment absolute left-1/2 z-30 -translate-x-1/2 px-4 py-1.5 font-display text-lg text-ink shadow-lg" style={{ top: barH + 8 }}>
          {t.chron.banner(Math.max(1, Math.floor(((chron?.to ?? 0) - (chron?.from ?? 0)) / 864e5)))}
        </button>
      )}
      {owner && !panelOpen && !chronBanner && (chronNews || (!!my && thankable(my.id, gifts, now).some((x) => !seenGifts.includes(x.id)))) && (
        <button type="button" onClick={openChron} title={t.chron.open} aria-label={t.chron.open} className="absolute right-3 z-30 grid h-10 w-10 place-items-center rounded-full border-2 border-border bg-card/90 text-foreground shadow" style={{ top: barH + 8 }}>
          <Feather className="h-5 w-5" />
          <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-accent ring-2 ring-card" />
        </button>
      )}

      {giftReadsReady && !festNow && my && !anyOpen && !decision.open && !chronOpen && (() => {
        const g = thankable(my.id, gifts, now).find((x) => !seenGifts.includes(x.id));
        const tl = !g ? gifts.find((x) => x.kind === "thanks" && x.to_seed === my.id && now - Date.parse(x.created_at) < 7 * 864e5 && !seenGifts.includes(x.id)) : undefined;
        const e = g ?? tl; if (!e) return null;
        const from = seeds.find((s) => s.id === e.from_seed); if (!from) return null;
        if (giftSounded.current !== e.id) { giftSounded.current = e.id; const gk = g ? "gift" : "letter"; setTimeout(() => jingle(gk), 0); }
        const seen = () => {
          const n = mergeGiftReads(seenGifts, [e.id]);
          setSeenGifts(n);
          if (!userId) return;
          try { localStorage.setItem(giftReadKey(userId), JSON.stringify(n)); } catch { /* account receipt below */ }
          void supabase.from("gift_reads").upsert({ user_id: userId, gift_id: e.id }, { onConflict: "user_id,gift_id", ignoreDuplicates: true }).then(({ error }) => { if (error) console.warn("Gift read receipt could not sync", error.code); });
        };
        return (
          <Parchment image={ART["fair"]} title={g ? t.gifts.gotTitle : t.gifts.letterTitle} later={t.fest.close} onLater={seen}>
            {g ? (<>
              <p className="text-center text-ink">{t.gifts.got(from.name, g.amount, g.kind === "aid")}</p>
              <div className="mt-4 grid gap-2">{t.gifts.notes.map((n, i) => <Button key={i} variant="secondary" onClick={() => { seen(); sendGift(from, "thanks", i); }}>{n}</Button>)}</div>
            </>) : (
              <p className="text-center font-['Caveat'] text-xl text-ink">„{t.gifts.notes[tl!.note] ?? t.gifts.notes[0]}“ — {from.name}</p>
            )}
          </Parchment>
        );
      })()}
      {festNow && festSeed && (() => { const [h, body] = festText(festNow); const go = () => { const e = festNow as { x?: number; y?: number }; if (e.x != null && e.y != null) lookAt(e.x, e.y, festNow.code); else lookAt(festSeed.x, festSeed.y); setFest((q) => q.slice(1)); }; return (
        <Parchment image={festArt(festNow)} title={h} later={t.fest.close} onLater={() => setFest((q) => q.slice(1))}>
          <p className="text-center font-display text-xl leading-snug text-ink">{body}</p>
          <div className="mt-4 flex justify-center gap-2">
            {festNow.code === "letter" ? (() => { const fe = festNow; const o = seeds.find((x) => x.name === fe.other); return o && owner ? <Button onClick={() => { setFest((q) => q.slice(1)); setPostText(""); setPostTo(o); }}>{t.post.reply}</Button> : null; })() : <Button onClick={go}>{t.fest.go}</Button>}
          </div>
        </Parchment>
      ); })()}
      {postTo && my && (
        <Parchment title={t.post.title(postTo.name)} later={t.fest.close} onLater={() => setPostTo(null)}>
          <p className="text-center text-sm text-ink/70">{t.post.hint}</p>
          <textarea className="mt-3 w-full rounded border border-border bg-card p-2 text-ink placeholder:text-ink/40" rows={3} maxLength={140} value={postText} placeholder={t.post.place} onChange={(e) => setPostText(e.target.value)} />
          <div className="mt-1 text-right text-xs text-ink/60">{postText.length}/140</div>
          <div className="mt-3 flex justify-center"><Button disabled={!postText.trim()} onClick={sendLetter}>{t.post.go}</Button></div>
        </Parchment>
      )}
      {chronOpen && chron && my && (
        <Dock value={chron.manual ? dock({ dorf: "chronik" }) : null}><Parchment title={`${t.chron.title} · ${my.name}`} later={t.chron.close} onLater={() => setChronOpen(false)}>
          {!chron.manual && <p className="text-center text-sm text-ink/70">{t.chron.away(Math.max(1, Math.round((chron.to - chron.from) / 864e5)))}</p>}
          {chron.manual && <p className="text-center text-sm text-ink/70">{t.chron.recent(Math.max(1, Math.round((chron.to - chron.from) / 864e5)))}</p>}
          {!chron.manual && <p className="mt-3 text-center font-display text-xl leading-snug text-ink">{addr(scribeGreeting(lang, chron) ?? t.chron.greet)}</p>}
          <div className="mt-4 flex justify-center gap-4 font-display text-lg text-ink">
            <span>{t.chron.pop(chron.popFrom, chron.popTo)}</span><span>{t.chron.taler(chron.taler)}</span>
          </div>
          {chron.events.length === 0 ? <p className="mt-3 text-center text-sm text-ink/70">{t.chron.quiet}</p> : (
            <ul className="mt-3 space-y-1 border-l-2 border-ink/20 pl-3">
              {chron.events.slice(-14).map((e, i) => (
                <li key={i}>
                  <button type="button" className="flex w-full items-start gap-1 text-left text-sm text-ink hover:underline" onClick={() => { if (e.code === "letter") setFest((q) => [e, ...q]); else { const p = e as { x?: number; y?: number }; if (p.x != null && p.y != null) lookAt(p.x, p.y, e.code); else lookAt(my.x, my.y); } setChronOpen(false); }}>
                    <span className="mr-2 text-ink/60">{new Date(e.at).toLocaleDateString(LOCALE[lang], { day: "numeric", month: "short" })}</span><span className="flex-1">{chronLine(e)}</span>{"x" in e && <MapPin aria-hidden className="mt-0.5 h-3.5 w-3.5 shrink-0 opacity-50" />}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Parchment></Dock>
      )}

      {my && owner && !walk && saplingsOwed(my.decisions ?? [], plantings.filter((p) => p.seed_id === my.id)).length > 0 && (
        <div className="absolute left-1/2 z-30 -translate-x-1/2" style={{ top: barH + 8 }}>
          <Button type="button" size="sm" variant={mode === "sapling" ? "default" : "outline"} onClick={() => { if (mode === "sapling") setMode("look"); else startSapling(); }}>
            🌱 {mode === "sapling" ? t.cancel : t.sapling.btn}
          </Button>
        </div>
      )}

      {sealShown && !panelOpen && (
        <div className="absolute right-2 z-30" style={{ top: barH + 56 }}>
          <WaxSeal label={t.enc.waiting} onClick={reopen} />
        </div>
      )}

      {acct === "recovery" && <RecoveryDialog a={t.account} closeLabel={t.hud.close} close={() => setAcct(null)} />}
      {acct === "pw" && userId && <ChangePasswordDialog a={t.account} closeLabel={t.hud.close} close={() => setAcct(null)} />}
      {acct === "mail" && userId && <ChangeEmailDialog lang={lang} a={t.account} closeLabel={t.hud.close} close={() => setAcct(null)} />}
      {authOpen && !userId && (
        <div className="absolute inset-0 z-40 grid place-items-center bg-foreground/30 p-4" onClick={() => setAuthOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-sm">
            <Panel inner="p-4">
              <div className="relative">
                <h1 className="flex justify-center leading-none text-wood"><img src={logoUrl} alt="Samenland" width={371} height={360} className="h-28 w-auto" /></h1>
                <button type="button" aria-label={t.hud.close} onClick={() => setAuthOpen(false)} className="hit absolute end-0 top-0 text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{t.tagline}</p>
              {forgot ? <ForgotForm lang={lang} a={t.account} initialEmail={auth.email} emailLabel={t.email} back={() => setForgot(false)} /> : <form className="mt-3 space-y-2" onSubmit={(e) => { e.preventDefault(); emailAuth(); }}>
                <div className="flex gap-2">
                  <Button type="button" size="sm" variant="secondary" className="flex-1" onClick={() => oauth("google")}>{t.google}</Button>
                  <Button type="button" size="sm" variant="secondary" className="flex-1" onClick={() => oauth("apple")}>{t.apple}</Button>
                </div>
                <div className="text-center text-xs text-muted-foreground">{t.or}</div>
                <Input type="email" required placeholder={t.email} value={auth.email} onChange={(e) => setAuth({ ...auth, email: e.target.value })} />
                <Input type="password" required minLength={6} placeholder={t.password} value={auth.password} onChange={(e) => setAuth({ ...auth, password: e.target.value })} />
                <Button type="submit" size="sm" className="w-full">{auth.signup ? t.signUp : t.signIn}</Button>
                {!auth.signup && <button type="button" className="w-full text-xs text-muted-foreground underline" onClick={() => { setForgot(true); setMsg(null); }}>{t.account.forgot}</button>}
                <button type="button" className="w-full text-xs text-muted-foreground underline" onClick={() => setAuth({ ...auth, signup: !auth.signup })}>{auth.signup ? t.haveAccount : t.noAccount}</button>
                {msg && <p className="text-xs text-destructive">{msg}</p>}
              </form>}
            </Panel>
          </div>
        </div>
      )}

      <div className="pointer-events-none absolute bottom-[calc(var(--dock-bottom)+4.5rem)] left-[var(--safe-l)] right-[var(--safe-r)] z-40 flex flex-col items-end space-y-2 text-sm md:bottom-52 ltr:md:left-auto ltr:md:right-3 rtl:md:right-auto rtl:md:left-3 md:w-80">
        {placing && coarse && ghost && (() => {
          const own = seeds.find((s) => s.id === mine);
          const err = own ? placeErr(placing, moving, plantings, ghost[0], ghost[1], own, seeds, clock()) as keyof typeof t.place | null : "ground";
          const nudge = (dx: number, dy: number) => { const g: [number, number] = [ghost[0] + dx, ghost[1] + dy]; setGhost(g); placeFocus(g[0], g[1]); };
          const price = moving ? moveCost(placing) ?? 0 : placePrice(placing) + kontorOf(placing);
          return (
            <div ref={placeBox} className="pointer-events-auto w-full space-y-2 rounded-md border-2 border-wood bg-card p-2 text-foreground shadow-[var(--shadow-panel)]">
              <div className="flex items-center gap-2">
                {placeArt(placing) && <img src={placeArt(placing)} alt="" className="h-10 w-10 shrink-0 object-contain" />}
                <div className="min-w-0 flex-1 text-xs"><div className="truncate font-semibold">{itemName(placing)}</div>
                  <div className={err ? "text-destructive" : "text-primary"}>{err ? `✕ ${placing === SITZ ? sitzErr(err) : (t.place[err] as string) ?? t.place.ground}` : `✓ ${t.place.drag}`}</div></div>
                <div className="grid shrink-0 grid-cols-3 gap-0.5">
                  <span /><Button size="icon" variant="secondary" className="h-9 w-9" aria-label="↑" onClick={() => nudge(-1, -1)}>↑</Button><span />
                  <Button size="icon" variant="secondary" className="h-9 w-9" aria-label="←" onClick={() => nudge(-1, 1)}>←</Button><span />
                  <Button size="icon" variant="secondary" className="h-9 w-9" aria-label="→" onClick={() => nudge(1, -1)}>→</Button>
                  <span /><Button size="icon" variant="secondary" className="h-9 w-9" aria-label="↓" onClick={() => nudge(1, 1)}>↓</Button><span />
                </div>
              </div>
              <div className="flex gap-2">
                <Button variant="secondary" className="h-11 flex-1" onClick={() => { setPlacing(null); setMsg(null); }}>{t.cancel}</Button>
                <Button className="h-11 flex-[2]" disabled={!!err || cash < price} onClick={() => placing === SITZ ? sitzPick(ghost[0], ghost[1]) : isCivicChain(placing) ? civicPlaceAt(placing, ghost[0], ghost[1]) : moving ? relocate(placing, ghost[0], ghost[1]) : buy(placing, ghost[0], ghost[1])}>{moving ? RELOCATE[lang].here : t.place.here}{placing === SITZ ? ` · ${SITZ_UI[lang].free}` : isCivicChain(placing) ? "" : ` · ${t.taler(price)}`}</Button>
              </div>
            </div>
          );
        })()}
        {placing && !(coarse && ghost) && (
          <div className="pointer-events-auto flex w-full max-w-xs items-center gap-2 rounded-md border-2 border-wood bg-card px-3 py-2 text-foreground shadow-[var(--shadow-panel)]">
            {placeArt(placing) && <img src={placeArt(placing)} alt="" className="h-10 w-10 object-contain" />}
            <div className="flex-1 text-xs"><div className="font-semibold">{itemName(placing)}{placing === SITZ ? ` · ${SITZ_UI[lang].free}` : isCivicChain(placing) ? "" : ` · ${t.taler(moving ? moveCost(placing) ?? 0 : placePrice(placing) + kontorOf(placing))}`}</div>{placing === SITZ ? SITZ_UI[lang].hint : moving ? RELOCATE[lang].hint : t.place.hint}</div>
            <Button size="sm" variant="secondary" onClick={() => { setPlacing(null); setMsg(null); }}>{t.cancel}</Button>
          </div>
        )}
        {mode === "seed" && !plantAsk && tab !== "plant" && (
          <div data-testid="seed-banner" className="pointer-events-auto flex w-full max-w-xs items-center gap-2 rounded-md border-2 border-wood bg-card px-3 py-2 text-foreground shadow-[var(--shadow-panel)]">
            <Sprout className="h-6 w-6 shrink-0 text-primary" />
            <div className="flex-1 text-xs"><div className="font-semibold">{form.name.trim()}</div>{t.clickLand}</div>
            <Button size="sm" variant="secondary" onClick={() => { setMode("look"); setPlantAsk(null); setPtr(null); setTab("plant"); }}>{t.cancel}</Button>
          </div>
        )}
        {placing && !coarse && hover && ptr && (() => {
          const own = seeds.find((s) => s.id === mine);
          if (!own) return null;
          const err = placeErr(placing, moving, plantings, hover[0], hover[1], own, seeds, clock()) as keyof typeof t.place | null;
          const txt = placing === SITZ ? sitzErr(err) ?? SITZ_UI[lang].hint : err ? (t.place[err] as string) ?? t.place.ground : moving ? RELOCATE[lang].hint : t.place.hint;
          return (
            <div className="pointer-events-none fixed z-50 max-w-[16rem] rounded-md border-2 border-wood bg-card px-2 py-1 text-xs text-foreground shadow-[var(--shadow-panel)]" ref={tipRef} style={{ left: (ptrRef.current ?? ptr)[0] + 18, top: (ptrRef.current ?? ptr)[1] + 18 }}>
              <span className={err ? "text-destructive" : "text-primary"}>{err ? "✕ " : "✓ "}</span>{txt}
            </div>
          );
        })()}
        {mode === "seed" && hover && ptr && (() => {
          const err = canPlant(hover[0], hover[1], seeds);
          let txt = t.seedHint.ok(form.name.trim());
          if (err?.startsWith("near:")) {
            const o = seeds.find((s) => s.name === err.slice(5));
            const d = o ? Math.max(1, Math.ceil(MIN_SEED_DISTANCE - Math.hypot(hover[0] - o.x, hover[1] - o.y))) : 1;
            txt = t.seedHint.near(err.slice(5), d);
          } else if (err) txt = err === "mark" ? t.markLand : err === "court" ? t.court : err === "hill" ? t.seedHint.hill : t.seedHint.water;
          const hw = err ? null : wayOf({ x: hover[0], y: hover[1] });
          return (
            <div className="pointer-events-none fixed z-50 rounded-md border-2 border-wood bg-card px-2 py-1 text-xs text-foreground shadow-[var(--shadow-panel)]" ref={tipRef} style={{ left: (ptrRef.current ?? ptr)[0] + 18, top: (ptrRef.current ?? ptr)[1] + 18 }}>
              <span className={err ? "text-destructive" : "text-primary"}>{err ? "✕ " : "✓ "}</span>{txt}
              {hw && <div className="mt-0.5 font-semibold">{CHAR_ICON[hw]} {TOWN_CHARACTER[lang].names[hw]} <span className="font-normal text-muted-foreground">· {WAY_BUILDS[hw].map((k) => t.kind[k]).join(", ")}</span></div>}
            </div>
          );
        })()}
        {isBooking && <BookingNote text={SETTLEMENT_T[lang].booking} overWindow={!!tab} />}
        {msg && !isBooking && (
          <div role="status" className={`pointer-events-auto flex w-full items-start gap-2 rounded-md border-2 border-wood bg-card py-2 ps-3 pe-1.5 text-foreground shadow-[var(--shadow-panel)] md:w-auto ${tab ? "max-md:fixed max-md:inset-x-2 max-md:z-40 max-md:w-auto" : ""}`} style={tab ? { bottom: "calc(var(--dock-bottom, 0px) + 4.5rem)" } : undefined}>
            <span className="min-w-0 flex-1">{msg}</span>
            <button type="button" aria-label={t.hud.close} onClick={() => setMsg(null)} className="hit relative grid h-6 w-6 shrink-0 place-items-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"><X className="h-4 w-4" /></button>
          </div>
        )}
        {who && (() => {
          const now = clock();
          const tw = townOf(who.seed, seeds, now);
          const q = poseOf(who, tw, seeds, now);
          const kin = kinOf(who, tw);
          const pick = (p: Person) => { lookPerson(p); };
          const kl = (p: Person) => <button key={p.id} type="button" className="underline-offset-2 hover:underline" onClick={() => pick(p)}>{p.first}{p.role === "child" ? ` (${p.age})` : ""}</button>;
          const row = (label: string, ps: Person[]) => ps.length ? <div><span className="text-muted-foreground">{label}: </span>{ps.map((p, i) => <span key={p.id}>{i ? ", " : ""}{kl(p)}</span>)}</div> : null;
          return (
            <div {...sheetSwipe(() => setWho(null))} className={SHEET}>
              <div aria-hidden className="mx-auto mb-1 h-1 w-10 rounded-full bg-muted-foreground/40 md:hidden" />
              <div className="sticky -top-2 z-10 -mx-3 flex items-start justify-between gap-3 bg-card/95 px-3 pt-2">
                <div className="font-['Caveat'] text-xl leading-tight">{who.first} {who.last}</div>
                <button type="button" aria-label={t.close} className="hit relative -m-2 p-2 text-lg leading-none text-muted-foreground hover:text-foreground" onClick={() => setWho(null)}>×</button>
              </div>
              <div className="text-sm">{t.personAge(who.age)} · {who.job === "mayor" ? <>{mayorWord(lang, who.seed.mayor_gender as "m" | "w" | "d" | null, townRank(who.seed, seeds, slow))}{honour(who.seed) && <span className="text-primary"> · {honour(who.seed)}</span>}</> : (t.job[jobKey(who)] ?? t.job[who.job]!)[who.sex === "f" ? 0 : 1]}</div>
              {who.estate && <div className="mt-1 text-xs"><div>{PROSPERITY[lang].estates[who.estate]}</div><div className="text-muted-foreground">{PROSPERITY[lang].tax(who.sick ? 0 : ESTATE_TAX[who.estate])}</div></div>}
              {(kin.spouse || kin.parents.length || kin.children.length || kin.siblings.length || who.maiden) && (
                <div className="mt-1 space-y-0.5 text-xs">
                  {kin.spouse && <div>{t.fest.kinSpouse("")}{kl(kin.spouse)}{who.wedAt ? <span className="text-muted-foreground"> · {t.fest.kinWed(new Date(who.wedAt).toLocaleDateString(LOCALE[lang], { day: "numeric", month: "short" }))}</span> : null}</div>}
                  {who.maiden && <div className="text-muted-foreground">{t.fest.kinMaiden(who.maiden)}</div>}
                  {row(t.fest.kinParents, kin.parents)}{row(t.fest.kinChildren, kin.children)}{row(t.fest.kinSiblings, kin.siblings)}
                </div>
              )}
              {(() => {
                const sickOne = who.carer != null ? tw.people.find((x) => x.id === who.carer) : null;
                const carer = who.sick ? tw.people.find((x) => x.carer === who.id) : null;
                const sw = seasonAt(now), season = (Object.keys(sw) as (keyof typeof sw)[]).reduce((a, b) => (sw[b] > sw[a] ? b : a));
                const hr = worldHour(now);
                const th = thoughtOf(who.id, { act: q.act, working: q.working || q.act === "work", sick: !!who.sick, caring: who.carer != null, sunday: isSunday(now), season, newlywed: !!who.wedAt && now - who.wedAt < 7 * 864e5, baby: tw.people.some((x) => x.hh === who.hh && x.age <= 1 && x.role === "child") && who.age >= 18, child: who.job === "child", night: hr < 5.5 || hr >= 22 }, now);
                return (
                  <div className="mt-1 space-y-0.5 text-xs">
                    <div><span className="text-muted-foreground">{t.person.traitsL}: </span>{traitsOf(who.id).map((k) => t.person.traits[k]).join(", ")}</div>
                    {carer && <div>{t.person.sickBy("")}{kl(carer)}</div>}
                    {sickOne && <div>{t.person.caresFor("")}{kl(sickOne)}</div>}
                    <div className="font-['Caveat'] text-base leading-tight">{t.person.thoughts[th]}</div>
                    {nameLore(lang, who.last) && <div data-testid="name-lore" className="italic text-muted-foreground">{nameLore(lang, who.last)}</div>}
                  </div>
                );
              })()}
              <div className="text-xs text-muted-foreground">{t.livesIn(who.seed.name)} – {q.carry && q.dest ? t.carrying(q.carry, q.dest) : t.act[q.walking && q.act !== "play" ? "walking" : q.act]}</div>
              {who.role === "mayor" && my && who.seed.id === my.id && (
                <Button type="button" size="sm" className="mt-2 w-full gap-1.5" onClick={startWalk}><Footprints className="h-4 w-4" />{t.hud.walk}</Button>
              )}
              {who.role === "mayor" && my && who.seed.id === my.id && (editMayor
                ? <MayorEditor seed={my} lang={lang} age={who.age} traits={traitsOf(who.id)} onClose={() => setEditMayor(false)} onSaved={(patch) => { setSeeds((ss) => ss.map((x) => x.id === my.id ? { ...x, ...patch } : x)); setWho(null); }} />
                : <Button type="button" size="sm" variant="outline" className="mt-2 w-full" onClick={() => setEditMayor(true)}>{MAYOR[lang].edit}</Button>)}
            </div>
          );
        })()}
        {place && (() => {
          const ins = inspectAt(place.x, place.y, seeds, clock()) ?? place;
          const name = buildingName(lang, ins.kind, ins.seed, clock());
          // own Gemeindebau that still gathers money or material: its state instead of a bar at 0 % (the building time starts later)
          const gathering = my && ins.seed.id === my.id && ins.build !== null && ins.doneAt == null && isCivicStage(ins.kind)
            ? civic.find((r) => r.item === ins.kind && (civicPhase(r, clock()) === "funding" || civicPhase(r, clock()) === "material")) : undefined;
          const list = (ps: Person[]) => ps.length ? (
            <ul className="mt-0.5 space-y-0.5">
              {ps.slice(0, 6).map((p) => (
                <li key={p.id}>
                  <button type="button" className="text-left underline-offset-2 hover:underline" onClick={() => { setPlace(null); setWho(p); }}>
                    {p.first} {p.last} · {(t.job[jobKey(p)] ?? t.job[p.job]!)[p.sex === "f" ? 0 : 1]}
                  </button>
                </li>
              ))}
            </ul>
          ) : <div className="text-muted-foreground">{t.nobody}</div>;
          return (
            <div {...sheetSwipe(() => setPlace(null))} className={SHEET}>
              <div aria-hidden className="mx-auto mb-1 h-1 w-10 rounded-full bg-muted-foreground/40 md:hidden" />
              <div className="sticky -top-2 z-10 -mx-3 flex items-start justify-between gap-3 bg-card/95 px-3 pt-2">
                <div className="font-['Caveat'] text-xl leading-tight">{ins.build !== null ? t.site(name) : name}</div>
                <button type="button" aria-label={t.close} className="hit relative -m-2 p-2 text-lg leading-none text-muted-foreground hover:text-foreground" onClick={() => setPlace(null)}>×</button>
              </div>
              <div className="text-xs text-muted-foreground">{t.inTown(name, ins.seed.name)}</div>
              {my && gathering ? (
                <div className="mt-1">
                  <CivicSiteStatus lang={lang} row={gathering} site={res?.active ? res.site ?? null : null} waage={waageFactor(my, now)} quota={civicQuota} cash={confirmedBalance(accounting, my.id) ?? 0} store={res?.active ? { wood: res.wood.stock, stone: res.stone.stock } : null} taler={t.taler}
                    paid={purchases.filter((p) => p.seed_id === my.id && isCivicInstalment(gathering.item, p.item)).reduce((a, p) => a + p.cost, 0)} />
                </div>
              ) : ins.build !== null ? (
                <div className="mt-1 space-y-1 text-sm">
                  {ins.rebuild && <div className="font-semibold">{TILEINFO[lang].rebuild[ins.rebuild]}</div>}
                  <div>{t.progress(Math.round(ins.build * 100))}</div>
                  {ins.doneAt != null && ins.doneAt > now && <div className="text-xs text-muted-foreground">{ins.doneAt - now >= 3.6e6 ? t.etaH(Math.ceil((ins.doneAt - now) / 3.6e6)) : t.etaM(Math.max(1, Math.ceil((ins.doneAt - now) / 6e4)))}</div>}
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary" style={{ width: `${Math.round(ins.build * 100)}%` }} /></div>
                  <div className="text-xs text-muted-foreground">{t.needs}</div>
                  <div className="text-xs font-semibold">{t.builders}</div>
                  <div className="text-xs">{list(ins.workers)}</div>
                </div>
              ) : (
                <div className="mt-1 space-y-1 text-sm">
                  {t.purpose[ins.kind] && <div>{t.purpose[ins.kind]}</div>}
                  {(() => { const lore = placeLore(lang, ins.kind, ins.seed, !!appleTreeOn(ins.x, ins.y, seeds, clock())); return lore && <div data-testid="place-lore" className="text-xs italic text-muted-foreground">{lore}</div>; })()}
                  {ins.residents.some(p => p.estate) && <div className="text-xs text-muted-foreground">{PROSPERITY[lang].household(ins.residents.reduce((sum, p) => sum + (p.estate && !p.sick ? ESTATE_TAX[p.estate] : 0), 0))}</div>}
                  {ins.residents.length > 0 && <div className="text-xs"><div className="font-semibold">{t.residents}</div>{list(ins.residents)}</div>}
                  {(() => { const pk = paintedKind(ins, seeds, clock()); return STUBE_KINDS.has(pk) && <Button type="button" size="sm" variant="outline" className="mt-1" onClick={() => { setStube({ ...ins, kind: pk }); setPlace(null); }}><Search className="me-1 h-4 w-4" />{STUBE[lang].look}</Button>; })()}
                  {ins.workers.length > 0 && <div className="text-xs"><div className="font-semibold">{t.workers}</div>{list(ins.workers)}</div>}
                  {my && ins.seed.id === my.id && (() => {
                    const item = itemOfKind(my, ins.kind); if (!item) return null;
                    const rt = RELOCATE[lang], price = moveCost(item) ?? 0, block = moveBlock(my, item, clock());
                    return (
                      <div className="mt-1 text-xs">
                        <Button type="button" size="sm" variant="outline" disabled={!!block || cash < price}
                          onClick={() => { setPlace(null); setPlacing(item); setMoving(true); setMsg(rt.pick(t.items[item]![0])); focus(ins.x, ins.y); }}>
                          {rt.button} · {t.taler(price)}
                        </Button>
                        <div className="mt-0.5 text-muted-foreground">{block ? rt[block] : rt.about}</div>
                      </div>
                    );
                  })()}
                  {(() => {
                    const nw = clock(), town = townOf(ins.seed, seeds, nw);
                    const ch = chainOf(ins.kind, [ins.x, ins.y], workplacesOf(town, seeds, nw), town.people);
                    return (<>
                      {ch && <div className="text-xs"><div className="font-semibold">{t.goods.chain}</div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1">{ch.map((c, i) => (
                          <span key={i} className="flex items-center gap-1">
                            {i > 0 && <span className="text-muted-foreground">→</span>}
                            <button type="button" disabled={!c.tile || c.here} title={c.tile ? undefined : t.goods.missing}
                              className={c.here ? "rounded bg-primary/15 px-1 font-semibold" : c.tile ? "rounded px-1 underline-offset-2 hover:underline" : "rounded px-1 text-muted-foreground line-through"}
                              onClick={() => { if (c.tile) { glideTo(c.tile[0], c.tile[1], LOOK_BUILDING); setPlace({ ...ins, x: c.tile[0], y: c.tile[1], kind: c.kind }); } }}>
                              {buildingName(lang, c.kind)}
                            </button>
                          </span>))}</div></div>}
                    </>);
                  })()}
                </div>
              )}
            </div>
          );
        })()}

      </div>
      <div ref={tileInfoRef} style={{ display: "none", bottom: "calc(var(--dock-bottom, 0px) + 0.75rem)" }} className="pointer-events-none fixed start-[calc(var(--safe-l,0px)+0.75rem)] z-30 max-w-[min(26rem,80vw)] rounded-md border border-border bg-card/90 px-2.5 py-1 text-xs text-foreground shadow-sm max-md:!bottom-[calc(var(--dock-bottom,0px)+4.5rem)]" />
    </div>
  );
}

// The data API returns at most 1000 rows per request — page through growing tables so no claim is ever missed.
const mapRows = allIn;
/** Reserved places of joint buildings (DB twin_sites): nothing is asked before the Platztausch has an instant. Before that instant a
 *  missing table means none; from it on a failed read fails the load, so no map ever shows a village without its paid places. */
const ladeZwillingsplaetze = async (realm: string): Promise<ZwillingsplatzRow[]> => {
  const since = platztauschSince(realm); if (since === null) return [];
  type Q = { eq: (c: string, v: string) => Q; or: (f: string) => Q; order: (c: string) => Q; limit: (n: number) => Promise<{ data: ZwillingsplatzRow[] | null; error: unknown }> };
  return allePlaetze(async (nach) => {
    const q = (supabase as unknown as { from: (t: string) => { select: (c: string) => Q } }).from("twin_sites").select("a_seed, b_seed, work, x, y, created_at").eq("realm", realm);
    const { data, error } = await (nach ? q.or(hinterPlatz(nach)) : q).order("x").order("y").limit(1000);
    if (error || !data) { if (Date.now() < since) return null; throw new Error("twin sites unreadable"); }
    return data;
  }, 1000);
};
/** FT4 E1: booked admissions of a coupled map; every other map asks nothing. */
const ladeZuzug = async (realm: string): Promise<Zulassungszeile[]> => (istGekoppelt(realm) ? zulassungenDerKarte({ data: { realm } }) : []);
/** Placement check of the build preview: a bought building (or its relocation), or the tile of a Gemeindebau chain (G0). */
function placeErr(item: string, moving: boolean, planted: Parameters<typeof treeGuard>[1], x: number, y: number, own: Seed, seeds: Seed[], now: number): string | null {
  if (item === SITZ) return canPlaceSitz(x, y, own, seeds, now, planted, sitze());
  if (isCivicChain(item)) { const e = canPlaceCivic(item, x, y, own, seeds, now, planted); return e === "placed" ? "taken" : e; }
  return treeGuard(moving ? canMoveTo : canPlaceSpecial, planted)(item, x, y, own, seeds, now);
}
const placeArt = (item: string) => item === SITZ ? sitzArt : spriteUrl(placeKind(item)!);
/** Map kind of what is being placed (a Gemeindebau chain shows its first stage). */
const placeKind = (item: string) => SPECIAL_KIND[item] ?? (isCivicChain(item) ? CIVIC_SITE_KIND[item] : undefined);
/** Mounted with the guestbook: asks for the texts of the entries it lists (only those still missing). */
function EnsureBodies({ ids, ensure }: { ids: string[]; ensure: (ids: string[]) => void }) {
  const key = ids.join(",");
  useEffect(() => { if (key) ensure(key.split(",")); }, [key, ensure]);
  return null;
}
// startup timeline (P.3b.1): marks share the navigation origin; read via performance.getEntriesByType("mark")
const perfMark = (n: string) => { try { performance.mark(`p3:${n}`); } catch { /* ignore */ } };
const allRows = async <T = any,>(q: () => any, key = "id") => ({ data: await allPages<T>(q, key) }); // eslint-disable-line @typescript-eslint/no-explicit-any
