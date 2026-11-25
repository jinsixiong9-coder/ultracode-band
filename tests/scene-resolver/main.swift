import Foundation

var failures = 0
func check(_ cond: Bool, _ msg: String) {
    if !cond { failures += 1; print("FAIL:", msg) } else { print("ok:", msg) }
}
func date(_ h: Int, _ m: Int, day: Int = 23) -> Date {
    var c = DateComponents()
    c.year = 2026; c.month = 11; c.day = day; c.hour = h; c.minute = m
    return Calendar.current.date(from: c)!
}

let cfg = ClawdConfig()
var r = SceneResolver()
func scene(_ input: SceneInput, _ resolver: inout SceneResolver) -> String { resolver.resolve(input).key }
func at(_ h: Int, _ m: Int, role: String = "idle", temp: Double? = 40, building: Bool = false,
        claude: Bool = true, awake: Date? = nil, afternoonAwake: Bool = false,
        mut: ((inout ClawdConfig) -> Void)? = nil) -> String {
    var c = cfg; mut?(&c)
    var x = SceneInput(now: date(h, m), tempC: temp, role: role, building: building, config: c, clickUntil: nil)
    x.claudeRunning = claude
    x.awakeUntil = awake
    x.afternoonAwake = afternoonAwake
    return scene(x, &r)
}

// 待机：时段不再自动切咖啡，普通 Clawd。
r = SceneResolver()
check(at(6, 0) == "idle", "06:00 待机 → idle")
check(at(11, 59) == "idle", "11:59 待机 → idle")
r = SceneResolver()
check(at(12, 0) == "idle", "12:00 待机 → idle")
r = SceneResolver()
check(at(20, 59) == "idle", "20:59 待机 → idle")
r = SceneResolver()
check(at(21, 0) == "cat", "21:00 → cat")
check(at(0, 0) == "cat", "00:00 → cat")

// 下午困倦：13:00-17:00，被揉醒后回到 idle。
r = SceneResolver()
check(at(13, 0) == "sleepy", "13:00 → sleepy")
check(at(16, 59) == "sleepy", "16:59 → sleepy")
check(at(13, 5, afternoonAwake: true) == "idle", "揉过眼睛 → idle")
r = SceneResolver()
check(at(17, 0) == "idle", "17:00 → idle")

// 睡眠模式：Claude 没开且空闲时睡；Claude 一开就普通 Clawd。
r = SceneResolver()
check(at(10, 0, claude: false) == "sleep", "Claude 关闭 + 空闲 → sleep")
check(at(10, 0, claude: true) == "idle", "Claude 打开 → idle")
check(at(10, 0, role: "guitarist", claude: false, mut: { $0.bandMode = true }) == "band:guitarist",
      "有角色在跑不算空闲")
check(at(10, 0, building: true, claude: false) == "code", "构建时不算空闲")
check(at(10, 0, claude: false, awake: date(10, 5)) == "idle", "被点醒后暂时不睡")
r = SceneResolver()
check(at(10, 0, claude: false, mut: { $0.sleepMode.enabled = false }) == "idle", "关掉睡眠模式 → idle")

// 构建优先于时间场景（band 关）
r = SceneResolver()
check(at(10, 0, building: true) == "code", "10:00 building → code")
r = SceneResolver()
check(at(22, 0, building: true) == "code", "22:00 building → code（构建优先于猫）")

// 过热 + 滞回
r = SceneResolver()
var hotCfg: (inout ClawdConfig) -> Void = { c in c.hot.thresholdC = 85; c.hot.hysteresisC = 5 }
check(at(10, 0, temp: 86, mut: hotCfg) == "hot", "86°C → hot")
check(at(10, 0, temp: 81, mut: hotCfg) == "hot", "81°C 仍 hot（滞回）")
check(at(10, 0, temp: 79, mut: hotCfg) == "idle", "79°C 退出 hot")
r = SceneResolver()
check(at(10, 0, temp: 90, mut: hotCfg) == "hot", "重新过热 → hot")

