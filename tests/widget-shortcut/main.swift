// Drive our own event handlers without posting keys to the desktop.
import Carbon
import Cocoa

let app = NSApplication.shared
app.setActivationPolicy(.accessory)
// 测试固定走角色渲染：关掉按时间/温度切换的场景。
let configDir = ClawdPaths.runtimeDir
try? FileManager.default.createDirectory(at: configDir, withIntermediateDirectories: true)
try? Data(#"{"version":1,"bandMode":true,"cat":{"enabled":false},"coffee":{"enabled":false},"hot":{"enabled":false},"code":{"enabled":false}}"#.utf8)
    .write(to: ClawdPaths.configFile, options: .atomic)
app.finishLaunching()
let windows = WidgetWindows()
let shortcut = WidgetShortcut { windows.toggle() }
precondition(shortcut.start(), "could not install shortcut handlers")
windows.toggle()
let first = windows.window!
let firstController = first.contentViewController as! ClawdViewController
let frame = first.frame.offsetBy(dx: 5, dy: 5)
first.setFrame(frame, display: false)
let foreground = NSWorkspace.shared.frontmostApplication?.processIdentifier
var closeCount = 0
let token = NotificationCenter.default.addObserver(forName: NSWindow.willCloseNotification, object: first, queue: nil) { _ in closeCount += 1 }

func modifier(_ code: Int, _ flags: CGEventFlags, local: Bool = false) {
    let raw = CGEvent(source: nil)!
    raw.type = .flagsChanged
    raw.setIntegerValueField(.keyboardEventKeycode, value: Int64(code))
    raw.flags = flags
    if local {
        app.sendEvent(NSEvent(cgEvent: raw)!)
    } else {
        var event: EventRef?
        precondition(CreateEventWithCGEvent(nil, raw, 0, &event) == noErr)
        defer { ReleaseEvent(event) }
        _ = SendEventToEventTarget(event, GetEventMonitorTarget())
    }
}

@discardableResult func hotKey(_ kind: Int, generation: UInt32 = 1) -> OSStatus {
    var event: EventRef?
    precondition(CreateEvent(nil, OSType(kEventClassKeyboard), UInt32(kind), 0, 0, &event) == noErr)
    defer { ReleaseEvent(event) }
    var id = EventHotKeyID(signature: 0x436C7764, id: generation)
    precondition(SetEventParameter(event, EventParamName(kEventParamDirectObject), EventParamType(typeEventHotKeyID), MemoryLayout.size(ofValue: id), &id) == noErr)
    return SendEventToEventTarget(event, GetApplicationEventTarget())
}

func f8IsFree() -> Bool {
    var probe: EventHotKeyRef?
    let status = RegisterEventHotKey(UInt32(kVK_F8), 0, EventHotKeyID(signature: 0x54737438, id: 1),
                                     GetApplicationEventTarget(), UInt32(kEventHotKeyExclusive), &probe)
    if let probe { UnregisterEventHotKey(probe) }
    return status == noErr
}

modifier(kVK_Shift, .maskShift)
precondition(f8IsFree(), "bare F8 must be available before Fn")
precondition(hotKey(kEventHotKeyPressed) != noErr && windows.window === first && first.isVisible)
modifier(kVK_Function, .maskSecondaryFn)
precondition(!f8IsFree(), "F8 must be reserved while Fn is held")
precondition(hotKey(kEventHotKeyPressed) == noErr)
precondition(closeCount == 1 && windows.window == nil && !first.isVisible)
precondition(firstController.timer?.isValid == false)
hotKey(kEventHotKeyPressed) // Held down / repeat.
precondition(windows.window == nil)
modifier(kVK_Function, []) // Releasing Fn before F8 must reset the latch.
precondition(f8IsFree(), "bare F8 must be released when Fn goes up")
precondition(hotKey(kEventHotKeyPressed) != noErr && windows.window == nil)

let state = ClawdPaths.stateFile
try FileManager.default.createDirectory(at: state.deletingLastPathComponent(), withIntermediateDirectories: true)
try Data(#"{"role":"violinist"}"#.utf8).write(to: state, options: .atomic)
modifier(kVK_Function, .maskSecondaryFn, local: true)
precondition(hotKey(kEventHotKeyPressed) != noErr && windows.window == nil) // Stale registration.
precondition(hotKey(kEventHotKeyPressed, generation: 2) == noErr)
let reopened = windows.window!
precondition(reopened !== first && reopened.isVisible && reopened.frame == frame)
precondition(!reopened.isKeyWindow && NSWorkspace.shared.frontmostApplication?.processIdentifier == foreground)
precondition((reopened.contentViewController as! ClawdViewController).currentRole == "violinist")
precondition(hotKey(kEventHotKeyReleased, generation: 2) == noErr)
precondition(hotKey(kEventHotKeyPressed, generation: 2) == noErr && windows.window == nil)
modifier(kVK_Function, [], local: true)
precondition(f8IsFree(), "local Fn release must also free F8")
NotificationCenter.default.removeObserver(token)
