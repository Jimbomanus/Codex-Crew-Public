import Cocoa
import WebKit

// Exercise the real panel and native bridge without moving the system cursor.
func checkOverlay(_ crew:Crew) {
    DispatchQueue.main.asyncAfter(deadline:.now()+3) {
        let w = crew.window
        precondition(w.isVisible && !w.isOpaque && w.backgroundColor == .clear)
        precondition(crew.hits.count == 3, "Expected badge, resize grip, and one avatar")
        let f = w.frame
        crew.pointer(at:NSPoint(x:f.minX+1,y:f.minY+1))
        precondition(w.ignoresMouseEvents)
        let grip = crew.hits[1]
        crew.pointer(at:NSPoint(x:f.minX+grip.midX,y:f.maxY-grip.midY))
        precondition(!w.ignoresMouseEvents)
        let box = crew.hits[2]
        crew.pointer(at:NSPoint(x:f.minX+box.midX,y:f.maxY-box.midY))
        precondition(!w.ignoresMouseEvents)
        crew.pointer(at:NSPoint(x:f.maxX+50,y:f.minY))
        precondition(w.ignoresMouseEvents)
        print("PASS clear panel, resize grip, character hit, and transparent corner passthrough")
        crew.visibility(true)
        precondition(!w.isVisible)
        crew.visibility(false)
        precondition(w.isVisible)
        crew.push("command","inspect")
        DispatchQueue.main.asyncAfter(deadline:.now()+1) {
            precondition(crew.open && crew.hits.count == 4 && w.frame.height>f.height)
            print("PASS hide, show and native inspector layout")
            exit(0)
        }
    }
}