// 乐队模式
r = SceneResolver()
check(at(10, 0, role: "guitarist") == "idle", "乐队关：角色被待机覆盖")
r = SceneResolver()
check(at(10, 0, role: "guitarist", mut: { $0.bandMode = true }) == "band:guitarist", "乐队开：角色优先")
r = SceneResolver()
check(at(10, 0, role: "idle", mut: { $0.bandMode = true }) == "idle", "乐队开但 idle：待机")
r = SceneResolver()
check(at(10, 0, role: "guitarist", temp: 99, mut: { $0.bandMode = true; $0.bandPriority = true }) == "hot",
      "过热仍优先于乐队（含 bandPriority）")
r = SceneResolver()
check(at(10, 0, role: "guitarist", temp: 60, mut: { $0.bandMode = true; $0.bandPriority = true }) == "band:guitarist",
      "未过热时 bandPriority 乐队优先")

// 乐队模式打开后，构建/写代码场景由乐手角色接管（bandPriority 开）
r = SceneResolver()
check(at(10, 0, role: "guitarist", building: true, mut: { $0.bandMode = true }) == "code",
      "乐队优先关：构建时仍显示写代码")
r = SceneResolver()
check(at(10, 0, role: "guitarist", building: true,
          mut: { $0.bandMode = true; $0.bandPriority = true }) == "band:guitarist",
      "乐队优先开：构建时显示吉他手，不再显示写代码")
r = SceneResolver()
check(at(10, 0, role: "idle", building: true,
          mut: { $0.bandMode = true; $0.bandPriority = true }) == "code",
      "没有乐手在干活时仍显示写代码")

// 点击覆盖
r = SceneResolver()
var clickInput = SceneInput(now: date(10, 0), tempC: 40, role: "idle", building: false, config: cfg,
                            clickUntil: date(10, 0).addingTimeInterval(1.4))
clickInput.clickedScene = .wave
clickInput.claudeRunning = true
check(r.resolve(clickInput).key == "wave", "点击 → wave")
clickInput.clickUntil = date(10, 0).addingTimeInterval(-1)
check(r.resolve(clickInput).key == "idle", "点击过期 → 回到待机")

// 时间窗关闭
r = SceneResolver()
check(at(10, 0, mut: { $0.coffee.enabled = false }) == "idle", "咖啡场景关闭 → idle")
r = SceneResolver()
check(at(23, 0, mut: { $0.cat.enabled = false }) == "idle", "猫关闭 → idle")

// 点击时段（2026-11-23 周一，21/22 为周末）
let work = date(9, 0, day: 23), weekend = date(9, 0, day: 22)
let lunch = date(12, 30, day: 23), afternoon = date(14, 0, day: 23)
check(RhythmPicker.slot(work, config: cfg) == .morning, "工作日 09:00 → morning")
check(RhythmPicker.slot(weekend, config: cfg) == .weekendMorning, "周日 09:00 → weekendMorning")
check(RhythmPicker.slot(lunch, config: cfg) == .lunch, "12:30 → lunch")
check(RhythmPicker.slot(afternoon, config: cfg) == .afternoon, "14:00 → afternoon")
check(RhythmPicker.slot(date(18, 0), config: cfg) == .free, "18:00 → free")
check(RhythmPicker.clickChoices(.morning) == [.coffee, .wave], "早上咖啡/招手")
check(RhythmPicker.clickChoices(.weekendMorning) == [.cheer, .coffee, .wave], "周末欢呼/咖啡/招手")
check(RhythmPicker.clickChoices(.lunch) == [.wave, .pizza, .burger, .rice], "午饭招手/三种饭")
check(RhythmPicker.clickChoices(.afternoon) == [.wave], "下午醒着时招手")
check(RhythmPicker.slot(work, config: { var c = cfg; c.rhythm.enabled = false; return c }()) == .free,
      "关掉时段规则 → free")

print(failures == 0 ? "ALL PASS" : "\(failures) FAILURES")
exit(failures == 0 ? 0 : 1)
