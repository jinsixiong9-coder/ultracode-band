import Cocoa

let app = NSApplication.shared
app.setActivationPolicy(.accessory)
let windows = WidgetWindows.shared
let settings = SettingsWindowController(windows: windows)
let menuBar = MenuBarController(windows: windows, settings: settings)
let shortcut = WidgetShortcut { windows.toggle() }
let args = CommandLine.arguments
// 调试：CLAWD_CYCLE=输出目录 时，按顺序播放全部场景，每个场景存一张 PNG 后退出。
if let dir = ProcessInfo.processInfo.environment["CLAWD_CYCLE"] {
    guard let controller = windows.makeWindow() ? windows.controller : nil else { exit(EXIT_FAILURE) }
    controller.cycleScenes(into: URL(fileURLWithPath: dir, isDirectory: true)) { exit(EXIT_SUCCESS) }
    app.run()
}
let startClosed = args.contains("--start-closed")
let settingsOnly = args.contains("--settings")
if !shortcut.start() && startClosed { exit(EXIT_FAILURE) }
if !startClosed && !settingsOnly { _ = windows.makeWindow() }
if settingsOnly { settings.show() }
_ = menuBar
app.run()
