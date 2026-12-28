import Cocoa
import Carbon.HIToolbox
import WebKit
import ServiceManagement

final class Panel: NSPanel {
    override var canBecomeKey: Bool { true }
}
final class Crew: NSObject, NSApplicationDelegate, WKScriptMessageHandler, WKNavigationDelegate {
    let window = Panel(contentRect: NSRect(x:0,y:0,width:180,height:160), styleMask:[.borderless,.nonactivatingPanel], backing:.buffered,defer:false)
    let status = NSStatusBar.system.statusItem(withLength:NSStatusItem.variableLength)
    var web: WKWebView!
    var feed: Feed?
    var hits = [NSRect]()
    var mode = "attached", open = false, hidden = false, dragging = false
    var targetID = CGWindowID(0), lastFullScan = Date.distantPast, lastCheck = Date.distantPast
    var lastHost: NSRect?, lastPointer = NSPoint(x:-1,y:-1)
    var tracking: Timer?, mouse: Timer?
    var dragStart = NSPoint.zero, origin = NSPoint.zero
    let prefs = UserDefaults.standard
    let demo = CommandLine.arguments.contains("--demo")
    var ready = false
    var resizing = false
    var shortcuts = [EventHotKeyRef]()
    let bindings = [("hide",kVK_ANSI_C,"C"),("office",kVK_ANSI_O,"O"),("toggleInspector",kVK_ANSI_I,"I"),("toggleLab",kVK_ANSI_D,"D")]
    func registerKeys(_ menu:NSMenu) {
        var spec = EventTypeSpec(eventClass: OSType(kEventClassKeyboard), eventKind: UInt32(kEventHotKeyPressed))
        let status = InstallEventHandler(GetApplicationEventTarget(), { _, event, user in
            guard let user else {return OSStatus(eventNotHandledErr)}
            var id = EventHotKeyID()
            let size = MemoryLayout<EventHotKeyID>.size
            guard GetEventParameter(event,EventParamName(kEventParamDirectObject),EventParamType(typeEventHotKeyID),nil,size,nil,&id) == noErr, id.signature == 0x43524557 else {return OSStatus(eventNotHandledErr)}
            let owner = Unmanaged<Crew>.fromOpaque(user).takeUnretainedValue()
            let index = Int(id.id)
            guard owner.bindings.indices.contains(index) else {return OSStatus(eventNotHandledErr)}
            let key = owner.bindings[index].0
            if key == "hide" {owner.visibility(!owner.hidden)}
            else {owner.visibility(false);owner.push("command",key)}
            return noErr
        },1,&spec,Unmanaged.passUnretained(self).toOpaque(),nil)
        for (i,(key,code,letter)) in bindings.enumerated(){
            var ref:EventHotKeyRef?
            let id = EventHotKeyID(signature:0x43524557,id:UInt32(i))
            let ok = status == noErr && RegisterEventHotKey(UInt32(code),UInt32(cmdKey|shiftKey),id,GetApplicationEventTarget(),0,&ref) == noErr
            if let ref {shortcuts.append(ref)}
            let action = key == "toggleInspector" ? "inspect" : key
            if let item = menu.items.first(where: { $0.representedObject as? String == action }) {
                item.title += "    ⇧⌘" + letter + (ok ? "" : " (unavailable)")
            }
        }
    }
    func applicationDidFinishLaunching(_ notification: Notification) {
        let config = WKWebViewConfiguration()
        config.userContentController.add(self,name:"crew")
        config.websiteDataStore = .nonPersistent()
        web = WKWebView(frame:window.contentView!.bounds,configuration:config)
        web.setValue(false,forKey:"drawsBackground")
        web.navigationDelegate = self
        window.contentView = web
        window.acceptsMouseMovedEvents = true
        window.isOpaque = false
        window.backgroundColor = .clear
        window.hasShadow = false
        window.hidesOnDeactivate = false
        window.collectionBehavior = [.canJoinAllSpaces,.fullScreenAuxiliary,.ignoresCycle]
        window.level = .floating
        window.ignoresMouseEvents = true
        status.button?.title = "Crew"
        let menu = NSMenu()
        for (title,action) in [("Show / Hide","hide"),("Toggle office","office"),("Crew inspector","inspect"),("Toggle demo","toggleLab"),("Larger","larger"),("Smaller","smaller"),("Wardrobe","wardrobe"),("Settings","settings"),("Demo & animation lab","lab"),("Connect live","live"),("Center on this display","center"),("Launch at login","login"),("Quit Codex Crew","quit")] {
            let item = menu.addItem(withTitle:title,action:#selector(command(_:)),keyEquivalent:action == "quit" ? "q" : "")
            item.representedObject = action
            item.target = self
            if action == "login" { item.state = SMAppService.mainApp.status == .enabled ? .on : .off }
        }
        #if !CREW_CHECK
        registerKeys(menu)
        #endif
        status.menu = menu
        NotificationCenter.default.addObserver(self,selector:#selector(displays),name:NSApplication.didChangeScreenParametersNotification,object:nil)
        #if CREW_CHECK
        let url = URL(fileURLWithPath:FileManager.default.currentDirectoryPath).appendingPathComponent("web/index.html")
        #else
        let url = Bundle.main.resourceURL!.appendingPathComponent("web/index.html")
        #endif
        web.loadFileURL(url,allowingReadAccessTo:url.deletingLastPathComponent())
        tracking = Timer.scheduledTimer(withTimeInterval:0.10,repeats:true){ [weak self] _ in self?.track() }
        mouse = Timer.scheduledTimer(withTimeInterval:1/30,repeats:true){ [weak self] _ in self?.pointer() }
        NSWorkspace.shared.notificationCenter.addObserver(self,selector:#selector(wake),name:NSWorkspace.didWakeNotification,object:nil)
    }
    @objc func displays() {
        lastHost = nil; targetID = 0
        place(window.frame.origin); track(); js("Crew.refresh()")
    }
    @objc func wake() { feed?.recover(); lastHost = nil; track(); js("Crew.refresh()") }
    func js(_ code:String) { if ready { web.evaluateJavaScript(code,completionHandler:nil) } }
    func push(_ key:String,_ value:Any) {
        guard let data = try? JSONSerialization.data(withJSONObject:[value]),let s = String(data:data,encoding:.utf8) else {return}
        js("Crew.\(key)(...\(s))")
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { ready = false; feed?.stop(); feed = nil; webView.reload() }
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        ready = true
        push("boot",["saved":prefs.string(forKey:"options") ?? "{}", "demo":demo])
    }
    func connect(_ on:Bool) {
        if on && feed == nil {
            feed = Feed { [weak self] rows in self?.push("snapshot",rows) }
            feed?.start()
        } else if !on { feed?.stop(); feed = nil }
    }
    @objc func command(_ sender:NSMenuItem) {
        guard let key = sender.representedObject as? String else { return }
        switch key {
        case "quit": NSApp.terminate(nil)
        case "login":
            do {
                if SMAppService.mainApp.status == .enabled {try SMAppService.mainApp.unregister()}
                else {try SMAppService.mainApp.register()}
                sender.state = SMAppService.mainApp.status == .enabled ? .on : .off
                if SMAppService.mainApp.status == .requiresApproval {SMAppService.openSystemSettingsLoginItems()}
            } catch {NSAlert(error:error).runModal()}
        case "hide": visibility(!hidden)
        case "center":
            visibility(false); push("command","float")
            if let s = NSScreen.screens.first(where:{$0.frame.contains(NSEvent.mouseLocation)}) {
                place(NSPoint(x:s.visibleFrame.midX-window.frame.width/2,y:s.visibleFrame.midY-window.frame.height/2),save:true)
            }
        default: visibility(false); push("command",key)
        }
    }
    func visibility(_ hide:Bool) {
        hidden = hide
        if hide {window.orderOut(nil)} else {lastHost = nil; track(); window.orderFrontRegardless()}
        push("visible",!hide)
    }
    var primaryTop:CGFloat { NSScreen.screens.first?.frame.maxY ?? 0 }
    func host() -> NSRect? {
        let canReuse = targetID != 0 && Date().timeIntervalSince(lastFullScan) < 3
        if canReuse, let list = CGWindowListCopyWindowInfo(.optionIncludingWindow,targetID) as? [[String:Any]],
           let row = list.first, row["kCGWindowIsOnscreen"] as? Bool == true,
           let dict = row["kCGWindowBounds"] as? NSDictionary, let r = CGRect(dictionaryRepresentation:dict) {
            return NSRect(x:r.minX,y:primaryTop-r.maxY,width:r.width,height:r.height)
        }
        lastFullScan = Date()
        targetID = 0
        let pids = Set(NSWorkspace.shared.runningApplications.filter{["com.openai.codex","com.openai.chat"].contains($0.bundleIdentifier ?? "") || $0.localizedName == "Codex"}.map{$0.processIdentifier})
        guard !pids.isEmpty,let rows = CGWindowListCopyWindowInfo([.optionOnScreenOnly,.excludeDesktopElements],kCGNullWindowID) as? [[String:Any]] else {return nil}
        for row in rows {
            guard let pid = row["kCGWindowOwnerPID"] as? Int32,pids.contains(pid),row["kCGWindowLayer"] as? Int == 0,
                  let dict = row["kCGWindowBounds"] as? NSDictionary,let r = CGRect(dictionaryRepresentation:dict),r.width>330,r.height>260 else {continue}
            targetID = row["kCGWindowNumber"] as? CGWindowID ?? 0
            return NSRect(x:r.minX,y:primaryTop-r.maxY,width:r.width,height:r.height)
        }
        return nil
    }
    func place(_ pt:NSPoint,save:Bool=false) {
        let f = window.frame
        let screens = NSScreen.screens
        guard let s = screens.first(where:{$0.frame.contains(NSPoint(x:pt.x+f.width/2,y:pt.y+10))}) ?? screens.first(where:{$0.frame.contains(pt)}) ?? NSScreen.main else {return}
        let b = s.visibleFrame
        let p = NSPoint(x:max(b.minX,min(pt.x,b.maxX-f.width)).rounded(),y:max(b.minY,min(pt.y,b.maxY-f.height)).rounded())
        if p != f.origin {window.setFrameOrigin(p)}
        if save {prefs.set(NSStringFromPoint(p),forKey:"position")}
    }
    func track() {
        guard ready && !hidden && !dragging else {return}
        if mode == "floating" || mode == "office" {return}
        if targetID == 0 && lastHost != nil && Date().timeIntervalSince(lastFullScan) < 2 {return}
        if lastHost != nil && NSEvent.pressedMouseButtons == 0 && Date().timeIntervalSince(lastCheck) < 0.95 {return}
        lastCheck = Date()
        let h = host()
        if h == lastHost && h != nil {return}
        lastHost = h
        if let h = h {
            place(NSPoint(x:h.midX-window.frame.width/2+min(110,h.width*0.12),y:h.minY+CGFloat(prefs.integer(forKey:"lift"))))
        } else if let b = NSScreen.main?.visibleFrame {lastHost = .zero; place(NSPoint(x:b.maxX-window.frame.width-24,y:b.minY+60))}
    }
    func pointer(at p:NSPoint = NSEvent.mouseLocation) {
        guard !hidden && ready else {return}
        let f = window.frame
        let q = NSPoint(x:p.x-f.minX,y:f.maxY-p.y)
        let hit = resizing || dragging || hits.contains{$0.contains(q)}
        if window.ignoresMouseEvents == hit {window.ignoresMouseEvents = !hit}
        if q != lastPointer && (f.contains(p) || hit || NSRect(origin:.zero,size:f.size).contains(lastPointer)) {
            push("pointer",[q.x,q.y])
        }
        lastPointer = q
    }
    func userContentController(_ controller:WKUserContentController,didReceive message:WKScriptMessage) {
        guard message.frameInfo.isMainFrame,let d = message.body as? [String:Any],let op = d["op"] as? String else {return}
        switch op {
        case "listen": connect(d["on"] as? Bool == true)
        case "save": if let data = d["value"] as? String,data.utf8.count<500000 {prefs.set(data,forKey:"options")}
        case "hide": visibility(true)
        case "layout":
            let f = window.frame
            let previous = mode
            mode = d["mode"] as? String ?? "attached"
            prefs.set(d["lift"] as? Int ?? 145,forKey:"lift")
            window.level = d["top"] as? Bool == false ? .normal : .floating
            let size = NSSize(width:d["w"] as? Int ?? 200,height:d["h"] as? Int ?? 160)
            window.setContentSize(size)
            if mode == "floating" || mode == "office" {
                if previous != mode,let point = prefs.string(forKey:"position"){place(NSPointFromString(point))}
                else if previous != mode,let b = NSScreen.main?.visibleFrame {place(NSPoint(x:b.midX-size.width/2,y:b.midY-size.height/2))}
                else {place(NSPoint(x:f.midX-size.width/2,y:f.minY))}
            }
            lastHost = nil; track()
            open = d["open"] as? Bool == true
            if !hidden {window.orderFrontRegardless(); if open {window.makeKey()} else if window.isKeyWindow {window.resignKey()}}
        case "hits":
            hits = (d["rects"] as? [[Double]] ?? []).compactMap{r in r.count == 4 ? NSRect(x:r[0],y:r[1],width:r[2],height:r[3]) : nil}
            pointer()
        case "grab": dragging = true; dragStart = NSEvent.mouseLocation; origin = window.frame.origin
        case "move":
            if dragging {let p = NSEvent.mouseLocation; place(NSPoint(x:origin.x+p.x-dragStart.x,y:origin.y+p.y-dragStart.y),save:true)}
        case "resize": resizing = true
        case "release": dragging = false; resizing = false
        case "export":
            guard let s = d["value"] as? String else {return}
            let photo = d["photo"] as? Bool == true
            let panel = NSSavePanel(); panel.nameFieldStringValue = photo ? "Crew.png" : "Crew.json"
            NSApp.activate(ignoringOtherApps:true)
            if panel.runModal() == .OK,let url = panel.url {
                do {try (photo ? Data(base64Encoded:s) : Data(s.utf8))?.write(to:url,options:.atomic)} catch {NSAlert(error:error).runModal()}
            }
        case "import":
            let panel = NSOpenPanel(); panel.allowedContentTypes = [.json]
            NSApp.activate(ignoringOtherApps:true)
            if panel.runModal() == .OK,let url = panel.url,let data = try? Data(contentsOf:url),data.count<500000,let s = String(data:data,encoding:.utf8){push("preset",s)}
        default: break
        }
    }
}
let app = NSApplication.shared
let delegate = Crew()
app.setActivationPolicy(.accessory)
app.delegate = delegate
#if CREW_CHECK
checkOverlay(delegate)
#endif
app.run()
