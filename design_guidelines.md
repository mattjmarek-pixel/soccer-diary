# Soccer Diary — Design Guidelines

## Brand Identity

**Purpose**: A habit-forming training journal for soccer players to track daily progress, record skills, and build consistent improvement routines.

**Aesthetic Direction**: Night Match
- Deep blue vertical gradients, gold highlights, and translucent glass surfaces
- Crisp, performance-focused layouts with high contrast and readable metadata
- Memorable element: A polished player-development dashboard that feels like a match-night ritual

**Differentiation**: The timeline feels like scrolling through match highlights—every entry is a small victory. This isn't a passive log; it's a hype reel of your training journey.

## Navigation Architecture

**Root Navigation**: Bottom Tab Bar
- **Home** - Daily kickoff, weekly training minutes, seven-day form, level progress, and recent sessions
- **Timeline** - Chronological feed of all diary entries
- **Stats** - Training statistics and charts
- **Card** - Shareable player card, personal bests, and achievements
- **Profile** - User settings and links to Social and Achievements
- **New Entry** (floating gold button) - Create a diary entry

**Authentication**: Required
- Use Apple Sign-In (iOS) + Google Sign-In (Android)
- Onboarding: 3-screen swipeable intro → sign-up/login
- Profile includes logout (with confirmation) and delete account (nested under Settings > Account > Delete)

## Screen-by-Screen Specifications

### 1. Onboarding (Stack-Only Flow)
**Screens**: 3 swipeable cards → Auth screen
- **Onboarding Cards**: Full-screen illustrations with headline + subtext
  - Card 1: "Track Every Session" (illustration: player with ball)
  - Card 2: "Watch Your Progress" (illustration: upward graph with soccer ball)
  - Card 3: "Build Your Legacy" (illustration: trophy)
- **Auth Screen**: 
  - Logo at top
  - "Sign in with Apple" button
  - "Sign in with Google" button
  - Links to Privacy Policy & Terms (bottom)

### 2. Home Tab
**Layout**:
- Header: Day, matchweek number, time-based greeting, and streak
- Kickoff card: Today's/tonight's training focus based on the lowest skill, daily minutes ring, and full-time state after logging
- Weekly minutes total and comparison with the previous week
- Seven-day form row, XP level card, and two recent sessions with a Timeline link

### 3. Timeline
**Layout**:
- Header: Transparent, title "Timeline", right button: Filter icon
- Main: Scrollable list of diary entry cards
- Safe area: top = headerHeight + 24px, bottom = tabBarHeight + 24px

**Entry Card**:
- Date (large, bold)
- Mood indicator (5 colored dots, filled based on rating)
- Text preview (2 lines, truncated)
- Skill tags (chips: "Dribbling", "Shooting", etc.)
- Video thumbnail (if attached, plays inline on tap)
- Tap card → navigates to Diary Detail

**Empty State**: Illustration (empty-timeline.png) with "Start your journey" CTA

### 4. New Entry (Modal Screen via FAB)
**Layout**:
- Header: "New Entry", left: Cancel, right: Save
- Main: Scrollable form
- Safe area: top = 24px, bottom = insets.bottom + 24px

**Form Fields** (top to bottom):
1. Date picker (default: today)
2. Mood slider (1-5, with emoji indicators)
3. Training duration (number input, minutes)
4. Text area: "How did training go?" (multiline)
5. Skill checkboxes with notes:
   - Dribbling, Shooting, Passing, First Touch, Fitness, Tactics
   - Each has collapsible notes field
6. Video section:
   - "Add Video" button
   - If video added, show thumbnail with remove icon
7. Submit button below form (full-width, bold)

### 5. Diary Detail (Pushed from Timeline)
**Layout**:
- Header: Default navigation, title: Date, right: Edit icon
- Main: Scrollable content
- Safe area: top = 24px, bottom = insets.bottom + 24px

