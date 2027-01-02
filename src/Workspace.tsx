import KonoArt from './components/KonoArt'
import {Fragment,Suspense,lazy,useCallback,useEffect,useMemo,useRef,useState,type CSSProperties,type PointerEvent,type ReactNode,type SetStateAction,type TouchEvent} from 'react'
import {flushSync} from 'react-dom'
import {toneVars} from './store/tones'
import {sound,setSoundOn} from './sound/prefs'
import {usePlannerRepository} from './store/repository'
import {uid,localDate,eventCategory,peopleOf,type AppData,type FamilyTodo,type SettingsData,type Subtask,type CalendarEvent,type Kid,eventOnDate} from './store/model'
import {nextKidColor,kidDueItems,kidTimeBlockItems,kidFamilyEventItems} from './store/kids'
import {collections,records,titleOf,equal,removeEntry,completeTask,type Collection,type Entry} from './store/workspace'
import {calendarTasks,addDays} from './store/studyScheduler'
import {planExamReview} from './store/examReview'
import {classifyVoiceInput} from './store/voiceIntake'
import {useSpeechToText} from './hooks/useSpeechToText'
import {syncCurrentTaskCompletion,createSanctuaryProgress} from './game/progression/progressionEngine'
import {konoMood} from './store/konoMood'
import {resetDone,resetEvent,resetRange} from './store/weeklyReset'
import {AWAY_DAYS,addCareEvent,treatSrc,ALL_TREATS,waitingGifts,treatFor,type Treat,ASLEEP_LINE,AWAY_LINE,bedtime,careMeters,careMood,isForaged,favoriteSnack,fedLine,HELLO_LINE,HIGH_FIVE_MS,highFiveLine,isAwayVisit,nextPlayAt,pantry,PET_EVERY_MS,PET_LINES,PLAY_LINES,tasted,tasteEventId,tasteLine,TICKLE_LINES,type CareEvent} from './store/konoCare'
import {dayGlance,daySummary} from './store/dayGlance'
import {upcomingSpecial,daysAwayLabel} from './store/specialDays'
import {leaveBy,mapsLink} from './store/leaveBy'
import {OUTFITS,outfitsOffered,todaysWish,unlockedOutfits,wardrobeStats,wishEvent,wishGrantedOn,wishProgress,wishText,wornOutfit,type OutfitId} from './store/konoWardrobe'
import {konoLooksNow} from './store/konoNow'
import KonoFace from './components/KonoFace'
import {findFor,isLateNight,LATE_LINE,findSrc,foundCounts,foundLine,rollFrom,focusSessions,milestoneFind,milestoneEventId,milestoneLine} from './store/konoFinds'
import {nextUpList} from './store/nextUp'
import {bondLevel,bondLine,bondPoints,giftsAt,giftSrc,GIFTS,HEART_PATS_AT,PAT_HEART_LINES} from './store/konoBond'
import {presentLine,presentSrc,stampCard,CARD_SIZE} from './store/konoStamps'
import {friendSrc,friendsMet,visitEvent,visitEventId,visitLine,visitorToday} from './store/konoFriends'
import {konoNote,moodLine,examEventId,nudgeEventId,testDay,testsFrom,type Mood,type Test} from './store/konoNotes'
import {changeDetail,changeTitle,schoolChanges} from './store/schoolHeadsUp'
import {APP_BADGE_SETTING,rememberBadgeChoice,showAppBadge} from './store/appBadge'
import {BABBLE_SETTING} from './konoBabbleSetting'
import {earnedStickers,seasonOn,stickerOffered,STICKERS} from './store/stickers'
import {konoCelebration,konoStudyDayMilestone,konoWeekRhythm,type KonoPhrase} from './store/konoPhrases'
import {rhythmMoment,studyRhythm} from './store/studyRhythm'
import {decorPerks,STUDY_SPOT_COINS,studySpotId,withPerks} from './store/decorPerks'
import {useReducedMotion,useMusicController,usePhoneWidth,usePrefersDark} from './hooks/useComfort'
import {useDueNotifications,useTimeBlockNotifications,useFamilyEventNotifications,useLeaveByNotifications} from './hooks/useDueNotifications'
import {usePushReminders} from './hooks/usePushReminders'
import {useLinkedCalendars} from './hooks/useLinkedCalendars'
import {useCanvasSync} from './hooks/useCanvasSync'
import {useNativeApp} from './hooks/useNativeApp'
import {starsAfterTick,starsOf} from './store/choreStars'
import {isNativeApp,nativeStatusBar} from './native'
import {useLiveSanctuaryWeather} from './hooks/useLiveSanctuaryWeather'
import {classOccurrences,classTime,type ClassOccurrence} from './store/classSchedule'
// Styles of the on-demand panels below stay in the startup CSS, in their original cascade position:
// several of them also style shared classes (.wb-toolbar, .wb-calendar, .school-day-label, …).
import {schoolDayLabels} from './store/schoolCalendar'
import './LegacyApp'
import Sidebar from './components/Sidebar'
import {lazyPage,lazyPanel} from './lazyPanel'
import {ScheduleSetup,SharedWithMe,WeekRecap} from './pages/sharedPanels'
import type {PageContext} from './pages/pageContext'
import {autoIslandPhase,islandPosterSrc,loadIslandPoster} from './game/sanctuary/islandPoster'
import {splashDone,rememberSplashDark,rememberSplashLook} from './store/splash'
import Modal from './components/Modal'
import {labels,type Edit} from './store/entryLabels'
import type {LiveWeatherState} from './game/weather/liveWeather'
type SettingsProps={data:AppData;setData:(action:SetStateAction<AppData>)=>Promise<boolean>}
const WeatherSettings=lazyPanel<SettingsProps&{weatherState:LiveWeatherState}>(()=>import('./SettingsPanels').then(m=>({default:m.WeatherSettings})))
import {AccountBanners,SaveStatus} from './components/AccountPanel'
/** The three-step welcome on a brand-new plan; only new students download it. */
const WelcomeTour=lazy(()=>import('./components/WelcomeTour'))
const KonoCorner=lazy(()=>import('./components/KonoCorner'))
const KonoNotes=lazy(()=>import('./components/KonoNotes'))
const IslandFriends=lazy(()=>import('./components/IslandFriends'))
const IslandHud=lazy(()=>import('./components/IslandHud'))
const IslandPad=lazy(()=>import('./components/IslandPad'))
const World3D=lazy(()=>import('./components/world3d/World3D'))
const KonoTown=lazy(()=>import('./components/KonoTown'))
const MainMenu=lazy(()=>import('./components/menu/MainMenu'))
const KonoHouse=lazy(()=>import('./components/KonoHouse'))
const KonoVisit=lazy(()=>import('./components/KonoVisit'))
const WeeklyReset=lazy(()=>import('./components/WeeklyReset'))
import {ownedFurniture,ownedPaints,ownedRooms,paintPose,wornPaint,type LookId,type PaintId} from './store/konoLooks'
import type {HouseItem} from './store/konoCare'
import {leavePresent,type Isle} from './store/isle'
import type {TownTab} from './components/KonoTown'
import {isDefault,readLayout,writeLayout,type HomeWidget} from './store/homeLayout'
import {PER_FINISHED,blastEvent,boughtOutfits,buyEvent,coinBalance,coinText,gameEvent,roundsLeft,COIN_ICON,type GameId,type ShopItem} from './store/konoCoins'
const RotationToday=lazy(()=>import('./components/RotationToday'))
const ClassSheet=lazy(()=>import('./components/ClassSheet'))
const PlanSwitcher=lazy(()=>import('./components/PlanSwitcher'))
const WhoIsUsing=lazy(()=>import('./components/WhoIsUsing'))
const KidsGlance=lazy(()=>import('./components/KidsGlance'))
const StarChart=lazy(()=>import('./components/StarChart'))
const IslandMini=lazy(()=>import('./components/IslandMini'))
const MealPlan=lazy(()=>import('./components/MealPlan'))
const Pickups=lazy(()=>import('./components/Pickups'))
const RidesToday=lazy(()=>import('./components/RidesToday'))
const KidTeams=lazy(()=>import('./components/KidTeams'))
const TestPrep=lazy(()=>import('./components/TestPrep'))
const FamilyTodos=lazy(()=>import('./components/FamilyTodos'))
const ChoresDay=lazy(()=>import('./components/ChoresDay'))
const TodoEditor=lazy(()=>import('./components/TodoEditor'))
/** Holds the tour's place while its code loads, so nothing below jumps when it arrives. */
const TourPlaceholder=()=><section className="wb-panel welcome-tour is-loading" aria-hidden="true"/>
const Onboarding=lazy(()=>import('./components/Welcome').then(m=>({default:m.Onboarding}))),RecoveryScreen=lazy(()=>import('./components/Welcome').then(m=>({default:m.RecoveryScreen})))
import './day-agenda.css'
// The search panel groups plan items under these headings.
const SEARCH_GROUP:Partial<Record<Collection,string>>={tasks:'Assignments',exams:'Tests',calendarEvents:'Events',notes:'Notes',subjects:'Classes',kids:'Kids'}
const FamilyJar=lazyPanel(()=>import('./components/FamilyJar'),null)
const SanctuaryDecorLayer=lazyPanel(()=>import('./components/SanctuaryDecorLayer'),null)
const LanternIsles=lazyPanel(()=>import('./components/isles/LanternIsles'),null)
const KonoPlay=lazyPanel(()=>import('./components/KonoPlay'),null)
const SoundCaptions=lazyPanel(()=>import('./components/SoundCaptions'),null)
const SafeNoteBody=lazyPanel(()=>import('./components/SafeNoteBody'),null)
const FamilySetup=lazyPanel(()=>import('./components/FamilySetup'),null)
const SpecialDaysPanel=lazyPanel(()=>import('./components/SpecialDaysPanel'),null)
const DayOffPanel=lazyPanel(()=>import('./components/DayOffPanel'),null)
// The island's own "Opening…" line shows while its code downloads, so there's never an empty frame.
const GardenCard=lazyPanel(()=>import('./components/GardenCard'),<article className="sanctuary-card" aria-busy="true"><div className="sanctuary-viewport"/><div className="sanctuary-load-status" role="status">Opening your Sanctuary…</div></article>)
const IslandPhoto=lazy(()=>import('./components/IslandPhoto'))
const CommandPalette=lazyPanel(()=>import('./components/CommandPalette'))
import MusicPlayer from './components/MusicPlayer'
import type {FocusRequest} from './components/FocusSession'
const FocusSession=lazyPanel(()=>import('./components/FocusSession'))
import {homeDoor,isHomeAsset,resolvePlacements} from './game/data/buildAssets'
import {NavIcon,WeekWeather} from './components/Sidebar'
import {APP_VERSION} from './version'
import './workbench.css'
import './design-restoration.css'
import './experiences.css'
import './cozy-workspaces.css'
import './planner-polish.css'
import './cozy-controls.css'
import './compact-header.css'
import {mergeSelfKid,selfKid} from './store/selfKid'
import {eventLinesFrom} from './store/familyHub'
import './ui-polish.css'
import './dark-mode.css'
import './ui-sweep.css'
import './motion-polish.css'
import './home.css'
import './pages.css'
import './refresh.css'
import './cozy-craft.css'
import './studio.css'
import './fresh.css'
import './elevate.css'
import './components/glass-side.css'
import './platform-polish.css'
import {hop,stagger,trackPointer} from './motionCore'
import {haptic} from './game/haptics'
import {applyA11y} from './store/a11yPrefs'
// This device's accessibility choices (Still, bigger buttons), before the first paint.
applyA11y()
/** Petals and hearts load in their own file, fetched shortly after KONO opens. */
const effects=()=>import('./delight')
const celebrateDone=()=>void effects().then(m=>m.celebrateDone()).catch(()=>undefined)
const floatHearts=(el:Element|null)=>void effects().then(m=>m.floatHearts(el)).catch(()=>undefined)
const flyTo=(from:Element|null,to:Element|null,emoji:string)=>void effects().then(m=>m.flyTo(from,to,emoji)).catch(()=>undefined)
const coinBurst=(el:Element|null)=>void effects().then(m=>m.coinBurst(el)).catch(()=>undefined)
const popNumber=(el:Element|null,text:string)=>void effects().then(m=>m.popNumber(el,text)).catch(()=>undefined)
/** Which of the six plants a class grows on its tasks (themes/quest-plants.svg). */
const budOf=(subjects:{id:string}[],id:string)=>{const i=subjects.findIndex(s=>s.id===id);return i<0?5:i%6}
const levelUp=(el:Element|null,text:string)=>void effects().then(m=>m.levelUp(el,text)).catch(()=>undefined)
const sfx=(kind:import('./konoSounds').Sfx,on:boolean)=>{if(on)void import('./konoSounds').then(m=>m.playSfx(kind)).catch(()=>undefined)}
import ActionIcon from './components/ActionIcon'
import BrandLogo from './components/BrandLogo'
import {recapDay,weekRecap} from './store/weekRecap'
import {useLocalSetting} from './hooks/useLocalSetting'
import {ancestors,awayStory,awayWaiting,birthday,cleanliness,daily,generation,dailyBonusId,DAILY_BONUS,evolveLine,growth,grewLine,konoForm,konoPath,needs,shellCoins,shellId,STAGES,topSnack,traits} from './store/konoPet'
import type {PetInfo} from './components/KonoPetPanels'
import type {QuickDayItem} from './components/QuickDayAdd'
import type {StartStep} from './components/GettingStarted'
import OverdueCard from './components/OverdueCard'
import TodayTop,{TodayThen} from './components/TodayTop'
import DayHero,{PageHero} from './components/DayHero'
import TaskRun from './components/TaskRun'
import Icon from './components/Icon'
import {IconSetContext,iconSets} from './components/iconSet'
import {AMBIENT,SKIN_FILES,skinOf} from './themes/skins'
// The day's tiles (Today and the Planner): loaded right after start, outside the startup stylesheet's budget.
void import('./components/day-tiles.css').catch(()=>undefined)
/** A tap's time, for KONO's pat (three quick taps tickle). */
const tapNow=()=>Date.now()
import {fitFirst,freeWindow,thenList,upNext} from './store/upNext'
import type {SavingGoal} from './components/KonoTown'
import KidsNext from './components/KidsNext'
import SwipeRow from './components/SwipeRow'
import {uploadPendingPhotos} from './store/photoStore'
import type {QuickAddGuess} from './store/quickAdd'
import {readLinked} from './store/linkedCalendars'
import {repeatFields,repeatLabel,skipTurn,tickTodo,todosOn,withChanges} from './store/familyTodos'
import {rememberEvent} from './store/eventMemory'
import type {TodoChanges,TodoOps} from './components/TodoEditor'
import {currentPushSubscription} from './store/pushDevice'
import {weekDrop} from './store/weekDrop'
import {shiftAt} from './store/workShifts'
import {repeatCopy,weekdayDates} from './store/eventRepeat'
import {addKidPlan,familyView,kidPlanView,moveToWhose} from './store/familyPlans'
import type {AddChoice,AddChoiceId} from './components/AddToCalendar'
// Panels that aren't needed on first paint load on demand.
const ScheduleImport=lazyPanel(()=>import('./components/ScheduleImport'))
const CalendarImport=lazyPanel(()=>import('./components/CalendarImport'))
const WorkSetup=lazyPanel(()=>import('./components/WorkSetup'))
const WeekAhead=lazyPanel(()=>import('./components/WeekAhead'))
const HomeCustomize=lazy(()=>import('./components/HomeCustomize'))
const NextUp=lazy(()=>import('./components/NextUp'))
const StickyNoteView=lazy(()=>import('./components/StickyNoteView'))
const UpdatePlanScanner=lazyPanel(()=>import('./components/UpdatePlanScanner'))
// Only shown in Decorate, so not part of the startup download.
const SanctuaryBuild=lazyPanel(()=>import('./components/SanctuaryBuild'))
const AskKono=lazyPanel(()=>import('./components/AskKono'))
const EntryEditor=lazyPanel(()=>import('./components/EntryEditor'))
// The Add sheet's typing box and the setup steps load when first shown, not with every start.
const QuickAddBox=lazyPanel(()=>import('./components/QuickAddBox'))
const GettingStarted=lazyPanel(()=>import('./components/GettingStarted'))
const QuickDayAdd=lazyPanel(()=>import('./components/QuickDayAdd'))

type Store=ReturnType<typeof usePlannerRepository>
// Every page but Home loads on demand, so its code stays out of the startup download. The page being
// opened is fetched right away (below); the others load quietly once Home has settled (see warm-up).
// Class cards are only on these two pages; they arrive together, so the cards are there on the first render.
const ClassOccurrenceCard=lazyPage(()=>import('./components/ClassOccurrenceCard'))
const TalkBar=lazyPanel(()=>import('./components/TalkBar'))
const PlannerPage=lazyPage(async()=>{const card=ClassOccurrenceCard.preload(),page=await import('./pages/PlannerPage');await card;return page})
const SubjectsPage=lazyPage(async()=>{const card=ClassOccurrenceCard.preload(),page=await import('./pages/SubjectsPage');await card;return page})
const NotesPage=lazyPage(()=>import('./pages/NotesPage'))
const KQuizPage=lazyPage(()=>import('./pages/KQuizPage'))
const StudyPage=lazyPage(()=>import('./pages/StudyPage'))
const ExamsPage=lazyPage(()=>import('./pages/ExamsPage'))
const SettingsPage=lazyPage(()=>import('./pages/SettingsPage'))
const TrashPage=lazyPage(()=>import('./pages/TrashPage'))
const pageCode:Partial<Record<Page,()=>Promise<unknown>>>={Planner:PlannerPage.preload,Kids:()=>import('./WorkspaceSettings'),Subjects:SubjectsPage.preload,Study:StudyPage.preload,Notes:NotesPage.preload,'K-Quiz':KQuizPage.preload,Exams:ExamsPage.preload,Settings:SettingsPage.preload,Trash:TrashPage.preload}
import {SETTINGS_TABS,PAGE_LABEL,PAGE_TITLE,STUDY_PAGES,cozyPalette,own,pages,dateLabel,daysUntil,countdown,entryDate,isAssignmentKind,isImportantEntry,tracksDone,type Page,type SettingsTab} from './workspaceShared'
import AssignmentProgress from './components/AssignmentProgress'
import Avatar from './components/Avatar'
import KonoIcon from './components/KonoIcon'
import KonoSprite from './components/KonoSprite'
import type * as Screens from './WorkspaceSettings'
import {vibrate} from './game/haptics'
type PropsOf<K extends keyof typeof Screens>=Parameters<(typeof Screens)[K]>[0]
/** The Kids page loads the first time it's shown. */
const screen=<K extends 'KidsPage'>(name:K)=>lazyPanel<PropsOf<K>>(()=>import('./WorkspaceSettings').then(m=>({default:m[name] as unknown as (props:PropsOf<K>)=>ReactNode})))
const KidsPage=screen('KidsPage')
/** "Hey Siri, add homework" (an iPhone Shortcut) and the share sheet open KONO as /?add=… or with a
 * share's title/text/url; that starts Quick add filled in, with any link kept as the assignment's link. */
const readIncoming=()=>{
 const q=new URL(location.href).searchParams,joined=[q.get('add'),q.get('title'),q.get('text')].filter(Boolean).join(' ')
 const link=(q.get('url')||joined.match(/https?:\/\/\S+/)?.[0]||'').slice(0,2000),text=joined.replace(/https?:\/\/\S+/g,' ').replace(/\s+/g,' ').trim().slice(0,300)
 return text||link?{text,link}:null
}
// The installed app's shortcuts (public/manifest.webmanifest): ?view=today opens the Today view, ?new=1
// opens ＋ Add empty.
const urlFlag=(name:string)=>{try{return new URL(location.href).searchParams.has(name)}catch{return false}}
const pageFromURL=():Page=>pages.find(p=>p.toLowerCase()===new URL(location.href).searchParams.get('page'))??'Today'
// The first page's own panel would otherwise only start downloading after the first render, once the
// plan has loaded: one more round trip on a slow phone. Start it now, alongside the plan. The Planner
// (?page=planner, the app's shortcut) shows its week grid; Home shows the island to someone signed in
// (their saved sign-in is in localStorage; a new visitor sees the sign-in screen, so nothing is fetched).
const signedIn=()=>{try{return Object.keys(localStorage).some(k=>k.startsWith('sb-')&&k.endsWith('-auth-token'))}catch{return false}}
const startPage=pageFromURL()
void pageCode[startPage]?.().catch(()=>undefined)
// A family's Home (last time on this device) shows the day first and the island further down, so the
// island's engine waits until it's nearly in view (see islandNear) instead of competing with the plan.
const familyHomeLast=()=>{try{return localStorage.getItem('kono-family-home')==='1'}catch{return false}}
if(startPage==='Planner'){void import('./components/PlannerCalendar').catch(()=>undefined);void import('./components/WeekGrid').catch(()=>undefined)}
else if(startPage==='Sanctuary'&&signedIn()&&!familyHomeLast()){void import('./components/GardenCard').catch(()=>undefined);void loadIslandPoster()}

/** On an opening screen for longer than a phone should ever need (a stalled download, a browser that stopped
 * answering), offer a way out instead of a screen that never changes. */
function StartupWait(){
 const [late,setLate]=useState(false)
 useEffect(()=>{const t=window.setTimeout(()=>setLate(true),12_000);return()=>window.clearTimeout(t)},[])
 if(!late)return null
 return <p className="startup-late" role="alert">Taking longer than usual. <button type="button" onClick={()=>window.location.reload()}>Reload</button></p>
}
/** Rendered with the first real screen: the opening animation can go. */
function SplashOff(){useEffect(()=>splashDone(),[]);return null}
/** A just-added item is brought into view and pulses once, so you see where it landed. */
const flashAdded=(ids:string[])=>{const onScreen=(el:HTMLElement)=>{const r=el.getBoundingClientRect();return r.top>=70&&r.bottom<=innerHeight-90}
 // A copy already on screen (the week grid's chip) wins over one further down (the day's list).
 const find=()=>{const all=ids.flatMap(id=>[...document.querySelectorAll<HTMLElement>('[data-entry-id="'+CSS.escape(id)+'"],[data-entry-id$=":'+CSS.escape(id)+'"]')]).filter(el=>el.offsetParent!==null);return all.find(onScreen)??all[0]}
 const go=(tries:number)=>{const el=find();if(!el){if(tries>0)window.setTimeout(()=>go(tries-1),350);return}
  const r=el.getBoundingClientRect(),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  if(r.top<70||r.bottom>innerHeight-90)el.scrollIntoView({block:'center',behavior:reduced?'auto':'smooth'})
  el.classList.remove('is-just-added');void el.offsetWidth;el.classList.add('is-just-added');window.setTimeout(()=>el.classList.remove('is-just-added'),2200)}
 window.setTimeout(()=>go(4),300)}
type AddedEntry={id:string;profileId:string;title?:string;kidId?:string;kidIds?:string[]}
/** Events, homework and tests in `after` (the active plan's) that `before` didn't have. */
const newlyAdded=(before:AppData,after:AppData):AddedEntry[]=>(['calendarEvents','tasks','exams'] as const).flatMap(k=>{const had=new Set((before[k] as AddedEntry[]).map(x=>x.id));return (after[k] as AddedEntry[]).filter(x=>!had.has(x.id)&&x.profileId===after.activeProfileId)})

