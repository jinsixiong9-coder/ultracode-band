import Cocoa

// 全局单实例：同一台机器上无论从哪个目录打开 App，都只允许一个 Clawd 进程。
// 第二个实例会通知已在跑的实例显示窗口，然后自己退出。
func claimSingleInstance() -> Bool {
    let multi = ProcessInfo.processInfo.environment["CLAWD_ALLOW_MULTI"] == "1"
    guard !multi else { return true }
    try? FileManager.default.createDirectory(at: ClawdPaths.runtimeDir, withIntermediateDirectories: true)
    let path = ClawdPaths.runtimeDir.appendingPathComponent("widget.lock").path
    let fd = open(path, O_CREAT | O_RDWR, 0o600)
    guard fd >= 0 else { return true }
    if flock(fd, LOCK_EX | LOCK_NB) == 0 { return true }
    // 已有实例：请求它显示窗口后退出。
    let command = CommandLine.arguments.contains("--settings") ? "settings" : "widget"
    DistributedNotificationCenter.default().postNotificationName(
        clawdShowWidget, object: nil, userInfo: ["command": command], deliverImmediately: true
    )
    close(fd)
    return false
}

guard claimSingleInstance() else { exit(EXIT_SUCCESS) }

let app = NSApplication.shared
app.setActivationPolicy(.accessory)
let windows = WidgetWindows.shared
let settings = SettingsWindowController(windows: windows)
let menuBar = MenuBarController(windows: windows, settings: settings)
let shortcut = WidgetShortcut { windows.toggle() }
// 第二个实例请求唤起时，显示挂件（若指定 --settings 则打开设置）。
let showObserver = DistributedNotificationCenter.default().addObserver(
    forName: clawdShowWidget, object: nil, queue: .main
) { note in
    let command = (note.userInfo?["command"] as? String) ?? "widget"
    if command == "settings" { settings.show() } else { _ = windows.makeWindow() }
}
_ = showObserver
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