**Content**:
- Mood + duration at top
- Full text entry
- Skills worked on (cards with notes)
- Video player (if attached, full-width, 16:9 aspect)

### 6. Profile Tab
**Layout**:
- Header: Transparent, title "Profile"
- Main: Scrollable
- Safe area: top = headerHeight + 24px, bottom = tabBarHeight + 24px

**Sections**:
1. Avatar + Name (editable via Edit Profile button)
2. Stats cards: Total Entries, Training Hours, Current Streak
3. "Upgrade to Premium" card (if free user)
4. List: Edit Profile, Settings, Help, Logout

### 7. Edit Profile (Modal)
**Layout**:
- Header: "Edit Profile", left: Cancel, right: Save
- Main: Scrollable form with avatar picker, name, age, team, position, preferred foot
- Safe area: top = 24px, bottom = insets.bottom + 24px

### 8. Filter Modal (from Timeline)
**Layout**:
- Header: "Filter Entries", left: Cancel, right: Apply
- Main: Form with date range picker, skill multi-select, search bar
- Safe area: top = 24px, bottom = insets.bottom + 24px

### 9. Player Card
**Layout**:
- Title: "Your card", current level out of six, and a six-segment level track
- Collectible 250 × 330 card with OVR, position, photo or placeholder, name, and six skill ratings
- Material progresses by level: silver, steel, gold, emerald, purple holo, and red
- Share action captures the card; personal bests show longest session, best streak, and total sessions
- Earned and locked achievement badges appear in a five-column hex grid

## Color Palette

**Primary**: `#FFC83D` (Gold) - CTAs, active states, progress
**Background**: Vertical gradient `#081033` → `#12206F` → `#1A2C9E`
**Surface**: `rgba(255,255,255,0.06)` with a translucent white border
**Text**: `#FFFFFF` (Pure White) - Primary text
**Text Secondary**: `#C7D0FF` (Lavender) - Metadata, captions
**Muted**: `#9FB0FF` - Labels and secondary metadata
**Accent**: `#FFC83D` (Gold) - Highlights, streaks
**Error**: `#FF8585`
**Success**: `#5CE0B0`

## Typography

**Font**: Manrope (Google Font)
- **Display**: Manrope ExtraBold, 28px - Screen titles
- **Heading**: Manrope SemiBold, 20px - Card titles, section headers
- **Body**: Manrope Regular, 16px - Entry text, descriptions
- **Caption**: Manrope Regular, 14px - Metadata, timestamps
- **Button**: Manrope SemiBold, 16px - All CTAs

## Visual Design

**Touchable Feedback**: 
- Cards: scale down to 0.98 on press, subtle opacity change
- Buttons: background darkens 10% on press
- FAB: drop shadow (offset: 0/2, opacity: 0.10, radius: 2)

**Icons**: Feather icons from @expo/vector-icons (white, muted lavender, or gold)

**Cards**: 
- Background: Surface color
- Border radius: 24px
- Translucent white border; use soft dark shadows on the kickoff and collectible player cards
- 16px padding

## Assets to Generate

1. **icon.png** - App icon: Soccer ball with gold glow on dark blue background - USED: Device home screen
2. **splash-icon.png** - Simplified icon for splash screen - USED: App launch
3. **empty-timeline.png** - Illustration: Soccer player on empty field looking at horizon - USED: Timeline empty state
4. **onboarding-track.png** - Player dribbling with motion trails - USED: Onboarding screen 1
5. **onboarding-progress.png** - Upward trending graph with soccer ball at peak - USED: Onboarding screen 2
6. **onboarding-legacy.png** - Trophy with subtle gold glow - USED: Onboarding screen 3
7. **avatar-placeholder.png** - Silhouette of player in action pose - USED: Default user avatar

**Asset Style**: Minimalist, single-color illustrations (white on transparent) with optional gold accent. Clean lines, not clipart. Athletic and energetic.