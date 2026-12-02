# Meiro Better Workflow

Production-ready Tampermonkey/Greasemonkey userscript that enhances the Meiro.io platform workflow with automatic sorting, form filling, and UI improvements.

## Features

- **Auto-sort lists** - Automatically sorts lists by "Modified" date (newest first)
- **Form auto-fill** - Pre-fills email and Profile ID in campaign forms
- **Content size monitor** - Displays HTML content size in real-time
- **UI enhancements** - Responsive layout improvements and wider content areas
- **Delete button focus** - Auto-focuses delete button in confirmation modals (press Enter to confirm)
- **Autosave** - Automatic saving in campaign editor with configurable interval (90s default), toggle switch and countdown timer
- **Editor Layout** - Removes inner scrolling from campaign/template editor, expands iframe to match content height, sticky sidebar for element panel

- **Export destination filter** - "Export to" button on Custom segments list filters segments by active export destination (multi-select, OR) and by "Last run failed"
- **Export parameters** - Segment name cells (native table and filtered list) show the parameters of each active export, e.g. `Facebook Custom Audience: FB_Meiro_RFM2spici · 120205531773880057`
- **Bulk delete** - Checkboxes on Custom segments list rows (plus select-all in the header) and a "Delete selected" action that moves segments to Trash after confirmation

## Installation

1. Install [Tampermonkey](https://www.tampermonkey.net/) (Chrome/Edge/Firefox) or [Greasemonkey](https://www.greasespot.net/) (Firefox)
2. Click on the Tampermonkey icon → Create new script
3. Copy the entire script content and paste it
4. Save (Ctrl+S / Cmd+S)
5. Navigate to any `*.meiro.io` page

## Configuration

All settings are in the `CONFIG` object at the top of the script:

```javascript
const CONFIG = {
    logging: {
        enabled: true,
        level: 'INFO' // DEBUG, INFO, WARN, ERROR
    },
    form: {
        profileId: '00059461-1b48-f552-3d8c-9f0422f5aef8' // Change to your Profile ID
    },
    autosave: {
        interval: 90 // Save interval in seconds (default: 90)
    },
    // ... more options
}
```

## How it works

### Auto-sort
- Searches for "Modified" sort button on list pages
- Clicks twice to sort by newest first
- Max 20 attempts over 10 seconds

### Form filling (Campaigns only)
- Retrieves your email from user menu
- Auto-fills "Send to" email field
- Pre-fills Profile ID for testing
- Runs every second until form is filled

### Content size monitor (Campaigns only)
- Monitors Ace Editor content
- Displays size in KB (bottom-right corner)
- Updates every 3 seconds

### Autosave (Campaigns only)
- Automatically saves campaign editor content at configurable intervals
- Default interval: 90 seconds (`CONFIG.autosave.interval`)
- Toggle switch in editor UI to enable/disable
- Countdown timer shows time until next save
- Toggle state persisted in localStorage

### Editor Layout (Campaigns & Templates)
- Removes inner scrolling from the campaign/template editor
- CSS overrides eliminate nested scroll containers
- Dynamically resizes editor iframe to match content height
- Sticky sidebar keeps element panel visible while scrolling long templates
- Sidebar has internal scroll when content exceeds viewport height
- Polls every 1 second for iframe height and sidebar state
- Works on both `/campaigns/` and `/templates/` pages

### v1.9.0
- Export parameters are shown under each segment name (native table and filtered list), one grey line per active export destination; values follow the destination's parameter order and empty values are skipped
- New "Last run failed" checkbox in the "Export to" dropdown (counted in the button label); only ACTIVE exports count, and the newest finished/error run per destination decides (waiting/running runs are ignored)
- With destinations selected the failed run must be among the selected ones (AND); alone it matches any active destination
- Export runs are fetched per segment in batches of 6 with progress ("Checking export runs… 12/60"), cached per page visit and re-fetched after the checkbox is toggled off and on; segments that could not be checked are excluded and counted in the count line
- Failed rows show a red "Last run failed: <destination> (<date>)" line

### v1.8.0
- New "Export to" button next to "Others" on `/segments/custom`
- Destinations are loaded dynamically from the Meiro API; selecting one or more shows segments actively exporting to any of them
- Active export = repetitive schedule with at least one time entry, or static schedule in the future
- Respects native My segments / Shared with me / Others, search and tag filters
- Native table is hidden (not removed) while the filter is active; unchecking all restores it
- Bulk delete: row checkboxes (native table and filtered list) and a select-all checkbox in the Name header; selection bar with "Delete selected" and "Clear selection"
- Deletion asks for confirmation in an in-page modal, deletes sequentially with progress, and reports failures (name and HTTP status); segments go to Meiro's Trash and can be restored from there

### UI improvements
- Wider content areas for better workspace
- Responsive adjustments for different screen sizes
- Applied automatically via CSS injection

## Debug console

Access the application in browser console:

```javascript
// View resource stats
window.MeiroBetterWorkflow.app.resourceManager.getStats()

// Enable debug logging
window.MeiroBetterWorkflow.config.logging.level = 'DEBUG'

// Access configuration
window.MeiroBetterWorkflow.config
```

## Architecture

Built with enterprise-grade patterns:
- **Modular design** - Each feature is a separate class
- **Centralized logging** - Comprehensive debug information
- **Resource management** - Automatic cleanup, no memory leaks
- **Error handling** - Try-catch blocks on all operations
- **MutationObservers** - Reactive to DOM changes

## Requirements

- Meiro.io account
- Modern browser (Chrome, Firefox, Edge, Safari)
- Tampermonkey or Greasemonkey extension

## Browser compatibility

- ✅ Chrome/Edge (Tampermonkey)
- ✅ Firefox (Tampermonkey/Greasemonkey)
- ✅ Safari (Tampermonkey)
- ✅ Opera (Tampermonkey)

## License

MIT

## Author

Vojta Florian

## Version

2025-09-29 - Production Ready
