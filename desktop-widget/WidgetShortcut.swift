import Carbon
import Cocoa

/// Carbon ignores Fn in RegisterEventHotKey. Only reserve F8 while Fn is held;
/// listen for modifier transitions, not other apps' key presses.
final class WidgetShortcut {
    private static let signature: OSType = 0x436C7764 // Clwd
    private var modifierHandler: EventHandlerRef?
    private var hotKeyHandler: EventHandlerRef?
    private var localMonitor: Any?
    private var hotKey: EventHotKeyRef?
    private var generation: UInt32 = 0
    private var pressed = false
    private let toggle: () -> Void

    init(toggle: @escaping () -> Void) { self.toggle = toggle }

    @discardableResult func start() -> Bool {
        if hotKeyHandler != nil { return true }
        let context = Unmanaged.passUnretained(self).toOpaque()
        var events = [kEventHotKeyPressed, kEventHotKeyReleased].map {
            EventTypeSpec(eventClass: OSType(kEventClassKeyboard), eventKind: UInt32($0))
        }
        let status = InstallEventHandler(GetApplicationEventTarget(), { _, event, context in
            guard let event, let context else { return OSStatus(eventNotHandledErr) }
            return Unmanaged<WidgetShortcut>.fromOpaque(context).takeUnretainedValue().handle(event)
        }, events.count, &events, context, &hotKeyHandler)
        guard status == noErr else {
            fputs("Fn+F8: cannot install hotkey handler (\(status))\n", stderr); return false
        }

        // The Carbon monitor target receives copies only when this app is inactive.
        var modifiers = EventTypeSpec(eventClass: OSType(kEventClassKeyboard), eventKind: UInt32(kEventRawKeyModifiersChanged))
        let monitorStatus = InstallEventHandler(GetEventMonitorTarget(), { _, event, context in
            var flags: UInt32 = 0
            if let event, let context, GetEventParameter(event, UInt32(kEventParamKeyModifiers),
                    UInt32(typeUInt32), nil, MemoryLayout.size(ofValue: flags), nil, &flags) == noErr {
                let shortcut = Unmanaged<WidgetShortcut>.fromOpaque(context).takeUnretainedValue()
                shortcut.setFnDown(flags & UInt32(kEventKeyModifierFnMask) != 0)
            }
            return OSStatus(eventNotHandledErr) // Never consume the modifier itself.
        }, 1, &modifiers, context, &modifierHandler)
        guard monitorStatus == noErr else {
            fputs("Fn+F8: cannot install modifier monitor (\(monitorStatus))\n", stderr)
            stop(); return false
        }
        localMonitor = NSEvent.addLocalMonitorForEvents(matching: .flagsChanged) { [weak self] event in
            self?.setFnDown(event.modifierFlags.contains(.function))
            return event
        }
        guard localMonitor != nil else { stop(); return false }
        return true
    }

    private func setFnDown(_ down: Bool) {
        guard down else { disarm(); return }
        guard hotKey == nil else { return }
        generation &+= 1
        let id = EventHotKeyID(signature: Self.signature, id: generation)
        let status = RegisterEventHotKey(UInt32(kVK_F8), 0, id, GetApplicationEventTarget(),
                                         UInt32(kEventHotKeyExclusive), &hotKey)
        if status != noErr { fputs("Fn+F8: F8 unavailable (\(status))\n", stderr) }
    }

    private func disarm() {
        if let hotKey { UnregisterEventHotKey(hotKey) }
        hotKey = nil
        pressed = false
    }

    private func handle(_ event: EventRef) -> OSStatus {
        var id = EventHotKeyID()
        guard hotKey != nil, GetEventParameter(event, EventParamName(kEventParamDirectObject),
            EventParamType(typeEventHotKeyID), nil, MemoryLayout.size(ofValue: id), nil, &id) == noErr,
            id.signature == Self.signature, id.id == generation else { return OSStatus(eventNotHandledErr) }
        if GetEventKind(event) == UInt32(kEventHotKeyReleased) { pressed = false }
        else if !pressed { pressed = true; toggle() }
        return noErr
    }

    private func stop() {
        disarm()
        if let localMonitor { NSEvent.removeMonitor(localMonitor) }
        localMonitor = nil
        if let modifierHandler { RemoveEventHandler(modifierHandler) }
        modifierHandler = nil
        if let hotKeyHandler { RemoveEventHandler(hotKeyHandler) }
        hotKeyHandler = nil
    }

    deinit { stop() }
}
