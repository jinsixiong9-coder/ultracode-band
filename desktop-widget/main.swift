import Cocoa

let app = NSApplication.shared
app.setActivationPolicy(.accessory)
let windows = WidgetWindows.shared
let settings = SettingsWindowController(windows: windows)
let menuBar = MenuBarController(windows: windows, settings: settings)
let shortcut = WidgetShortcut { windows.toggle() }
let args = CommandLine.arguments
let startClosed = args.contains("--start-closed")
let settingsOnly = args.contains("--settings")
if !shortcut.start() && startClosed { exit(EXIT_FAILURE) }
if !startClosed && !settingsOnly { _ = windows.makeWindow() }
if settingsOnly { settings.show() }
_ = menuBar
app.run()
