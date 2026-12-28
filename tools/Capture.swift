import Cocoa
import WebKit
import ImageIO
import UniformTypeIdentifiers

let home = URL(fileURLWithPath:FileManager.default.currentDirectoryPath)
let assets = home.appendingPathComponent("assets")
let page = home.appendingPathComponent("web/index.html")
let app = NSApplication.shared
app.setActivationPolicy(.accessory)
let window = NSWindow(contentRect:NSRect(x:0,y:0,width:960,height:814), styleMask:.borderless, backing:.buffered,defer:false)
let web = WKWebView(frame:window.contentView!.bounds)
window.contentView = web
let frames = 36
let dest = CGImageDestinationCreateWithURL(assets.appendingPathComponent("Studio.gif") as CFURL, UTType.gif.identifier as CFString,frames,nil)!
CGImageDestinationSetProperties(dest,[kCGImagePropertyGIFDictionary:[kCGImagePropertyGIFLoopCount:0]] as CFDictionary)
func fail(_ s: String)->Never {fputs(s+"\n",stderr);exit(1)}
final class Capture:NSObject,WKNavigationDelegate {
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        let script = try! String(contentsOf:home.appendingPathComponent("tools/capture.js"),encoding:.utf8)
        web.evaluateJavaScript(script){_,err in
            if let err {fail(err.localizedDescription+" "+String(describing:err))}
            self.capture(0)
        }
    }
    let names = ["Icon","Atlas","Workshop","Night","Lineup","Stress","Minis"]
    func capture(_ i:Int) {
        web.evaluateJavaScript("renderAsset(\(i))"){ value,err in
            guard let str = value as? String,let data = Data(base64Encoded:str) else {fail(String(describing:err))}
            if i<self.names.count {
                try! data.write(to:assets.appendingPathComponent(self.names[i]+".png"))
            } else {
                let src = CGImageSourceCreateWithData(data as CFData,nil)!
                CGImageDestinationAddImageFromSource(dest,src,0,[kCGImagePropertyGIFDictionary:[kCGImagePropertyGIFDelayTime:0.09]] as CFDictionary)
            }
            if i+1<frames+self.names.count {self.capture(i+1);return}
            guard CGImageDestinationFinalize(dest) else {fail("GIF export failed")}
            web.evaluateJavaScript("Crew.command('wardrobe')"){ _,err in
                if let err {fail(String(describing:err))}
                DispatchQueue.main.asyncAfter(deadline:.now()+0.5){
                    web.takeSnapshot(with:nil){image,err in
                        guard let tiff=image?.tiffRepresentation,let rep=NSBitmapImageRep(data:tiff) else {fail(String(describing:err))}
                        try! rep.representation(using:.png,properties:[:])!.write(to:assets.appendingPathComponent("Closet.png"))
                        exit(0)
                    }
                }
            }
        }
    }
}
let controller=Capture()
web.navigationDelegate=controller
web.loadFileURL(page,allowingReadAccessTo:page.deletingLastPathComponent())
DispatchQueue.main.asyncAfter(deadline:.now()+50){fail("Capture timed out")}
app.run()