export default function WorkspaceApp(){
 const store=usePlannerRepository()
 useEffect(()=>{const {theme}=store.data.settings,root=document.documentElement;root.dataset.experience='cozy';root.dataset.theme=cozyPalette(theme)
  delete root.dataset.team},[store.data.settings])
 // Dark mode (dark-mode.css): always, never, or following the phone's own setting.
 const phoneDark=usePrefersDark(),darkMode=store.data.settings.darkMode??'phone',dark=darkMode==='dark'||(darkMode==='phone'&&phoneDark)
 useEffect(()=>{const root=document.documentElement;if(dark)root.dataset.dark='true';else delete root.dataset.dark;for(const m of document.querySelectorAll<HTMLMetaElement>('meta[name=theme-color]'))m.content=(skinOf(cozyPalette(store.data.settings.theme))?['#f8f5f3','#16131a']:['#fff6dc','#141a3c'])[+dark];if(isNativeApp())nativeStatusBar(dark);if(store.ready)rememberSplashDark(darkMode)},[dark,darkMode,store.ready,store.data.settings.theme])
 useEffect(()=>{delete document.documentElement.dataset.premium},[])
 if(!store.ready)return <main className="startup-card"><h1>KONO</h1><p role="status">Opening your study plan…</p><section className="kono-skel" aria-hidden="true"><i/><i/><i/><i/></section><StartupWait/></main>
 // AccountPanel (rendered inside Onboarding) shows its own SaveStatus in context -- a second
 // one floating above the welcome card duplicated the exact same "Build X · This device only"
 // line as a stray line of text before the reader has even reached the card it belongs to.
 if(!store.data.onboardingComplete)return <Suspense fallback={<main className="startup-card"><h1>KONO</h1><p role="status">Opening KONO…</p><StartupWait/></main>}><SplashOff/>{store.unreadable?<RecoveryScreen store={store}/>:<Onboarding store={store}/>}</Suspense>
 return <Workspace key={(store.user?.id??'device')+':'+store.data.activeProfileId} store={store}/>
}
function Workspace({store}:{store:Store}){
 const {data,repository}=store
 setSoundOn(data.settings.sound)
 // Every change someone makes gets a visible "✓ Saved" (or the action's own message), even inside a
 // dialog: an edit, a kid's look, a setting, an upload that finishes. Background saves (KONO's daily
 // wish, a calendar refresh) stay quiet unless someone was using KONO in the last minute and a half.
 const lastInput=useRef(0),[savedToast,setSavedToast]=useState(0)
 // While an action that shows its own "Done… · Undo" runs, and for a few seconds after (KONO saving the
 // stickers or snack it earned), saves don't also flash "✓ Saved": on a phone they stacked up.
 const ownConfirmation=useRef(false),quietUntil=useRef(0)
 // A ⋯ menu that would open under the tab bar (or past the screen's bottom) opens upward instead.
 useEffect(()=>{const flip=(e:Event)=>{const d=e.target;if(!(d instanceof HTMLDetailsElement))return;d.classList.remove('menu-up');if(!d.open)return
  const panel=d.querySelector<HTMLElement>(':scope>.header-more-menu,:scope>.today-card-menu,:scope.card-more>div');if(!panel)return
  const r=panel.getBoundingClientRect(),floor=innerHeight-(matchMedia('(max-width:900px)').matches?96:12)
  if(r.bottom>floor&&d.getBoundingClientRect().top-r.height>70)d.classList.add('menu-up')}
  document.addEventListener('toggle',flip,true);return()=>document.removeEventListener('toggle',flip,true)},[])
 useEffect(()=>{const mark=()=>{lastInput.current=Date.now()};window.addEventListener('pointerdown',mark,true);window.addEventListener('keydown',mark,true);return()=>{window.removeEventListener('pointerdown',mark,true);window.removeEventListener('keydown',mark,true)}},[])
 // Something just added (an event, homework or a test) that the Me/kids filter would hide is shown again, so
 // it never seems to vanish (revealAdded is set further down, where the filter lives).
 const revealAdded=useRef<(added:AddedEntry[])=>void>(()=>{})
 const save=useCallback(async(action:SetStateAction<AppData>,options?:{undoable?:boolean})=>{
  const before=repository.changeCount,recent=Date.now()-lastInput.current<90_000
  let added:AddedEntry[]=[]
  const tracked=typeof action==='function'?(d:AppData)=>{const next=action(d);if(next!==d)added=newlyAdded(d,next);return next}:action
  const ok=await repository.update(tracked,options)
  if(ok&&recent&&repository.changeCount!==before&&!ownConfirmation.current&&Date.now()>quietUntil.current)setSavedToast(n=>n+1)
  if(ok&&added.length&&added.length<=3){revealAdded.current(added);flashAdded(added.map(x=>x.id))}
  return ok
 },[repository])
 const experience='cozy' as NonNullable<typeof data.settings.experience>
 const profile=data.profiles.find(p=>p.id===data.activeProfileId)??data.profiles[0]
 // Island & KONO (Look & feel, per plan): the whole island, just KONO in a card, or a plain planner.
 // Without the island its picture and game engine never load, so Home opens faster.
 const islandSetting=profile.island??'full'
 // The opening animation stays until Home is really there: on the island's Home, its picture too (a few
 // seconds at most), so the page doesn't fill in piece by piece behind it.
 useEffect(()=>{let gone=false
  const island=startPage==='Sanctuary'&&islandSetting==='full'&&!familyHomeLast()&&(()=>{try{return localStorage.getItem('kono-island-min:'+profile.id)!=='1'}catch{return true}})()
  const ready=island?Promise.race([Promise.all([loadIslandPoster(),import('./components/GardenCard')]).catch(()=>undefined),new Promise(r=>window.setTimeout(r,2500))]):Promise.resolve()
  // …and until nothing on the page still says Loading (a panel's code arriving, the island's poster), so it
  // doesn't fade onto boxes that then fill in and push the page around. Never more than 4 s more.
  const settled=()=>new Promise<void>(done=>{const t0=performance.now();const check=()=>{if(gone)return;if(!document.querySelector('#root .lazy-panel-loading, #root [aria-busy="true"]')||performance.now()-t0>4000){done();return}window.setTimeout(check,80)};check()})
  // …and how the pages look (themes/daily.css), so the page isn't drawn twice.
  const dressed=Promise.race([Promise.all([import('./themes/daily.css'),import('./themes/daily-pages.css')]).catch(()=>undefined),new Promise(r=>window.setTimeout(r,2500))])
  void Promise.all([ready,dressed]).then(settled).then(()=>{if(!gone)requestAnimationFrame(()=>requestAnimationFrame(splashDone))})
  return()=>{gone=true;splashDone()}},[]) // eslint-disable-line react-hooks/exhaustive-deps -- once, on opening
 const [page,setPage]=useState<Page>(pageFromURL),[more,setMore]=useState(false),[search,setSearch]=useState(false),[adding,setAdding]=useState(()=>!!readIncoming()||urlFlag('new')),[incoming]=useState(readIncoming),[pasting,setPasting]=useState(false),[pasted,setPasted]=useState(''),[scanningPlan,setScanningPlan]=useState(false),[editor,setEditor]=useState<Edit|null>(null),[message,setMessage]=useState('')
 const dismissMessage=useCallback(()=>setMessage(''),[setMessage])
 // Today view: just KONO and today's list, the island one tap away. The installed app opens to it on a
 // phone (unless turned off on this device), and so does its Today shortcut.
 const [planRequest,setPlanRequest]=useState(0),[prepFor,setPrepFor]=useState<string|null>(null),[talkOpen,setTalkOpen]=useState(false)
 // Planner: the calendar first; Plan my week, Your week so far and the study planner open from its ⋯ menu.
 const [recapOpen,setRecapOpen]=useState(false),plannerMoreRef=useRef<HTMLDetailsElement>(null)
 // The top bar: Search and ＋ Add; Undo, Redo, voice, Trash and the account sit in its ⋯ menu.
 const headerMoreRef=useRef<HTMLDetailsElement>(null)
 const [confirmation,setConfirmation]=useState<{text:string;action:()=>void}|null>(null)
 const [phase,setPhase]=useState<'auto'|'morning'|'afternoon'|'evening'|'night'>('auto'),[expanded,setExpanded]=useState(false)
 const [quickDayOpen,setQuickDayOpen]=useState<'today'|'tomorrow'|null>(null)
 // Home's one Today card shows today or tomorrow; KONO's corner and the setup steps open on request.
 const [cornerTab,setCornerTab]=useState<'care'|'today'>('care')
 const [cornerOpen,setCornerOpen]=useState(false),[townOpen,setTownOpen]=useState<TownTab|null>(null),[houseOpen,setHouseOpen]=useState(false),[visitPick,setVisitPick]=useState(false),[entering,setEntering]=useState<{at:number;x:number;y:number;ox:number;oy:number;zoom:boolean}|null>(null),[leaveSignal,setLeaveSignal]=useState<number|null>(null),[enteredHouse,setEnteredHouse]=useState(false),[setupOpen,setSetupOpen]=useState(false)
 const [walking,setWalking]=useState(false),[world3d,setWorld3d]=useState(false),[visit3d,setVisit3d]=useState<string|null>(null)
 const [islandMode,setIslandMode]=useState<'view'|'decorate'>('view'),[decorateStart,setDecorateStart]=useState<string|undefined>(),[nextUpOpen,setNextUpOpen]=useState(false),[askOpen,setAskOpen]=useState(false)
 // View-only: Decorate mode has its own per-item Size control, and zooming the whole stage there
 // would resize the same Phaser canvas GardenCard already goes out of its way to keep paused and
 // un-resized while decorating (see its `paused` prop) -- scoping this to view mode sidesteps that
 // entirely rather than risk reintroducing it. The zoom control itself only renders in view mode,
 // so this has no effect while decorating regardless of its last value.
 const [islandZoom,setIslandZoomRaw]=useState(1)
 const [islandPan,setIslandPan]=useState({x:0,y:0})
 const MIN_ISLAND_ZOOM=1,MAX_ISLAND_ZOOM=2.5
 const islandStageRef=useRef<HTMLDivElement>(null)
 const [photoStage,setPhotoStage]=useState<HTMLElement|null>(null)
 // Once zoomed past 1x, the scaled content overhangs the box on every side by half its extra size;
 // clamping pan to that overhang keeps the content always fully covering the box (no gaps at the
 // edges) while still letting every part of it be panned into view. Recomputed on every zoom change
 // too, since shrinking the zoom shrinks how far a previously valid pan is allowed to reach.
 const clampIslandPan=(x:number,y:number,zoom:number)=>{
  const el=islandStageRef.current
  if(!el||zoom<=1)return {x:0,y:0}
  const maxX=el.clientWidth*(zoom-1)/2,maxY=el.clientHeight*(zoom-1)/2
  return {x:Math.max(-maxX,Math.min(maxX,x)),y:Math.max(-maxY,Math.min(maxY,y))}
 }
 const setIslandZoom=(next:number|((z:number)=>number))=>setIslandZoomRaw(z=>{const nextZoom=typeof next==='function'?next(z):next;setIslandPan(p=>clampIslandPan(p.x,p.y,nextZoom));return nextZoom})
 const resetIslandView=()=>{setIslandZoomRaw(1);setIslandPan({x:0,y:0})}
 // Two-finger pinch zooms (a trackpad pinch too, see the wheel listener below); a single finger pans once
 // zoomed in, the same way a map app separates the two gestures. Pinching out well past the whole island
 // pulls back to KONO's world map. Mouse/trackpad dragging is handled separately below via Pointer Events,
 // which touch does not fire here.
 const touchGesture=useRef<{mode:'pinch';distance:number;zoom:number}|{mode:'pan';x:number;y:number;pan:{x:number;y:number}}|null>(null)
 const touchDistance=(a:{clientX:number;clientY:number},b:{clientX:number;clientY:number})=>Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)
 const onIslandTouchStart=(e:TouchEvent<HTMLDivElement>)=>{
  if(islandMode!=='view')return
  if(e.touches.length===2)touchGesture.current={mode:'pinch',distance:touchDistance(e.touches[0],e.touches[1]),zoom:islandZoom}
  else if(e.touches.length===1&&islandZoom>1)touchGesture.current={mode:'pan',x:e.touches[0].clientX,y:e.touches[0].clientY,pan:islandPan}
 }
 const onIslandTouchMove=(e:TouchEvent<HTMLDivElement>)=>{
  const gesture=touchGesture.current
  if(!gesture)return
  e.preventDefault()
  if(gesture.mode==='pinch'&&e.touches.length===2){
   const ratio=touchDistance(e.touches[0],e.touches[1])/gesture.distance
   if(gesture.zoom*ratio<0.7){touchGesture.current=null;resetIslandView();return}
   setIslandZoom(Math.min(MAX_ISLAND_ZOOM,Math.max(MIN_ISLAND_ZOOM,+(gesture.zoom*ratio).toFixed(2))))
  }else if(gesture.mode==='pan'&&e.touches.length===1){
   setIslandPan(clampIslandPan(gesture.pan.x+e.touches[0].clientX-gesture.x,gesture.pan.y+e.touches[0].clientY-gesture.y,islandZoom))
  }
 }
 const onIslandTouchEnd=(e:TouchEvent<HTMLDivElement>)=>{if(e.touches.length===0)touchGesture.current=null}
 // A trackpad pinch (or Ctrl + scroll) zooms the island the same way; plain scrolling still scrolls the page.
 const wheelZoom=useRef(1)
 useEffect(()=>{wheelZoom.current=islandZoom},[islandZoom])
 useEffect(()=>{
  const el=islandStageRef.current
  if(!el)return
  const wheel=(e:WheelEvent)=>{
   if(!e.ctrlKey||islandMode!=='view')return
   e.preventDefault()
   const z=wheelZoom.current
   if(e.deltaY>0&&z<=MIN_ISLAND_ZOOM)return
   const next=Math.min(MAX_ISLAND_ZOOM,Math.max(MIN_ISLAND_ZOOM,+(z*Math.exp(-e.deltaY*0.01)).toFixed(2)))
   wheelZoom.current=next;setIslandZoomRaw(next);setIslandPan(p=>{const box=islandStageRef.current;if(!box||next<=1)return {x:0,y:0};const mx=box.clientWidth*(next-1)/2,my=box.clientHeight*(next-1)/2;return {x:Math.max(-mx,Math.min(mx,p.x)),y:Math.max(-my,Math.min(my,p.y))}})
  }
  el.addEventListener('wheel',wheel,{passive:false})
  return ()=>el.removeEventListener('wheel',wheel)
 })
 const mouseDrag=useRef<{x:number;y:number;pan:{x:number;y:number}}|null>(null)
 const onIslandPointerDown=(e:PointerEvent<HTMLDivElement>)=>{
  if(islandMode!=='view'||islandZoom<=1||e.pointerType==='touch')return
  mouseDrag.current={x:e.clientX,y:e.clientY,pan:islandPan}
  e.currentTarget.setPointerCapture(e.pointerId)
 }
 const onIslandPointerMove=(e:PointerEvent<HTMLDivElement>)=>{
  const drag=mouseDrag.current
  if(!drag)return
  setIslandPan(clampIslandPan(drag.pan.x+e.clientX-drag.x,drag.pan.y+e.clientY-drag.y,islandZoom))
 }
 const onIslandPointerUp=()=>{mouseDrag.current=null}
 // A class's page (tap a class's name): its homework, notes and next meetings.
 const [classSheet,setClassSheet]=useState<ClassOccurrence|null>(null)
 const [today,setToday]=useState(localDate),[selectedDate,setSelectedDate]=useState(localDate),[subject,setSubject]=useState(''),[boardView,setBoardView]=useState('board'),[subjectTab,setSubjectTab]=useState('Assignments')
 const [settingsTab,setSettingsTab]=useState<SettingsTab>('Overview')
 const tomorrow=addDays(today,1)
 const draftScope='kono-draft-v3:'+(store.user?.id??'device')+':'+profile.id
 const [hasDraft,setHasDraft]=useState(()=>{try{return !!localStorage.getItem(draftScope)}catch{return false}})
 const reduced=useReducedMotion(data.settings),music=useMusicController(data.settings.ambient)
 const weather=useLiveSanctuaryWeather({mode:data.settings.sanctuaryWeatherMode,location:data.settings.sanctuaryWeatherLocations[profile.id]??'',manualWeather:data.settings.sanctuaryWeather})
 const releaseLabel=APP_VERSION.includes('production-')?APP_VERSION.split('production-')[1]:APP_VERSION
 // A kid's own plan also holds what the family plan has for them: their homework from there counts as
 // theirs (KONO's snacks, wishes, stickers).
 const kidView=profile.kidId?kidPlanView(data,profile.id):null
 const ownTasks=(kidView?.data??data).tasks.filter(t=>t.profileId===profile.id),plans=data.studyPlans.filter(p=>p.profileId===profile.id),tasks=calendarTasks(ownTasks,plans)
 const sanctuaryProgress=syncCurrentTaskCompletion(data.sanctuaryProgress[profile.id]??createSanctuaryProgress(profile.id),ownTasks)
 // A day only ever counts once it's actually logged a completion -- if today has none yet, look at
 // yesterday first so an in-progress day doesn't read as a broken streak before it's even over.
 const rhythm=studyRhythm(sanctuaryProgress.completionDates,today)
 const phoneDarkNow=usePrefersDark(),dark=(data.settings.darkMode??'phone')==='dark'||((data.settings.darkMode??'phone')==='phone'&&phoneDarkNow)
 const [sideMini,setSideMini]=useLocalSetting('kono-side-mini','0')
 // A palette with a world of its own (Sakura): its stylesheet and fonts load only once it's chosen.
 const paletteNow=cozyPalette(data.settings.theme)
 const skin=skinOf(paletteNow),[iconSetReady,setIconSetReady]=useState<string>('')
 useEffect(()=>{if(!skin)return;const files=SKIN_FILES[skin];void files.css().catch(()=>undefined);void files.icons().then(m=>{iconSets[skin]=m.default;setIconSetReady(skin)}).catch(()=>undefined)},[skin])
 const [familyBar]=useLocalSetting('kono-tabbar-family','on'),familyOnBar=familyBar!=='off'
 // Saving up for something in KONO Town (this device): progress shows in KONO's notes until it's bought.
 const [goalRaw,setGoalRaw]=useLocalSetting('kono-saving:'+profile.id,'')
 const savingGoal=(()=>{try{const g=JSON.parse(goalRaw||'null') as SavingGoal|null;return g&&typeof g.key==='string'&&Number.isFinite(g.price)?g:null}catch{return null}})()
 const [startSkipRaw,setStartSkipRaw]=useLocalSetting('kono-getting-started:'+profile.id,''),[pushOn,setPushOn]=useState(false)
 // Reminders count as on once this device has a push subscription (checked when the page changes).
 useEffect(()=>{let live=true;currentPushSubscription().then(sub=>{if(live)setPushOn(!!sub)}).catch(()=>undefined);return()=>{live=false}},[page])
 const [recapHiddenFor,setRecapHiddenFor]=useLocalSetting('kono-recap-hidden:'+profile.id,''),[weekPlanOpen,setWeekPlanOpen]=useState(false),[resetOpen,setResetOpen]=useState(false),[specialOpen,setSpecialOpen]=useState(false),[dayOffFor,setDayOffFor]=useState<string|null>(null),[lateOpen,setLateOpen]=useState(false),[familySetupOpen,setFamilySetupOpen]=useState(()=>{try{return localStorage.getItem('kono-family-setup')==='1'}catch{return false}}),[addOpen,setAddOpen]=useState(false),[addChoice,setAddChoice]=useState<AddChoiceId|null>(null)
 const recap=page==='Today'||page==='Planner'?weekRecap(data,today,sanctuaryProgress):null
 const openWeekPlan=()=>{setWeekPlanOpen(true);navigate('Planner')}
 const weekStart=addDays(today,-6)
 // The star chart's "this week": since Monday morning.
 const starWeek=(()=>{const d=new Date(today+'T00:00:00');d.setDate(d.getDate()-((d.getDay()+6)%7));return d.toISOString()})()
 const weekTasks=ownTasks.filter(t=>t.due>=weekStart&&t.due<=today)
 const weekDone=weekTasks.filter(t=>t.done).length,weekTotal=weekTasks.length
 const subjects=data.subjects.filter(s=>s.profileId===profile.id),notes=data.notes.filter(n=>n.profileId===profile.id),profileKids=data.kids.filter(k=>k.profileId===profile.id)
 // Quiet hours: don't buzz a phone in someone's pocket mid-class. Re-evaluated on every render, which
 // is frequent enough given the 30-second "today" ticker already running below.
 // Ticks once a minute so the clock-based bits (the Today summary's next thing, reminders) don't go stale.
 const [,setMinute]=useState(()=>Math.floor(Date.now()/60000))
 const nowClock=(()=>{const d=new Date();return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')})()
 // Today's next review session for a test (components/TestPrep), not done and not over yet.
 const reviewNow=data.calendarEvents.filter(e=>e.profileId===profile.id&&e.planFor?.startsWith('exam:')&&e.date===today&&!e.done&&(e.endTime??'23:59')>=nowClock).sort((a,b)=>(a.time??'').localeCompare(b.time??''))[0]
 const sessionMinutes=(e:{time?:string;endTime?:string})=>e.time&&e.endTime?Math.max(10,Number(e.endTime.slice(0,2))*60+Number(e.endTime.slice(3))-Number(e.time.slice(0,2))*60-Number(e.time.slice(3))):30
 // What a review session's Start does, from the step it says (store/testPrep).
 const reviewStart=(e:CalendarEvent)=>{const step=e.notes||'';return /^(Flashcards|Last look: the cards)/.test(step)?{kind:'cards' as const,label:'▶ Flashcards'}:/^Make flashcards/.test(step)?{kind:'quiz' as const,label:'✍️ Make cards'}:/^Practice test/.test(step)?{kind:'quiz' as const,label:'▶ Practice test'}:{kind:'focus' as const,label:'▶ Focus '+sessionMinutes(e)+' min'}}
 // Every kid's due items, tagged or not -- a parent's device should hear about all of them (see
 // kidDueItems), labeled by name whenever an item is tagged to a kid. Quiet hours is per-kid rather
 // than a single flag, so it's folded into kidDueItems itself instead of gating the whole hook the
 // way a single-profile notificationsQuiet boolean would.
 // Family to-dos due today join the day's reminder too.
 const dueNotifyItems=[...kidDueItems(data,profile.id,today,nowClock),...todosOn(data,profile.id,today).map(t=>({id:t.id,title:t.title,due:today,done:false}))]
 // KONO's mood about today (Sanctuary › "KONO today" and the mic button's face).
 const ownExams=data.exams.filter(e=>e.profileId===profile.id)
 const mood=konoMood({tasks,exams:ownExams,today,hour:Number(nowClock.slice(0,2))})
 // `react` is a little extra on KONO's face for a moment: a tickle wiggle, a high five, a wave.
 type CareMomentValue={line:string;pose:string;at:number;ms?:number;icon?:string;react?:'tickle'|'highfive'|'wave'|'heart';eat?:boolean}
 // Taking care of KONO (store/konoCare): the meters, snacks from finished work, and pats. A feeding or
 // pat shows in place in the card for a moment (KONO's face and line); nothing else opens.
 const careLog=data.konoCare?.[profile.id]?.log??[],careNow=new Date()
 // First visit on this device in three or more days: KONO is back from a little trip for this visit.
 const visitKey='kono-last-visit:'+profile.id
 const [awayVisit]=useState(()=>{try{return isAwayVisit(Number(localStorage.getItem(visitKey)),new Date())}catch{return false}})
 // Back after a couple of hours (but not a trip): KONO waves hello.
 const [helloVisit]=useState(()=>{try{const last=Number(localStorage.getItem(visitKey));return last>0&&Date.now()-last>2*3_600_000&&!isAwayVisit(last,new Date())}catch{return false}})
 useEffect(()=>{try{localStorage.setItem(visitKey,String(Date.now()))}catch{/* Storage unavailable: no homecoming line. */}},[visitKey,today])
 // Decor that does something (store/decorPerks): a home, a pond or a study spot on the island gives a small perk.
 const islandPerks=decorPerks(resolvePlacements(data.sanctuaryDecor[profile.id]?.placements??[]).map(({asset})=>({id:asset.id,category:asset.category})))
 const meters=withPerks(careMeters(careLog,ownTasks,careNow,awayVisit&&!careLog.some(e=>Date.parse(e.at)>careNow.getTime()-3_600_000)),islandPerks),snacks=pantry(ownTasks,careLog,careNow,{forage:true}),careFeel=careMood(meters,snacks.length>0),gift=waitingGifts(careLog,careNow)[0],giftTreat=gift?ALL_TREATS.find(t=>t.id===gift.item):undefined
 const [careMoment,setCareMoment]=useState<CareMomentValue|null>(null)
 // A fresh value makes the island's KONO play a one-off celebration (GardenCard's celebrateSignal),
 // bumped together with KONO's speech bubble so the reaction and the phrase fire at once.
 const [celebrateSignal,setCelebrateSignal]=useState<number|null>(null)
 // A meter going up shows its "+N" for a moment (and the bar gives a little pulse).
 const prevMeters=useRef(meters),[meterGain,setMeterGain]=useState<{key:string;n:number;at:number}[]>([])
 useEffect(()=>{const prev=prevMeters.current;prevMeters.current=meters;const gains=(['full','rested','happy'] as const).filter(k=>meters[k]-prev[k]>=3).map(k=>({key:k,n:Math.round(meters[k]-prev[k]),at:Date.now()}));if(gains.length)setMeterGain(gains)},[meters.full,meters.rested,meters.happy])// eslint-disable-line react-hooks/exhaustive-deps
 useEffect(()=>{if(!meterGain.length)return;const timer=window.setTimeout(()=>setMeterGain([]),1600);return ()=>window.clearTimeout(timer)},[meterGain])
 useEffect(()=>{if(!careMoment)return;const timer=window.setTimeout(()=>setCareMoment(null),careMoment.ms??2800);return ()=>window.clearTimeout(timer)},[careMoment])
 // KONO's own news (a wish come true, a new outfit) waits its turn: it shows once KONO's line is free,
 // so it never cuts off something the student just did.
 const [newsQueue,setNewsQueue]=useState<CareMomentValue[]>([])
 const announce=(m:CareMomentValue)=>setNewsQueue(q=>[...q,m])
 useEffect(()=>{if(careMoment||!newsQueue.length)return;const timer=window.setTimeout(()=>{setCareMoment({...newsQueue[0],at:Date.now()});setNewsQueue(q=>q.slice(1))},300);return ()=>window.clearTimeout(timer)},[careMoment,newsQueue])
 const bed=bedtime(careLog,careNow)
 const hello=()=>announce({line:HELLO_LINE,pose:'/garden/kono/excited.webp',at:Date.now(),ms:4000,react:'wave'})
 useEffect(()=>{if(!helloVisit)return;const timer=window.setTimeout(()=>setNewsQueue(q=>[{line:HELLO_LINE,pose:'/garden/kono/excited.webp',at:Date.now(),ms:4000,react:'wave'},...q]),400);return ()=>window.clearTimeout(timer)},[helloVisit])
 const hiddenAt=useRef(0)
 useEffect(()=>{
  const seen=()=>{if(document.hidden){hiddenAt.current=Date.now();return}if(hiddenAt.current&&Date.now()-hiddenAt.current>30*60_000)hello();hiddenAt.current=0}
  document.addEventListener('visibilitychange',seen)
  return ()=>document.removeEventListener('visibilitychange',seen)
 })
 // Tucked in: the island goes to night until KONO wakes (only when the island follows the live time).
 const islandPhase=bed.tucked&&phase==='auto'?'night':phase
 const logEvent=(event:CareEvent,now:Date)=>{void save(d=>({...d,konoCare:{...d.konoCare,[profile.id]:addCareEvent(d.konoCare[profile.id],profile.id,event,now)}}),{undoable:!['wish','find','visit','coin','bath','play','evolve','gen','petpet'].includes(event.kind)})}
 const logCare=(kind:CareEvent['kind'],now:Date,taskId?:string)=>logEvent({id:uid('care'),kind,at:now.toISOString(),...(taskId?{taskId}:{})},now)
 // KONO's wardrobe and daily wish (store/konoWardrobe; Decorate › Wardrobe).
 const wardrobe=wardrobeStats(sanctuaryProgress.totalCredits,ownTasks,careLog),unlockedOutfitIds=new Set([...unlockedOutfits(wardrobe),...boughtOutfits(careLog)])
 const worn=wornOutfit(careLog,unlockedOutfitIds)
 // KONO's color and house (store/konoLooks): bought in KONO Town, the color shown wherever KONO is.
 // KONO's look: a paint from the shop when one is on, else the form it evolved into (store/konoPet), else classic.
 const petPath=konoPath(careLog,ownTasks.filter(t=>t.done&&t.completedAt&&Date.parse(t.completedAt)>careNow.getTime()-30*86_400_000).length)
 // Which KONO this is (store/konoPet › generations): each one grows from the bond points it hatched at.
 const petGen=generation(careLog),petPoints=Math.max(0,bondPoints(sanctuaryProgress.totalCredits,careLog)-petGen.base)
 const evolved=konoForm(growth(petPoints).stage.id,careLog,petPath,careNow,petGen.gen)
 const paints=ownedPaints(careLog),paint=wornPaint(careLog,paints),look:LookId|null=paint??evolved.form?.id??null,furnitureOwned=ownedFurniture(careLog),house=data.konoCare?.[profile.id]?.house??[]
 useEffect(()=>rememberSplashLook(look),[look])
 const wearPaint=(id:PaintId|null)=>{const now=new Date(),last=Math.max(-Infinity,...careLog.filter(e=>e.kind==='paint').map(e=>Date.parse(e.at)).filter(Number.isFinite));const at=new Date(Math.max(now.getTime(),last+1));logEvent({id:uid('care'),kind:'paint',at:at.toISOString(),item:id??''},now)}
 // KONO's home on the island: tap a house and KONO walks to its door and goes in, the island zooms into the
 // doorway, and KONO's house opens. With several houses, KONO lives in the one picked (or the first one).
 const homes=resolvePlacements(data.sanctuaryDecor[profile.id]?.placements??[]).filter(({asset})=>isHomeAsset(asset))
 const konoHome=homes.find(h=>h.placement.id===data.konoCare?.[profile.id]?.home)??homes[0]
 const setHome=(id:string)=>{void save(d=>({...d,konoCare:{...d.konoCare,[profile.id]:{...(d.konoCare[profile.id]??{profileId:profile.id,log:[]}),home:id}}}))}
 // Family visits: look round another plan's KONO house (its KONO in its own color and outfit) and leave a
 // snack bought with your coins, which waits with its snacks like a parent's gift.
 const visitable=data.profiles.filter(p=>p.id!==profile.id)
 // The house's walls and floor: the style picked, if it's owned (classic always is).
 const rooms=ownedRooms(careLog),roomStyle=rooms.has(data.konoCare?.[profile.id]?.room??'')?data.konoCare[profile.id].room!:'classic'
 const setRoom=(id:string)=>{void save(d=>({...d,konoCare:{...d.konoCare,[profile.id]:{...(d.konoCare[profile.id]??{profileId:profile.id,log:[]}),room:id}}}))}
 // Life on the 3D island (components/world3d/useIsle), saved quietly: no "Saved" for a watered radish, and not in Undo
 const saveIsle=useCallback((next:(now:Isle|undefined)=>Isle)=>repository.update(d=>({...d,konoCare:{...d.konoCare,[profile.id]:{...(d.konoCare[profile.id]??{profileId:profile.id,log:[]}),isle:next(d.konoCare[profile.id]?.isle)}}}),{undoable:false}),[repository,profile.id])
 // Visiting someone's island: they're at home, and a present goes from your basket to their mailbox in one save
 const host3d=(p=>{if(!p)return null;const log=data.konoCare?.[p.id]?.log??[];return {id:p.id,name:p.name,look:wornPaint(log,ownedPaints(log)),outfit:[...log].filter(e=>e.kind==='wear').sort((a,b)=>a.at.localeCompare(b.at)).at(-1)?.item||null}})(data.profiles.find(p=>p.id===visit3d&&p.id!==profile.id))
 const giveOnIsland=(item:string)=>{const to=host3d?.id;if(!to)return;void repository.update(d=>{const mine=d.konoCare[profile.id]??{profileId:profile.id,log:[]},theirs=d.konoCare[to]??{profileId:to,log:[]},left=leavePresent(mine.isle,theirs.isle,uid('post'),profile.name,item);return left?{...d,konoCare:{...d.konoCare,[profile.id]:{...mine,isle:left.mine},[to]:{...theirs,isle:left.theirs}}}:d},{undoable:false})}
 const saveHouse=(items:HouseItem[])=>{void save(d=>({...d,konoCare:{...d.konoCare,[profile.id]:{...(d.konoCare[profile.id]??{profileId:profile.id,log:[]}),house:items}}}))}
 // KONO's notes (store/konoNotes): good luck the evening before a test, the study headband on test day,
 // "How did it go?" after it, and otherwise one gentle nudge a day. One at a time, in the KONO bar.
 const tests=testsFrom(ownExams,data.calendarEvents.filter(e=>e.profileId===profile.id&&!e.done))
 // No "start now" nudge while you're at work (store/workShifts).
 const atWork=shiftAt(data,careNow)
 const nudges=atWork?[]:nextUpList(tasks,today,ownExams).filter(i=>i.exam||(tasks.find(t=>t.id===i.id)?.due??'9')<=addDays(today,2))
 const note=konoNote(tests,nudges,careLog,today,careNow.getHours())
 const shownOutfit=testDay(tests,today)?'headband':worn
 useEffect(()=>konoLooksNow(look,shownOutfit??null),[look,shownOutfit])
 const answerTest=(test:Test,mood:Mood)=>{const now=new Date();logEvent({id:examEventId(test),kind:'exam',at:now.toISOString(),item:mood},now);announce({line:moodLine(mood,test.title),pose:mood==='good'?'/garden/kono/excited.webp':'/garden/kono/happy.webp',at:now.getTime(),ms:7000});if(mood==='good')setCelebrateSignal(now.getTime())}
 const answerNudge=(start:boolean)=>{const now=new Date();logEvent({id:nudgeEventId(today),kind:'nudge',at:now.toISOString(),item:start?'start':'later'},now)}
 // Each change of outfit is saved as later than the one before (even within the same millisecond),
 // so the latest pick always wins.
 const wearOutfit=(id:OutfitId|null)=>{const now=new Date(),last=Math.max(-Infinity,...careLog.filter(e=>e.kind==='wear').map(e=>Date.parse(e.at)).filter(Number.isFinite));const at=new Date(Math.max(now.getTime(),last+1));logEvent({id:uid('care'),kind:'wear',at:at.toISOString(),item:id??''},now)}
 // A focus session ran all the way down: KONO, who read beside you, shares something it found
 // (store/konoFinds). Placed like a sticker from Decorate › Finds.
 const found=foundCounts(careLog)
 const focusDone=(minutes:number)=>{
  const now=new Date()
  if(isLateNight(now)){announce({line:LATE_LINE,pose:'/garden/kono/sleep.webp',at:now.getTime(),ms:6000});return}
  const find=findFor(minutes,rollFrom(now.getTime()),found,today)
  if(!find){announce({line:'Nice focus! KONO kept you company the whole time. 📖',pose:'/garden/kono/happy.webp',at:now.getTime(),ms:5000});return}
  logEvent({id:uid('care'),kind:'find',at:now.toISOString(),item:find.id},now)
  // A study spot on the island: the first focus find each day brings a few coins too.
  if(islandPerks.some(p=>p.id==='study'&&p.active)&&!careLog.some(e=>e.id===studySpotId(today))){const later=new Date(now.getTime()+2);logEvent({id:studySpotId(today),kind:'coin',at:later.toISOString(),item:'spot',n:STUDY_SPOT_COINS},later)}
  // A milestone session brings a rare find too (store/konoFinds).
  const sessions=focusSessions(careLog)+1,bonus=milestoneFind(sessions,careLog,found)
  if(bonus){const later=new Date(now.getTime()+1);logEvent({id:milestoneEventId(sessions),kind:'find',at:later.toISOString(),item:bonus.id},later);announce({line:milestoneLine(bonus,sessions),pose:'/garden/kono/excited.webp',at:now.getTime(),ms:10000,icon:findSrc(bonus.id)})}
  else announce({line:foundLine(find,minutes),pose:'/garden/kono/excited.webp',at:now.getTime(),ms:9000,icon:findSrc(find.id)});setCelebrateSignal(now.getTime())
 }
 const wish=todaysWish(ownTasks,ownExams,today),wishDone=wishProgress(wish,ownTasks,careLog,today),wishGranted=wishGrantedOn(careLog,today)
 const tuckIn=()=>{
  const now=new Date(),early=now.getHours()<6,line='Goodnight! 🌙 '+(early?'Later today: ':'Tomorrow: ')+dayGlance(data,early?today:tomorrow)
  logCare('sleep',now);setCareMoment({line,pose:'/garden/kono/sleep.webp',at:now.getTime(),ms:9000})
 }
 const wakeUp=()=>{
  const now=new Date(),line='Good morning! ☀️ Today: '+dayGlance(data,today)
  logCare('wake',now);setCareMoment({line,pose:'/garden/kono/excited.webp',at:now.getTime(),ms:12000});setCelebrateSignal(now.getTime())
 }
 // KONO's favorite snack this week (store/konoCare): eaten first when it's in the pantry, extra happy.
 const favorite=favoriteSnack(today),nextSnack=snacks.find(s=>s.treat.id===favorite.id&&!isForaged(s.taskId))??snacks.find(s=>!isForaged(s.taskId))??snacks[0]
 // Feeds the next snack, or one picked from the snack tray in KONO's corner. A kind of snack KONO has
 // never had goes in its snack book (store/konoCare › tasted), and KONO says so after the meal.
 const tried=tasted(careLog)
 const feedKono=(taskId?:string)=>{
  const next=(taskId?snacks.find(s=>s.taskId===taskId):undefined)??nextSnack;if(!next)return
  haptic('success')
  // The snack flies from the Feed button into KONO's face on the KONO bar.
  if(!taskId&&!cornerOpen)flyTo(document.querySelector('.kono-today .kt-main>.kono-feed'),document.querySelector('.kono-today .kono-mood-face'),next.treat.emoji)
  const now=new Date(),fav=next.treat.id===favorite.id,isNew=!tried.has(next.treat.id)
  void save(d=>{
   let care=addCareEvent(d.konoCare[profile.id],profile.id,{id:uid('care'),kind:'feed',at:now.toISOString(),taskId:next.taskId,item:next.treat.id},now)
   if(isNew)care=addCareEvent(care,profile.id,{id:tasteEventId(next.treat.id),kind:'taste',at:now.toISOString(),item:next.treat.id},now)
   return {...d,konoCare:{...d.konoCare,[profile.id]:care}}
  })
  setCareMoment({line:fedLine(next.treat,fav),pose:'/garden/kono/excited.webp',at:now.getTime(),ms:fav?5000:2800,react:fav?'tickle':undefined,eat:true});setFeedSignal({at:now.getTime(),icon:next.treat.emoji})
  if(isNew)announce({line:tasteLine(next.treat,tried.size+1),pose:'/garden/kono/happy.webp',at:now.getTime(),ms:5000})
 }
 // Play time from KONO's corner (once an hour counts): happier, and a little hungrier.
 const playKono=()=>{
  const now=new Date()
  haptic('great')
  logEvent({id:uid('care'),kind:'play',at:now.toISOString()},now)
  setCareMoment({line:PLAY_LINES[now.getSeconds()%PLAY_LINES.length],pose:'/garden/kono/excited.webp',at:now.getTime(),ms:4000});setCelebrateSignal(now.getTime())
 }
 // The island's KONO eats it too (GardenCard's feedSignal): the snack drops in and gets eaten.
 const [feedSignal,setFeedSignal]=useState<{at:number;icon:string}|null>(null)
 const tapTimes=useRef<number[]>([]),highFived=useRef(new Set<string>())
 const petKono=(tapAt=0,onIsland=false)=>{
  const now=new Date()
  // KONO's touch vocabulary (game/haptics): a light tap for a pat, a happy buzz for a snack, a firmer one for play.
  if(!bed.tucked)haptic('tap')
  if(!bed.tucked&&tapAt>0&&!onIsland){const face=document.querySelector('.kono-corner-face > :first-child')??document.querySelector('.kono-mood-face > :first-child');hop(face);floatHearts(face)}
  if(bed.tucked){setCareMoment({line:'Shh… KONO is sleeping. 💤',pose:'/garden/kono/sleep.webp',at:now.getTime()});return}
  // Every tap gets a reaction; a pat is saved at most every ten minutes (see addCareEvent).
  const pat={id:uid('care'),kind:'pet' as const,at:now.toISOString()}
  if(addCareEvent(data.konoCare?.[profile.id],profile.id,pat,now).log.some(e=>e.id===pat.id))void save(d=>({...d,konoCare:{...d.konoCare,[profile.id]:addCareEvent(d.konoCare[profile.id],profile.id,pat,now)}}))
  // Three quick taps tickle; a tap just after finishing something is a high five (once per thing).
  // (tapAt is the tap's own time, on the bar's face or on the island.)
  if(tapAt>0)tapTimes.current=[...tapTimes.current.filter(t=>tapAt-t<1500),tapAt]
  if(tapAt>0&&tapTimes.current.length>=3){tapTimes.current=[];setCareMoment({line:TICKLE_LINES[now.getSeconds()%TICKLE_LINES.length],pose:'/garden/kono/excited.webp',at:now.getTime(),react:'tickle'});return}
  const justDone=ownTasks.filter(t=>t.done&&t.completedAt&&now.getTime()-Date.parse(t.completedAt)<HIGH_FIVE_MS&&!highFived.current.has(t.id)).sort((a,b)=>String(b.completedAt).localeCompare(String(a.completedAt)))[0]
  if(justDone){highFived.current.add(justDone.id);setCareMoment({line:highFiveLine(justDone.title),pose:'/garden/kono/excited.webp',at:now.getTime(),ms:3500,react:'highfive'});setCelebrateSignal(now.getTime());return}
  // Close friends (2+ bond hearts, store/konoBond): a pat sends up a little heart.
  if(bond.level>=HEART_PATS_AT){setCareMoment({line:PAT_HEART_LINES[now.getSeconds()%PAT_HEART_LINES.length],pose:'/garden/kono/happy.webp',at:now.getTime(),react:'heart'});return}
  setCareMoment({line:PET_LINES[now.getSeconds()%PET_LINES.length],pose:'/garden/kono/happy.webp',at:now.getTime()})
 }
 // What KONO would like, in a thought bubble on the island: its next snack when it's hungry (a tap on
 // KONO there feeds it), or a heart when it'd like a pat (not again for ten minutes after one).
 const lastPat=Math.max(0,...careLog.filter(e=>e.kind==='pet').map(e=>Date.parse(e.at)).filter(Number.isFinite))
 const konoNeed=bed.tucked||meters.away?null:meters.full<40&&nextSnack?nextSnack.treat.emoji:meters.happy<45&&careNow.getTime()-lastPat>PET_EVERY_MS?'💗':null
 // Snacks you've earned wait on the island (the next one first); a tap on one feeds it.
 const islandDrops=bed.tucked||meters.away||!nextSnack?[]:[nextSnack,...snacks.filter(s=>s!==nextSnack)].slice(0,3).map(s=>s.treat.emoji)
 const dropTap=()=>{if(!bed.tucked&&nextSnack)feedKono()}
 const islandPat=(tapAt:number)=>{if(!bed.tucked&&meters.full<40&&nextSnack){feedKono();return}petKono(tapAt,true)}
 // Going in (see konoHome above): KONO walks to the door; once it's inside (or after a few seconds, if it
 // can't get there) the island zooms into the doorway and the house opens.
 const enteringRef=useRef(entering),entrySeq=useRef(0)
 useEffect(()=>{enteringRef.current=entering},[entering])
 const openFromDoor=()=>{
  const e=enteringRef.current;if(!e||e.zoom)return
  sfx('door',data.settings.sound)
  if(reduced){setEntering(null);setEnteredHouse(true);setHouseOpen(true);return}
  setEntering({...e,zoom:true})
  window.setTimeout(()=>{setEnteredHouse(true);setHouseOpen(true);window.setTimeout(()=>setEntering(null),120)},780)
 }
 const goIntoHome=(id:string,el:HTMLElement|null)=>{
  const home=homes.find(h=>h.placement.id===id),wrap=islandStageRef.current
  if(!home||!el||!wrap||!islandLive||islandMode!=='view'){setHouseOpen(true);return}
  const r=el.getBoundingClientRect(),w=wrap.getBoundingClientRect()
  const door=homeDoor(home.asset,home.placement),at=++entrySeq.current
  const next={at,...door,ox:(r.left+r.width/2-w.left)/w.width*100,oy:(r.top+r.height*0.72-w.top)/w.height*100,zoom:false}
  enteringRef.current=next;setEntering(next)
  window.setTimeout(()=>{if(enteringRef.current?.at===at)openFromDoor()},6000)
 }
 const tapHome=(id:string,el:HTMLElement)=>{
  if(entering)return
  if(konoHome&&id!==konoHome.placement.id){const label=homes.find(h=>h.placement.id===id)?.asset.label.toLowerCase()??'house';setConfirmation({text:'Make the '+label+' KONO’s home? KONO will move in and go inside.',action:()=>{setHome(id);goIntoHome(id,el)}});return}
  if(!data.konoCare?.[profile.id]?.home)setHome(id)
  goIntoHome(id,el)
 }
 // The island's "KONO's house" tab and KONO's corner go in through KONO's home too, when there is one.
 const openHouse=()=>{const el=konoHome?document.querySelector<HTMLElement>('.build-home-door.is-kono-home'):null;if(el)goIntoHome(konoHome!.placement.id,el);else setHouseOpen(true)}
 const closeHouse=()=>{setHouseOpen(false);if(enteredHouse){setEnteredHouse(false);setLeaveSignal(Date.now())}}
 const konoPose=paintPose(careMoment?.pose??(bed.tucked?'/garden/kono/sleep.webp':meters.away?'/garden/kono/happy.webp':mood.pose),look),konoLine=careMoment?.line??(bed.tucked?ASLEEP_LINE:meters.away?AWAY_LINE:mood.line)
 // The one care action that fits right now (in the bar and in KONO's corner).
 const careAction=bed.tucked?null:bed.canWake?<button type="button" className="kono-feed kono-wake" onClick={wakeUp}><span aria-hidden="true">☀️</span> Wake up</button>
       :bed.canTuck&&(!snacks.length||meters.full>=70)?<button type="button" className="kono-feed kono-tuck" onClick={tuckIn}><span aria-hidden="true">🌙</span> Tuck in</button>
       :nextSnack?<button type="button" className={'kono-feed'+(nextSnack.treat.id===favorite.id?' is-favorite':'')} title={nextSnack.treat.id===favorite.id?'A '+favorite.name+': KONO’s favorite this week!':'KONO’s favorite this week: '+favorite.emoji+' '+favorite.name} onClick={()=>feedKono()}><span aria-hidden="true"><img className="treat-pic" src={treatSrc(nextSnack.treat.emoji)} alt=""/></span> Feed KONO{nextSnack.treat.id===favorite.id&&<span className="kono-fav" aria-label="(its favorite)"> ♥</span>}{snacks.length>1&&<small className="kono-feed-count"><span className="sr-only">, </span>{snacks.length}<span className="sr-only"> snacks</span></small>}</button>
       :null
 // Stickers earned from the plan's history (Decorate › Stickers).
 const earned=earnedStickers({tasks:ownTasks,exams:ownExams,studySessions:data.calendarEvents.filter(e=>e.profileId===profile.id&&e.kind==='study'&&e.subjectId).map(e=>({subjectId:e.subjectId??'',date:e.date})),completionDates:sanctuaryProgress.completionDates,today})
 const earnedKey=STICKERS.filter(t=>earned.has(t.id)).map(t=>t.id).join(',')
 // Decorate › Stickers and Finds: both are placed once earned (finds as "find-" asset IDs).
 const metFriends=friendsMet(careLog),visitor=visitorToday(ownTasks,careLog,today),stamps=stampCard(sanctuaryProgress.completionDates,today),bond=bondLevel(bondPoints(sanctuaryProgress.totalCredits,careLog))
 // KONO as a pet (store/konoPet): growing up, its needs and personality, the day's checklist and its diary.
 const petGrowth=growth(petPoints),petClean=cleanliness(careLog,careNow),petNeeds=needs(meters,petClean,careLog,careNow,bed.canTuck)
 const petMoment=(line:string,ms=3800,pose='/garden/kono/excited.webp')=>{const now=new Date();setCareMoment({line,pose,at:now.getTime(),ms})}
 const petCoins=(id:string,item:string,n:number,line:string)=>{const now=new Date();logEvent({id,kind:'coin',at:now.toISOString(),item,n},now);sfx('coin',data.settings.sound);popNumber(document.querySelector('.kono-coins-open'),'+'+n+' 🪙');coinBurst(document.querySelector('.kono-corner-face')??document.querySelector('.kono-coins-open'));petMoment(line,4500)}
 const bathKono=()=>{const now=new Date();logEvent({id:uid('care'),kind:'bath',at:now.toISOString()},now);sfx('pop',data.settings.sound);petMoment('🫧 Squeaky clean! KONO shakes off the bubbles and sparkles.')}
 const pet:PetInfo={growth:petGrowth,path:petPath,form:evolved.form,forms:[...[evolved.teen,evolved.adult].filter(f=>f!==null),...ancestors(careLog).flatMap(a=>[a.teen,a.form]).filter(f=>f!==null)],look,traits:traits(profile.id,petGen.gen),clean:petClean,
  needs:petNeeds,daily:daily(careLog,ownTasks,careNow),shellCoins:shellCoins(profile.id,today),
  birthday:birthday(careLog),topSnack:topSnack(careLog),hearts:{level:bond.level,title:bond.title},you:profile.name,canTuck:bed.canTuck,
  onBath:()=>bathKono(),
  onFetch:()=>{const now=new Date();logEvent({id:uid('care'),kind:'play',at:now.toISOString()},now);petMoment(['⚽ KONO zooms after the ball and brings it back!','⚽ Fetch! KONO tumbles, then bounces back, so proud.','⚽ KONO catches it mid-air! Again, again!'][now.getSeconds()%3])},
  onArcade:()=>{setCornerOpen(false);openTown('arcade')},
  onShell:()=>petCoins(shellId(today),'shell',shellCoins(profile.id,today),'🐚 KONO found a seashell! '+shellCoins(profile.id,today)+' '+COIN_ICON),
  onClaim:()=>petCoins(dailyBonusId(today),'daily',DAILY_BONUS,'🎁 KONO’s day, all done! '+DAILY_BONUS+' '+COIN_ICON+' for you two.'),
 }
 // A card's ⋯ menu floats over the page now, so a tap anywhere else (or Escape) closes it.
 useEffect(()=>{
  const close=(t:EventTarget|null)=>document.querySelectorAll<HTMLDetailsElement>('details.card-more[open]').forEach(d=>{if(!(t instanceof Node&&d.contains(t)))d.open=false})
  const down=(e:globalThis.PointerEvent)=>close(e.target),key=(e:globalThis.KeyboardEvent)=>{if(e.key==='Escape')close(null)}
  document.addEventListener('pointerdown',down);document.addEventListener('keydown',key)
  return ()=>{document.removeEventListener('pointerdown',down);document.removeEventListener('keydown',key)}
 },[])
 // Back after a few hours: what KONO got up to while you were away (this device remembers when you were last here).
 useEffect(()=>{
  const key='kono-last-seen:'+profile.id,mark=()=>{try{localStorage.setItem(key,String(Date.now()))}catch{/* private mode */}}
  let last=NaN;try{last=Number(localStorage.getItem(key))}catch{/* private mode */}
  const now=new Date(),hours=Number.isFinite(last)&&last>0?(now.getTime()-last)/3_600_000:0
  const tale=hours<AWAY_DAYS*24&&!bed.tucked?awayStory(hours,traits(profile.id,petGen.gen),null,now,profile.id+':'+last):null
  // …and what's waiting: snacks, a family gift, today's seashell (only nice things).
  const story=tale?tale+awayWaiting({snacks:snacks.length,gift:gift?(gift.from||'your family'):null,shell:!careLog.some(e=>e.id===shellId(today))}):null
  mark();const timer=story?window.setTimeout(()=>announce({line:story,pose:'/garden/kono/happy.webp',at:Date.now(),ms:9000}),1500):0
  const onHide=()=>{if(document.visibilityState==='hidden')mark()},beat=window.setInterval(mark,60_000)
  document.addEventListener('visibilitychange',onHide)
  return ()=>{window.clearTimeout(timer);window.clearInterval(beat);document.removeEventListener('visibilitychange',onHide);mark()}
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[profile.id])
 // KONO evolves (Teen, Grown-up): its form is saved once, for good, and KONO shows it off.
 const evolveSave=evolved.save
 useEffect(()=>{if(!evolveSave)return
  const timer=window.setTimeout(()=>{const now=new Date();logEvent(evolveSave,now);const f=konoForm(petGrowth.stage.id,[...careLog,evolveSave],petPath,now).form;if(f){announce({line:evolveLine(f),pose:'/garden/kono/excited.webp',at:now.getTime(),ms:10000});setCelebrateSignal(now.getTime());levelUp(document.querySelector('.wb-island')??document.querySelector('.kono-today'),'NEW FORM!')}},1200)
  return ()=>window.clearTimeout(timer)
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[evolveSave?.id,profile.id])
 // A new stage (Baby → Little one → …) is celebrated once on this device.
 useEffect(()=>{const key='kono-stage:'+profile.id,i=STAGES.indexOf(petGrowth.stage);let was=-1;try{was=Number(localStorage.getItem(key)??'-1')}catch{/* private mode */}
  if(i!==was)try{localStorage.setItem(key,String(i))}catch{/* private mode */}
  if(was<0||i<=was)return
  const timer=window.setTimeout(()=>{const at=Date.now();announce({line:grewLine(petGrowth.stage),pose:'/garden/kono/excited.webp',at,ms:9000});setCelebrateSignal(at)},600)
  return ()=>window.clearTimeout(timer)
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[petGrowth.stage.id,profile.id])
 const decorEarned=new Set([...earned,...[...found.keys()].map(id=>'find-'+id),...[...metFriends.keys()].map(id=>'friend-'+id),...stamps.presents.map(p=>'present-'+p.id),...giftsAt(bond.level).map(g=>'gift-'+g.id)])
 // KONO's coins and KONO Town (store/konoCoins): the shops and the arcade.
 const coins=coinBalance(sanctuaryProgress.totalCredits,careLog)
 // A room style bought goes straight into the house.
 const buyItem=(item:ShopItem)=>{if(item.price>coins)return;const now=new Date();logEvent(buyEvent(uid('buy'),item,now),now);if(item.kind==='room')setRoom(item.id)}
 const blastPaid=(lines:number,streak:number)=>{const now=new Date(),event=blastEvent(careLog,today,lines,streak,now);if(!event)return null;logEvent(event,now);return event.n??0}
 // KONO Teeter Tower in the arcade: block skins owned, today's family board, and posting today's best.
 // (KONO Town works out the skins and the family board itself, so the Teeter rules load with it.)
 const teeterIn={profiles:data.profiles,care:data.konoCare??{},profileId:profile.id,log:careLog,onEvent:(e:CareEvent)=>logEvent(e,new Date())}
 const playedGame=(game:GameId,score:number)=>{const now=new Date(),event=gameEvent(careLog,today,game,score,now);if(!event)return null;logEvent(event,now);return event.n??0}
 // School days off and early releases in the next week (store/schoolHeadsUp); "Got it" hides each one on this device.
 // Your own Home (store/homeLayout): the widgets' order and which are hidden, on this device for this plan.
 const [homeLine,setHomeLine]=useLocalSetting('kono-home-layout:'+profile.id,''),[customizing,setCustomizing]=useState(false)
 const homeLayout=readLayout(homeLine)
 const [schoolSeen,setSchoolSeen]=useLocalSetting('kono-school-heads-up:'+profile.id,'')
 const schoolAhead=schoolChanges(data,profile.id,addDays(today,1),addDays(today,7)).filter(c=>!schoolSeen.split('|').includes(c.key))
 const offeredStickers=STICKERS.filter(t=>stickerOffered(t.id,earned,today)).length,islandEvent=seasonOn(today)
 // The app icon's number: due today plus late (Settings › Notifications can turn it off on this device).
 const [appBadge]=useLocalSetting(APP_BADGE_SETTING,'on')
 const badgeCount=appBadge==='on'?tasks.filter(t=>!t.done&&t.due<=today).length+ownExams.filter(e=>!e.done&&e.due===today).length:0
 useEffect(()=>{showAppBadge(badgeCount)},[badgeCount])
 useEffect(()=>{rememberBadgeChoice(appBadge==='on')},[appBadge])
 useDueNotifications(Boolean(data.settings.browserNotifications),dueNotifyItems,today)
 const [focusRequest,setFocusRequest]=useState<FocusRequest|null>(null),[focusOpen,setFocusOpen]=useState(false)
 // Flags a day as a workload crunch point without any grade-weighting: either three or more
 // undone things land on the same day, or two or more exams do -- exams are heavier than routine
 // homework, so a pair of them alone is worth surfacing even below the generic 3-item threshold.
 const crunchKey='kono-crunch:'+(store.user?.id??'device')+':'+profile.id
 const [crunchDismissed,setCrunchDismissed]=useState(()=>{try{return sessionStorage.getItem(crunchKey)===today}catch{return false}})
 const crunchDays=(()=>{
  const items=[
   ...ownTasks.filter(t=>!t.done).map(t=>({id:t.id,title:t.title,due:t.due,kind:'task' as const})),
   ...data.exams.filter(e=>e.profileId===profile.id&&!e.done).map(e=>({id:e.id,title:e.title,due:e.due,kind:'exam' as const})),
   ...data.calendarEvents.filter(e=>e.profileId===profile.id&&!e.done).map(e=>({id:e.id,title:e.title,due:e.date,kind:'event' as const})),
  ].filter(item=>item.due>today&&item.due<=addDays(today,13)) // today is right there on the page
  const byDay=new Map<string,typeof items>()
  for(const item of items)byDay.set(item.due,[...(byDay.get(item.due)??[]),item])
  return [...byDay.entries()].filter(([,list])=>list.length>=3||list.filter(i=>i.kind==='exam').length>=2).sort(([a],[b])=>a.localeCompare(b))
 })()
 const showCrunch=data.settings.loginDigest!==false&&!crunchDismissed&&crunchDays.length>0
 const dismissCrunch=()=>{setCrunchDismissed(true);try{sessionStorage.setItem(crunchKey,today)}catch{/* Best effort; worst case it reappears next reload today. */}}
 // Items auto-added by a photo scan (K-Quiz's Update-entire-plan and the schedule photo importer
 // both flag entries this way) -- gathered across every collection that can carry the flag so a
 // scan landing items under several different subjects still shows up as one place to check them.
 const needsReviewEntries=[...ownTasks.filter(t=>t.needsReview).map(t=>({key:'tasks' as Collection,entry:t as unknown as Entry})),...data.exams.filter(e=>e.profileId===profile.id&&e.needsReview).map(e=>({key:'exams' as Collection,entry:e as unknown as Entry})),...data.calendarEvents.filter(e=>e.profileId===profile.id&&e.needsReview).map(e=>({key:'calendarEvents' as Collection,entry:e as unknown as Entry}))]
 const reviewDigestKey='kono-review-digest:'+(store.user?.id??'device')+':'+profile.id
 const [reviewDigestDismissed,setReviewDigestDismissed]=useState(()=>{try{return sessionStorage.getItem(reviewDigestKey)===today}catch{return false}})
 const [reviewOpen,setReviewOpen]=useState(false)
 const showReviewDigest=!reviewDigestDismissed&&needsReviewEntries.length>0
 const dismissReviewDigest=()=>{setReviewDigestDismissed(true);try{sessionStorage.setItem(reviewDigestKey,today)}catch{/* Best effort; worst case it reappears next reload today. */}}
 const season=data.studySeasons.find(s=>s.profileId===profile.id&&s.active)
 usePushReminders(data,repository.replacePushQueue,!!store.user&&!store.support)
 // Classmate sharing (Friends in Settings) needs an account; never while KONO support is helping someone.
 const classmatesOn=!!store.user&&!store.support
 useEffect(()=>{if(!incoming&&!urlFlag('new')&&!urlFlag('view'))return;const u=new URL(location.href);for(const k of ['add','title','text','url','new','view'])u.searchParams.delete(k);history.replaceState(null,'',u.toString())},[incoming])
 // Photos on assignments go to the account's private folder when signed in; ones taken offline catch up.
 const photoCloud=useMemo(()=>repository.photoCloud(),[repository]) // Workspace remounts when the account changes
 useEffect(()=>{if(!photoCloud)return;const sync=()=>void uploadPendingPhotos(photoCloud);sync();window.addEventListener('online',sync);return()=>window.removeEventListener('online',sync)},[photoCloud])
 useLinkedCalendars(profile.id,data,save,!store.support)
 useCanvasSync(profile.id,data,save,!store.support)
 // KONO's phone apps: the home-screen widgets and reminders scheduled on the phone (hooks/useNativeApp).
 useNativeApp(data,!isNativeApp()?null:{name:profile.name,next:nextUpList(tasks,today,ownExams).slice(0,3).map(n=>({title:n.step??n.title,why:n.why})),today:{done:ownTasks.filter(t=>t.done&&t.due===today).length,left:ownTasks.filter(t=>!t.done&&t.due<=today).length},kono:{mood:mood.id,line:konoLine,full:meters.full,happy:meters.happy,asleep:meters.asleep,stage:petGrowth.stage.name,form:evolved.form?.name??null,need:petNeeds[0]?{icon:petNeeds[0].icon,label:petNeeds[0].label}:null,pet:null,look,petpet:null}},!store.support)
 const setting=<K extends keyof SettingsData>(key:K,value:SettingsData[K])=>save(d=>({...d,settings:{...d.settings,[key]:value}}))
 // Off by default so a student sharing the app never sees a nav tab meant for a parent managing
 // multiple kids -- turned on from Settings > Family, the same way the schedule-setup flow picker
 // (Work/College/School/Sports) opts into a different kind of setup rather than showing everything.
 // A kid's own plan is a student plan: no parent tools in it, whatever the account's setting.
 const parentMode=data.settings.parentMode===true&&!profile.kidId
 const meAsKid=selfKid(data,profile)
 // Family plans (store/familyPlans): switching plans, and this device's lock to a kid's plan.
 const [planLock,setPlanLock]=useLocalSetting('kono-plan-lock','')
 const [plansOpen,setPlansOpen]=useState(false),[pickupsOpen,setPickupsOpen]=useState(false)
 // "Who's using KONO?" on a shared device: asked once each time KONO opens (not while it's locked).
 const [askWho,setAskWho]=useLocalSetting('kono-ask-who','')
 const [whoOpen,setWhoOpen]=useState(()=>{try{return askWho==='1'&&!sessionStorage.getItem('kono-who-asked')}catch{return false}})
 const closeWho=()=>{setWhoOpen(false);try{sessionStorage.setItem('kono-who-asked','1')}catch{/* asked again next time */}}
 // Another plan opens on Home (its tabs can differ: a kid's plan has no Kids page).
 const goHomeFirst=()=>{const url=new URL(location.href);url.searchParams.set('page','today');history.replaceState(null,'',url)}
 const switchPlan=(id:string)=>{if(planLock&&id!==planLock)return;goHomeFirst();void save(d=>({...d,activeProfileId:id}))}
 const lockedPlan=planLock&&data.profiles.some(p=>p.id===planLock)?planLock:''
 useEffect(()=>{if(lockedPlan&&lockedPlan!==data.activeProfileId)void save(d=>({...d,activeProfileId:lockedPlan}))},[lockedPlan,data.activeProfileId,save])
 // Simple view (Look & feel, per plan; made for kids): bigger text and only Home, Planner and Notes.
 const simpleView=!!profile.simpleView
 // A family plan hides the student pages (Subjects, K-Quiz, Exams) unless Settings › Family turns them on.
 const hiddenPages:string[]=parentMode&&profileKids.length>0&&!profile.kidId&&data.settings.familyStudyTabs!==true?['Subjects','K-Quiz','Exams']:[]
 // A family plan's Home is one Today card, the to-dos and what's coming up; each kid's day is on Kids.
 const familyHome=parentMode&&profileKids.length>0&&!profile.kidId
 // With the study pages on, a family plan keeps the study tools too (the catch-up card, Focus, the weekend week).
 const familyLean=familyHome&&data.settings.familyStudyTabs!==true
 useEffect(()=>{try{if(familyLean)localStorage.setItem('kono-family-home','1');else localStorage.removeItem('kono-family-home')}catch{/* Only a startup hint. */}},[familyLean])
 // In a family's Home the island sits below the day: its engine loads once the island is nearly in view
 // (watched from a moment after opening, once the cards above have arrived) or after a few seconds, and
 // until then it shows its picture.
 // The island tucked into a slim bar on Home (this device, this plan), for a shorter Home; one tap brings it back.
 const [islandMinRaw,setIslandMin]=useLocalSetting('kono-island-min:'+profile.id,''),islandMin=islandMinRaw==='1'
 const [islandNear,setIslandNear]=useState(false),[islandSlot,islandSlotRef]=useState<HTMLDivElement|null>(null)
 const islandLive=!familyLean||islandNear||expanded||islandMode==='decorate'
 useEffect(()=>{if(islandLive||page!=='Sanctuary'||!islandSlot)return;const near=()=>setIslandNear(true),timer=window.setTimeout(near,5000)
  const seen='IntersectionObserver' in window?new IntersectionObserver(list=>{if(list.some(e=>e.isIntersecting))near()},{rootMargin:'200px'}):null
  const watch=window.setTimeout(()=>seen?.observe(islandSlot),1500)
  return ()=>{window.clearTimeout(timer);window.clearTimeout(watch);seen?.disconnect()}},[islandLive,page,islandSlot])
 const visiblePages=pages.filter(p=>!hiddenPages.includes(p)&&(p!=='Kids'||parentMode)&&!(lockedPlan&&p==='Settings')&&(!simpleView||['Today','Planner','Study','Notes','Sanctuary','Settings'].includes(p))&&(p!=='Study'||STUDY_PAGES.some(x=>!hiddenPages.includes(x))))
 const showAcademic=data.settings.scheduleShowAcademic??true
 const showSports=data.settings.scheduleShowSports??true
 const showAppointments=data.settings.scheduleShowAppointments??true
 const categoryVisible=(category:'academic'|'sports'|'appointments')=>category==='academic'?showAcademic:category==='sports'?showSports:showAppointments
 // The family plan's Home and Planner also show what's in each kid's own plan, as that kid's.
 // A kid's plan, the other way round: what the family plan has tagged for them.
 const family=parentMode?familyView(data,profile.id):kidView
 const view=family?.data??data
 const viewTasks=parentMode&&family?.home.size?[...tasks,...view.tasks.filter(t=>family.home.has(t.id))]:tasks
 // Whose things show (Home and Planner, parent mode): Me and each kid, tapped on and off, per device.
 const [hiddenPeopleRaw,setHiddenPeopleRaw]=useLocalSetting('kono-hidden-people:'+profile.id,'')
 const hiddenPeople=new Set(parentMode?hiddenPeopleRaw.split(',').filter(Boolean):[])
 const personShown=(x?:unknown)=>{const ids=(x&&typeof x==='object'?peopleOf(x as {kidId?:string;kidIds?:string[]}):typeof x==='string'?[x]:[]).filter(id=>profileKids.some(k=>k.id===id));return ids.length?ids.some(id=>!hiddenPeople.has(id)):!hiddenPeople.has('me')}
 useEffect(()=>{revealAdded.current=added=>{const hidden=added.filter(x=>!personShown(x));if(!hidden.length)return
  const unhide=new Set<string>();for(const x of hidden){const ids=peopleOf(x).filter(id=>profileKids.some(k=>k.id===id));for(const id of ids.length?ids:['me'])unhide.add(id)}
  setHiddenPeopleRaw([...hiddenPeople].filter(id=>!unhide.has(id)).join(','))
  const whose=[...unhide].map(id=>id==='me'?'your':(profileKids.find(k=>k.id===id)?.name??'their')+'’s').join(' and ')
  const note='Showing '+whose+' things again so “'+(hidden[0].title||'it')+'” is on your calendar.'
  // After the save's own message ("Added …"), which run() sets once the save returns.
  window.setTimeout(()=>setMessage(m=>m?m+' '+note:note),0)}})
 // Tap a name to see only that person's things; tap them again (or Everyone) to see everyone.
 const peopleIds=['me',...profileKids.map(k=>k.id)]
 const onlyShown=peopleIds.filter(id=>!hiddenPeople.has(id)).length===1?peopleIds.find(id=>!hiddenPeople.has(id)):undefined
 const showOnly=(id:string)=>setHiddenPeopleRaw(onlyShown===id?'':peopleIds.filter(x=>x!==id).join(','))
 const myName=profile.name.trim()&&profile.name!=='Learner'?profile.name.trim():'Me'
 // Each name chip shows how many of that person's assignments are still open today (late ones count too).
 const openToday=(id:string)=>viewTasks.filter(t=>!t.done&&t.due<=today&&(id==='me'?!peopleOf(t).some(k=>profileKids.some(x=>x.id===k)):peopleOf(t).includes(id))).length
 // Home › Coming up: birthdays and countdowns in the next six weeks.
 const comingUp=upcomingSpecial(data,profile.id,today,42)
 const peopleFilter=parentMode&&profileKids.length>0?<div className="people-filter" role="group" aria-label="Whose things to show"><button type="button" className="people-filter-all" aria-pressed={!hiddenPeople.size} onClick={()=>setHiddenPeopleRaw('')}><span className="person-avatar" aria-hidden="true">👪</span><span className="person-name">Everyone</span></button>{[{id:'me',name:myName,emoji:profile.avatar??'',photo:profile.photo,color:profile.color??'var(--wb-accent,#c76b8f)'},...profileKids].map(k=><button type="button" key={k.id} aria-pressed={!hiddenPeople.has(k.id)} title={onlyShown===k.id?'Show everyone':'Show only '+k.name} style={{'--kid-color':k.color} as CSSProperties} onClick={()=>showOnly(k.id)}><Avatar className="person-avatar" who={{name:k.name,emoji:k.emoji,photo:k.photo}}/><span className="person-name">{k.name}</span>{openToday(k.id)>0&&<span className="people-filter-count" aria-label={openToday(k.id)+' still open today'}>{openToday(k.id)}</span>}</button>)}</div>:null
 const scheduleClasses=(date:string)=>classOccurrences(view,date).filter(c=>categoryVisible(c.season.category??'academic')&&personShown(c.block.kidId?c.block:c.season))
 const scheduleViewPicker=<div className="schedule-view-picker" role="group" aria-label="Schedule view"><label><input type="checkbox" checked={showAcademic} onChange={e=>void setting('scheduleShowAcademic',e.target.checked)}/> Academics</label><label><input type="checkbox" checked={showSports} onChange={e=>void setting('scheduleShowSports',e.target.checked)}/> Sports</label><label><input type="checkbox" checked={showAppointments} onChange={e=>void setting('scheduleShowAppointments',e.target.checked)}/> Appointments</label></div>
 // Changing page cross-fades with a little slide (the View Transitions API, where the browser has it and
 // motion is on); otherwise it just changes.
 const navigate=(next:Page)=>{
  if(next!==page)sound('tap')
  const go=()=>{const url=new URL(location.href);url.searchParams.set('page',next.toLowerCase());history.pushState(null,'',url);flushSync(()=>{setPage(next);setMore(false);if(next!=='Planner')setAddOpen(false)});window.scrollTo({top:0})}
  const vt=(document as Document&{startViewTransition?:(f:()=>void)=>unknown}).startViewTransition
  if(vt&&next!==page&&document.documentElement.dataset.motion==='full')vt.call(document,go);else go()
 }
 // The navigation's own tabs: Settings opens on its list of sections.
 const openPage=(next:Page)=>{if(next==='Settings')setSettingsTab('Overview');navigate(next)}
 const startFocusSession=(taskId:string,estimatedMinutes?:number,label?:string)=>{
  // Focus is a full-screen timer over whatever page you're on (FocusSession), with this task (or the label).
  setFocusRequest({taskId,estimatedMinutes,requestId:Date.now(),label})
  setFocusOpen(true)
 }
 const timeBlockNotifyItems=kidTimeBlockItems(data,profile.id,today,nowClock)
 useTimeBlockNotifications(Boolean(data.settings.browserNotifications),timeBlockNotifyItems,today,item=>startFocusSession(item.id,item.estimatedMinutes))
 // Opt-in on top of opt-in: parentMode gates the feature entirely, browserNotifications gates
 // notifications generally, and familyEventReminders is the specific "remind me 15 minutes before
 // starts/ends" choice a parent makes under the Kids page's notification row (see KidsPage).
 const familyEventNotifyItems=kidFamilyEventItems(data,profile.id,today)
 useFamilyEventNotifications(parentMode&&Boolean(data.settings.browserNotifications)&&Boolean(data.settings.familyEventReminders),familyEventNotifyItems,today)
 // "Time to leave": events today with a travel time (Planner › event › Travel time).
 useLeaveByNotifications(Boolean(data.settings.browserNotifications),view.calendarEvents.filter(e=>e.profileId===profile.id&&e.date===today&&e.travelMinutes&&e.time).map(e=>({...e,title:(data.kids.find(k=>k.id===e.kidId)?.name?data.kids.find(k=>k.id===e.kidId)!.name+': ':'')+e.title})),today)
 useEffect(()=>{const pop=()=>setPage(pageFromURL());window.addEventListener('popstate',pop);const timer=window.setInterval(()=>{setToday(localDate());setMinute(Math.floor(Date.now()/60000))},30000);return()=>{window.removeEventListener('popstate',pop);clearInterval(timer)}},[])
 // Lists and text bars that move (alive.ts), once the first page is up.
 useEffect(()=>{let stop=()=>{},gone=false;void import('./alive').then(m=>{if(!gone)stop=m.startAlive()}).catch(()=>undefined);return()=>{gone=true;stop()}},[])
 useEffect(()=>{document.documentElement.dataset.motion=reduced?'reduced':'full'},[reduced])
 // Large text scales the page root, so every size set in rem grows with it (most of the app's text; on .workbench
 // alone it only reached the few sizes set in em).
 useEffect(()=>{const root=document.documentElement;if(data.settings.textSize==='large')root.dataset.text='large';else delete root.dataset.text;return()=>{delete root.dataset.text}},[data.settings.textSize])
 // Each page's cards ease in one after another when it opens (no remount, so nothing loses its state).
 const pageScope=useRef<HTMLDivElement>(null)
 useEffect(()=>{stagger(pageScope.current)},[page])
 useEffect(trackPointer,[])
 // Once Home has settled, the other pages' code loads quietly in the background, one per idle moment,
 // so tapping a page opens it at once instead of waiting on a download (slow phones most). The Planner,
 // the next page most people open, goes first, with its calendar.
 useEffect(()=>{
  const queue=[()=>import('./components/PlannerCalendar'),...Object.values(pageCode)]
  // Safari has no requestIdleCallback; a short delay does the same job there.
  const idle=(window as Window&{requestIdleCallback?:Window['requestIdleCallback']}).requestIdleCallback
  let stop=()=>{}
  const next=(first:boolean)=>{
   const load=queue.shift();if(!load)return
   const warm=()=>{void load().catch(()=>undefined).then(()=>next(false))}
   if(idle){const id=idle.call(window,warm,{timeout:first?5000:2000});stop=()=>window.cancelIdleCallback(id)}
   else{const t=setTimeout(warm,first?3000:300);stop=()=>clearTimeout(t)}
  }
  next(true)
  return()=>{queue.length=0;stop()}
 },[])
 // The celebrations load a moment after KONO opens; then KONO's face starts leaning toward your finger.
 useEffect(()=>{let stop=()=>{},gone=false;const t=window.setTimeout(()=>void effects().then(m=>{if(!gone)stop=m.konoLook()}).catch(()=>undefined),1500);return()=>{gone=true;window.clearTimeout(t);stop()}},[reduced])
 // The app's light follows the island's time of day (a soft tint behind the pages; motion-polish.css).
 useEffect(()=>{const hour=new Date().getHours(),part=islandPhase!=='auto'?islandPhase:hour<11?'morning':hour<17?'afternoon':hour<20?'evening':'night';document.documentElement.dataset.daypart=part},[islandPhase,today])
 // KONO hops when something new lands in the plan.
 const taskCount=useRef(ownTasks.length)
 useEffect(()=>{if(ownTasks.length>taskCount.current)hop(document.querySelector('.kono-mood-face > :first-child'));taskCount.current=ownTasks.length},[ownTasks.length])
 useEffect(()=>{const key=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();setSearch(v=>!v)}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)},[])
 // undo: a one-tap action (done, swipe, quick add, overdue) confirms in a bar at the bottom with Undo.
 // snackFor: a just-finished assignment, whose snack the toast offers to feed KONO right away.
 const run=async(action:()=>Promise<boolean>,success:string,undo=false,snackFor?:string)=>{try{ownConfirmation.current=undo;const ok=await action().finally(()=>{ownConfirmation.current=false;if(undo)quietUntil.current=Date.now()+4000});if(ok&&/^(Added|Saved|Created)\b/.test(success))sound('add');if(ok&&undo){setMessage('');const done=snackFor?data.tasks.find(t=>t.id===snackFor):undefined,snack=done?{taskId:done.id,treat:treatFor({...done,done:true})}:undefined;setUndoToast(t=>({text:success,at:(t?.at??0)+1,...(snack?{snack}:{})}))}else setMessage(ok?success:'Not saved yet. Check the save status; your working copy is preserved.')}catch(e){setMessage(e instanceof Error?e.message:'Could not finish. Your work is preserved.')}}
 function startReview(e:CalendarEvent){const k=reviewStart(e).kind;if(k==='cards'){try{sessionStorage.setItem('kono-open-flashcards','1')}catch{/* fine */}navigate('Notes')}else if(k==='quiz')navigate('K-Quiz');else startFocusSession('',sessionMinutes(e),e.title)}
 function finishReview(id:string){void run(()=>save(d=>({...d,calendarEvents:d.calendarEvents.map(e=>e.id===id?{...e,done:true}:e)})),'Review done. Nice work!',true)}
 const [todoEditing,setTodoEditing]=useState('')
 const [undoToast,setUndoToast]=useState<{text:string;at:number;snack?:{taskId:string;treat:Treat}}|null>(null)
 useEffect(()=>{if(!undoToast)return;const t=window.setTimeout(()=>setUndoToast(null),undoToast.snack?10000:7000);return()=>window.clearTimeout(t)},[undoToast])
 // Past their due date and not done (study-plan units move forward on their own, so never show here).
 const onPhone=usePhoneWidth()
 // Sundays and Mondays: last week's full review, unless hidden (the week-ahead card then sums it up).
 // The week in review only once there's a week to look back on (a brand-new plan doesn't open on a row of zeros).
 const reviewShown=!!recap&&recapDay(today)&&recapHiddenFor!==recap.from&&(recap.assignmentsDone>0||recap.studySessions>0||recap.activeDays>0)
 // KONO Town opens over KONO's page (its island and bar are there): from anywhere else, go there first.
 const [isles,setIsles]=useState(false),sail=()=>setIsles(true)
 const openTown=(tab:TownTab)=>{if(page!=='Sanctuary')navigate('Sanctuary');setTownOpen(tab)}
 const openDecorate=()=>{setIslandMode('decorate')}
 // Weekend mode: on Saturday and Sunday the Sanctuary leads with Monday's work and the week's tests.
 const dow=new Date(localDate()+'T12:00:00').getDay(),weekend=dow===0||dow===6,monday=addDays(localDate(),dow===6?2:1)
 const mondayWork=weekend?tasks.filter(t=>!t.done&&t.due===monday):[]
 const [overdueHiddenOn,setOverdueHiddenOn]=useLocalSetting('kono-overdue-hidden:'+profile.id,'')
 const overdue=overdueHiddenOn===localDate()?[]:tasks.filter(t=>!t.done&&t.due<localDate()&&personShown(t)).sort((a,b)=>a.due.localeCompare(b.due))
 const moveToToday=(ids:string[])=>void run(()=>save(d=>({...d,tasks:d.tasks.map(t=>ids.includes(t.id)&&t.profileId===profile.id?{...t,due:localDate(),plannedTime:undefined}:t)})),ids.length===1?'Moved to today.':ids.length+' assignments moved to today.',true)
 // Up next › When?: a time today for it (and today as its day, if it was for later), shown on the card and the Planner.
 const planForToday=(id:string,time:string)=>void run(()=>save(d=>({...d,tasks:d.tasks.map(t=>t.id===id&&t.profileId===profile.id?{...t,plannedTime:time,due:t.due>localDate()?t.due:localDate()}:t)})),'Planned for '+classTime(time)+'. KONO will remind you.',true)
 // The catch-up pile, one a day: the first stays today, the next tomorrow, and so on.
 const spreadOut=(ids:string[])=>void run(()=>save(d=>({...d,tasks:d.tasks.map(t=>{const i=ids.indexOf(t.id);return i>=0&&t.profileId===profile.id?{...t,due:addDays(localDate(),i),plannedTime:undefined}:t})})),'Spread out: one a day from today.',true)
 // "＋ Add" › Type it: saves the assignment or exam exactly as the preview showed it.
 const quickAdd=(g:QuickAddGuess&{link?:string})=>{setAdding(false);if(g.key==='familyTodos'){const t=g.todo??{};void run(()=>save(d=>({...d,familyTodos:[...(d.familyTodos??[]),{id:uid('todo'),profileId:profile.id,title:g.title,done:false,...(t.kidId?{forKidId:t.kidId}:{}),...(g.due?{due:g.due}:{}),...repeatFields(t.repeat,g.due||undefined,t.monthDay)}]})),'Added “'+g.title+'” to the family to-do list.',true);return}if(g.event){const ev=g.event;void quickAddFamilyEvent(g.due,{title:g.title,kind:ev.kind,kidIds:ev.kidIds,time:g.time,endTime:ev.endTime,repeatDays:ev.repeatDays,until:ev.until,...(ev.location?{location:ev.location}:{}),...(ev.travelMinutes?{travelMinutes:ev.travelMinutes}:{}),...(ev.driver?{driver:ev.driver}:{})});return}const id=uid(g.key);void run(()=>save(d=>g.key==='tasks'?{...d,tasks:[...d.tasks,{id,profileId:profile.id,subjectId:g.subjectId,title:g.title,due:g.due,done:false,notes:'',...(g.time?{plannedTime:g.time}:{}),...(g.link?{link:g.link}:{})}]}:{...d,exams:[...d.exams,{id,profileId:profile.id,subjectId:g.subjectId,title:g.title,due:g.due,done:false,notes:'',...(g.link?{link:g.link}:{})}]}),'Added “'+g.title+'” for '+dateLabel(g.due)+'.',true)}
 const overdueCard=<OverdueCard tasks={overdue} subjectName={id=>data.subjects.find(s=>s.id===id)?.name??''} onDone={id=>void run(async()=>{const saved=await save(d=>completeTask(d,id));if(saved)celebrateDone();return saved},'Assignment completed.',true,id)} onMove={moveToToday} onSpread={spreadOut} onLater={()=>setOverdueHiddenOn(localDate())}/>
 const openEditor=(edit:Edit)=>{if(hasDraft&&!editor){try{const old=JSON.parse(localStorage.getItem(draftScope)??'null') as Edit;if(old?.entry?.id===edit.entry.id){if(old.original&&edit.original&&!equal(old.original,edit.original)&&equal(old.entry,old.original)){localStorage.removeItem(draftScope);setHasDraft(false);setEditor(edit);return}setEditor(old);return}}catch{/* Offer a clear replacement choice. */}setConfirmation({text:'You have an unfinished edit. Discard it and open this item? Cancel keeps your draft; use Resume draft to finish it.',action:()=>{localStorage.removeItem(draftScope);localStorage.removeItem(draftScope+':assignment-dates');setHasDraft(false);setEditor(edit)}});return}setEditor(edit)}
 // The Add sheet's tiles use the Planner's chosen day when it's today or later.
 const addDate=page==='Planner'&&selectedDate>today?selectedDate:today
 const create=(key:Collection,date=today,subjectId=subject,seed:Partial<Entry>={} )=>{
  setAdding(false)
  if(key==='studyPlans'){setPlanRequest(n=>n+1);navigate('Planner');return}
  const entry:Entry={id:uid(key),profileId:profile.id,title:'',subjectId:subjectId||'',notes:'',done:false,...seed}
  if(key==='tasks'||key==='exams')entry.due=date
  if(key==='notes')Object.assign(entry,{body:'',date,kind:'note',created:new Date().toISOString(),pinned:true,completed:false,color:'#fff2b4',textColor:'#2f2942',font:'rounded',size:'medium',position:Math.max(0,...notes.map(n=>n.position??0))+1})
  if(key==='calendarEvents')Object.assign(entry,{date,kind:entry.kind??'personal'})
  if(key==='subjects')Object.assign(entry,{name:'',resources:[],color:'#4169a8'})
 if(key==='kids')Object.assign(entry,{name:'',color:nextKidColor(data.kids.filter(k=>k.profileId===profile.id)),emoji:'✿'})
  openEditor({key,entry})
 }
 // Parent mode's fast path (see Calendar's QuickFamilyAdd): saves a calendarEvent directly, bypassing
 // the full EntryEditor and its draft/undo-redo plumbing, since there's nothing here worth drafting.
 // Sanctuary › Today's / Tomorrow's schedule › "＋ Add": saved straight away for that day.
 const quickDay=(date:string,item:QuickDayItem)=>{
  const id=uid(item.key==='calendarEvents'?'event':item.key),base={id,profileId:profile.id,subjectId:item.subjectId,title:item.title,notes:'',done:false}
  const end=item.time?String(Math.min(23,Number(item.time.slice(0,2))+1)).padStart(2,'0')+item.time.slice(2):undefined
  void run(()=>save(d=>item.key==='tasks'?{...d,tasks:[...d.tasks,{...base,due:date,...(item.time?{plannedTime:item.time}:{})}]}
   :item.key==='exams'?{...d,exams:[...d.exams,{...base,due:date}]}
   :{...d,calendarEvents:[...d.calendarEvents,{...base,date,kind:item.eventKind??'personal',...(item.time?{time:item.time,endTime:end}:{})}]}),'Added “'+item.title+'” for '+dateLabel(date)+'.',true)
 }
 // Kids › Make …’s plan: the kid's own plan, opened on Home.
 const makeKidPlan=(kid:Kid)=>{goHomeFirst();void save(d=>{const r=addKidPlan(d,kid);return {...r.data,activeProfileId:r.id}})}
 // Family to-dos, from Home's list and the Planner. Ticking says what happened (a repeat's next turn)
 // with Undo, as do moving and removing one.
 const saveTodos=(fn:(list:FamilyTodo[])=>FamilyTodo[])=>save(d=>({...d,familyTodos:fn(d.familyTodos??[])}))
 // A kid's own plan: the family to-dos their parent made for them.
 const ownKid=profile.kidId?data.kids.find(k=>k.id===profile.kidId):undefined
 const kidTodos=ownKid?(data.familyTodos??[]).filter(t=>t.profileId===ownKid.profileId&&t.forKidId===ownKid.id&&!t.done).sort((a,b)=>(a.due??'9999').localeCompare(b.due??'9999')):[]
 const todoNamed=(id:string)=>(data.familyTodos??[]).find(t=>t.id===id)
 const todoOps:TodoOps={
  tick:(id,on)=>{const t=todoNamed(id);if(!t)return;const next=tickTodo(t,localDate(),on)
   // A kid's chore earns its stars (store/choreStars); unticking takes them back.
   void run(()=>save(d=>{const cur=(d.familyTodos??[]).find(x=>x.id===id);if(!cur)return d;const after=tickTodo(cur,localDate(),on);return {...d,familyTodos:(d.familyTodos??[]).map(x=>x.id===id?after:x),starLog:starsAfterTick(d.starLog??[],cur,after)}}),next.done&&t.forKidId?'Done: “'+t.title+'”. ⭐ +'+starsOf(t)+' for '+(data.kids.find(k=>k.id===t.forKidId)?.name??'them')+'.':next.done?'Done: “'+t.title+'”.':t.done?'“'+t.title+'” is back on the list.':'Done: “'+t.title+'”. Next: '+dateLabel(next.due!)+'.',true)},
  update:(id,changes)=>void run(()=>saveTodos(list=>list.map(x=>x.id!==id?x:withChanges(x,changes))),'Saved “'+changes.title+'”.'),
  remove:id=>void run(()=>saveTodos(list=>list.filter(x=>x.id!==id)),'Removed “'+(todoNamed(id)?.title??'the to-do')+'”.',true),
  skip:(id,on)=>{const t=todoNamed(id);if(!t)return;const next=skipTurn(t,on);void run(()=>saveTodos(list=>list.map(x=>x.id===id?skipTurn(x,on):x)),'Skipped “'+t.title+'” on '+dateLabel(on)+'. Next: '+dateLabel(next.due!)+'.',true)},
  move:(id,date)=>void run(()=>saveTodos(list=>list.map(x=>x.id===id?{...x,due:date}:x)),'Moved “'+(todoNamed(id)?.title??'the to-do')+'” to '+dateLabel(date)+'.',true),
 }
 const tickKidTodo=(id:string)=>todoOps.tick(id)
 // The weekly reset with KONO: its week, whether this week's is done, and what its steps change.
 const resetWeek=resetRange(today),resetThisWeek=resetDone(careLog,resetWeek.from)
 const finishReset=()=>{if(resetDone(data.konoCare?.[profile.id]?.log??[],resetWeek.from))return;const now=new Date();logEvent(resetEvent(resetWeek.from,now),now)}
 const assignTodo=(id:string,kidId:string)=>{const kid=profileKids.find(k=>k.id===kidId);void run(()=>saveTodos(list=>list.map(x=>x.id===id?{...x,forKidId:kidId}:x)),'Gave “'+(todoNamed(id)?.title??'the to-do')+'” to '+(kid?.name??'them')+'.',true)}
 // A to-do opened from search.
 const editingTodo=todoEditing?(data.familyTodos??[]).find(x=>x.id===todoEditing):undefined
 const removeEditingTodo=()=>{todoOps.remove(todoEditing);setTodoEditing('')}
 const saveEditingTodo=(changes:TodoChanges)=>{todoOps.update(todoEditing,changes);setTodoEditing('')}

 // ＋ Add › Type it, several lines at once: everything read is added in one save (one Undo).
 // Talk to KONO (Ask KONO, which reads what was said with quick add's rules): Add saves it (a weekly one
 // as its series), Change opens it in the editor.
 const konoAdd={subjects,people:parentMode?profileKids.map(k=>({id:k.id,name:k.name})):[],
  save:(g:QuickAddGuess)=>{if(g.repeatDates&&g.repeatDates.length>1)quickAddMany(g.repeatDates.map(due=>({...g,due,repeatDates:undefined,repeatLabel:undefined})));else quickAdd(g)},
  edit:(text:string)=>{const v=classifyVoiceInput(text,subjects,today,addDays);create(v.key,v.date,v.subjectId,v.kind?{title:v.title,kind:v.kind}:{title:v.title})}}
 const quickAddMany=(list:QuickAddGuess[])=>{setAdding(false);void run(()=>save(d=>{
  const familyTodos=[...(d.familyTodos??[])],tasks=[...d.tasks],exams=[...d.exams],calendarEvents=[...d.calendarEvents]
  for(const g of list){
   if(g.key==='familyTodos'){const t=g.todo??{};familyTodos.push({id:uid('todo'),profileId:profile.id,title:g.title,done:false,...(t.kidId?{forKidId:t.kidId}:{}),...(g.due?{due:g.due}:{}),...repeatFields(t.repeat,g.due||undefined,t.monthDay)})}
   else if(g.event){const ev=g.event,dates=weekdayDates(g.due,ev.repeatDays,ev.until),recurringId=dates.length?uid('recurring'):undefined
    const base=moveToWhose(d,{id:uid('event'),profileId:profile.id,date:g.due,title:g.title,kind:ev.kind,time:g.time,endTime:ev.endTime,notes:'',done:false,...(ev.location?{location:ev.location}:{}),...(ev.travelMinutes?{travelMinutes:ev.travelMinutes}:{}),...(ev.driver?{driver:ev.driver}:{}),...(recurringId?{recurringId}:{})} as CalendarEvent,profile.id,ev.kidIds)
    calendarEvents.push(base,...dates.map(x=>repeatCopy(base,x,recurringId!)))}
   else if(g.key==='exams')exams.push({id:uid('exams'),profileId:profile.id,subjectId:g.subjectId,title:g.title,due:g.due,done:false,notes:''})
   else tasks.push({id:uid('tasks'),profileId:profile.id,subjectId:g.subjectId,title:g.title,due:g.due,done:false,notes:'',...(g.time?{plannedTime:g.time}:{})})
  }
  return {...d,familyTodos,tasks,exams,calendarEvents}
 }),'Added '+list.length+' things.',true)}
 const quickAddFamilyEvent=async(date:string,payload:Screens.QuickFamilyPayload):Promise<boolean>=>{
  try{
   // Repeats (practice every Tue & Thu): one event per date, linked as a series.
   const dates=weekdayDates(date,payload.repeatDays,payload.until),recurringId=dates.length?uid('recurring'):undefined
   const base=moveToWhose(data,{id:uid('event'),profileId:profile.id,date,title:payload.title,kind:payload.kind,time:payload.time,endTime:payload.endTime,notes:'',done:false,...(payload.driver?{driver:payload.driver}:{}),...(payload.location?{location:payload.location}:{}),...(payload.travelMinutes?{travelMinutes:payload.travelMinutes}:{}),...(recurringId?{recurringId}:{})} as CalendarEvent,profile.id,payload.kidIds)
   const saved=await save(d=>({...d,calendarEvents:[...d.calendarEvents,base,...dates.map(x=>repeatCopy(base,x,recurringId!))]}))
   setMessage(saved?(dates.length?'Added '+(dates.length+1)+' dates to '+(parentMode?'the family':'your')+' calendar.':'Added “'+payload.title+'” to '+(parentMode?'the family':'your')+' calendar.'):'Not saved yet. Check the save status; your working copy is preserved.')
   return saved
  }catch(e){setMessage(e instanceof Error?e.message:'Could not save.');return false}
 }
 const {listening:voiceListening,error:voiceError,toggle:toggleVoiceAdd,supported:voiceSupported}=useSpeechToText(text=>{
  const guess=classifyVoiceInput(text,subjects,today,addDays)
  create(guess.key,guess.date,guess.subjectId,guess.kind?{title:guess.title,kind:guess.kind}:{title:guess.title})
 })
 // KONO's speech bubble: a new sticker or a celebration (the day's greeting is KONO's line in its bar).
 const [konoPhrase,setKonoPhrase]=useState<KonoPhrase|null>(null)
 useEffect(()=>{if(!konoPhrase)return;const timer=setTimeout(()=>setKonoPhrase(null),8000);return()=>clearTimeout(timer)},[konoPhrase])
 // A sticker earned since this device last looked gets KONO's speech bubble. The first look on a device
 // only notes what's already earned, so an older account isn't greeted with a pile of them at once.
 useEffect(()=>{
  const key='kono-stickers-seen:'+profile.id
  let seen:string|null=null
  try{seen=localStorage.getItem(key)}catch{/* Private mode: no announcements. */}
  const now=earnedKey?earnedKey.split(','):[],before=seen===null?null:seen.split(',')
  try{localStorage.setItem(key,[...new Set([...(before??[]),...now])].join(','))}catch{/* Best effort. */}
  const fresh=before?STICKERS.filter(t=>now.includes(t.id)&&!before.includes(t.id)):[]
  if(!fresh.length)return
  const timer=setTimeout(()=>setKonoPhrase({kind:'sticker',text:'New sticker'+(fresh.length>1?'s':'')+': '+fresh.map(t=>t.emoji+' '+t.label).join(', ')+'! Put '+(fresh.length>1?'them':'it')+' on your island in Decorate › Stickers.'}),600)
  return()=>clearTimeout(timer)
 },[earnedKey,profile.id])
 // KONO cheers the moment the last thing due today is checked off (petals and a speech bubble), and
 // throws a bigger party when that finishes the whole week. Only on the change itself, not on opening.
 const dueTodayList=tasks.filter(t=>t.due===today),allDoneToday=dueTodayList.length>0&&dueTodayList.every(t=>t.done)
 const wasAllDone=useRef(allDoneToday)
 useEffect(()=>{
  if(allDoneToday&&!wasAllDone.current){
   const week=weekTotal>=3&&weekDone===weekTotal
   const timer=window.setTimeout(()=>{celebrateDone();setKonoPhrase({kind:'celebration',text:week?'That’s everything for the whole week! KONO is doing a happy dance. 🎉':'All done for today! KONO is so proud of you. 🎉'})},700)
   wasAllDone.current=true
   return()=>window.clearTimeout(timer)
  }
  wasAllDone.current=allDoneToday
 },[allDoneToday,weekDone,weekTotal])
 // KONO's chatter (Settings › Look & feel): soft blips whenever KONO answers something you did.
 const [babbleOn]=useLocalSetting(BABBLE_SETTING,'off')
 // The welcome tour: once per plan on this device, and only while the plan is brand new (nothing ever
 // finished, at most the demo's one assignment, no tests or classes yet), so people already using KONO
 // never see it.
 const [tourDone,setTourDone]=useLocalSetting('kono-tour-done:'+profile.id,'')
 const showTour=!tourDone&&!Object.keys(sanctuaryProgress.completionDates).length&&ownTasks.length<=1&&!ownExams.length&&!subjects.length
 // Every page but Home gets a one-line summary under its name in the header.
 const plural=(n:number,one:string,many=one+'s')=>n+' '+(n===1?one:many)
 const weekEnd=addDays(today,6),dueThisWeek=tasks.filter(t=>!t.done&&t.due>=today&&t.due<=weekEnd).length,eventsThisWeek=data.calendarEvents.filter(e=>e.profileId===profile.id&&e.date>=today&&e.date<=weekEnd&&!e.planFor).length,lateCount=tasks.filter(t=>!t.done&&t.due<today).length
 const openExams=ownExams.filter(e=>!e.done&&e.due>=today).sort((a,b)=>a.due.localeCompare(b.due)),daysTo=(d:string)=>Math.round((Date.parse(d+'T12:00:00')-Date.parse(today+'T12:00:00'))/86400000)
 const pageSummary:Partial<Record<Page,string>>={
  // A family's week is mostly activities: count them too.
  Planner:[parentMode&&eventsThisWeek?plural(eventsThisWeek,'event')+' this week':'',dueThisWeek?plural(dueThisWeek,'thing')+' due this week':parentMode&&eventsThisWeek?'':'Nothing due this week',lateCount?lateCount+' to catch up':''].filter(Boolean).join(' · '),
  Subjects:subjects.length?plural(subjects.length,'class','classes'):'Add your classes to keep each one’s work together',
  Notes:notes.length?plural(notes.length,'note')+(notes.some(n=>n.pinned)?' · '+notes.filter(n=>n.pinned).length+' pinned':''):'Ideas, study notes and reminders',
  Exams:openExams.length?(openExams[0].title+' '+(daysTo(openExams[0].due)===0?'is today':daysTo(openExams[0].due)===1?'is tomorrow':'in '+daysTo(openExams[0].due)+' days')+(openExams.length>1?' · '+(openExams.length-1)+' more coming up':'')):'No tests coming up',
  'K-Quiz':'Turn lectures and notes into practice questions',
  Settings:'How KONO looks, sounds and reminds you',
 }
 const chatterLine=careMoment?.line??konoPhrase?.text
 useEffect(()=>{if(babbleOn==='on'&&chatterLine)void import('./konoBabble').then(m=>m.babble(chatterLine)).catch(()=>undefined)},[careMoment?.at,konoPhrase]) // eslint-disable-line react-hooks/exhaustive-deps -- once per new line
 useEffect(()=>{
  if(wishGranted||wishDone<wish.goal)return
  // Saved and announced together (saving changes the plan, which would cancel a separate timer).
  const timer=setTimeout(()=>{const now=new Date();logEvent(wishEvent(today),now);announce({line:'✨ KONO’s wish came true! Thank you!',pose:'/garden/kono/excited.webp',at:now.getTime(),ms:5000});setCelebrateSignal(now.getTime())},400)
  return ()=>clearTimeout(timer)
 // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when today's wish is first met
 },[wishGranted,wishDone>=wish.goal,today])
 // After a good week a friend comes to visit: saved once for the day (so it's met, and every device
 // shows the same friend) and announced when it arrives.
 const visitSaved=careLog.some(e=>e.id===visitEventId(today))
 useEffect(()=>{
  if(!visitor||visitSaved)return
  const timer=setTimeout(()=>{const now=new Date();logEvent(visitEvent(today,visitor),now);announce({line:visitLine(visitor,!metFriends.has(visitor.id)),pose:'/garden/kono/excited.webp',at:now.getTime(),ms:8000,icon:friendSrc(visitor.id)})},600)
  return ()=>clearTimeout(timer)
 // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when today's visitor first arrives
 },[visitor?.id,visitSaved,today])
 // A new bond heart is announced once on this device (the first look only notes the hearts already there).
 const heartsSeenKey='kono-hearts-seen:'+profile.id
 useEffect(()=>{
  let seen:number|null=null;try{const v=localStorage.getItem(heartsSeenKey);seen=v===null?null:Number(v)}catch{/* storage unavailable */}
  const remember=()=>{try{localStorage.setItem(heartsSeenKey,String(bond.level))}catch{/* storage unavailable */}}
  if(seen===null||!Number.isFinite(seen)||bond.level<=seen){remember();return}
  const timer=setTimeout(()=>{remember();const gift=GIFTS.find(g=>g.level===bond.level);announce({line:bondLine(bond),pose:'/garden/kono/excited.webp',at:Date.now(),ms:8000,...(gift?{icon:giftSrc(gift.id)}:{})})},800)
  return ()=>clearTimeout(timer)
 // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when another heart fills
 },[heartsSeenKey,bond.level])
 // A full stamp card is announced once on this device (the first look only notes the cards already filled).
 const cardsSeenKey='kono-cards-seen:'+profile.id,cardsFilled=Math.floor(stamps.days.length/CARD_SIZE)
 useEffect(()=>{
  let seen:number|null=null;try{const v=localStorage.getItem(cardsSeenKey);seen=v===null?null:Number(v)}catch{/* storage unavailable */}
  const remember=()=>{try{localStorage.setItem(cardsSeenKey,String(cardsFilled))}catch{/* storage unavailable */}}
  if(seen===null||!Number.isFinite(seen)||cardsFilled<=seen){remember();return}
  const timer=setTimeout(()=>{remember();const present=stamps.presents[cardsFilled-1];announce({line:presentLine(present),pose:'/garden/kono/excited.webp',at:Date.now(),ms:8000,...(present?{icon:presentSrc(present.id)}:{})})},700)
  return ()=>clearTimeout(timer)
 // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when another card fills
 },[cardsSeenKey,cardsFilled])
 // New outfits are announced once on this device (the first look only notes what's already earned).
 const outfitsSeenKey='kono-outfits-seen:'+profile.id,unlockedKey=OUTFITS.filter(o=>unlockedOutfitIds.has(o.id)).map(o=>o.id).join(',')
 useEffect(()=>{
  let seen:string|null=null;try{seen=localStorage.getItem(outfitsSeenKey)}catch{/* storage unavailable */}
  const remember=()=>{try{localStorage.setItem(outfitsSeenKey,unlockedKey)}catch{/* storage unavailable */}}
  const fresh=seen===null?undefined:OUTFITS.find(o=>unlockedKey.split(',').includes(o.id)&&!seen.split(',').includes(o.id))
  if(!fresh){remember();return}
  const timer=setTimeout(()=>{remember();setNewsQueue(q=>[...q,{line:'🎁 New outfit for KONO: '+fresh.name+'! Try it on in Decorate › Wardrobe.',pose:'/garden/kono/excited.webp',at:Date.now(),ms:7000}])},600)
  return ()=>clearTimeout(timer)
 },[outfitsSeenKey,unlockedKey])
 // Mirrors FocusSession's own "is the timer actually running" state (see its focusActive) so the
 // island's KONO can sit with the student at the cherry tree for the same stretch, via GardenCard's
 // focusCompanionActive prop.
 const [focusCompanionActive,setFocusCompanionActive]=useState(false)
 const edit=(key:Collection,entry:Entry)=>{const original=records(data,key).find(r=>r.id===entry.id)??entry;openEditor({key,entry:original,original})}
 const patch=(key:Collection,entry:Entry,changes:Partial<Entry>)=>run(()=>save(d=>({...d,[key]:records(d,key).map(r=>r.id===entry.id?{...r,...changes}:r)})),'Changes saved.')
 // Clears needsReview on exactly the entries the "Needs review" modal is currently showing (scoped
 // to this profile, same set as needsReviewEntries below) in one save -- for a scan that flagged a
 // whole page of items, confirming them one at a time is a lot of clicking once you've actually
 // checked the photo against what landed.
 const confirmAllReviews=()=>{
  const ids={tasks:new Set(needsReviewEntries.filter(e=>e.key==='tasks').map(e=>e.entry.id)),exams:new Set(needsReviewEntries.filter(e=>e.key==='exams').map(e=>e.entry.id)),calendarEvents:new Set(needsReviewEntries.filter(e=>e.key==='calendarEvents').map(e=>e.entry.id))}
  return run(()=>save(d=>({...d,
   tasks:d.tasks.map(t=>ids.tasks.has(t.id)?{...t,needsReview:false}:t),
   exams:d.exams.map(e=>ids.exams.has(e.id)?{...e,needsReview:false}:e),
   calendarEvents:d.calendarEvents.map(e=>ids.calendarEvents.has(e.id)?{...e,needsReview:false}:e),
  })),'All items confirmed.')
 }
 // A move on the Planner (drag to a day, an hour, or a longer end) says what changed, with Undo.
 const moved=(key:Collection,entry:Entry,changes:Partial<Entry>,text:string)=>{sound('move');void run(()=>save(d=>({...d,[key]:records(d,key).map(r=>r.id===entry.id?{...r,...changes}:r)})),text,true)}
 const reschedule=(key:Collection,entry:Entry,date:string)=>moved(key,entry,{['due' in entry?'due':'date']:date},'Moved “'+(titleOf(entry)||'it')+'” to '+dateLabel(date)+'.')
 // Planner › Week: an item dropped on an hour (see store/weekDrop for what that means for each kind).
 const planAt=(key:Collection,entry:Entry,day:string,time:string)=>{
  const plan=weekDrop(key,entry,day,time,family?.home.get(entry.id)??profile.id)
  if(plan.kind==='none'){sound('nope');setMessage(plan.why);return}
  if(plan.kind==='move-due'&&!window.confirm(plan.question))return
  if(plan.kind==='session'){const event=plan.event;void run(()=>save(d=>({...d,calendarEvents:[...d.calendarEvents,event]})),'Added '+event.title+' at '+classTime(time)+'.');return}
  moved(key,entry,plan.changes as Partial<Entry>,'Moved “'+(titleOf(entry)||'it')+'” to '+dateLabel(day)+', '+classTime(time)+'.')
 }
 // Planner › Week: an item's bottom edge dragged to a new end. An event gets that end time; an
 // assignment's planned time gets that length (how long the work should take).
 const stretchTo=(key:Collection,entry:Entry,end:string)=>{
  const mins=(t:string)=>Number(t.slice(0,2))*60+Number(t.slice(3,5))
  if(key==='calendarEvents')moved(key,entry,{endTime:end},'Now ends at '+classTime(end)+'.')
  else if(key==='tasks'&&typeof entry.plannedTime==='string')moved(key,entry,{estimatedMinutes:Math.max(15,mins(end)-mins(entry.plannedTime))},'Now ends at '+classTime(end)+'.')
 }
 const toggle=(key:Collection,entry:Entry)=>{if(key==='tasks'){void run(async()=>{const saved=await save(d=>completeTask(d,entry.id));if(saved&&!entry.done){celebrateDone();const clears=entry.due===today&&!ownTasks.some(t=>t.id!==entry.id&&!t.done&&t.due===today);if(data.settings.sound){vibrate(18);sound(clears?'dayDone':'done')}if(clears){
   // completeTask credits completionDates[today] on a profile's very first completion of the day
   // (any task, not just ones due today) -- so "today had no credit yet" is exactly "this is a new
   // study day," computed here instead of watched reactively so it can't race the "today's list is
   // cleared" celebration below for the same click. The rhythm only ever cheers: the week's goal
   // reached, or a lifetime milestone (store/studyRhythm); nothing is ever "broken".
   const moment=rhythmMoment(sanctuaryProgress.completionDates,today)
   if(moment.milestone||moment.weekMet)void import('./confetti').then(m=>m.confetti()).catch(()=>undefined)
   setKonoPhrase(moment.milestone?konoStudyDayMilestone(moment.lifetime):moment.weekMet?konoWeekRhythm():konoCelebration())
   setCelebrateSignal(Date.now())
  }}return saved},entry.done?'Assignment reopened.':'Done: '+titleOf(entry),!entry.done,entry.done?undefined:entry.id);return}const field=key==='notes'?'completed':'done';void patch(key,entry,{[field]:!entry[field]})}
 // Deleting goes straight to Trash with an Undo bar (no "Are you sure?"): a slip is one tap to fix.
 const remove=(key:Collection,entry:Entry)=>{sound('remove');void run(()=>save(d=>removeEntry(d,key,entry.id)),'Moved “'+titleOf(entry)+'” to Trash.',true)}
 const inSeriesOf=(key:Collection,entry:Entry)=>entry.recurringId&&(key==='tasks'||key==='calendarEvents')?(records(data,key) as Entry[]).filter(r=>r.profileId===entry.profileId&&r.recurringId===entry.recurringId):[]
 const removeSeries=(key:Collection,entry:Entry)=>{const recurringId=String(entry.recurringId??''),count=inSeriesOf(key,entry).length;if(!recurringId)return;setConfirmation({text:'Move all '+count+' dates in this series to Trash? Each is trashed independently, so you can restore just one later if you change your mind.',action:()=>void run(()=>save(d=>({...d,[key]:(records(d,key) as Entry[]).filter(r=>!(r.profileId===entry.profileId&&r.recurringId===recurringId))})),'Series moved to Trash.')})}
 const duplicate=(key:Collection,entry:Entry)=>openEditor({key,entry:{...entry,id:uid(key),title:titleOf(entry)+' (copy)',name:key==='subjects'?titleOf(entry)+' (copy)':entry.name,done:false,completed:false,completedAt:undefined,studyPlanId:undefined,unitNumber:undefined}})
 const scheduleExamReview=(entry:Entry)=>{
  const result=planExamReview({profileId:profile.id,subjectId:String(entry.subjectId??''),examTitle:titleOf(entry),due:String(entry.due??''),today,kquizSets:data.kquizSets,flashcardDecks:data.flashcardDecks,calendarEvents:data.calendarEvents})
  if(!result.ok){setMessage(result.message);return}
  void run(()=>save(d=>({...d,calendarEvents:[...d.calendarEvents,...result.events]})),result.message)
 }
 const classColor=(item:ClassOccurrence)=>subjects.find(s=>s.id===item.block.subjectId)?.color??'#c987a2'
 const classDueItems=(item:ClassOccurrence)=>[
  ...(showAcademic?tasks.filter(t=>t.subjectId===item.block.subjectId&&t.due===item.date).map(t=>({id:t.id,title:t.title,kind:'assignment' as const,countdown:countdown(t.due,t.done,today),collection:'tasks' as Collection,entry:t as unknown as Entry})):[]),
  ...(showAcademic?data.exams.filter(e=>e.profileId===profile.id&&e.subjectId===item.block.subjectId&&e.due===item.date).map(e=>({id:e.id,title:e.title,kind:'exam' as const,countdown:countdown(e.due,e.done,today),collection:'exams' as Collection,entry:e as unknown as Entry})):[]),
  ...(showAcademic?notes.filter(n=>n.subjectId===item.block.subjectId&&entryDate(n as unknown as Entry)===item.date).map(n=>({id:n.id,title:n.title,kind:isImportantEntry('notes',n as unknown as Entry)?'exam' as const:isAssignmentKind(n as unknown as Entry)?'assignment' as const:'note' as const,countdown:countdown(entryDate(n as unknown as Entry),Boolean(n.completed),today),collection:'notes' as Collection,entry:n as unknown as Entry})):[]),
  ...data.calendarEvents.filter(e=>e.profileId===profile.id&&e.subjectId===item.block.subjectId&&e.date===item.date&&categoryVisible(eventCategory(e.kind))).map(e=>({id:e.id,title:e.title,kind:isImportantEntry('calendarEvents',e as unknown as Entry)?'exam' as const:'reminder' as const,countdown:countdown(e.date,e.done,today),collection:'calendarEvents' as Collection,entry:e as unknown as Entry})),
 ].sort((a,b)=>a.title.localeCompare(b.title))
 const addForClass=(item:ClassOccurrence,kind:'assignment'|'note'|'exam'|'reminder')=>{
  if(kind==='assignment') return create('tasks',item.date,item.block.subjectId??'')
  if(kind==='note') return create('notes',item.date,item.block.subjectId??'')
  if(kind==='exam') return create('exams',item.date,item.block.subjectId??'')
  return create('calendarEvents',item.date,item.block.subjectId??'',{title:item.block.label+' reminder',kind:'personal'})
 }
 const removeDue=(due:{collection:string;entry:unknown})=>remove(due.collection as Collection,due.entry as Entry)
 const renderClass=(item:ClassOccurrence)=><ClassOccurrenceCard onOpen={()=>setClassSheet(item)} key={item.id} item={item} dueItems={classDueItems(item)} subjectColor={classColor(item)} save={save} draftKey={draftScope} onAdd={kind=>addForClass(item,kind)} onRemoveDue={removeDue}/>
 const renderCompactClass=(item:ClassOccurrence)=><ClassOccurrenceCard compact onOpen={()=>setClassSheet(item)} key={item.id} item={item} dueItems={classDueItems(item)} subjectColor={classColor(item)} save={save} draftKey={draftScope} onAdd={kind=>addForClass(item,kind)} onRemoveDue={removeDue}/>
 const seriesCount=(key:Collection,entry:Entry)=>inSeriesOf(key,entry).length
 // A season ending early: this date and the later ones go to Trash, the earlier ones stay.
 const removeFollowing=(key:Collection,entry:Entry)=>{const recurringId=String(entry.recurringId??''),from=String(entry.due??entry.date??''),later=inSeriesOf(key,entry).filter(r=>String(r.due??r.date??'')>=from);if(!recurringId||!from)return;setConfirmation({text:'Move '+later.length+' date'+(later.length===1?'':'s')+' ('+dateLabel(from)+' and after) to Trash? The earlier ones stay.',action:()=>void run(()=>save(d=>({...d,[key]:(records(d,key) as Entry[]).filter(r=>!(r.profileId===entry.profileId&&r.recurringId===recurringId&&String(r.due??r.date??'')>=from))})),'Moved '+later.length+' to Trash.',true)})}
 // Parent mode gates both independently-toggleable tile features entirely -- a solo student who has
 // never turned parent mode on gets the plain, pre-family tile design no matter what these settings
 // happen to hold, so nothing "kid"-shaped ever surfaces on a personal calendar.
 const showKidBorder=parentMode&&data.settings.familyTileBorders!==false
 const showKidHeader=parentMode&&data.settings.familyTileAvatars!==false
 // Phones: an open assignment can be swiped right to finish it, or left to move it to tomorrow (not
 // study-plan units, which reschedule themselves).
 const card=(key:Collection,entry:Entry,compact=false,inDay=false)=>{
  const record=<RecordCard bud={budOf(data.subjects,String(entry.subjectId??''))} cozy={experience==='cozy'} compact={compact} inDay={inDay} quickEdit={changes=>void patch(key,entry,changes)} collection={key} entry={entry} subjectColor={data.subjects.find(s=>s.id===entry.subjectId)?.color} subject={data.subjects.find(s=>s.id===entry.subjectId)?.name} kid={data.kids.find(k=>k.id===entry.kidId)} alsoKids={peopleOf(entry as {kidId?:string;kidIds?:string[]}).slice(1).flatMap(id=>data.kids.filter(k=>k.id===id))} showKidBorder={showKidBorder} showKidHeader={showKidHeader} seriesCount={seriesCount(key,entry)} edit={()=>edit(key,entry)} remove={()=>remove(key,entry)} removeSeries={()=>removeSeries(key,entry)} removeFollowing={()=>removeFollowing(key,entry)} duplicate={()=>duplicate(key,entry)} toggle={()=>toggle(key,entry)} pin={()=>void patch(key,entry,{pinned:!entry.pinned})} remind={()=>openEditor({key:'calendarEvents',entry:{id:uid('event'),profileId:profile.id,subjectId:String(entry.subjectId??''),title:'Reminder: '+titleOf(entry),date:today,kind:'personal',notes:'From note: '+titleOf(entry),done:false}})} scheduleReview={key==='exams'?()=>scheduleExamReview(entry):undefined} confirmReview={['tasks','exams','calendarEvents'].includes(key)?()=>void patch(key,entry,{needsReview:false}):undefined} startFocus={key==='tasks'&&!entry.done?()=>startFocusSession(entry.id,entry.estimatedMinutes as number|undefined):undefined}/>
  if(!onPhone||key!=='tasks'||entry.done||compact)return <Fragment key={entry.id}>{record}</Fragment>
  return <SwipeRow key={entry.id} onRight={()=>toggle(key,entry)} onLeft={entry.studyPlanId?undefined:()=>void run(()=>save(d=>({...d,tasks:d.tasks.map(t=>t.id===entry.id?{...t,due:addDays(localDate(),1),plannedTime:undefined}:t)})),'Moved “'+titleOf(entry)+'” to tomorrow.',true)}>{record}</SwipeRow>
 }
 const openSettings=(tab:SettingsTab)=>{setSettingsTab(tab);navigate('Settings')}
 // Planner › ＋ Add to my calendar: the one place to add schedules and calendars (see AddToCalendar).
 const openAdd=(choice:AddChoiceId|null=null)=>{setAddChoice(choice);setAddOpen(true);navigate('Planner')}
 // Sanctuary › Getting started: each step is done when the plan shows it, or skipped (remembered per device).
 const startSkipped=new Set(startSkipRaw.split(',').filter(Boolean)),skipStart=(id:string)=>setStartSkipRaw([...startSkipped,id].join(','))
 const startSteps:StartStep[]=[
  {id:'school',title:'Add your school or classes',note:'Pick your school and upload your schedule, so every class is on your calendar.',done:startSkipped.has('school')||data.studySeasons.some(s=>s.profileId===profile.id),action:'Add my school',onAction:()=>openAdd('school')},
  {id:'link',title:'Link Canvas or your Google calendar',note:'Assignments and events come in by themselves and stay up to date.',done:startSkipped.has('link')||readLinked(profile.id).length>0||[...data.tasks,...data.exams,...data.calendarEvents].some(e=>e.profileId===profile.id&&!!e.source),action:'Link a calendar',onAction:()=>openAdd('link')},
  {id:'remind',title:'Turn on reminders',note:'What’s due each morning, and a heads-up before each class.',done:startSkipped.has('remind')||pushOn||data.settings.browserNotifications===true,action:'Turn on reminders',onAction:()=>openSettings('Notifications')},
 ]
 const closeAdd=()=>{setAddOpen(false);setAddChoice(null)}
 // Right after a school schedule is saved: the two other setup steps, once, on the Planner.
 const [justSetUp,setJustSetUp]=useState(false)
 // A kid's team schedule (Family › Teams): the sports setup opens on Games with the kid (and sport) picked.
 const openTeamSchedule=(kidId:string,sport:string)=>{try{const k=draftScope+':sports';localStorage.setItem(k+':kid',JSON.stringify(kidId));localStorage.setItem(k+':tab',JSON.stringify(sport?'games':'practice'));if(sport)localStorage.setItem(k+':sport',JSON.stringify(sport))}catch{/* the setup opens as it was */}openAdd('sports')}
 const setupProps={data,save,fetchCatalog:repository.fetchSchoolCatalog,submitCatalogEntry:repository.submitSchoolCatalogEntry}
 const addChoices:AddChoice[]=[
  {id:'school',icon:'🏫',title:'My school schedule',note:'Middle or high school: pick your school, then upload your class schedule.',render:()=><ScheduleSetup {...setupProps} draftKey={draftScope} only="school" onSaved={()=>{closeAdd();setJustSetUp(true)}}/>},
  {id:'college',icon:'🎓',title:'My college classes',note:'Pick your college term, then upload or type your weekly classes.',render:()=><ScheduleSetup {...setupProps} draftKey={draftScope} only="college"/>},
  {id:'link',icon:'🔗',title:'A calendar link',note:'Google, Apple or Outlook calendars, Canvas, Classroom, Schoology, or a team app like TeamSnap or GameChanger.',render:()=><CalendarImport data={data} save={save}/>},
  {id:'photos',icon:'📸',title:'Photos or screenshots',note:'A planner page, whiteboard, syllabus or a screenshot of dates.',render:()=><UpdatePlanScanner profileId={profile.id} subjects={subjects} kids={profileKids} save={save} onOpenAiSettings={()=>openSettings('Import & export')}/>},
  {id:'pdf',icon:'📄',title:'A PDF of dates',note:'A syllabus, assignment list or class calendar as a PDF.',render:()=><ScheduleImport data={data} save={save}/>},
  {id:'weekly',icon:'🔁',title:'A weekly activity',note:'Lessons, clubs or anything on the same days each week.',render:()=><ScheduleSetup {...setupProps} draftKey={draftScope} only="manual"/>},
  {id:'work',icon:'💼',title:'My work schedule',note:'Shifts you work each week. KONO plans study time around them.',render:()=><WorkSetup data={data} save={save} draftKey={draftScope+':work'}/>},
  {id:'sports',icon:'⚽',title:'A sports season',note:'Practices each week, plus a games schedule you upload.',render:()=><ScheduleSetup {...setupProps} draftKey={draftScope} only="sports"/>},
 ]
 const [weatherOpen,setWeatherOpen]=useState(false)
 const openWeather=()=>setWeatherOpen(true)
 const weatherIcon={rain:'🌧️',snow:'🌨️',wind:'🌬️',cloudy:'☁️',clear:'☀️'}[weather.weather]??'⛅'
 const weatherChip=<button type="button" className="kono-weather-chip" onClick={openWeather} title="Sanctuary weather" aria-label={'Sanctuary weather'+(weather.reading?': '+weather.reading.condition+', '+weather.reading.temperatureF+'°F':'')}><span aria-hidden="true">{weatherIcon}</span>{weather.reading&&data.settings.sanctuaryWeatherMode==='live'&&<small>{Math.round(weather.reading.temperatureF)}°</small>}</button>
 const commands=[...visiblePages.map(p=>({label:'Open '+(p==='Exams'?'Tests':PAGE_LABEL[p]??p),hint:'Page',run:()=>navigate(p)})),{label:'Add a schedule',hint:'Planner',run:()=>openAdd()},...(profileKids.length?[{label:'Out sick or a snow day',hint:'Family',run:()=>setDayOffFor(today)}]:[]),...SETTINGS_TABS.map(tab=>({label:'Settings › '+tab,hint:'Settings',run:()=>openSettings(tab)})),...(store.isAdmin&&!store.support?[{label:'KONO support: all accounts',hint:'Settings',run:()=>openSettings('KONO support')}]:[]),{label:'Sanctuary weather',hint:'Sanctuary',run:openWeather},{label:'Birthdays & countdowns',hint:'Planner',run:()=>setSpecialOpen(true)},...(parentMode?[{label:'Family setup (kids and their activities)',hint:'Kids',run:()=>setFamilySetupOpen(true)}]:[]),{label:'AI helper (API key)',hint:'Settings › Import & export',run:()=>openSettings('Import & export')},...(parentMode?[{label:"Kids' appearance",hint:'Settings › Family',run:()=>openSettings('Family')}]:[]),...(['tasks','notes','exams','calendarEvents','subjects',...(parentMode?['kids'] as const:[])] as Collection[]).flatMap(key=>own(data,key).map(entry=>({label:titleOf(entry),hint:(key==='exams'?'Test':key==='subjects'?'Class':labels[key])+' · '+(()=>{const d=String(entry.due??entry.date??'');return /^\d{4}-\d{2}-\d{2}$/.test(d)?new Date(d+'T12:00:00').toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'}):String(entry.body??entry.notes??'').replace(/<[^>]*>/g,' ')})().slice(0,160),run:()=>edit(key,entry),group:SEARCH_GROUP[key],date:typeof (entry.due??entry.date)==='string'?String(entry.due??entry.date):undefined,kidIds:peopleOf(entry as {kidId?:string;kidIds?:string[]}),done:key==='tasks'||key==='exams'?Boolean(entry.done):undefined}))),
  // The family's to-dos: a match opens the to-do to change it.
  ...(profileKids.length?(data.familyTodos??[]).filter(t=>t.profileId===profile.id&&!t.done).map(t=>({label:t.title,hint:'Family to-do'+(t.due?' · '+dateLabel(t.due):' · any day')+(t.repeat?' · '+repeatLabel(t.repeat).toLowerCase():''),run:()=>setTodoEditing(t.id),group:'To-dos',date:t.due,kidIds:t.forKidId?[t.forKidId]:[]})):[])]
 // Weekly schools (Monday–Friday) keep their one-line label; rotation schools get RotationToday.
 const weeklyDayLabels=(date:string)=>schoolDayLabels({...data,studySeasons:data.studySeasons.filter(s=>s.school?.pattern==='weekly')},date)
 const todayClasses=scheduleClasses(today)
 // Mirrors tomorrowLoose below -- Today's schedule only ever showed recurring classes, so a kid's
 // sports practice, appointment or anything else added straight to today's calendar (not tied to a
 // class subject) was invisible here even though the exact same kind of item already surfaced under
 // Tomorrow's "Also tomorrow". Today gets the same treatment for the same reason.
 const todayLoose=[
  ...viewTasks.filter(t=>!t.done&&t.due===today).map(t=>({key:'tasks' as Collection,entry:t as unknown as Entry,date:t.due})),
  ...view.exams.filter(e=>e.profileId===profile.id&&!e.done&&e.due===today).map(e=>({key:'exams' as Collection,entry:e as unknown as Entry,date:e.due})),
  ...notes.filter(n=>!n.completed&&entryDate(n as unknown as Entry)===today).map(n=>({key:'notes' as Collection,entry:n as unknown as Entry,date:entryDate(n as unknown as Entry)})),
  ...view.calendarEvents.filter(e=>e.profileId===profile.id&&!e.done&&eventOnDate(e,today)).map(e=>({key:'calendarEvents' as Collection,entry:e as unknown as Entry,date:e.date})),
 ].filter(e=>personShown(e.entry)&&(!e.entry.subjectId||!todayClasses.some(c=>c.block.subjectId===e.entry.subjectId)))
  // In time order (untimed last).
  .sort((a,b)=>String((a.entry.time??a.entry.plannedTime)||'99:99').localeCompare(String((b.entry.time??b.entry.plannedTime)||'99:99')))
 const tomorrowClasses=scheduleClasses(tomorrow)
 const tomorrowLoose=[
  ...viewTasks.filter(t=>!t.done&&t.due===tomorrow).map(t=>({key:'tasks' as Collection,entry:t as unknown as Entry,date:t.due})),
  ...view.exams.filter(e=>e.profileId===profile.id&&!e.done&&e.due===tomorrow).map(e=>({key:'exams' as Collection,entry:e as unknown as Entry,date:e.due})),
  ...notes.filter(n=>!n.completed&&entryDate(n as unknown as Entry)===tomorrow).map(n=>({key:'notes' as Collection,entry:n as unknown as Entry,date:entryDate(n as unknown as Entry)})),
  ...view.calendarEvents.filter(e=>e.profileId===profile.id&&!e.done&&eventOnDate(e,tomorrow)).map(e=>({key:'calendarEvents' as Collection,entry:e as unknown as Entry,date:e.date})),
 ].filter(e=>personShown(e.entry)&&(!e.entry.subjectId||!tomorrowClasses.some(c=>c.block.subjectId===e.entry.subjectId)))
  .sort((a,b)=>String((a.entry.time??a.entry.plannedTime)||'99:99').localeCompare(String((b.entry.time??b.entry.plannedTime)||'99:99')))
 // Your day (Home): late work and past-due reminders lead Today; the tabs count what's on each day.
 const pastReminders=data.calendarEvents.filter(e=>e.profileId===profile.id&&!e.done&&e.date<today&&personShown(e)&&tracksDone('calendarEvents',e as unknown as Entry)).sort((a,b)=>a.date.localeCompare(b.date))
 // Home's Notes & reminders: pinned notes first, then the newest (six at most), and reminders for the next
 // week (events made with ＋ Reminder or a note's "Add reminder").
 const homeNotes=notes.filter(n=>!n.completed).sort((a,b)=>Number(Boolean(b.pinned))-Number(Boolean(a.pinned))||String(b.created??'').localeCompare(String(a.created??''))).slice(0,6)
 const homeReminders=data.calendarEvents.filter(e=>e.profileId===profile.id&&!e.done&&e.date>=today&&e.date<=addDays(today,7)&&/^reminder\b|\breminder$/i.test(e.title)).sort((a,b)=>(a.date+(a.time??'')).localeCompare(b.date+(b.time??''))).slice(0,6)
 // The widgets that fit this plan (Customize Home only offers these).
 // On a weekend (and always for a family) the default Today brings back the next 7 days, for planning the week.
 const [sharedTab,setSharedTab]=useLocalSetting('kono-family-shared','todos')
 // Today at a glance: the common marks as drawn icons, anything else (a birthday's emoji) as it is.
 const bitIcon=(e:string)=>{const m=({'📌':'pin','⚠':'alert','📝':'tests','🕒':'clock'} as Record<string,string>)[e];return m?<Icon name={m} size={15}/>:<span aria-hidden="true">{e}</span>}
 const todayList=homeLayout.order.filter(id=>id!=='sanctuary'&&(!homeLayout.hidden.has(id)||(id==='weekAhead'&&(weekend||familyHome)&&isDefault(homeLayout))))
  // The week strip and This week show the same days: when This week is on by default, the strip steps aside.
  .filter((id,_,all)=>id!=='week'||!all.includes('weekAhead')||!isDefault(homeLayout)),todaySideIds:HomeWidget[]=['focus','week','family','comingUp','notes','todos','meals']
 const todayMain=todayList.filter(id=>!todaySideIds.includes(id)),todaySide=todayList.filter(id=>todaySideIds.includes(id))
 const homeAvailable:HomeWidget[]=homeLayout.order.filter(id=>id==='sanctuary'?false:id==='family'?familyHome:id==='todos'?kidTodos.length>0||(parentMode&&profileKids.length>0):id==='meals'?parentMode&&profileKids.length>0&&!profile.kidId:id==='focus'?!familyLean:true)
 const todayCount=overdue.length+pastReminders.length+todayClasses.length+todayLoose.length,tomorrowCount=tomorrowClasses.length+tomorrowLoose.length
 const setupLeft=startSkipped.has('all')?0:startSteps.filter(st=>!st.done).length
 const w:PageContext={store,repository,data,view,profile,experience,islandSetting,simpleView,parentMode,reduced,lockedPlan,releaseLabel,draftScope,today,tasks,viewTasks,ownTasks,notes,subjects,profileKids,plans,recap,classmatesOn,peopleFilter,overdueCard,addChoices,plannerMoreRef,subject,setSubject,subjectTab,setSubjectTab,boardView,setBoardView,selectedDate,setSelectedDate,settingsTab,setSettingsTab,addOpen,addChoice,setAddChoice,recapOpen,setRecapOpen,weekPlanOpen,setWeekPlanOpen,openReset:()=>setResetOpen(true),resetDone:resetThisWeek,planRequest,setPlanRequest,openPrep:setPrepFor,openTalk:()=>setTalkOpen(true),setSpecialOpen,setPickupsOpen,setDayOffFor,setConfirmation,save,run,setting,navigate,openSettings,openAdd,closeAdd,openWeather,create,edit,remove,patch,reschedule,planAt,stretchTo,quickAddFamilyEvent,todoOps:parentMode&&profileKids.length>0?todoOps:undefined,personShown,card,focusOn:(id,m)=>startFocusSession(id,m),hiddenPages,celebrate:celebrateDone,renderClass,renderCompactClass}
 // The light of the day over the whole app (the island's Sanctuary time, or the clock): a warm morning, a
 // golden evening, a cool night (cozy-craft.css).
 const hr=careNow.getHours(),daylight=phase!=='auto'?phase:hr<5||hr>20?'night':hr<9?'morning':hr>16?'evening':'afternoon'
  // The focus console (FocusSession): beside the island when both are on Home (sanctuary-hero), otherwise in
  // its own place in your Home order. Always open: the assignment, the length and Start are in view.
  // Focus: a full-screen timer (FocusSession), opened from Up next, the Focus card, an assignment or a
  // time-block reminder. Closing it ends the session; finishing the assignment from it ticks it off.
  // Up next, time-aware: the free time before the next event or class today, and what fits in it (store/upNext).
  const freeNow=freeWindow([...view.calendarEvents.filter(e=>e.profileId===profile.id&&!e.done&&eventOnDate(e,today)).map(e=>({title:e.title,time:e.time})),...scheduleClasses(today).map(c=>({title:c.block.label,time:c.displayStart??c.block.start}))],nowClock)
  const plainNext=upNext(tasks,ownExams,today),fitNext=plainNext?.task?fitFirst(tasks,today,plainNext.task,freeNow):undefined
  const todayNext=fitNext&&fitNext!==plainNext?.task?{task:fitNext}:plainNext
 // What's up next has the card at the top, and what's done is folded away
 const todayOpen=todayLoose.filter(e=>!e.entry.done&&(overdue.length>0||e.entry.id!==todayNext?.task?.id)),todayDone=viewTasks.filter(t=>t.done&&t.due===today&&personShown(t as unknown as Entry)).map(t=>({key:'tasks' as Collection,entry:t as unknown as Entry}))
  const focusConsole=focusOpen&&<FocusSession subjectName={id=>data.subjects.find(x=>x.id===id)?.name??''} onClose={()=>setFocusOpen(false)} draftKey={draftScope+':focus'} tasks={tasks} notes={notes} focusRequest={focusRequest} onComplete={id=>void run(async()=>{const saved=await save(d=>completeTask(d,id));if(saved)celebrateDone();return saved},'Assignment completed.',true,id)} onSaveNote={body=>save(d=>({...d,notes:[...d.notes,{id:uid('note'),profileId:profile.id,subjectId:'',title:'Study session',body,created:new Date().toISOString(),pinned:true}]}))} onFocusActiveChange={setFocusCompanionActive} onSessionComplete={focusDone} look={look} outfit={shownOutfit??null}/>
 const sceneUp=page!=='Sanctuary'&&islandSetting!=='off'
 return <IconSetContext.Provider value={skin&&iconSetReady===skin?skin:'base'}><div data-daylight={daylight} className={'workbench density-'+(data.settings.density??'comfortable')+' text-'+(data.settings.textSize??'normal')+(simpleView?' is-simple':'')+(sideMini==='1'?' side-mini':'')} data-page={page.toLowerCase()} data-island={islandSetting} data-scene={sceneUp||undefined} data-experience={experience} data-decoration={data.settings.decoration!==false}>
  <a className="skip-link" href="#workspace-main">Skip to content</a>
  {experience==='cozy'?<div className="cozy-navigation"><Sidebar familyOnBar={familyOnBar} hidden={hiddenPages} view={STUDY_PAGES.includes(page)?'Study':page} onView={openPage} profile={profile.name} schoolYear={profile.label} profiles={data.profiles} activeProfileId={profile.id} onProfileChange={switchPlan} onOpenPlans={()=>setPlansOpen(true)} locked={!!lockedPlan} onAdd={()=>setAdding(true)} onMore={()=>setMore(true)} simple={simpleView} weekWeather={weather.reading?.daily??[]} weatherLocation={data.settings.sanctuaryWeatherLocations[profile.id]} music={music} parentMode={parentMode} weatherChip={weatherChip} mini={sideMini==='1'} onToggleMini={()=>setSideMini(sideMini==='1'?'0':'1')} badges={{Today:dueTodayList.filter(t=>!t.done).length}} onSearch={()=>setSearch(true)} dark={dark} onNight={()=>void setting('darkMode',dark?'light':'dark')}/></div>:<aside className="wb-sidebar"><div className="wb-brand-row"><a className="wb-brand" href="?page=today" onClick={e=>{e.preventDefault();navigate('Today')}}><span className="brand-mark" aria-hidden="true"><BrandLogo/><i>✿</i></span><strong>KONO<small>Study Sanctuary</small></strong></a>{weatherChip}</div><div className="wb-tabs-label">Notebook tabs</div><nav aria-label="Main navigation">{visiblePages.filter(p=>!STUDY_PAGES.includes(p)).map(p=><button key={p} aria-current={page===p||(p==='Study'&&STUDY_PAGES.includes(page))?'page':undefined} onClick={()=>openPage(p)}><span className="wb-nav-icon">{p==='Trash'?<span aria-hidden="true">↶</span>:<NavIcon name={p} experience={experience}/>}</span><span>{PAGE_LABEL[p]??p}</span></button>)}</nav><div className="sidebar-music-slot"><MusicPlayer controller={music} compact/></div><label className="wb-profile"><span className="wb-profile-title">{profile.label}</span>Study profile<select value={profile.id} onChange={e=>switchPlan(e.target.value)}>{data.profiles.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select></label></aside>}
  <main id="workspace-main">{!sceneUp&&<AccountBanners store={store} quiet={page!=='Today'&&page!=='Settings'}/>}<header className="wb-header"><div><small>{page==='Today'||(page==='Planner'&&sceneUp)?new Date(today+'T12:00:00').toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'}):profile.label}</small><div className="wb-title-row">{experience==='cozy'&&<span className="page-title-icon" data-tab={page} aria-hidden="true"><NavIcon name={page as Parameters<typeof NavIcon>[0]['name']}/></span>}<h1>{PAGE_TITLE[page]??page}{experience==='cozy'&&<span className="cozy-heading-flower" aria-hidden="true">❀</span>}</h1>{page==='Today'&&weather.reading&&weather.reading.daily.length>0&&<div className="wb-header-weather"><WeekWeather days={weather.reading.daily} location={data.settings.sanctuaryWeatherLocations[profile.id]}/></div>}</div>{page!=='Sanctuary'&&page!=='Today'&&!sceneUp&&pageSummary[page]&&<p className="wb-page-summary">{pageSummary[page]}</p>}<SaveStatus store={store}/></div><div className="wb-toolbar">{page==='Today'&&setupLeft>0&&<button type="button" className={'setup-chip'+(setupOpen?' is-open':'')} aria-expanded={setupOpen} onClick={()=>setSetupOpen(v=>!v)}><Icon name="sparkle" size={18} className="btn-glyph"/> Set up<span className="setup-chip-kono"> KONO</span> · {startSteps.length-setupLeft}/{startSteps.length}</button>}{needsReviewEntries.length>0&&<button type="button" className="needs-review-nav-badge" onClick={()=>setReviewOpen(true)}>🚩 {needsReviewEntries.length} to review</button>}<button className="wb-icon-able" title="Search" onClick={()=>setSearch(true)}><ActionIcon name="search"/><span className="wb-btn-label">Search</span></button><button className={'primary header-add'+(ownTasks.some(t=>!t.done)?'':' is-inviting')} onClick={()=>setAdding(true)}>＋ Add</button>{voiceListening&&<button className="voice-add-button is-listening" onClick={toggleVoiceAdd} aria-pressed="true" aria-label="Stop voice input"><span className="kono-mic-face" aria-hidden="true"><img src="/garden/kono/excited.webp" alt=""/></span>Listening…</button>}<details className="header-more" ref={headerMoreRef}><summary aria-label="More">⋯</summary><div className="header-more-menu" onClick={e=>{if((e.target as HTMLElement).closest('button')&&headerMoreRef.current)headerMoreRef.current.open=false}}>{page==='Sanctuary'&&islandSetting==='full'&&!islandMin&&!expanded&&<div className="wb-scene-controls header-island-controls"><label className="wb-scene-time" title="Sanctuary time"><span aria-hidden="true">🕐</span><select aria-label="Sanctuary time" value={phase} onChange={e=>setPhase(e.target.value as typeof phase)}>{['auto','morning','afternoon','evening','night'].map(p=><option key={p} value={p}>{p==='auto'?'Live time':p[0].toUpperCase()+p.slice(1)}</option>)}</select></label>{islandMode==='view'&&islandZoom!==1&&<button type="button" className="wb-island-reset" onClick={resetIslandView}>Reset zoom</button>}{islandMode==='view'&&<button type="button" className="wb-scene-photo" title="Island photo" aria-label="Take a photo of your island" onClick={()=>setPhotoStage(islandStageRef.current)}><KonoIcon name="camera"/></button>}{!expanded&&islandMode==='view'&&<button type="button" className="wb-scene-hide" title="Tuck the island away" aria-label="Minimize the island" onClick={()=>setIslandMin('1')}><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/></svg></button>}<button type="button" className="wb-scene-expand" title={expanded?'Close full screen':'Expand'} onClick={()=>setExpanded(v=>!v)}><KonoIcon name={expanded?'close':'expand'}/><span className="wb-btn-label">{expanded?'Close full screen':'Expand'}</span></button></div>}
     <button type="button" title="Undo" disabled={!repository.canUndo} onClick={()=>void run(repository.undo,'Undone. Earned progress is kept.')}><ActionIcon name="undo"/>Undo</button>
     <button type="button" title="Redo" disabled={!repository.canRedo} onClick={()=>void run(repository.redo,'Redone.')}><ActionIcon name="redo"/>Redo</button>
     {voiceSupported&&!voiceListening&&<button type="button" className="voice-add-menu" onClick={toggleVoiceAdd} title="Speak an assignment, exam, note or appointment — it opens in the right editor to review"><span className="kono-mic-face" aria-hidden="true"><img src={mood.pose} alt=""/></span>Add by voice</button>}
     {music.enabled&&<button type="button" className="header-more-music" onClick={music.toggle}><span aria-hidden="true">{music.playing?'Ⅱ':'♪'}</span>{music.playing?'Pause music':'Play music'}</button>}
     {experience==='cozy'&&<button type="button" title="Trash" onClick={()=>navigate('Trash')}><ActionIcon name="trash"/>Trash</button>}
     <p className="header-more-account">{store.user?'Signed in as '+store.user.email:'Saved on this device'}</p>
    </div></details></div>{konoPhrase&&islandSetting!=='off'&&<div className="kono-speech-bubble" role="status"><img src={konoPhrase.kind==='sticker'||konoPhrase.kind==='milestone'||konoPhrase.kind==='celebration'?'/garden/kono/excited.webp':mood.pose} alt="" aria-hidden="true"/><p>{konoPhrase.text}</p><button type="button" aria-label="Dismiss" onClick={()=>setKonoPhrase(null)}>×</button></div>}{voiceError&&<p role="alert" className="voice-add-error">{voiceError}</p>}</header>
   {sceneUp&&page==='Today'&&<DayHero palette={paletteNow} dark={dark} hour={Number(nowClock.slice(0,2))} name={myName==='Me'?'':myName} line={overdue.length?(overdue.length===1?'One thing to catch up on, whenever you’re ready.':overdue.length+' things to catch up on. One at a time.'):mood.line} due={dueTodayList.length} done={dueTodayList.filter(t=>t.done).length} coins={coins} coinLabel={'KONO Town: '+coinText(Math.max(0,coins))} wide={!onPhone} onKono={()=>navigate('Sanctuary')} onTown={()=>openTown('shops')}/>}
   {sceneUp&&page!=='Today'&&page!=='Planner'&&<PageHero palette={paletteNow} dark={dark} hour={Number(nowClock.slice(0,2))} spot={page==='Kids'?'family':page==='Subjects'?'classes':page==='Study'||STUDY_PAGES.includes(page)?'study':'settings'} line={pageSummary[page]} wide={!onPhone} onKono={()=>navigate('Sanctuary')}/>}
   {sceneUp&&page==='Planner'&&<DayHero palette={paletteNow} dark={dark} hour={Number(nowClock.slice(0,2))} name="" title={(pageSummary.Planner??'').split(' · ')[0]} line={(pageSummary.Planner??'').split(' · ').slice(1).join(' · ')} due={0} done={0} coins={0} coinLabel="" wide={!onPhone} onKono={()=>navigate('Sanctuary')} onTown={()=>openTown('shops')}><TalkBar onOpen={()=>setTalkOpen(true)}/></DayHero>}
   <div ref={pageScope} className="wb-page">
   {/* Under the picture, where there is one. */}
   {sceneUp&&<AccountBanners store={store} quiet={page!=='Today'&&page!=='Settings'}/>}
   <SaveStatusToast message={message} saved={savedToast} dismiss={dismissMessage}/>
   {plansOpen&&<Suspense fallback={null}><PlanSwitcher data={data} save={save} close={()=>setPlansOpen(false)} lockedTo={lockedPlan} setLock={setPlanLock} onSwitch={switchPlan} askWho={askWho==='1'} setAskWho={on=>{setAskWho(on?'1':'');try{sessionStorage.setItem('kono-who-asked','1')}catch{/* fine */}}} onSetUpFamily={()=>{void setting('parentMode',true);navigate('Kids')}}/></Suspense>}
   {talkOpen&&<Modal title="Talk to KONO" close={()=>setTalkOpen(false)}><AskKono data={data} today={today} name={profile.name} pose={konoPose} onClose={()=>setTalkOpen(false)} adder={konoAdd} startAdding/></Modal>}
   {prepFor&&(()=>{const exam=data.exams.find(e=>e.id===prepFor&&e.profileId===profile.id);return exam?<Suspense fallback={null}><TestPrep data={data} profileId={profile.id} exam={exam} today={today} nowClock={nowClock} subject={data.subjects.find(s=>s.id===exam.subjectId)?.name} save={save} close={()=>setPrepFor(null)} onMakeSet={()=>navigate('K-Quiz')} onPractice={()=>{try{sessionStorage.setItem('kono-open-flashcards','1')}catch{/* fine */}navigate('Notes')}}/></Suspense>:null})()}
   {pickupsOpen&&<Suspense fallback={null}><Pickups data={view} profileId={profile.id} today={today} close={()=>setPickupsOpen(false)} onOpen={e=>edit('calendarEvents',e as unknown as Entry)}/></Suspense>}
   {whoOpen&&!lockedPlan&&<Suspense fallback={null}><WhoIsUsing data={data} close={closeWho} onPick={switchPlan}/></Suspense>}
   {classSheet&&<Suspense fallback={null}><ClassSheet item={classSheet} data={data} today={today} close={()=>setClassSheet(null)} onAdd={(kind,date,subjectId)=>create(kind,date,subjectId)} onToggleTask={id=>{const t=data.tasks.find(x=>x.id===id);if(t)toggle('tasks',t as unknown as Entry)}} onOpenNote={id=>{const n=data.notes.find(x=>x.id===id);if(n)edit('notes',n as unknown as Entry)}} onOpenSubject={id=>{setSubject(id);setSubjectTab('Assignments');navigate('Subjects')}}/></Suspense>}
   {undoToast&&<div className={'undo-toast'+(undoToast.snack?' has-snack':'')} role="status" key={undoToast.at} style={{'--toast-ms':(undoToast.snack?10000:7000)+'ms'} as CSSProperties}><span className="undo-toast-icon" aria-hidden="true">{/Trash/.test(undoToast.text)?'🗑':/^Moved|^Now ends/.test(undoToast.text)?'↪':/^Undone|^Redone/.test(undoToast.text)?'↩':/^Added/.test(undoToast.text)?'＋':'✓'}</span><span className="undo-toast-text">{undoToast.text}{undoToast.snack&&islandSetting!=='off'&&meters.asleep&&<small className="undo-toast-snack"> · KONO earned {undoToast.snack.treat.emoji} for the morning</small>}</span>{repository.canUndo&&<button type="button" className="undo-toast-undo" onClick={()=>{setUndoToast(null);void run(repository.undo,'Undone.')}}>Undo</button>}<button type="button" className="undo-toast-close" aria-label="Dismiss" onClick={()=>setUndoToast(null)}>×</button>{undoToast.snack&&<div className="undo-toast-rewards">{islandSetting!=='off'&&!meters.asleep&&<button type="button" className="undo-toast-feed" aria-label={'Feed KONO the '+undoToast.snack.treat.name+' you earned'} onClick={()=>{const id=undoToast.snack!.taskId;setUndoToast(null);feedKono(id)}}><span aria-hidden="true">{undoToast.snack.treat.emoji}</span> Feed KONO</button>}<button type="button" className="undo-toast-shop" aria-label={'+'+PER_FINISHED+' coins, '+coinText(Math.max(0,coins))+'. Spend them in KONO Town'} onClick={()=>{setUndoToast(null);openTown('shops')}}><span aria-hidden="true">🪙</span> +{PER_FINISHED} · Shop</button></div>}<i className="undo-toast-timer" aria-hidden="true"/></div>}
   {/* The due-soon digest is gone: Up next and Then on Today, and the calendar itself, say what's due. */}
   {(page==='Today'||page==='Planner')&&schoolAhead.length>0&&<div className="wb-notice school-heads-up" role="status"><div><strong>📅 Coming up at school</strong><ul>{schoolAhead.map(c=><li key={c.key}><b>{changeTitle(c)}</b>{changeDetail(c)?' · '+changeDetail(c):''}</li>)}</ul></div><button onClick={()=>setSchoolSeen([...schoolSeen.split('|').filter(Boolean).slice(-30),...schoolAhead.map(c=>c.key)].join('|'))}>Got it</button></div>}
   {showCrunch&&page==='Today'&&<div className="wb-notice crunch-digest" role="status"><div><strong>{crunchDays.length===1?'A busy day is':'Busy days are'} coming up</strong><ul>{crunchDays.slice(0,3).map(([day,list])=><li key={day}>{day===tomorrow?'Tomorrow':new Date(day+'T12:00:00').toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'})}: {list.length} thing{list.length===1?'':'s'} on{list.filter(i=>i.kind==='exam').length>1?' (multiple exams)':''}</li>)}</ul>{crunchDays.length>3&&<small>+{crunchDays.length-3} more busy day{crunchDays.length-3===1?'':'s'}</small>}</div><button onClick={dismissCrunch}>Got it</button></div>}
   {showReviewDigest&&<div className="wb-notice review-digest" role="status"><div><strong>{needsReviewEntries.length} item{needsReviewEntries.length===1?'':'s'} from a scanned photo need{needsReviewEntries.length===1?'s':''} a check</strong><small>Added automatically — make sure each one is correct.</small></div><button className="primary" onClick={()=>setReviewOpen(true)}>Review now</button><button onClick={dismissReviewDigest}>Later</button></div>}
   {hasDraft&&!editor&&<div className="wb-notice">You have an unfinished draft.<button onClick={()=>{try{const draft=JSON.parse(localStorage.getItem(draftScope)??'null') as Edit;if(!draft||!collections.includes(draft.key)||draft.entry.profileId!==profile.id)throw Error('Invalid draft');setEditor(draft)}catch{setMessage('This draft could not be opened.')}}}>Resume draft</button><button onClick={()=>{setConfirmation({text:'Discard this unfinished draft?',action:()=>{localStorage.removeItem(draftScope);localStorage.removeItem(draftScope+':assignment-dates');setHasDraft(false)}})}}>Discard draft</button></div>}
   {(page==='Today'||page==='Sanctuary')&&<div className={'home-grid home-widgets'+(parentMode&&profileKids.length?' is-parent':'')+(islandSetting!=='full'?' no-island':'')+(page==='Sanctuary'?' is-kono-page':' is-today')}>
    {page==='Today'&&<>{classmatesOn&&<SharedWithMe repository={repository} data={data} save={save}/>}
    {setupOpen&&setupLeft>0&&<GettingStarted steps={startSteps} onSkip={skipStart} onHide={()=>{skipStart('all');setSetupOpen(false)}}/>}
    {resetWeek.weekend&&!resetThisWeek&&<section className="wb-panel focus-launch reset-launch" aria-label="Weekly reset"><img className="focus-launch-kono" src="/garden/kono/happy.webp" alt="" aria-hidden="true" width={64} height={64}/><div><h2>Weekly reset with KONO</h2><p className="wb-muted">A few minutes: last week, leftovers, and next week{parentMode&&profileKids.length?' for everyone':''}. +15 🪙</p></div><button type="button" className="primary" onClick={()=>setResetOpen(true)}>Start</button></section>}
    {reviewShown&&recap&&<div className="wb-panel week-recap-sunday"><WeekRecap recap={recap} onPlanWeek={openWeekPlan} onDismiss={()=>setRecapHiddenFor(recap.from)}/></div>}
    {parentMode&&!profileKids.length&&<section className="wb-panel family-setup-card" aria-label="Set up your family"><h2>👪 Set up your family</h2><p className="wb-muted">Add your kids and their weekly activities in about two minutes.</p><button type="button" className="primary" onClick={()=>setFamilySetupOpen(true)}>Start</button></section>}
</>}
    {/* Your own Home (✏️ Customize Home, store/homeLayout): the widgets in your order, hidden ones left out. */}
    {/* Today in two columns on a wide screen (one on a phone): what to do, then the week, the kids and the rest.
     * KONO's page is just the island. */}
    {(page==='Sanctuary'?[['sanctuary' as HomeWidget]]:[todayMain,todaySide]).map((ids,col)=><div key={col} className={page==='Sanctuary'?'today-col is-plain':'today-col '+(col?'today-side':'today-main')}>
     {page==='Today'&&col===1&&<TodayThen items={thenList(tasks.filter(t=>t.due>tomorrow),ownExams,today,overdue.length?undefined:todayNext?.task?.id??todayNext?.exam?.id)} today={today} subjectName={id=>data.subjects.find(x=>x.id===id)?.name??''} onFocus={(id,m)=>startFocusSession(id,m)} onStudy={label=>startFocusSession('',undefined,label)} onDone={id=>void run(async()=>{const saved=await save(d=>completeTask(d,id));if(saved)celebrateDone();return saved},'Assignment completed.',true,id)}/>}
     {page==='Today'&&col===0&&<TodayTop bud={budOf(data.subjects,todayNext?.task?.subjectId??'')} color={data.subjects.find(x=>x.id===todayNext?.task?.subjectId)?.color} hour={Number(nowClock.slice(0,2))}
     overdue={overdue.length&&(!familyLean||lateOpen)?<OverdueCard tasks={overdue} subjectName={id=>data.subjects.find(x=>x.id===id)?.name??''} onDone={id=>void run(async()=>{const saved=await save(d=>completeTask(d,id));if(saved)celebrateDone();return saved},'Assignment completed.',true,id)} onMove={moveToToday} onSpread={spreadOut} onLater={()=>setOverdueHiddenOn(localDate())} onFocus={(id,m)=>startFocusSession(id,m)}/>:null}
     family={parentMode&&profileKids.length?<Suspense fallback={null}><RidesToday data={view} profileId={profile.id} today={today} now={nowClock} me={myName} onWeek={()=>setPickupsOpen(true)} onOpen={e=>edit('calendarEvents',e as unknown as Entry)} onSetDriver={(ids,driver)=>void run(()=>save(d=>({...d,calendarEvents:d.calendarEvents.map(e=>ids.includes(e.id)?{...e,driver:driver||undefined}:e)})),driver?driver+' is driving.':'Driver cleared.')}/></Suspense>:null}
     review={reviewNow?{test:reviewNow.title.replace(/^Review: /,''),time:reviewNow.time,step:reviewNow.notes||'Review your notes',startLabel:reviewStart(reviewNow).label,onStart:()=>startReview(reviewNow),onDone:()=>finishReview(reviewNow.id)}:null}
     next={todayNext} free={freeNow} firstStep={parentMode||profile.kidId?null:!data.studySeasons.some(x=>x.profileId===profile.id)&&!subjects.length?{kind:'classes',onAction:()=>openAdd('school')}:!data.tasks.some(t=>t.profileId===profile.id)&&!ownExams.length?{kind:'homework',onAction:()=>setAdding(true),onPhoto:()=>openAdd('photos')}:null} subjectName={id=>data.subjects.find(x=>x.id===id)?.name??''} today={today} onFocus={(id,m)=>startFocusSession(id,m)} onStudy={label=>startFocusSession('',undefined,label)}
     onDone={id=>void run(async()=>{const saved=await save(d=>completeTask(d,id));if(saved)celebrateDone();return saved},'Assignment completed.',true,id)} onPlan={planForToday} onSteps={id=>{const t=tasks.find(x=>x.id===id);if(t){try{sessionStorage.setItem('kono-open-steps',id)}catch{/* fine */}edit('tasks',t as unknown as Entry)}}}/>}
     {ids.map(id=><Fragment key={id}>
    {id==='week'&&<WeekAhead strip today={today} profileId={profile.id} data={data} monday={monday} recap={null} tasks={tasks} exams={ownExams} onPlan={openWeekPlan} onOpenDay={date=>{setSelectedDate(date);navigate('Planner')}} mondayWork={null}/>}
    {id==='sanctuary'&&<div className="sanctuary-hero"><div className="sanctuary-stage">
    {showTour&&islandSetting==='full'&&<Suspense fallback={<TourPlaceholder/>}><WelcomeTour family={parentMode} onAdd={()=>setAdding(true)} onDone={()=>setTourDone('1')}/></Suspense>}
    {islandSetting!=='full'?null
    :islandMin&&islandMode==='view'&&!expanded?<Suspense fallback={null}><IslandMini paint={look} asleep={bed.tucked||meters.asleep} onArcade={()=>openTown('arcade')} onShow={()=>setIslandMin('')} onTalk={()=>setCornerOpen(true)} onAsk={()=>setAskOpen(true)} onPat={()=>petKono()}/></Suspense>
    :<section className={'wb-island '+(expanded?'is-expanded':'')+(walking&&islandMode==='view'?' is-walking':'')} data-kono-need={konoNeed??undefined} data-phase={islandPhase==='auto'?autoIslandPhase():islandPhase}><div className="wb-scene-toolbar"><div className="wb-scene-left"><nav className="island-mode-tabs" aria-label="Sanctuary view" hidden={walking&&islandMode==='view'}>{islandMode==='view'&&<button type="button" className="wb-scene-walk" onClick={()=>{resetIslandView();setWalking(true)}}><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/></svg> Walk</button>}{islandMode==='view'&&<button type="button" className="wb-scene-3d" aria-haspopup="dialog" onPointerDown={()=>void import('./components/world3d/World3D')} onClick={()=>setWorld3d(true)}><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z M4 7.5l8 4.5 8-4.5 M12 12v9" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/></svg> 3D island</button>}{islandMode==='view'&&<button type="button" className="wb-scene-explore" aria-haspopup="dialog" onClick={sail}><KonoIcon name="map"/> Explore</button>}{islandMode==='decorate'?<button type="button" aria-pressed="true" onClick={()=>setIslandMode('view')}>✓ Done decorating</button>:<button type="button" aria-pressed="false" onClick={()=>{setDecorateStart(undefined);openDecorate()}}><KonoIcon name="decorate"/> Decorate</button>}{islandMode==='view'&&<button type="button" className="wb-scene-arcade" title="Arcade: KONO Flow, candy crush and more" aria-haspopup="dialog" onClick={()=>openTown('arcade')}><KonoIcon name="arcade"/> Arcade</button>}</nav></div>{expanded&&<div className="wb-scene-controls"><label className="wb-scene-time" title="Sanctuary time"><span aria-hidden="true">🕐</span><select aria-label="Sanctuary time" value={phase} onChange={e=>setPhase(e.target.value as typeof phase)}>{['auto','morning','afternoon','evening','night'].map(p=><option key={p} value={p}>{p==='auto'?'Live time':p[0].toUpperCase()+p.slice(1)}</option>)}</select></label>{islandMode==='view'&&islandZoom!==1&&<button type="button" className="wb-island-reset" onClick={resetIslandView}>Reset zoom</button>}{islandMode==='view'&&<button type="button" className="wb-scene-photo" title="Island photo" aria-label="Take a photo of your island" onClick={()=>setPhotoStage(islandStageRef.current)}><KonoIcon name="camera"/></button>}{!expanded&&islandMode==='view'&&<button type="button" className="wb-scene-hide" title="Tuck the island away" aria-label="Minimize the island" onClick={()=>setIslandMin('1')}><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/></svg></button>}<button type="button" className="wb-scene-expand" title={expanded?'Close full screen':'Expand'} onClick={()=>setExpanded(v=>!v)}><KonoIcon name={expanded?'close':'expand'}/><span className="wb-btn-label">{expanded?'Close full screen':'Expand'}</span></button></div>}</div><div className="wb-sanctuary-stage"><div ref={islandStageRef} className={'wb-sanctuary-zoom-wrap'+(entering?.zoom?' is-entering':'')} style={entering?{['--door-x' as string]:entering.ox+'%',['--door-y' as string]:entering.oy+'%'}:undefined} onTouchStart={onIslandTouchStart} onTouchMove={onIslandTouchMove} onTouchEnd={onIslandTouchEnd} onPointerDown={onIslandPointerDown} onPointerMove={onIslandPointerMove} onPointerUp={onIslandPointerUp} onPointerCancel={onIslandPointerUp}><div className={'wb-sanctuary-zoom'+(islandMode==='view'&&islandZoom!==1?' is-zoomed':'')} style={islandMode==='view'?{transform:`translate(${islandPan.x}px, ${islandPan.y}px) scale(${islandZoom})`}:undefined}><div ref={islandSlotRef} className={'wb-sanctuary-backdrop'+(islandMode==='decorate'?' is-decorating':'')}>{!islandLive?<article className="sanctuary-card"><div className="sanctuary-viewport" role="img" aria-label="Your island" style={{backgroundImage:`url(${islandPosterSrc(islandPhase==='auto'?autoIslandPhase():islandPhase)})`}}/></article>:<GardenCard phase={islandPhase} weather={weather.weather} reducedMotion={reduced} progress={sanctuaryProgress} decorations={data.sanctuaryDecor[profile.id]?.placements} paused={islandMode==='decorate'||townOpen!==null||houseOpen||world3d||isles} celebrateSignal={celebrateSignal} focusCompanionActive={focusCompanionActive} onKonoPet={islandPat} konoNeed={konoNeed} feedSignal={feedSignal} drops={islandDrops} onDropTap={dropTap} say={careMoment?{at:careMoment.at,text:careMoment.line}:null} konoMood={meters.away?null:{full:meters.full,rested:meters.rested,happy:meters.happy,asleep:meters.asleep,clean:petClean}} outfit={shownOutfit} paint={look} enterHome={entering} leaveHome={leaveSignal} onKonoInside={openFromDoor}/>}</div>{islandMode==='view'&&<SanctuaryDecorLayer data={data} phase={islandPhase} home={konoHome?.placement.id??null} onHome={tapHome}/>}</div></div>{islandMode==='decorate'&&<SanctuaryBuild data={data} save={save} phase={phase} earned={decorEarned} focusCount={focusSessions(careLog)} today={today} startCategory={decorateStart} wardrobe={{offered:outfitsOffered(unlockedOutfitIds,today),unlocked:unlockedOutfitIds,worn,stats:wardrobe,onWear:wearOutfit}} stamps={stamps} bond={bond}/>}</div>{islandMode==='view'&&<Suspense fallback={null}><IslandFriends who={profile.id} today={today} log={careLog} visitor={visitor?.id??null} night={bed.tucked||(islandPhase==='auto'?autoIslandPhase():islandPhase)==='night'} sound={data.settings.sound} onEvent={e=>logEvent(e,new Date())} onNews={(line,icon)=>announce({line,pose:'/garden/kono/excited.webp',at:Date.now(),ms:8000,icon})} onSail={sail}/><IslandHud who={profile.id} points={petPoints} stage={petGrowth.stage} full={meters.full} happy={meters.happy}/></Suspense>}{world3d&&<Suspense fallback={null}>{host3d?<World3D key={'visit-'+host3d.id} close={()=>setWorld3d(false)} log={data.konoCare?.[host3d.id]?.log??[]} today={today} visitor={null} paint={look} now={new Date()} phase={islandPhase==='auto'?autoIslandPhase():islandPhase} sound={data.settings.sound} onEvent={()=>undefined} onSail={()=>{setWorld3d(false);sail()}} outfit={shownOutfit??null} house={data.konoCare?.[host3d.id]?.house??[]} owned={furnitureOwned} room={roomStyle} rooms={[...rooms]} onRoom={()=>undefined} onHouse={()=>undefined} onShop={()=>{setWorld3d(false);openTown('home')}} plan={host3d.id} finished={data.sanctuaryProgress[host3d.id]?.totalCredits??0} isle={data.konoCare?.[host3d.id]?.isle} onIsle={async()=>false} family={data.profiles.filter(p=>p.id!==profile.id).map(p=>({id:p.id,name:p.name}))} onVisit={setVisit3d} guest={{name:host3d.name,look:host3d.look,outfit:host3d.outfit,mine:data.konoCare?.[profile.id]?.isle?.basket??{},onLeave:giveOnIsland}}/>:<World3D key={profile.id} close={()=>setWorld3d(false)} log={careLog} today={today} visitor={visitor?.id??null} paint={look} now={new Date()} phase={islandPhase==='auto'?autoIslandPhase():islandPhase} sound={data.settings.sound} onEvent={e=>logEvent(e,new Date())} onSail={()=>{setWorld3d(false);sail()}} outfit={shownOutfit??null} house={house} owned={furnitureOwned} room={roomStyle} rooms={[...rooms]} onRoom={setRoom} onHouse={saveHouse} onShop={()=>{setWorld3d(false);openTown('home')}} plan={profile.id} finished={sanctuaryProgress.totalCredits} finishedToday={ownTasks.filter(t=>t.done&&t.completedAt&&localDate(new Date(t.completedAt))===today).length} isle={data.konoCare?.[profile.id]?.isle} onIsle={saveIsle} family={data.profiles.filter(p=>p.id!==profile.id).map(p=>({id:p.id,name:p.name}))} onVisit={setVisit3d}/>}</Suspense>}{islandMode==='view'&&walking&&<Suspense fallback={null}><IslandPad asleep={bed.tucked||(islandPhase==='auto'?autoIslandPhase():islandPhase)==='night'} onDone={()=>setWalking(false)}/></Suspense>}</section>}
    {/* KONO today: the bottom strip of the island card, inside its border. KONO, its line, how it's
        doing, one care action, stickers, and "do next" / "ask". The day's wish (and an island season)
        sit in a small line under it; Ask KONO and What should I do now? open below when asked. */}
    {islandSetting!=='off'&&<>
    <section className={'wb-panel kono-bar kono-today is-'+mood.id} data-phase={islandPhase==='auto'?autoIslandPhase():islandPhase} aria-label="KONO today">
     {/* KONO today, one card under the island: KONO and what it's saying (with your coins), then its mood
         and one main care action, four small ones that always look the same, and a short list of notes
         (a gift, a nudge, the day's wish). */}
     <div className="kt-head"><button type="button" className={'kono-mood-face'+(!cornerOpen&&careMoment&&!careMoment.pose.includes('sleep')?' is-reacting':'')+(!cornerOpen&&careMoment?.react?' is-'+careMoment.react:'')} data-costume={shownOutfit?undefined:islandEvent?.emoji} aria-label="Open KONO’s corner" aria-haspopup="dialog" onClick={()=>setCornerOpen(true)}>{shownOutfit||look?<KonoFace imgKey={careMoment?.at} pose={konoPose} outfit={shownOutfit} size={40}/>:<KonoSprite size={40} pose={konoPose} asleep={bed.tucked||meters.asleep} react={cornerOpen||!careMoment?undefined:careMoment.eat?'eat':careMoment.react??'pet'} reactAt={cornerOpen?undefined:careMoment?.at} fallback={<KonoFace imgKey={careMoment?.at} pose={konoPose} outfit={shownOutfit} size={40}/>}/>}{!cornerOpen&&careMoment?.react&&careMoment.react!=='tickle'&&<span key={careMoment.at} className={'kono-react is-'+careMoment.react} aria-hidden="true"><KonoArt e={careMoment.react==='wave'?'👋':careMoment.react==='heart'?'💗':'✋'}/></span>}{!cornerOpen&&(pet.needs[0]||(pet.daily.all&&!pet.daily.claimed))&&<span className="kono-need-badge" aria-hidden="true" title={pet.needs[0]?.label}><KonoArt e={pet.needs[0]?.icon??'🎁'}/></span>}</button><div className="kt-say"><p aria-live="polite">{konoLine}{careMoment?.icon&&<img className="kono-find-icon" src={careMoment.icon} alt=""/>}</p></div><button type="button" className="kono-coins-open" aria-label={'KONO Town: '+coinText(Math.max(0,coins))} aria-haspopup="dialog" onClick={()=>openTown('shops')}><span aria-hidden="true"><KonoArt e={COIN_ICON}/></span> {Math.max(0,coins).toLocaleString()}</button></div>
     <div className="kt-controls">
      <div className="kono-care kt-main" role="group" aria-label="How KONO is doing">
       {/* One mood in words, not three gauges (the cozy promise: needs pause, they never nag). The gauges live in KONO's corner. */}
       <span className={'kono-care-mood is-'+careFeel.id+(meterGain.length?' is-up':'')} title={careFeel.hint}><span aria-hidden="true"><KonoArt e={careFeel.icon}/></span> <span className="kono-care-mood-word">{careFeel.word}</span>{meterGain.slice(-1).map(g=><b key={g.at} className="kono-care-gain" aria-hidden="true">+{g.n}</b>)}</span>
       {/* One action at a time: Wake up in the morning; in the evening dinner first (while KONO is hungry
           and there's a snack), then Tuck in; otherwise Feed when there's a snack. */}
       {careAction}
      </div>
      <div className="kono-bar-tools kt-tools"><button type="button" className="kono-pet-quick" aria-label="Pet KONO" disabled={bed.tucked} onClick={()=>petKono(tapNow())}><span aria-hidden="true"><KonoIcon name="pet" size={18}/></span> Pet</button><button type="button" className="kono-play-quick" aria-label="Play in the arcade" aria-haspopup="dialog" onClick={()=>openTown('arcade')}><span aria-hidden="true"><KonoIcon name="arcade" size={18}/></span> Play</button><button type="button" className="ask-kono-open" aria-label="Ask KONO" aria-expanded={askOpen} onClick={()=>{setNextUpOpen(false);setKonoPhrase(null);setAskOpen(v=>!v)}}><span aria-hidden="true"><KonoIcon name="ask" size={18}/></span> Talk</button><button type="button" className="next-up-open" aria-label="What should I do now?" aria-expanded={nextUpOpen} onClick={()=>{setAskOpen(false);setNextUpOpen(v=>!v)}}><span aria-hidden="true"><KonoIcon name="next" size={18}/></span> Next</button></div>
     </div>
     {/* KONO's day, right on the page: six little things to do together, ticked as they happen; tap for the list. */}

     {/* KONO's day and the day's wish share one row (stacked on a phone). */}
     <div className="kt-dayrow">
      {!bed.tucked&&<button type="button" className={'kt-day'+(pet.daily.all?' is-all':'')} aria-label={'KONO’s day: '+pet.daily.done+' of '+pet.daily.items.length+' done. Open KONO’s day'} onClick={()=>{setCornerTab('today');setCornerOpen(true)}}>
      <span className="kt-day-label"><b>KONO’s day</b> {pet.daily.done}/{pet.daily.items.length}</span>
      <span className="kt-day-steps" aria-hidden="true">{pet.daily.items.map(i=><i key={i.id} className={i.done?'is-done':''} title={i.label}><KonoArt e={i.icon}/></i>)}</span>
      <span className="kt-day-go" aria-hidden="true">{pet.daily.all&&!pet.daily.claimed?<><KonoArt e="🎁"/> Claim</>:'›'}</span>
     </button>}
      <div className={'kono-wish'+(wishGranted?' is-granted':'')}>{wishGranted?'✨ Today’s wish came true.':'✨ KONO wishes you’d '+wishText(wish)+(wish.goal>1?' · '+wishDone+'/'+wish.goal:'')}</div>
     </div>
     <Suspense fallback={<div className="kono-bar-notes kt-notes"/>}><KonoNotes gift={gift?{from:gift.from,note:gift.note}:null} treat={giftTreat?{name:giftTreat.name,emoji:giftTreat.emoji}:null} note={note&&!(nextUpOpen&&'item' in note)?note:null} saving={savingGoal} coins={coins} hint={!note&&!snacks.length&&meters.full<45&&!bed.tucked} onTest={answerTest} onNudge={(start,item)=>{answerNudge(start);if(start&&item)startFocusSession(item.exam?'':item.id,item.minutes,item.exam?item.title:undefined)}} onShop={()=>openTown('shops')}/></Suspense>
     {cornerOpen&&<Suspense fallback={null}><KonoCorner startTab={cornerTab} close={()=>{setCornerOpen(false);setCornerTab('care')}} pose={konoPose} outfit={shownOutfit} costume={shownOutfit?undefined:islandEvent?.emoji} line={konoLine}
      faceClass={(careMoment&&!careMoment.pose.includes('sleep')?' is-reacting':'')+(careMoment?.react?' is-'+careMoment.react:'')}
      reaction={careMoment?.react&&careMoment.react!=='tickle'?<span key={careMoment.at} className={'kono-react is-'+careMoment.react} aria-hidden="true"><KonoArt e={careMoment.react==='wave'?'👋':careMoment.react==='heart'?'💗':'✋'}/></span>:null}
      live={shownOutfit||look?undefined:{react:careMoment?(careMoment.eat?'eat':careMoment.react??'pet'):undefined,reactAt:careMoment?.at}}
      onPet={tapAt=>petKono(tapAt)}
      meters={([['full','🍙','Full'],['rested','💤',meters.asleep?'Sleeping':'Rested'],['happy','💛','Happy']] as const).map(([key,icon,label])=>{const g=meterGain.find(x=>x.key===key);return {key,icon,label,value:meters[key],low:meters[key]<35&&!(key==='rested'&&meters.asleep),...(g?{gain:{n:g.n,at:g.at}}:{})}})}
      action={bed.tucked?null:bed.canWake||bed.canTuck&&(!snacks.length||meters.full>=70)?careAction:null}
      snacks={snacks} favorite={favorite} tried={tried} allTreats={ALL_TREATS} onFeed={taskId=>feedKono(taskId)}
      asleep={meters.asleep} playAt={nextPlayAt(careLog)} onPlay={playKono} now={careNow.getTime()} pet={pet}
      rhythm={rhythm} week={{done:weekDone,total:weekTotal}}
      tiles={[
       {id:'stickers',icon:'🏅',label:'Stickers',detail:earned.size+' of '+offeredStickers+' earned',ariaLabel:'Your stickers: '+earned.size+' of '+offeredStickers+' earned',onOpen:()=>{setDecorateStart('stickers');openDecorate()}},
       {id:'stamps',icon:'🐾',label:'Stamp card',detail:stamps.stamped.length+' of '+CARD_SIZE+' stamps',ariaLabel:'Stamp card: '+stamps.stamped.length+' of '+CARD_SIZE+' stamps',onOpen:()=>{setDecorateStart('presents');openDecorate()}},
       {id:'wardrobe',icon:'🎀',label:'Wardrobe',detail:unlockedOutfitIds.size+' of '+outfitsOffered(unlockedOutfitIds,today).length+' outfits',onOpen:()=>{setDecorateStart('wardrobe');openDecorate()}},
       {id:'bond',icon:'💗',label:'Bond',detail:bond.level+' heart'+(bond.level===1?'':'s')+' · '+bond.title,onOpen:()=>{setDecorateStart('presents');openDecorate()}},
       {id:'town',icon:'🏪',label:'KONO Town',detail:coinText(Math.max(0,coins)),ariaLabel:'KONO Town: shops and arcade. '+coinText(Math.max(0,coins)),onOpen:()=>openTown('shops')},
       {id:'house',icon:'🏠',label:'KONO’s house',detail:house.length?house.length+' piece'+(house.length===1?'':'s')+' of furniture':'Empty for now',onOpen:openHouse},
       ...(visitable.length?[{id:'visit',icon:'🧳',label:'Visit family',detail:visitable.length===1?visitable[0].name+'’s KONO':visitable.length+' KONOs to visit',onOpen:()=>setVisitPick(true)}]:[]),
      ]}
      notes={<>{islandEvent&&<span className="kono-season">{islandEvent.emoji} <strong>{islandEvent.label}:</strong> {islandEvent.stickers.filter(t=>earned.has(t.id)).length}/{islandEvent.stickers.length} special stickers until {islandEvent.until}</span>}</>}/></Suspense>}
     <SoundCaptions/>
     {isles&&<LanternIsles close={()=>setIsles(false)} who={profile.id} log={careLog} tasks={ownTasks} coins={Math.max(0,coins)} owned={furnitureOwned} paint={look} outfit={shownOutfit??null} sound={data.settings.sound} onEvent={e=>{quietUntil.current=Date.now()+4000;logEvent(e,new Date())}} onBuy={i=>{quietUntil.current=Date.now()+4000;buyItem(i)}}/>}
     {townOpen&&<Suspense fallback={null}><KonoTown close={()=>setTownOpen(null)} sound={data.settings.sound} startTab={townOpen} balance={coins}
      today={today} outfitsOwned={unlockedOutfitIds} found={found} onBuy={buyItem}
      paints={{owned:paints,worn:paint,onWear:wearPaint}} rooms={{owned:rooms,current:roomStyle,onUse:setRoom}} furniture={{owned:furnitureOwned,onOpenHouse:()=>{setTownOpen(null);setHouseOpen(true)}}}
     roundsLeft={roundsLeft(careLog,today)} onGame={playedGame} onBlastCoins={blastPaid} teeterIn={teeterIn}
      goal={{key:savingGoal?.key??'',set:g=>setGoalRaw(g?JSON.stringify(g):'')}}
      books={{perks:islandPerks,paints,furniture:furnitureOwned,today,outfits:unlockedOutfitIds,found,met:metFriends,tried,stickers:earned,presents:new Set(stamps.presents.map(p=>p.id)),gifts:new Set(giftsAt(bond.level).map(g=>g.id))}}/></Suspense>}
     {visitPick&&<Suspense fallback={null}><KonoVisit data={data} profileId={profile.id} coins={coins} sound={data.settings.sound} save={update=>save(update)} close={()=>setVisitPick(false)} onGave={line=>announce({line,pose:'/garden/kono/happy.webp',at:Date.now(),ms:5000})}/></Suspense>}
     {houseOpen&&<Suspense fallback={null}><KonoHouse close={closeHouse} room={roomStyle} rooms={[...rooms]} onRoom={setRoom} entering={enteredHouse} homes={homes.map(h=>({id:h.placement.id,label:h.asset.label}))} home={konoHome?.placement.id??null} onHome={setHome} house={house} owned={furnitureOwned} paint={look} outfit={shownOutfit} night={bed.tucked||meters.asleep} onSave={saveHouse} onPet={()=>petKono()} onShop={()=>{setHouseOpen(false);openTown('home')}}/></Suspense>}
     {askOpen&&<AskKono data={data} today={today} name={profile.name} pose={konoPose} onClose={()=>setAskOpen(false)} adder={konoAdd}/>}{nextUpOpen&&<Suspense fallback={null}><NextUp items={nextUpList(tasks,today,ownExams)} onClose={()=>setNextUpOpen(false)} onStart={item=>{setNextUpOpen(false);startFocusSession(item.exam?'':item.id,item.minutes,item.exam?item.title:undefined)}} onDone={item=>void run(()=>save(d=>completeTask(d,item.id)),'Done: '+item.title,true,item.exam?undefined:item.id)}/></Suspense>}
    </section>
    </>}
    </div></div>}
    {/* The family schedule: whose is what (tap a name), the day at a glance and what's next for each person. */}
    {id==='family'&&familyHome&&<section className="wb-panel today-card family-schedule" aria-label="Family schedule">
     <div className="wb-section-head"><div><small>{dateLabel(today)}</small><h2>Family schedule</h2></div></div>
     {peopleFilter}
      <p className="today-summary" aria-label="Today at a glance">{daySummary(data,today,nowClock).map(b=>familyLean&&b.tone==='late'?<button type="button" key={b.text} className="is-late today-summary-late" aria-expanded={lateOpen} onClick={()=>setLateOpen(v=>!v)}>{bitIcon(b.icon)} {b.text}</button>:<span key={b.text} className={(b.tone?'is-'+b.tone:'')+(b.tone||b.icon==='📌'||b.icon==='🕒'?' is-said':'')}>{bitIcon(b.icon)} {b.text}</span>)}</p>
      {familyHome&&<KidsNext data={data} profileId={profile.id} today={today} nowClock={nowClock}/>}
    </section>}
    {/* The schedule: today, then tomorrow, each in your own order. Late work and past-due reminders lead
        today; ＋ Add and the ⋯ menu (what to show, classes, the Planner) sit in its header. */}
    {id==='schedule'&&<section className="wb-panel today-card" aria-label="Your day">
     <div className="wb-section-head today-card-head">
      <h2>Your day</h2>
      <div className="wb-toolbar">
       <button type="button" className="quick-day-open" aria-label="Add for today" aria-expanded={quickDayOpen==='today'} onClick={()=>setQuickDayOpen(o=>o==='today'?null:'today')}>＋ Add</button>
       <details className="today-card-more"><summary aria-label="More for your day">⋯</summary><div className="today-card-menu"><span className="today-card-menu-title">Show</span>{scheduleViewPicker}<button type="button" onClick={()=>{setSettingsTab('Schedules');navigate('Settings')}}>Edit classes</button><button type="button" onClick={()=>{setSelectedDate(today);navigate('Planner')}}>Open in Planner</button></div></details>
      </div>
     </div>
     {!familyHome&&<>{peopleFilter}
      <p className="today-summary" aria-label="Today at a glance">{daySummary(data,today,nowClock).map(b=>familyLean&&b.tone==='late'?<button type="button" key={b.text} className="is-late today-summary-late" aria-expanded={lateOpen} onClick={()=>setLateOpen(v=>!v)}>{bitIcon(b.icon)} {b.text}</button>:<span key={b.text} className={(b.tone?'is-'+b.tone:'')+(b.tone||b.icon==='📌'||b.icon==='🕒'?' is-said':'')}>{bitIcon(b.icon)} {b.text}</span>)}</p>
     </>}
     <div className="today-card-body" role="region" aria-label="Today">
      <h3 className="today-card-day">Today{todayCount>0&&<span className="today-card-count">{todayCount}</span>}</h3>
      <Suspense fallback={null}><RotationToday data={data} save={save} today={today} kids={profileKids} family={parentMode} onCalendar={store.user&&!lockedPlan?()=>openSettings('Import & export'):undefined} onOpenClass={label=>{const c=todayClasses.find(x=>x.block.label===label);if(c)setClassSheet(c)}}/></Suspense>
      {pastReminders.length>0&&<div className="tomorrow-extra-list today-card-reminders"><strong>Reminders</strong>{pastReminders.map(e=>card('calendarEvents',e as unknown as Entry,false,true))}</div>}
      {quickDayOpen==='today'&&<QuickDayAdd date={today} dayName="today" subjects={subjects} onAdd={item=>quickDay(today,item)} onClose={()=>setQuickDayOpen(null)}/>}
      {(!familyHome||tasks.some(t=>t.due===today))&&<AssignmentProgress tasks={tasks} date={today} label="Today's" rhythm={rhythm} week={{done:weekDone,total:weekTotal}}/>}{weeklyDayLabels(today).map(label=><p className="school-day-label" key={label}>{label}</p>)}
      <div className="today-schedule-list">{todayClasses.map(renderCompactClass)}</div>
      {parentMode&&profileKids.length>0&&<Suspense fallback={null}><ChoresDay data={data} profileId={profile.id} date={today} today={today} kids={profileKids} shown={id=>personShown(id)} onTick={(id,on)=>todoOps.tick(id,on)}/></Suspense>}
      {todayOpen.length>0&&<div className="tomorrow-extra-list"><strong>Also today</strong>{todayOpen.map(e=>card(e.key,e.entry,false,true))}</div>}
      {todayDone.length>0&&<details className="day-done"><summary>{todayDone.length} done</summary>{todayDone.map(e=>card(e.key,e.entry,false,true))}</details>}
      {!todayClasses.length&&!todayLoose.length&&<p className="today-card-empty"><img className="kono-empty-art" src="/garden/kono/tea.webp" alt="" aria-hidden="true"/>{season&&season.end<today?'Your schedule has ended. Update its dates in Settings.':tasks.some(t=>t.due===today)?'Nothing else on today.':'Nothing on today.'}</p>}
     </div>
     <div className="today-card-body is-tomorrow" role="region" aria-label="Tomorrow">
      <h3 className="today-card-day">Tomorrow <small>{dateLabel(tomorrow)}</small>{tomorrowCount>0&&<span className="today-card-count">{tomorrowCount}</span>}<button type="button" className="quick-day-open" aria-label="Add for tomorrow" aria-expanded={quickDayOpen==='tomorrow'} onClick={()=>setQuickDayOpen(o=>o==='tomorrow'?null:'tomorrow')}>＋</button></h3>
      {quickDayOpen==='tomorrow'&&<QuickDayAdd date={tomorrow} dayName="tomorrow" subjects={subjects} onAdd={item=>quickDay(tomorrow,item)} onClose={()=>setQuickDayOpen(null)}/>}
      {(!familyHome||tasks.some(t=>t.due===tomorrow))&&<AssignmentProgress tasks={tasks} date={tomorrow} label="Tomorrow's"/>}{schoolDayLabels(data,tomorrow).map(label=><p className="school-day-label" key={label}>{label}</p>)}
      <div className="today-schedule-list">{tomorrowClasses.map(renderCompactClass)}</div>
      {parentMode&&profileKids.length>0&&<Suspense fallback={null}><ChoresDay data={data} profileId={profile.id} date={tomorrow} today={today} kids={profileKids} shown={id=>personShown(id)} onTick={(id,on)=>todoOps.tick(id,on)}/></Suspense>}
      {tomorrowLoose.length>0&&<div className="tomorrow-extra-list"><strong>Also tomorrow</strong>{tomorrowLoose.map(e=>card(e.key,e.entry,false,true))}</div>}
      {!tomorrowClasses.length&&!tomorrowLoose.length&&<p className="today-card-empty"><img className="kono-empty-art" src="/garden/kono/sit.webp" alt="" aria-hidden="true"/>Nothing on tomorrow yet.</p>}
     </div>
    </section>}
    {id==='weekAhead'&&<WeekAhead family={familyLean||!weekend} today={today} profileId={profile.id} data={data} monday={monday} recap={reviewShown?null:recap} tasks={tasks} exams={ownExams} onPlan={openWeekPlan} onOpenDay={date=>{setSelectedDate(date);navigate('Planner')}} mondayWork={mondayWork.length>0?<div className="weekend-due"><strong>Due Monday</strong>{mondayWork.map(t=>card('tasks',t as unknown as Entry))}</div>:<p>Nothing is due Monday.</p>}/>}
    {id==='notes'&&<section className="wb-panel home-notes" aria-label="Notes & reminders">
     <div className="wb-section-head"><h2>Notes & reminders</h2><div className="wb-toolbar"><button type="button" onClick={()=>create('notes')}>＋ Note</button><button type="button" onClick={()=>create('calendarEvents',today,'',{title:'Reminder: ',kind:'personal'})}>＋ Reminder</button><button type="button" className="link-button" onClick={()=>navigate('Notes')}>All notes</button></div></div>
     {homeNotes.length||homeReminders.length?<div className="home-notes-board">{homeReminders.map(e=><div key={e.id} className="home-reminder">{card('calendarEvents',e as unknown as Entry)}</div>)}{homeNotes.map(n=><div key={n.id} className="home-note">{card('notes',n as unknown as Entry)}</div>)}</div>
     :<p className="today-card-empty">No notes yet. Pinned notes stay here, and reminders for the next week show up too.</p>}
    </section>}
    {id==='meals'&&homeAvailable.includes('meals')&&<Suspense fallback={null}><MealPlan data={data} profileId={profile.id} today={today} save={save}/></Suspense>}
    {id==='todos'&&<>
    {/* A kid's own plan: the family to-dos their parent made for them, to tick off here. */}
    {kidTodos.length>0&&<section className="wb-panel family-todos kid-todos" aria-label="Your to-dos"><h2>Your to-dos</h2><ul>{kidTodos.map(t=><li key={t.id}><span className="family-todo-row"><input type="checkbox" aria-label={t.title} checked={false} onChange={()=>tickKidTodo(t.id)}/><span className="family-todo-title">{t.title}</span>{t.due&&<small className="family-todo-day">{t.repeat?'🔁 ':''}{dateLabel(t.due)}</small>}</span></li>)}</ul></section>}
    {parentMode&&profileKids.length>0&&<Suspense fallback={null}><FamilyTodos data={data} profileId={profile.id} today={today} save={save} ops={todoOps}/></Suspense>}
    </>}
    {id==='comingUp'&&<>
    {comingUp.length>0&&<section className="wb-panel coming-up" aria-label="Coming up"><div className="wb-section-head"><h2>Coming up</h2><button type="button" className="link-button" onClick={()=>setSpecialOpen(true)}>Birthdays & countdowns</button></div><ul>{comingUp.slice(0,4).map(x=><li key={x.day.id} className={x.daysAway===0?'is-today':undefined}><span aria-hidden="true">{x.icon}</span><span>{x.label}</span><b>{daysAwayLabel(x.daysAway)}</b></li>)}</ul></section>}
    </>}
    {id==='focus'&&!familyLean&&<section className="wb-panel focus-launch" aria-label="Focus"><img className="focus-launch-kono" src="/garden/kono/read.webp" alt="" aria-hidden="true" width={64} height={64}/><div><h2>Focus</h2><p className="wb-muted">A timer with KONO beside you, full screen.</p></div><button type="button" className="primary" onClick={()=>startFocusSession('')}>▶ Start a focus session</button></section>}
    </Fragment>)}
    </div>)}
    {page==='Sanctuary'&&<KonoPlay onTown={()=>openTown('shops')} onBooks={()=>openTown('books')} onArcade={()=>openTown('arcade')} onDecorate={()=>{setDecorateStart(undefined);openDecorate();window.scrollTo({top:0,behavior:reduced?'auto':'smooth'})}} coins={coins} townOnly={islandSetting==='full'&&!(islandMin&&islandMode==='view'&&!expanded)}/>}
    {page==='Today'&&<p className="home-customize"><button type="button" onClick={()=>setCustomizing(true)}><Icon name="pencil" size={18}/> Customize Home</button></p>}
    {customizing&&<Suspense fallback={null}><HomeCustomize layout={homeLayout} available={homeAvailable} close={()=>setCustomizing(false)} onChange={l=>setHomeLine(isDefault(l)?'':writeLayout(l))}/></Suspense>}
   </div>}
   {page==='Planner'&&justSetUp&&<section className="wb-panel setup-next" aria-label="Classes saved"><img src="/garden/kono/excited.webp" alt="" aria-hidden="true" width={52} height={52}/><div><h2>Your classes are on your calendar 🎉</h2><p>Two more things make KONO work for you: bring in your homework, and get a heads-up before it’s due.</p><div className="setup-next-actions">{!startSteps.find(x=>x.id==='link')?.done&&<button type="button" className="primary" onClick={()=>{setJustSetUp(false);openAdd('link')}}>Link Canvas or Google</button>}{!startSteps.find(x=>x.id==='remind')?.done&&<button type="button" onClick={()=>{setJustSetUp(false);openSettings('Notifications')}}>Turn on reminders</button>}<button type="button" className="link-button" onClick={()=>setJustSetUp(false)}>Later</button></div></div></section>}
   {page==='Planner'&&<PlannerPage w={w}/>}
   {page==='Kids'&&meAsKid&&<div className="wb-notice self-kid-notice" role="note"><span><strong>{meAsKid.name}</strong> is listed as you and as a kid, so things can read “{meAsKid.name} & …”. Merge them, and what’s tagged {meAsKid.name} becomes yours.</span><button type="button" className="primary" onClick={()=>void run(()=>save(d=>mergeSelfKid(d,meAsKid.id)),'Merged '+meAsKid.name+' into you.',true)}>Merge into me</button></div>}
   {page==='Kids'&&<KidsPage onSetup={()=>setFamilySetupOpen(true)} data={data} create={create} edit={edit} remove={remove} patch={patch} openSettings={openSettings} onOpenKidPlan={makeKidPlan} cards={profileKids.length>0&&<Suspense fallback={null}><KidsGlance data={data} profileId={profile.id} today={today} from={myName==='Me'?'Your family':myName} save={save} onOpen={(_kid,planId)=>planId?switchPlan(planId):undefined} onMakePlan={makeKidPlan} onEdit={kid=>edit('kids',kid as unknown as Entry)} onRemove={kid=>remove('kids',kid as unknown as Entry)} onDayOff={()=>setDayOffFor(today)}/><KidTeams data={data} profileId={profile.id} today={today} save={save} onOpen={e=>edit('calendarEvents',e as unknown as Entry)} onUpdate={openTeamSchedule}/><StarChart data={data} profileId={profile.id} kids={profileKids} today={today} weekStart={starWeek} save={save} onTick={id=>todoOps.tick(id)}/></Suspense>}/>}
   {/* The family page: each kid (KidsPage), then what the household shares: the to-do list and dinners. */}
   {page==='Kids'&&parentMode&&profileKids.length>0&&!profile.kidId&&<section className="family-shared" aria-label="Shared"><FamilyJar data={data} today={today}/><div className="family-shared-head"><h2>Shared</h2><div className="family-shared-tabs" role="group" aria-label="Shared lists"><button type="button" aria-pressed={sharedTab!=='meals'} onClick={()=>setSharedTab('todos')}>To-do</button><button type="button" aria-pressed={sharedTab==='meals'} onClick={()=>setSharedTab('meals')}>Dinners & groceries</button></div></div>{sharedTab==='meals'?<Suspense fallback={null}><MealPlan data={data} profileId={profile.id} today={today} save={save}/></Suspense>:<Suspense fallback={null}><FamilyTodos data={data} profileId={profile.id} today={today} save={save} ops={todoOps}/></Suspense>}</section>}
   {page==='Subjects'&&<SubjectsPage w={w}/>}
   {page==='Study'&&<StudyPage w={w}/>}
   {page==='Notes'&&<NotesPage w={w}/>}
   {page==='K-Quiz'&&<KQuizPage w={w}/>}
   {page==='Exams'&&<ExamsPage w={w}/>}
   {page==='Settings'&&<SettingsPage w={w}/>}
   {page==='Trash'&&<TrashPage w={w}/>}
   </div>
  </main>
  <nav className="wb-bottom-nav" aria-label="Mobile navigation">{(['Today','Planner','Sanctuary'] as Page[]).map(p=><button aria-current={page===p?'page':undefined} key={p} onClick={()=>navigate(p)}><Icon name={p==='Sanctuary'?'kono':p==='Planner'?'planner':'today'}/><span>{PAGE_LABEL[p]??p}</span></button>)}<button aria-expanded={more} onClick={()=>setMore(v=>!v)}><Icon name="more"/><span>More</span></button></nav>
  <div className={'wb-music-bar'+(music.playing?' is-playing':'')}><MusicPlayer controller={music} compact/></div>
  {focusConsole}
  {confirmation&&<Modal title="Confirm change" close={()=>setConfirmation(null)}><p>{confirmation.text}</p><button onClick={()=>{confirmation.action();setConfirmation(null)}}>Confirm</button><button onClick={()=>setConfirmation(null)}>Cancel</button></Modal>}
  {more&&<Suspense fallback={null}><MainMenu close={()=>setMore(false)} plain={islandSetting==='off'||simpleView} name={myName==='Me'?'':myName} palette={paletteNow} dark={dark} coins={Math.max(0,coins)} line={dueTodayList.some(t=>!t.done)?dueTodayList.filter(t=>!t.done).length+' due today':allDoneToday?'All done today':overdue.length?overdue.length+' to catch up on':'Nothing due today'}
   places={[...(islandSetting==='off'||simpleView?[]:[{id:'island' as const,label:'Walk the island',go:()=>{navigate('Sanctuary');setMore(false);setWorld3d(true)}},
     {id:'arcade' as const,label:'Arcade',note:roundsLeft(careLog,today)?roundsLeft(careLog,today)+(roundsLeft(careLog,today)===1?' coin game left':' coin games left'):undefined,go:()=>{setMore(false);openTown('arcade')}},{id:'shops' as const,label:'Shops',note:'New every day',go:()=>{setMore(false);openTown('shops')}},{id:'books' as const,label:'Books',go:()=>{setMore(false);openTown('books')}}]),
    ...(['Kids','Subjects','Study'] as Page[]).filter(p=>!(p==='Kids'&&familyOnBar)&&visiblePages.includes(p)).map(p=>({id:p==='Kids'?'family' as const:p==='Subjects'?'classes' as const:'study' as const,label:PAGE_LABEL[p]??p,note:p==='Subjects'&&subjects.length?plural(subjects.length,'class','classes'):p==='Study'&&openExams[0]?openExams[0].title+' '+(openExams[0].due===today?'today':openExams[0].due===tomorrow?'tomorrow':new Date(openExams[0].due+'T12:00:00').toLocaleDateString(undefined,daysTo(openExams[0].due)<7?{weekday:'short'}:{month:'short',day:'numeric'})):undefined,here:page===p||p==='Study'&&STUDY_PAGES.includes(page),go:()=>openPage(p)})),
    ...(['Settings','Trash'] as Page[]).filter(p=>p==='Trash'?!simpleView:visiblePages.includes(p)).map(p=>({id:p==='Trash'?'trash' as const:'settings' as const,label:p,here:page===p,go:()=>openPage(p)}))]}
   switches={[{id:'search',label:'Search',icon:'search',run:()=>setSearch(true)},{id:'night',label:'Night',icon:'moon',on:dark,stay:true,run:()=>void setting('darkMode',dark?'light':'dark')},{id:'music',label:'Music',icon:'music',on:music.playing,stay:true,run:music.toggle},...(data.profiles.length>1?[{id:'plan',label:'Whose plan?',icon:'family',run:()=>setPlansOpen(true)}]:[])]}/></Suspense>}
  {pasting&&<Modal title="Paste an email or flyer" close={()=>setPasting(false)}><form className="paste-import" onSubmit={e=>{e.preventDefault();const lines=eventLinesFrom(String(new FormData(e.currentTarget).get('text')??''));if(!lines.length){alert('No dates or times found in that. Try pasting the part with the schedule.');return}setPasting(false);setPasted(lines.join('\n'));setAdding(true)}}><p className="wb-muted">Paste a school email, a team schedule or a flyer’s text. KONO picks out the lines with a day or time, and you check them before adding.</p><textarea name="text" rows={10} aria-label="Email or flyer text" autoFocus placeholder={'Picture day is Thursday, Nov 6\nSoccer practice moved to Tue 5:30pm…'}/><div className="wb-toolbar"><button type="submit" className="primary">Find events</button><button type="button" onClick={()=>setPasting(false)}>Cancel</button></div></form></Modal>}
  {adding&&<Modal title="Add to your plan" close={()=>{setAdding(false);setPasted('')}}><QuickAddBox key={pasted} asEvents={!!pasted} onAddMany={quickAddMany} recall={(t:string)=>rememberEvent(data,profile.id,t)} clashIn={{data:view,profileId:profile.id,dateLabel}} subjects={data.subjects.filter(s=>s.profileId===profile.id)} people={parentMode?profileKids.map(k=>({id:k.id,name:k.name})):[]} today={localDate()} initialText={pasted||incoming?.text} link={incoming?.link} onAdd={quickAdd} onEdit={g=>g.key==='familyTodos'?quickAdd(g):g.event?(setAdding(false),create('calendarEvents',g.due,undefined,{title:g.title,kind:g.event.kind,...(g.time?{time:g.time}:{}),...(g.event.endTime?{endTime:g.event.endTime}:{}),...(g.event.location?{location:g.event.location}:{}),...(g.event.kidIds.length===1?{kidId:g.event.kidIds[0]}:g.event.kidIds.length>1?{kidId:g.event.kidIds[0],kidIds:g.event.kidIds}:{})})):create(g.key,g.due,g.subjectId,{title:g.title,...(g.time?{plannedTime:g.time}:{}),...(g.link?{link:g.link}:{})})}/><div className="quick-add-choice"><p className="quick-add-or">Or start with what it is</p><div className="add-tiles" role="group" aria-label="Add type">{([['tasks','classes','Homework'],['exams','tests','Test or exam'],['calendarEvents','planner','Event'],['lesson','school','Lesson'],['notes','notes','Study note']] as const).map(([kind,icon,label])=><button type="button" key={kind} className="add-tile" data-kind={kind} onClick={()=>kind==='lesson'?create('calendarEvents',addDate,subject,{kind:'lesson'}):create(kind,addDate)}><span className="add-tile-icon"><Icon name={icon} size={24}/></span>{label}</button>)}</div>{addDate!==today&&<p className="wb-muted add-tiles-date">For {dateLabel(addDate)}</p>}</div><button type="button" className="paste-import-button" onClick={()=>setPasting(true)}><Icon name="paste" size={20}/> Paste an email or flyer</button><button type="button" className="update-entire-plan-button" onClick={()=>{setAdding(false);setScanningPlan(true)}}><Icon name="camera" size={20}/> Scan photos of notes or a syllabus</button><details className="add-more-choices"><summary>More ways to add</summary><div>{(['studyPlans','subjects',...(parentMode?['kids'] as const:[])] as Collection[]).map(key=><button key={key} onClick={()=>create(key)}>{labels[key]}</button>)}</div></details><p className="add-from-photo">Have a syllabus, assignment sheet or school email? <button type="button" className="link-button" onClick={()=>{setAdding(false);setPasted('');openAdd('photos')}}>📸 From a photo or PDF</button></p></Modal>}
  {photoStage&&<Suspense fallback={null}><IslandPhoto stage={photoStage} close={()=>setPhotoStage(null)}/></Suspense>}
  {weatherOpen&&<Modal title="Sanctuary weather" close={()=>setWeatherOpen(false)}><WeatherSettings data={data} setData={save} weatherState={weather}/></Modal>}
  {scanningPlan&&<Modal title="Update entire plan" close={()=>setScanningPlan(false)}><UpdatePlanScanner profileId={profile.id} subjects={subjects} kids={profileKids} save={save} close={()=>setScanningPlan(false)} onOpenAiSettings={()=>{setScanningPlan(false);openSettings('Import & export')}}/></Modal>}
  {reviewOpen&&<Modal title="Needs review" close={()=>setReviewOpen(false)}><p className="wb-muted">Added automatically from a scanned photo. Check each one — confirming it (or just opening and saving it) clears the flag.</p>{needsReviewEntries.length===0?<p>All caught up.</p>:<>{needsReviewEntries.length>1&&<button type="button" className="primary" onClick={()=>void confirmAllReviews()}>Confirm all {needsReviewEntries.length} items</button>}{needsReviewEntries.map(({key,entry})=>card(key,entry))}</>}</Modal>}
  {familySetupOpen&&<FamilySetup data={data} profileId={profile.id} today={today} save={save} close={()=>{setFamilySetupOpen(false);try{localStorage.removeItem('kono-family-setup')}catch{/* best effort */}}} next={{schools:()=>{setFamilySetupOpen(false);openSettings('Schedules')},birthdays:()=>{setFamilySetupOpen(false);setSpecialOpen(true)},share:()=>{setFamilySetupOpen(false);openSettings('Family')},partner:()=>{setFamilySetupOpen(false);openSettings('Import & export');setTimeout(()=>{const d=document.querySelector<HTMLDetailsElement>('details.calendar-subscribe-details');if(d){d.open=true;d.scrollIntoView({block:'start'})}},120)}}}/>}
  {dayOffFor&&<DayOffPanel data={data} profileId={profile.id} kids={profileKids} date={dayOffFor} save={save} close={()=>setDayOffFor(null)}/>}
  {resetOpen&&<Modal title="Weekly reset with KONO" drawer close={()=>setResetOpen(false)}><Suspense fallback={<p role="status">Getting your week…</p>}><WeeklyReset data={data} profileId={profile.id} me={myName==='Me'?'You':myName} today={today} tasks={ownTasks} exams={ownExams} recap={recap} family={parentMode} rewarded={resetThisWeek}
   onDone={id=>void run(async()=>{const saved=await save(d=>completeTask(d,id));if(saved)celebrateDone();return saved},'Assignment completed.',true,id)}
   onMove={(id,date)=>void run(()=>save(d=>({...d,tasks:d.tasks.map(t=>t.id===id&&t.profileId===profile.id?{...t,due:date,plannedTime:undefined}:t)})),'Moved to '+dateLabel(date)+'.',true)}
   onAssign={assignTodo} onFinish={finishReset} onPlan={()=>{setResetOpen(false);openWeekPlan()}} close={()=>setResetOpen(false)}/></Suspense></Modal>}
  {specialOpen&&<SpecialDaysPanel data={data} profileId={profile.id} kids={profileKids} today={today} save={save} close={()=>setSpecialOpen(false)}/>}
  {editingTodo&&<Modal title="Change to-do" close={()=>setTodoEditing('')}><Suspense fallback={null}><TodoEditor todo={editingTodo} kids={profileKids} onCancel={()=>setTodoEditing('')} onDelete={removeEditingTodo} onSave={saveEditingTodo}/></Suspense></Modal>}
  {search&&<CommandPalette commands={commands} people={parentMode?profileKids.map(k=>({id:k.id,name:k.name,emoji:k.emoji,photo:k.photo,color:k.color})):[]} onClose={()=>setSearch(false)}/>}
  {editor&&<EntryEditor key={editor.entry.id} edit={editor} data={data} save={save} onFocus={editor.key==='tasks'&&editor.original&&!editor.original.done?()=>{const t=editor.original!;setEditor(null);startFocusSession(t.id,t.estimatedMinutes as number|undefined)}:undefined} onDelete={editor.original&&editor.key!=='kids'?()=>remove(editor.key,editor.original!):undefined} onDeleteSeries={editor.original?.recurringId?()=>removeSeries(editor.key,editor.original!):undefined} share={classmatesOn?repository:null} photoCloud={photoCloud} draftScope={draftScope} close={(saved,discarded,quiet)=>{setEditor(null);setHasDraft(!saved);if(saved&&!quiet)setMessage(discarded?'Draft discarded.':'Saved.')}}/>}
  {skin&&AMBIENT[skin]>0&&<div className={'skin-ambient is-'+skin+(skin==='sakura'?' sk-petals':'')} aria-hidden="true">{Array.from({length:AMBIENT[skin]},(_,i)=><i key={i}/>)}</div>}
 </div></IconSetContext.Provider>
}
function RecordCard({bud=5,cozy,collection,entry,subject,subjectColor,kid,alsoKids=[],showKidBorder=false,showKidHeader=false,seriesCount=0,compact=false,inDay=false,quickEdit,edit,remove,removeSeries,removeFollowing,duplicate,toggle,pin,remind,scheduleReview,confirmReview,startFocus}:{bud?:number;cozy:boolean;collection:Collection;entry:Entry;subject?:string;subjectColor?:string;kid?:Kid;alsoKids?:Kid[];showKidBorder?:boolean;showKidHeader?:boolean;seriesCount?:number;compact?:boolean;inDay?:boolean;quickEdit?:(changes:Partial<Entry>)=>void;edit:()=>void;remove:()=>void;removeSeries?:()=>void;removeFollowing?:()=>void;duplicate:()=>void;toggle:()=>void;pin:()=>void;remind:()=>void;scheduleReview?:()=>void;confirmReview?:()=>void;startFocus?:()=>void}){
 // Whose it is, in a family plan: their face(s) and name on the card, and their color down its edge.
 const people=showKidHeader&&kid?[kid,...alsoKids]:[]
 const whoChip=people.length?<span className="person-chip" style={{'--kid-color':kid!.color} as CSSProperties}>{people.map(k=><Avatar key={k.id} className="person-chip-face" who={{name:k.name,emoji:k.emoji,photo:k.photo,color:k.color}}/>)}{people.map(k=>k.name).join(' & ')}</span>:null
 const personEdge=showKidBorder&&kid?{'--person-color':kid.color} as CSSProperties:undefined
 const note=collection==='notes',paper=note||collection==='exams',done=Boolean(note?entry.completed:entry.done),canComplete=['tasks','notes','exams','calendarEvents'].includes(collection)
 const due=String(entry.due??entry.date??''),dueLabel=due?countdown(due,done):''
 // inDay: the card sits under a Today/Tomorrow heading (Home's schedule), so the day isn't repeated on it,
 // a tap on the title edits, and the rest waits in ⋯.
 const sameDay=inDay&&!!due&&daysUntil(due)>=0&&daysUntil(due)<=1
 const titleText=inDay?<button type="button" className="card-title-button" onClick={edit}>{titleOf(entry)}</button>:titleOf(entry)
 const subtasks=collection==='tasks'?entry.subtasks as Subtask[]|undefined:undefined
 const nextStep=subtasks?.find(s=>!s.done)
 // Project steps (store/projectSteps) have days: the card says when the next one is.
 const stepDay=(day:string)=>{const now=localDate(),name=new Date(day+'T12:00:00').toLocaleDateString(undefined,{weekday:'short'});return day===now?'today':day<now?'was '+name:name}
 const subtaskProgress=subtasks?.length?subtasks.filter(s=>s.done).length+'/'+subtasks.length+' steps'+(nextStep?.due?' · next '+stepDay(nextStep.due):''):''
 const inSeries=seriesCount>1
 const priority=collection==='exams'||isImportantEntry(collection,entry)
 // Scanned in from a photo and not yet looked at -- a visible flag until someone opens it (which
 // clears it automatically, see EntryEditor) or taps "Looks good" to confirm it without editing.
 const needsReview=Boolean(confirmReview&&entry.needsReview)
 const reviewBadge=needsReview&&<span className="needs-review-badge">⚠ Check this</span>
 const reviewButton=needsReview&&<button onClick={confirmReview}>Looks good</button>
 const plannedTime=collection==='tasks'&&entry.plannedTime?String(entry.plannedTime):''
 const plannedChip=plannedTime&&<span className="subtask-chip is-time"><Icon name="clock" size={15}/> {classTime(plannedTime)}</span>
 // A link (Google Doc, Classroom, textbook) opens in one tap; photos open in the editor.
 const link=typeof entry.link==='string'?entry.link:'',photoCount=Array.isArray(entry.photos)?entry.photos.length:0
 const attachChips=(link||photoCount>0)&&<span className="attach-chips">{link&&<a className="subtask-chip attach-link" href={link} target="_blank" rel="noopener noreferrer" onClick={e=>e.stopPropagation()}>🔗 Open link</a>}{photoCount>0&&<button type="button" className="subtask-chip attach-photos" onClick={edit} aria-label={photoCount===1?'1 photo, open it':photoCount+' photos, open them'}>📷 {photoCount}</button>}</span>
 // Studying an assignment is its own action, separate from editing it: it opens the focus console with it.
 const startFocusButton=startFocus&&<button type="button" className={'start-focus-button'+(inDay?' is-icon':'')} aria-label={'Focus on '+titleOf(entry)} title="Focus on this" onClick={startFocus}>{inDay?<span aria-hidden="true">▶</span>:'▶ Focus on this'}</button>
 if(cozy&&collection==='tasks')return <article data-entry-id={entry.id} data-grow={done?3:!subtasks?.some(s=>s.done)?0:subtasks.filter(s=>s.done).length*2<subtasks.length?1:2} className={'cozy-task-row '+(done?'is-complete':'')+(needsReview?' needs-review-record':'')+(personEdge?' has-person':'')} style={{'--subject-accent':subjectColor??'#b47e75','--k':bud,...personEdge} as CSSProperties}><button className="cozy-complete" aria-label={(done?'Reopen ':'Complete ')+titleOf(entry)} aria-pressed={done} onClick={toggle}>{done?'✓':'○'}</button><div className="cozy-task-copy">{reviewBadge}<h3>{titleText}</h3><p>{whoChip}{subject??'Unassigned'}{sameDay?null:<span className="task-date"> · {dateLabel(String(entry.due))} <span className={'countdown-chip '+(daysUntil(String(entry.due))<0?'is-overdue':'')}>{dueLabel}</span></span>}{plannedChip}{attachChips}{subtaskProgress&&<span className="subtask-chip">{subtaskProgress}</span>}{inSeries&&<span className="subtask-chip">1 of {seriesCount} dates</span>}</p>{Boolean(entry.notes)&&<span className="cozy-task-notes"><SafeNoteBody text={String(entry.notes)}/></span>}</div><div className="cozy-task-actions">{reviewButton}{startFocusButton}{!inDay&&<button onClick={edit}><ActionIcon name="edit"/>Edit</button>}<details className="card-more"><summary aria-label={'More actions for '+titleOf(entry)} title="More actions">⋯</summary><div onClick={e=>{(e.currentTarget.parentElement as HTMLDetailsElement).open=false}}>{inDay&&<button onClick={edit}><ActionIcon name="edit"/>Edit</button>}<button onClick={duplicate}><ActionIcon name="copy"/>Duplicate</button><button onClick={remove}><ActionIcon name="trash"/>Move to Trash</button>{inSeries&&<button onClick={removeSeries}><ActionIcon name="trash"/>Delete whole series ({seriesCount})</button>}</div></details></div><TaskRun bud={bud} steps={subtasks?.length??0} at={done?1:subtasks?.length?subtasks.filter(s=>s.done).length/subtasks.length:0}/></article>
 if(cozy&&paper&&compact)return <button type="button" className={'cozy-pin-mini'+(priority?' priority-record':'')+(done?' is-complete':'')+(needsReview?' needs-review-record':'')} style={{'--note-paper':String(entry.color??'#ffd2dd'),'--note-ink':String(entry.textColor??'#2f2942')} as CSSProperties} onClick={edit}><span className="push-pin pin-mini" aria-hidden="true"/>{priority&&<b aria-hidden="true">★</b>}<strong>{titleOf(entry)}</strong>{dueLabel&&<span className={'countdown-chip '+(daysUntil(due)<0?'is-overdue':'')}>{dueLabel}</span>}</button>
 if(cozy&&paper)return <div className={'cozy-note-record '+(priority?'priority-record':'')+(needsReview?' needs-review-record':'')} >{priority&&<span className="priority-flag">★ IMPORTANT · {dueLabel}</span>}{reviewBadge}{attachChips}<Suspense fallback={<div className="kono-sticky is-loading" aria-hidden="true"/>}><StickyNoteView kind={note?'note':'exam'} color={String(entry.color??'#ffd2dd')} textColor={String(entry.textColor??'#2f2942')} font={String(entry.font??'rounded')} pinned={Boolean(entry.pinned)} completed={done} subject={subject??'General'} title={titleOf(entry)} body={String(entry.body??entry.notes??'')} highlight={String(entry.highlight??'transparent')} dateLabel={due?dateLabel(due)+(dueLabel?' · '+dueLabel:''):undefined} onEdit={edit} onDelete={remove} onTogglePin={note?pin:undefined} onToggleComplete={toggle} onQuickEdit={quickEdit?c=>quickEdit({title:c.title,[note?'body':'notes']:c.body}):undefined}/></Suspense><div className="wb-toolbar note-tools">{reviewButton}<details className="note-more"><summary aria-label={'More for '+titleOf(entry)}>⋯</summary><div className="note-more-menu" onClick={e=>{if((e.target as HTMLElement).closest('button'))(e.currentTarget.parentElement as HTMLDetailsElement).open=false}}><button className="cozy-duplicate" onClick={duplicate}>Duplicate</button>{note&&<button onClick={remind}>Add reminder</button>}{scheduleReview&&<button onClick={scheduleReview}>Schedule review</button>}</div></details></div></div>
 // A calendar event's own compact tile: the time is the first thing a parent's eye hits, in a
 // fixed-width column so a whole day's times line up for a straight vertical scan. showKidBorder and
 // showKidHeader are each their own opt-in (see the Kids page's appearance settings) and both require
 // parentMode -- a solo student who never turns parent mode on always gets the plain subject-based
 // header and a neutral border here, exactly as before the family calendar existed, never "Family" or
 // a color that means nothing to them.
 // A kid's own border style (see the Kids page's Appearance panel) only applies when a specific kid is
 // both tagged and showing -- an untagged "Family" item or a solo student's plain tile always gets the
 // ordinary border, never someone else's chosen style.
 const borderStyle=showKidBorder&&kid?kid.borderStyle??'solid':'solid'
 const tracked=tracksDone(collection,entry)
 // On Home's day lists: an event going on right now says so, and one already over today steps back.
 const nowHM=new Date().toTimeString().slice(0,5),isToday=inDay&&entry.date===localDate()
 const start=String(entry.time??''),end=String(entry.endTime??'')
 const happening=isToday&&!!start&&start<=nowHM&&(end?nowHM<end:nowHM<String(Number(start.slice(0,2))+1).padStart(2,'0')+start.slice(2))
 const over=isToday&&!happening&&!!start&&(end||start)<nowHM
 if(collection==='calendarEvents')return <article data-entry-id={entry.id} className={'wb-family-event kid-border-'+borderStyle+(done?' is-complete':'')+(needsReview?' needs-review-record':'')+(happening?' is-now':'')+(over?' is-over':'')} style={{'--kid-color':showKidBorder?kid?.color??'#b47e75':undefined,'--kid-color-2':showKidBorder&&alsoKids[0]?.color?alsoKids[0].color:undefined,...(showKidBorder?toneVars(kid?.color??'#b47e75'):{})} as CSSProperties}>
  <div className="wb-family-event-main">
   <div className="wb-family-event-time">{happening&&<span className="wb-family-event-now">Now</span>}{entry.time?<><span className="wb-family-event-start">{classTime(String(entry.time))}</span>{entry.endTime&&<span className="wb-family-event-end">–{classTime(String(entry.endTime))}</span>}</>:<span className="wb-family-event-start">All day</span>}</div>
   <div className="wb-family-event-info">
    {(showKidHeader||subject||Boolean(entry.subjectId))&&<small>{showKidHeader?<>{whoChip??'Family'}{subject?' · '+subject:''}</>:subject??'Removed subject'}</small>}
    <h3>{titleText}{inSeries&&<span className="wb-repeat-mark" title={'Repeats · '+seriesCount+' dates'} aria-label="Repeats"> ↻</span>}</h3>
    {Boolean(entry.location)&&<small className="event-place"><Icon name="pin" size={15}/> <a href={mapsLink(String(entry.location))} target="_blank" rel="noreferrer">{String(entry.location)}</a></small>}
    {(Boolean(entry.driver)||Boolean(leaveBy(entry.time as string|undefined,entry.travelMinutes as number|undefined)))&&<small className="event-driver">🚗 {leaveBy(entry.time as string|undefined,entry.travelMinutes as number|undefined)?'Leave by '+classTime(leaveBy(entry.time as string,entry.travelMinutes as number)!)+(entry.driver?' · ':''):''}{entry.driver?String(entry.driver)+' driving':''}</small>}
   </div>
   {reviewBadge}{due&&!sameDay&&(tracked||daysUntil(due)>=0)&&<span className={'countdown-chip '+(daysUntil(due)<0?'is-overdue':'')}>{tracked?dueLabel:daysUntil(due)===0?'Today':daysUntil(due)===1?'Tomorrow':'In '+daysUntil(due)+' days'}</span>}
  </div>
  <div className="wb-toolbar">{reviewButton}{tracked&&<button onClick={toggle}>{done?'Reopen':'Complete'}</button>}{inDay?null:<button onClick={edit}>Edit</button>}<details className={inDay?'card-more':'wb-actions'}>{inDay?<summary aria-label={'More actions for '+titleOf(entry)} title="More actions">⋯</summary>:<summary>More actions</summary>}<div onClick={inDay?e=>{(e.currentTarget.parentElement as HTMLDetailsElement).open=false}:undefined}>{inDay&&<button onClick={edit}>Edit</button>}<button onClick={duplicate}>Duplicate</button><button onClick={remove}>Move to Trash</button>{inSeries&&<button onClick={removeFollowing}>Delete this and the ones after</button>}{inSeries&&<button onClick={removeSeries}>Delete whole series ({seriesCount})</button>}</div></details></div>
 </article>
 return <article data-entry-id={entry.id} className={'wb-record wb-record-'+collection+(personEdge&&!paper?' has-person':'')+' '+(paper?'wb-sticky note-font-'+String(entry.font??'rounded'):'')+(done?' is-complete':'')+(needsReview?' needs-review-record':'')} style={paper?{'--note-paper':String(entry.color??'#fff2b4'),'--note-ink':String(entry.textColor??'#2f2942')} as CSSProperties:{'--subject-accent':subjectColor??String(entry.color??'#b47e75'),...personEdge} as CSSProperties}>
  <>{paper&&<span className="push-pin pin-0" aria-hidden="true"/>}</>{reviewBadge}<small>{!paper&&whoChip}{subject??(entry.subjectId?'Removed subject':'General')} · {labels[collection]}{note&&entry.pinned?' · Pinned':''}</small><h3>{titleOf(entry)}</h3>{Boolean(entry.due||entry.date)&&<p>{dateLabel(String(entry.due??entry.date))}{done?' · Completed':''} {due&&<span className={'countdown-chip '+(daysUntil(due)<0?'is-overdue':'')}>{dueLabel}</span>}{plannedChip}{attachChips}{subtaskProgress&&<span className="subtask-chip">{subtaskProgress}</span>}{inSeries&&<span className="subtask-chip">1 of {seriesCount} dates</span>}</p>}
  {Boolean(entry.body||entry.notes)&&<div className="wb-record-body" style={{background:String(entry.highlight??'transparent')}}><SafeNoteBody text={String(entry.body??entry.notes)}/></div>}
  {collection==='subjects'&&<p>{String(entry.teacher??'')}{entry.room?' · '+String(entry.room):''}</p>}
  <div className="wb-toolbar">{canComplete&&<button onClick={toggle}>{done?'Reopen':'Complete'}</button>}{reviewButton}{startFocusButton}<button onClick={edit}>Edit</button><details className="wb-actions"><summary>More actions</summary><div><button onClick={duplicate}>Duplicate</button>{note&&<button onClick={remind}>Add reminder</button>}{note&&<button onClick={pin}>{entry.pinned?'Remove from board':'Pin to board'}</button>}{scheduleReview&&<button onClick={scheduleReview}>Schedule review</button>}<button onClick={remove}>Move to Trash</button>{inSeries&&<button onClick={removeFollowing}>Delete this and the ones after</button>}{inSeries&&<button onClick={removeSeries}>Delete whole series ({seriesCount})</button>}</div></details></div>
 </article>
}

/** The confirmation people see after doing something: the action's own message ("Added 6 dates…"), or a
 * short "✓ Saved". It floats at the bottom of the screen, above any open dialog, and fades on its own. */
function SaveStatusToast({message,saved,dismiss}:{message:string;saved:number;dismiss:()=>void}){
 // Each confirmation has its own key (a new save or message shows again); it hides itself after a moment.
 const key=message?'m:'+saved+':'+message:saved?'s:'+saved:''
 const [hidden,setHidden]=useState(''),ref=useRef<HTMLDivElement>(null)
 const text=key&&hidden!==key?message||'✓ Saved':''
 useEffect(()=>{if(!key)return;const timer=window.setTimeout(()=>{setHidden(key);if(message)dismiss()},message?7000:2500);return()=>window.clearTimeout(timer)},[key,message,dismiss])
 // A popover sits in the top layer, so it shows above a dialog that's already open.
 useEffect(()=>{const el=ref.current as (HTMLDivElement&{showPopover?:()=>void;hidePopover?:()=>void})|null;if(!el?.showPopover||!text)return;try{el.hidePopover?.();el.showPopover()}catch{/* not in the page yet */}},[key,text])
 if(!text)return null
 const problem=/not saved|could ?n[o’']t|can[’']?t|cannot|error|failed|unavailable|needs attention|no longer|only /i.test(text)
 return <div ref={ref} popover="manual" className={'save-toast'+(problem?' is-problem':'')} role={problem?'alert':'status'} key={key}>{!/^✓/.test(text)&&<span aria-hidden="true">{problem?'⚠ ':'✓ '}</span>}{text}<button type="button" aria-label="Dismiss message" onClick={()=>{setHidden(key);dismiss()}}>×</button></div>
}
