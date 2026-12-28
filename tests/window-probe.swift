import CoreGraphics
import Foundation

guard CommandLine.arguments.count == 2, let pid = Int32(CommandLine.arguments[1]) else { exit(2) }
let windows = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String:Any]] ?? []
for w in windows where w[kCGWindowOwnerPID as String] as? Int32 == pid {
    if let b = w[kCGWindowBounds as String] as? NSDictionary,
       let r = CGRect(dictionaryRepresentation: b) {
        print("onscreen window \(Int(r.width))x\(Int(r.height)), layer \(w[kCGWindowLayer as String] as? Int ?? -1)")
    }
}
